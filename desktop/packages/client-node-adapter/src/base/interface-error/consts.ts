import { base_InterfaceErrorCode } from '../../../../platform-interface/contract/base';
import { values as lodash_es_values } from 'lodash-es';




const ERROR_CODES = new Set(lodash_es_values(base_InterfaceErrorCode));
const ERROR_TYPES = new Set([
    'secure_storage_unavailable'
]);
const FALLBACK_MESSAGE = 'The platform interface operation could not be completed.';
const INVALID_METADATA_MESSAGE = 'The platform interface error metadata is invalid.';

;

export { ERROR_CODES, ERROR_TYPES, FALLBACK_MESSAGE, INVALID_METADATA_MESSAGE };
