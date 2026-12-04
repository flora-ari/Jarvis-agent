import { socketEventNames } from './event-names';
import * as zod from 'zod'; const iso_datetime = zod.iso.datetime;
import { string as schemas_string, object as schemas_object, literal, number as schemas_number, boolean as schemas_boolean } from 'zod';




const phone_call_updated_id = schemas_string().min(1).max(256);
const phone_call_updated_timestamp = iso_datetime({
    offset: true
});
/**
 * A user's phone call changed; one event per phone event, not per conversation. Chat cards do
 * not read it: they carry their own state in the card message. `callId` is the call (`pcr_…`) and `attemptId` the dial
 * the status belongs to. It carries no summary text, phone number or recording URL: a client
 * re-reads the call for those. Optional fields are omitted by older producers, so absence never
 * means `false` or zero; a null time reads like an absent one. Unknown fields are stripped.
 */ const phoneCallUpdatedV1EventSchema = schemas_object({
    event: literal(socketEventNames.phoneCall.updatedV1),
    data: schemas_object({
        callId: phone_call_updated_id,
        /** The brief title, else the business name; omitted by producers from before it. */ title: schemas_string().max(200).nullish(),
        attemptId: phone_call_updated_id,
        /** `status`, `summary` (settled) or `recording` (recording ready); newer kinds may appear. */ change: schemas_string().min(1).max(64),
        status: schemas_string().min(1).max(64),
        statusVersion: schemas_number().int().nonnegative(),
        occurredAt: phone_call_updated_timestamp.optional(),
        attempt: schemas_number().int().min(1).optional(),
        answeredAt: phone_call_updated_timestamp.nullish(),
        endedAt: phone_call_updated_timestamp.nullish(),
        durationSec: schemas_number().int().nonnegative().nullish(),
        failureReason: schemas_string().max(256).nullish(),
        retrying: schemas_boolean().optional(),
        recordingReady: schemas_boolean().optional(),
        summaryReady: schemas_boolean().optional(),
        outcome: schemas_string().max(64).nullish()
    }).strip()
}).strip();

;

export { phone_call_updated_id, phone_call_updated_timestamp, phoneCallUpdatedV1EventSchema };
