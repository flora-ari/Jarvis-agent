import { socketEventNames } from './event-names';
import * as zod from 'zod'; const iso_datetime = zod.iso.datetime;
import { object as schemas_object, literal, string as schemas_string, url as schemas_url } from 'zod';




/** Wire validation; the consuming app also enforces its own trusted viewer origin. */ const browserActivityV1EventSchema = schemas_object({
    event: literal(socketEventNames.chat.browserActivityV1),
    data: schemas_object({
        messageProtocolVersion: literal('canonical-v1'),
        conversationId: schemas_string().min(1).max(256),
        messageId: schemas_string().min(1).max(256),
        toolCallId: schemas_string().min(1).max(256),
        occurredAt: iso_datetime(),
        browserView: schemas_object({
            url: schemas_url({
                protocol: /^https$/
            }).max(2048),
            session: schemas_string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/)
        }).strict()
    }).strict()
}).strip();

;

export { browserActivityV1EventSchema };
