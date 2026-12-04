import { socketEventNames } from './event-names';
import { string as schemas_string, object as schemas_object, literal, number as schemas_number, enum as schemas_enum, discriminatedUnion, array as schemas_array } from 'zod';




const CLIENT_LOG_UPLOAD_ACCEPTED_FRAME_TYPE = 'client_log.upload.accepted.v1';
const CLIENT_LOG_UPLOAD_PROGRESS_FRAME_TYPE = 'client_log.upload.progress.v1';
const CLIENT_LOG_UPLOAD_COMPLETED_FRAME_TYPE = 'client_log.upload.completed.v1';
const CLIENT_LOG_UPLOAD_FAILED_FRAME_TYPE = 'client_log.upload.failed.v1';
const clientLogUploadRequestIdSchema = schemas_string().trim().uuid();
const clientLogUploadErrorCodeSchema = schemas_string().trim().min(1).max(64);
const clientLogUploadLogIdSchema = schemas_string().trim().uuid();
const clientLogUploadRequestedEventSchema = schemas_object({
    event: literal(socketEventNames.clientLog.upload.requestedV1),
    requestId: clientLogUploadRequestIdSchema
});
const clientLogUploadCancelledEventSchema = schemas_object({
    event: literal(socketEventNames.clientLog.upload.cancelledV1),
    requestId: clientLogUploadRequestIdSchema
});
const CLIENT_LOG_VERSION_COMPLETED_FRAME_TYPE = 'client_log.version.completed.v2';
const CLIENT_LOG_AGGREGATE_COMPLETED_FRAME_TYPE = 'client_log.aggregate.completed.v2';
const CLIENT_LOG_QUERY_FAILED_FRAME_TYPE = 'client_log.query.failed.v2';
const client_log_upload_epochMs = schemas_number().int().nonnegative().max(8640000000000000);
const clientLogSelectionSchema = schemas_object({
    start: client_log_upload_epochMs.optional(),
    end: client_log_upload_epochMs.optional(),
    limit: schemas_number().int().positive().max(Math.floor(Number.MAX_SAFE_INTEGER / 1000)).optional()
}).strict().refine((value)=>value.start === undefined || value.end === undefined || value.start < value.end);
const clientLogAggregationPeriodSchema = schemas_enum([
    'week',
    'day',
    '12h',
    '6h',
    '3h',
    'hour'
]);
const clientLogUploadRequestedV2EventSchema = schemas_object({
    event: literal(socketEventNames.clientLog.upload.requestedV2),
    requestId: clientLogUploadRequestIdSchema,
    ...clientLogSelectionSchema.shape
}).strict().refine((value)=>value.start === undefined || value.end === undefined || value.start < value.end);
const clientLogVersionRequestedEventSchema = schemas_object({
    event: literal(socketEventNames.clientLog.versionRequestedV2),
    requestId: clientLogUploadRequestIdSchema
});
const clientLogAggregateRequestedEventSchema = schemas_object({
    event: literal(socketEventNames.clientLog.aggregateRequestedV2),
    requestId: clientLogUploadRequestIdSchema,
    period: clientLogAggregationPeriodSchema
}).strict();
const clientLogUploadCommandSchema = discriminatedUnion('event', [
    clientLogUploadRequestedEventSchema,
    clientLogUploadCancelledEventSchema,
    clientLogUploadRequestedV2EventSchema,
    clientLogVersionRequestedEventSchema,
    clientLogAggregateRequestedEventSchema
]);
const clientLogUploadAcceptedFrameSchema = schemas_object({
    type: literal(CLIENT_LOG_UPLOAD_ACCEPTED_FRAME_TYPE),
    requestId: clientLogUploadRequestIdSchema
});
const clientLogUploadProgressFrameSchema = schemas_object({
    type: literal(CLIENT_LOG_UPLOAD_PROGRESS_FRAME_TYPE),
    requestId: clientLogUploadRequestIdSchema,
    progress: schemas_number().min(0).max(1)
});
const clientLogUploadCompletedFrameSchema = schemas_object({
    type: literal(CLIENT_LOG_UPLOAD_COMPLETED_FRAME_TYPE),
    requestId: clientLogUploadRequestIdSchema,
    logId: clientLogUploadLogIdSchema.optional()
});
const clientLogUploadFailedFrameSchema = schemas_object({
    type: literal(CLIENT_LOG_UPLOAD_FAILED_FRAME_TYPE),
    requestId: clientLogUploadRequestIdSchema,
    errorCode: clientLogUploadErrorCodeSchema
});
// UTC buckets may begin before the Unix epoch or end after the last valid Date.
const bucketBoundary = schemas_number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const clientLogAggregateBucketSchema = schemas_object({
    start: bucketBoundary,
    end: bucketBoundary,
    sizeBytes: schemas_number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
}).refine((bucket)=>bucket.start < bucket.end);
const clientLogVersionCompletedFrameSchema = schemas_object({
    type: literal(CLIENT_LOG_VERSION_COMPLETED_FRAME_TYPE),
    requestId: clientLogUploadRequestIdSchema,
    version: literal(2)
});
const clientLogAggregateCompletedFrameSchema = schemas_object({
    type: literal(CLIENT_LOG_AGGREGATE_COMPLETED_FRAME_TYPE),
    requestId: clientLogUploadRequestIdSchema,
    period: clientLogAggregationPeriodSchema,
    buckets: schemas_array(clientLogAggregateBucketSchema).refine((buckets)=>buckets.every((bucket, index)=>index === 0 || bucket.start >= buckets[index - 1].end))
});
const clientLogQueryFailedFrameSchema = schemas_object({
    type: literal(CLIENT_LOG_QUERY_FAILED_FRAME_TYPE),
    requestId: clientLogUploadRequestIdSchema,
    errorCode: clientLogUploadErrorCodeSchema
});
const clientLogUploadOutboundFrameSchema = discriminatedUnion('type', [
    clientLogUploadAcceptedFrameSchema,
    clientLogUploadProgressFrameSchema,
    clientLogUploadCompletedFrameSchema,
    clientLogUploadFailedFrameSchema,
    clientLogVersionCompletedFrameSchema,
    clientLogAggregateCompletedFrameSchema,
    clientLogQueryFailedFrameSchema
]);
const client_log_upload_isRecord = (value)=>{
    return value !== null && typeof value === 'object' && !Array.isArray(value);
};
const parseClientLogUploadCommand = (message)=>{
    const payload = message.payload;
    if (!client_log_upload_isRecord(payload)) {
        return {
            status: 'unrelated'
        };
    }
    const event = payload['event'];
    const isClientLogUploadEvent = event === socketEventNames.clientLog.upload.requestedV1 || event === socketEventNames.clientLog.upload.cancelledV1 || event === socketEventNames.clientLog.upload.requestedV2 || event === socketEventNames.clientLog.versionRequestedV2 || event === socketEventNames.clientLog.aggregateRequestedV2;
    if (!isClientLogUploadEvent) {
        return {
            status: 'unrelated'
        };
    }
    const result = clientLogUploadCommandSchema.safeParse(payload);
    if (!result.success) {
        return {
            status: 'invalid'
        };
    }
    return {
        status: 'valid',
        command: result.data
    };
};

