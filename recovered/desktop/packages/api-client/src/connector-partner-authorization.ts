import { zConnectorAuthorizationNotice } from './generated/zod.gen';
import { object as schemas_object, literal, string as schemas_string, enum as schemas_enum, boolean as schemas_boolean, url as schemas_url } from 'zod';




/** Explicit consent contract from Integration; the client never selects the authorization mode. */ const zConnectorBackendAuthorization = schemas_object({
    type: literal('backend_consent_v1'),
    method: literal('POST'),
    endpoint: schemas_string(),
    consentVersion: schemas_string().min(1).max(128).refine((value)=>value.trim().length > 0)
});
const zPartnerConnectorAuthorizationResponse = schemas_object({
    success: literal(true),
    code: literal('common.ok'),
    message: schemas_string(),
    data: schemas_object({
        connected: literal(true),
        connectionMode: schemas_enum([
            'sandbox_mcp',
            'partner_delegated'
        ]),
        identityLinked: schemas_boolean(),
        connectionId: schemas_string().min(1),
        expiresAt: schemas_string().datetime()
    })
});
/** Typed Integration route alongside the generated Backend connector SDK. */ const postConnectorPartnerAuthorization = (options)=>options.client.post({
        security: [
            {
                scheme: 'bearer',
                type: 'http'
            }
        ],
        url: '/api/integrations/v1/connectors/{connectorId}/authorize',
        path: {
            connectorId: options.connectorId
        },
        body: options.body,
        signal: options.signal,
        cache: 'no-store',
        headers: {
            'Content-Type': 'application/json'
        }
    });
/** Card-scoped delegated authorization. The Card endpoint is intentionally separate from the
 * ordinary Connector authorization route because it also completes the stored Card snapshot. */ const postConnectorCardPartnerAuthorization = (options)=>options.client.post({
        security: [
            {
                scheme: 'bearer',
                type: 'http'
            }
        ],
        url: '/v1/cards/{cardId}/connector-auth/authorize',
        path: {
            cardId: options.cardId
        },
        body: options.body,
        signal: options.signal,
        cache: 'no-store',
        headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': options.idempotencyKey
        }
    });
const zConsentDocument = schemas_object({
    label: schemas_string(),
    url: schemas_url().startsWith('https://'),
    version: schemas_string().min(1)
});
const zPartnerConsentNotice = zConnectorAuthorizationNotice.unwrap().extend({
    kind: literal('partner_consent'),
    consent: schemas_object({
        version: schemas_string().min(1),
        maskedPhone: schemas_string().regex(/^1\d{2}\*{4}\d{4}$/u),
        identityRevision: schemas_string().regex(/^[a-f0-9]{64}$/u),
        title: schemas_string(),
        phoneAuthorizationDescription: schemas_string(),
        agreementLabel: schemas_string(),
        agreementRequiredMessage: schemas_string(),
        authorizeLabel: schemas_string(),
        termsOfService: zConsentDocument,
        privacyPolicy: zConsentDocument
    })
});
/** Partner authorization prepared by Connector start; notice remains owned by authorization-notice. */ const zConnectorDelegatedAuthorizationStart = schemas_object({
    authMethod: literal('partner_delegated'),
    connectorId: schemas_string().min(1),
    connected: schemas_boolean().optional(),
    authorization: zConnectorBackendAuthorization,
    // Accepted only for backwards compatibility. Clients must not render this copy.
    notice: zPartnerConsentNotice.nullable().optional()
});
const zConnectorDelegatedAuthorizationStartResponse = schemas_object({
    success: literal(true),
    code: literal('common.ok'),
    message: schemas_string(),
    data: zConnectorDelegatedAuthorizationStart
});
const zPartnerConsentNoticeResponse = schemas_object({
    success: literal(true),
    code: literal('common.ok'),
    message: schemas_string(),
    data: schemas_object({
        notice: zPartnerConsentNotice
    })
});

;

export { zConnectorBackendAuthorization, zPartnerConnectorAuthorizationResponse, postConnectorPartnerAuthorization, postConnectorCardPartnerAuthorization, zConsentDocument, zPartnerConsentNotice, zConnectorDelegatedAuthorizationStart, zConnectorDelegatedAuthorizationStartResponse, zPartnerConsentNoticeResponse };
