import { base_RuntimeEnvironment } from '../../../../packages/platform-interface/contract/base';
import { DESKTOP_WEB_RUNTIME_ORIGINS } from '../../../consts/web-runtime';




const DESKTOP_WEB_RUNTIME_STARTUP_PHASES = Object.freeze([
    'launch_received',
    'configuration_read',
    'self_fetch_init',
    'next_load',
    'next_entry_load',
    'next_server_load',
    'next_start',
    'endpoint_bind',
    'endpoint_bound',
    'listening_proof_sent',
    'next_ready'
]);
const DESKTOP_WEB_RUNTIME_AUTH_HEADER = 'x-today-desktop-runtime-token';
const DESKTOP_WEB_RUNTIME_HEALTH_PATH = '/build-info.json';
const DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER = 'x-today-desktop-logical-origin';
const DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER = 'x-today-desktop-traffic-lane';
const DESKTOP_WEB_RUNTIME_PROBE_HEADER = 'x-today-desktop-runtime-probe';
const DESKTOP_WEB_RUNTIME_PROBE_RESPONSE_HEADER = 'x-today-desktop-runtime-proof';
const DESKTOP_WEB_RUNTIME_START_TIMEOUT_MS = 45000;
const DESKTOP_WEB_RUNTIME_PROGRESS_EXTENSION_MS = 30000;
const DESKTOP_WEB_RUNTIME_HEALTH_RETRY_DELAY_MS = 250;
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_MESSAGE_TYPE = 'diagnostic';
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_CONTENT_TYPE_MAX_BYTES = 512;
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_ERROR_CODE_MAX_BYTES = 128;
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_EVENT_LIMIT = 240;
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_EVENT_WINDOW_MS = 60000;
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_METHOD_MAX_BYTES = 64;
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_TEXT_MAX_BYTES = 8 * 1024;
const DESKTOP_WEB_RUNTIME_DIAGNOSTIC_URL_MAX_BYTES = 4 * 1024;
const DESKTOP_WEB_RUNTIME_ENDPOINTS = {
    [base_RuntimeEnvironment.Development]: {
        environment: base_RuntimeEnvironment.Development,
        origin: DESKTOP_WEB_RUNTIME_ORIGINS[base_RuntimeEnvironment.Development]
    },
    [base_RuntimeEnvironment.Staging]: {
        environment: base_RuntimeEnvironment.Staging,
        origin: DESKTOP_WEB_RUNTIME_ORIGINS[base_RuntimeEnvironment.Staging]
    },
    [base_RuntimeEnvironment.Production]: {
        environment: base_RuntimeEnvironment.Production,
        origin: DESKTOP_WEB_RUNTIME_ORIGINS[base_RuntimeEnvironment.Production]
    }
};

;

export { DESKTOP_WEB_RUNTIME_STARTUP_PHASES, DESKTOP_WEB_RUNTIME_AUTH_HEADER, DESKTOP_WEB_RUNTIME_HEALTH_PATH, DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER, DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER, DESKTOP_WEB_RUNTIME_PROBE_HEADER, DESKTOP_WEB_RUNTIME_PROBE_RESPONSE_HEADER, DESKTOP_WEB_RUNTIME_START_TIMEOUT_MS, DESKTOP_WEB_RUNTIME_PROGRESS_EXTENSION_MS, DESKTOP_WEB_RUNTIME_HEALTH_RETRY_DELAY_MS, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_MESSAGE_TYPE, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_CONTENT_TYPE_MAX_BYTES, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_ERROR_CODE_MAX_BYTES, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_EVENT_LIMIT, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_EVENT_WINDOW_MS, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_METHOD_MAX_BYTES, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_TEXT_MAX_BYTES, DESKTOP_WEB_RUNTIME_DIAGNOSTIC_URL_MAX_BYTES, DESKTOP_WEB_RUNTIME_ENDPOINTS };
