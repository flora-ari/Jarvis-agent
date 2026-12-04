import { socketEventNames } from './event-names';
import { string as schemas_string, number as schemas_number, object as schemas_object, boolean as schemas_boolean, literal, array as schemas_array } from 'zod';




const phone_call_transcript_id = schemas_string().min(1).max(256);
const phone_call_transcript_milliseconds = schemas_number().int().nonnegative();
/**
 * One transcript segment as the live call heard it. An interim copy is followed by later ones
 * with the same `segmentId` and finally a final one; a final copy never changes. `heardText` is
 * what the callee heard of an agent reply they cut off. `speaker` is `agent`, `callee` or
 * `operator`; newer speakers may appear. Optional fields are absent rather than null.
 */ const phoneCallTranscriptSegmentSchema = schemas_object({
    segmentId: phone_call_transcript_id,
    speaker: schemas_string().min(1).max(64),
    text: schemas_string().max(20000),
    final: schemas_boolean(),
    heardText: schemas_string().max(20000).nullish(),
    startMs: phone_call_transcript_milliseconds.nullish(),
    endMs: phone_call_transcript_milliseconds.nullish(),
    controlVersion: schemas_number().int().nonnegative(),
    /**
     * The stored sequence number of a final copy, when the producer knows it. A client holding
     * stored segments up to `n` that receives `seq > n + 1` reads the stored ones it missed.
     */ seq: schemas_number().int().positive().optional()
}).strip();
/**
 * A live self-hosted call's transcript changed: interim agent text while a reply plays, the
 * callee's interim recognition, then the final copy of each segment. `callId` is the call
 * (`pcr_…`, as in `phone_call.updated.v1`) and `attemptId` the dial. A copy carries a stored
 * sequence number only as `seq`, which current producers omit, and delivery is best effort with
 * no replay: the stored segments stay the record. Unknown fields are stripped.
 */ const phoneCallTranscriptV1EventSchema = schemas_object({
    event: literal(socketEventNames.phoneCall.transcriptV1),
    data: schemas_object({
        callId: phone_call_transcript_id,
        attemptId: phone_call_transcript_id,
        segments: schemas_array(phoneCallTranscriptSegmentSchema).min(1).max(50)
    }).strip()
}).strip();

;

export { phone_call_transcript_id, phone_call_transcript_milliseconds, phoneCallTranscriptSegmentSchema, phoneCallTranscriptV1EventSchema };
