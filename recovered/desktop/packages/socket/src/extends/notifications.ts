import { canonicalMessageReadyV2DataSchema } from '../../../realtime-contract/src/chat/events';
import { canonicalMessageUpdatedV2DataSchema } from '../../../realtime-contract/src/chat/events';



const MAX_PREVIEW_LENGTH = 160;
const ATTACHMENT_PART_TYPES = new Set([
    'file',
    'image',
    'voice'
]);
const PUBLIC_PART_TYPES = new Set([
    ...ATTACHMENT_PART_TYPES,
    'task',
    'tail_bubble',
    'linkPreview',
    'qa_single_select',
    'qa_multi_select',
    'qa_connector_auth',
    'qa_multi_page',
    'qa_cardflow_single',
    'brief_card',
    'automation_card',
    'connector_automation_card',
    'avatar_candidates_card',
    'connector_auth_card'
]);
/** Pure local candidates from public message events; this does not deliver notifications. */ const notificationRequestFromEventPush = (message)=>{
    const event = message.payload.event;
    const data = notifications_isRecord(message.payload.data) ? message.payload.data : {};
    if ((event === 'chat.message_ready.v2' || event === 'chat.message_updated.v2') && Object.hasOwn(data, 'messageProtocolVersion')) {
        return canonicalNotificationRequest(event, data);
    }
    switch(event){
        case 'chat.message_ready':
            {
                if (data.role !== 'assistant' || data.isFinal !== true) return null;
                const messageId = notifications_stringValue(data.id);
                if (!messageId) return null;
                return buildNotificationRequest({
                    messageId,
                    text: notifications_stringValue(data.content) ?? '',
                    messageType: notifications_stringValue(data.messageType),
                    hasAttachments: data.hasAttachments === true
                });
            }
        case 'chat.message_ready.v2':
            {
                if (data.role !== 'assistant' || data.isFinal !== true) return null;
                if (data.state === 'interrupted') return null;
                const messageId = notifications_stringValue(data.id);
                if (!messageId) return null;
                const messages = Array.isArray(data.messages) ? data.messages : [];
                const firstMessage = notifications_isRecord(messages[0]) ? messages[0] : undefined;
                return buildNotificationRequest({
                    messageId,
                    text: textFromMessageParts(messages),
                    messageType: notifications_stringValue(firstMessage?.messageType),
                    hasAttachments: data.hasAttachments === true
                });
            }
        case 'message.new':
            {
                const threadId = notifications_stringValue(message.payload.threadId);
                const content = notifications_stringValue(data.content);
                const messageId = notifications_stringValue(data.messageId) ?? (threadId && content ? `${threadId}:${content}` : null);
                if (!messageId) return null;
                const outputFiles = Array.isArray(data.outputFiles) ? data.outputFiles : [];
                return buildNotificationRequest({
                    messageId,
                    text: content ?? '',
                    messageType: 'text',
                    hasAttachments: outputFiles.length > 0
                });
            }
        default:
            return null;
    }
};
const canonicalNotificationRequest = (event, data)=>{
    if (data.messageProtocolVersion !== 'canonical-v1') return null;
    const schema = event === 'chat.message_ready.v2' ? canonicalMessageReadyV2DataSchema : canonicalMessageUpdatedV2DataSchema;
    const parsed = schema.safeParse(data);
    if (!parsed.success) return null;
    const snapshot = parsed.data.message;
    if (snapshot.role !== 'assistant' || snapshot.isFinal !== true || snapshot.state === 'interrupted') {
        return null;
    }
    const publicParts = snapshot.body.parts.filter(isPublicPart);
    if (publicParts.length === 0) return null;
    return {
        ...buildNotificationRequest({
            messageId: snapshot.id,
            text: textFromMessageParts(publicParts.filter((part)=>part.messageType === 'text')),
            messageType: publicParts[0]?.messageType,
            hasAttachments: publicParts.some((part)=>ATTACHMENT_PART_TYPES.has(part.messageType))
        }),
        conversationId: snapshot.conversationId,
        threadId: snapshot.threadId
    };
};
const isPublicPart = (part)=>{
    if (!notifications_isRecord(part) || typeof part.messageType !== 'string' || !notifications_isRecord(part.content)) return false;
    if (part.messageType === 'text') {
        return typeof part.content.text === 'string' && part.content.text.trim().length > 0;
    }
    return PUBLIC_PART_TYPES.has(part.messageType) && Object.keys(part.content).length > 0;
};
const buildNotificationRequest = (input)=>({
        title: 'Today',
        body: previewBody(input),
        tag: `today-chat-${input.messageId}`,
        messageId: input.messageId,
        tapDetail: {
            kind: 'chat-message',
            messageId: input.messageId
        }
    });
const previewBody = (input)=>{
    const normalizedText = input.text.replace(/\s+/g, ' ').trim();
    if (normalizedText.length > 0) return truncatePreview(normalizedText);
    if (input.messageType?.startsWith('qa_')) return 'Today needs your response.';
    if (input.hasAttachments) return 'Today sent an attachment.';
    return 'Today has a new reply.';
};
const textFromMessageParts = (parts)=>{
    const texts = [];
    for (const part of parts){
        const content = notifications_isRecord(part) && notifications_isRecord(part.content) ? part.content : undefined;
        const value = content?.text;
        if (typeof value === 'string') {
            texts.push(value);
        } else if (Array.isArray(value)) {
            texts.push(value.filter((item)=>typeof item === 'string').join(''));
        }
    }
    return texts.join('\n');
};
const truncatePreview = (text)=>{
    if (text.length <= MAX_PREVIEW_LENGTH) return text;
    return `${text.slice(0, MAX_PREVIEW_LENGTH - 3).trimEnd()}...`;
};
const notifications_stringValue = (value)=>typeof value === 'string' && value.length > 0 ? value : undefined;
const notifications_isRecord = (value)=>value !== null && typeof value === 'object' && !Array.isArray(value);

;

export { MAX_PREVIEW_LENGTH, ATTACHMENT_PART_TYPES, PUBLIC_PART_TYPES, notificationRequestFromEventPush, canonicalNotificationRequest, isPublicPart, buildNotificationRequest, previewBody, textFromMessageParts, truncatePreview, notifications_stringValue, notifications_isRecord };