;

export { CLIENT_LOG_UPLOAD_ACCEPTED_FRAME_TYPE, CLIENT_LOG_UPLOAD_PROGRESS_FRAME_TYPE, CLIENT_LOG_UPLOAD_COMPLETED_FRAME_TYPE, CLIENT_LOG_UPLOAD_FAILED_FRAME_TYPE, clientLogUploadRequestIdSchema, clientLogUploadErrorCodeSchema, clientLogUploadLogIdSchema, clientLogUploadRequestedEventSchema, clientLogUploadCancelledEventSchema, CLIENT_LOG_VERSION_COMPLETED_FRAME_TYPE, CLIENT_LOG_AGGREGATE_COMPLETED_FRAME_TYPE, CLIENT_LOG_QUERY_FAILED_FRAME_TYPE, client_log_upload_epochMs, clientLogSelectionSchema, clientLogAggregationPeriodSchema, clientLogUploadRequestedV2EventSchema, clientLogVersionRequestedEventSchema, clientLogAggregateRequestedEventSchema, clientLogUploadCommandSchema, clientLogUploadAcceptedFrameSchema, clientLogUploadProgressFrameSchema, clientLogUploadCompletedFrameSchema, clientLogUploadFailedFrameSchema, bucketBoundary, clientLogAggregateBucketSchema, clientLogVersionCompletedFrameSchema, clientLogAggregateCompletedFrameSchema, clientLogQueryFailedFrameSchema, clientLogUploadOutboundFrameSchema, client_log_upload_isRecord, parseClientLogUploadCommand };
