import { initializeDesktopNodeNetwork } from '../../../utils/node-network/index';
import { DesktopWebRuntimeHost } from './modules/runtime-host/index';




initializeDesktopNodeNetwork(process.env);
const runtime_host_parentPort = process.parentPort;
if (runtime_host_parentPort) {
    DesktopWebRuntimeHost.create(runtime_host_parentPort).start();
}


export { runtime_host_parentPort };
