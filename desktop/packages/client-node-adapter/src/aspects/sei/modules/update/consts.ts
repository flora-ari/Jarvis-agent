import * as __wp_7975 from 'node:util';


const UPDATE_DISK_SPACE_PREFLIGHT = Symbol('UpdateDiskSpacePreflight');
const UPDATE_FUNNEL = Symbol('UpdateFunnel');
const UPDATE_LOGS = Symbol('UpdateLogs');
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const UPDATE_STARTUP_DELAY_MS = 30 * 1000;
const UPDATE_CHECK_ERROR_MESSAGE = 'Today could not check for updates. Try again later.';
const UPDATE_DOWNLOAD_ERROR_MESSAGE = 'Today could not download the update. Try again later.';
const UPDATE_CANCELLED_MESSAGE = 'The update download was cancelled.';
const UPDATE_INSTALL_ERROR_MESSAGE = 'Today could not install the update. Try again later.';

// EXTERNAL MODULE: external "node:util"
var external_node_util_ = __wp_7975;
;

export { UPDATE_DISK_SPACE_PREFLIGHT, UPDATE_FUNNEL, UPDATE_LOGS, UPDATE_CHECK_INTERVAL_MS, UPDATE_STARTUP_DELAY_MS, UPDATE_CHECK_ERROR_MESSAGE, UPDATE_DOWNLOAD_ERROR_MESSAGE, UPDATE_CANCELLED_MESSAGE, UPDATE_INSTALL_ERROR_MESSAGE, external_node_util_ };
