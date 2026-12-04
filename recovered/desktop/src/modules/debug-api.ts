
const debug_api_APP_ENVIRONMENTS = [
    'dev',
    'staging',
    'prod'
];
const isAppEnvironment = (value)=>{
    return typeof value === 'string' && debug_api_APP_ENVIRONMENTS.includes(value);
};
const DEBUG_CLEAR_ALL_DATA_CHANNEL = 'desktop-debug:clear-all-data';
const DEBUG_GET_STATE_CHANNEL = 'desktop-debug:get-state';
const DEBUG_STATE_CHANGED_CHANNEL = 'desktop-debug:state-changed';
const DEBUG_OPEN_TOOL_PERMISSIONS_CHANNEL = 'desktop-debug:open-tool-permissions';
const DEBUG_OPEN_DEEP_LINK_DEBUG_CHANNEL = 'desktop-debug:open-deep-link-debug';
const DEBUG_OPEN_DEVTOOLS_CHANNEL = 'desktop-debug:open-devtools';
const DEBUG_OPEN_CAPTURE_DEBUG_CHANNEL = 'desktop-debug:open-capture-debug';
const DEBUG_OPEN_LOGS_DIRECTORY_CHANNEL = 'desktop-debug:open-logs-directory';
const DEBUG_UPLOAD_LOCAL_LOGS_CHANNEL = 'desktop-debug:upload-local-logs';
const DEBUG_OPEN_NODE_DEVTOOLS_CHANNEL = 'desktop-debug:open-node-devtools';
const DEBUG_OPEN_RECORD_DEBUG_CHANNEL = 'desktop-debug:open-record-debug';
const DEBUG_OPEN_RECORDINGS_DIRECTORY_CHANNEL = 'desktop-debug:open-recordings-directory';
const DEBUG_RELOAD_MAIN_WINDOW_CHANNEL = 'desktop-debug:reload-main-window';
const DEBUG_SET_ENVIRONMENT_CHANNEL = 'desktop-debug:set-environment';
const DEBUG_SET_NODE_NETWORK_INSPECTION_CHANNEL = 'desktop-debug:set-node-network-inspection';
const DEBUG_SET_STAGING_SERVICE_CHANNEL = 'desktop-debug:set-staging-service';
const DEBUG_SET_FEATURE_OVERRIDE_CHANNEL = 'desktop-debug:set-feature-override';
const DEBUG_RESET_FEATURE_OVERRIDES_CHANNEL = 'desktop-debug:reset-feature-overrides';
const DEBUG_SET_TRAFFIC_LANE_CHANNEL = 'desktop-debug:set-traffic-lane';
const DEBUG_TRIGGER_REQUIRED_UPDATE_CHANNEL = 'desktop-debug:trigger-required-update';

;

export { debug_api_APP_ENVIRONMENTS, isAppEnvironment, DEBUG_CLEAR_ALL_DATA_CHANNEL, DEBUG_GET_STATE_CHANNEL, DEBUG_STATE_CHANGED_CHANNEL, DEBUG_OPEN_TOOL_PERMISSIONS_CHANNEL, DEBUG_OPEN_DEEP_LINK_DEBUG_CHANNEL, DEBUG_OPEN_DEVTOOLS_CHANNEL, DEBUG_OPEN_CAPTURE_DEBUG_CHANNEL, DEBUG_OPEN_LOGS_DIRECTORY_CHANNEL, DEBUG_UPLOAD_LOCAL_LOGS_CHANNEL, DEBUG_OPEN_NODE_DEVTOOLS_CHANNEL, DEBUG_OPEN_RECORD_DEBUG_CHANNEL, DEBUG_OPEN_RECORDINGS_DIRECTORY_CHANNEL, DEBUG_RELOAD_MAIN_WINDOW_CHANNEL, DEBUG_SET_ENVIRONMENT_CHANNEL, DEBUG_SET_NODE_NETWORK_INSPECTION_CHANNEL, DEBUG_SET_STAGING_SERVICE_CHANNEL, DEBUG_SET_FEATURE_OVERRIDE_CHANNEL, DEBUG_RESET_FEATURE_OVERRIDES_CHANNEL, DEBUG_SET_TRAFFIC_LANE_CHANNEL, DEBUG_TRIGGER_REQUIRED_UPDATE_CHANNEL };
