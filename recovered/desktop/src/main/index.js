import 'reflect-metadata';
import { app, ipcMain } from 'electron';
import { DesktopMainApp, DesktopStartupRecovery } from '../app/index';
import { PACKAGED_BACKEND_LANE, PACKAGED_POSTHOG_HOST, PACKAGED_POSTHOG_SHADOW_HOST, PACKAGED_SENTRY_DSN, POSTHOG_TOKEN_DEV, POSTHOG_TOKEN_PROD, POSTHOG_SHADOW_TOKEN_DEV, POSTHOG_SHADOW_TOKEN_PROD, } from '../consts/build';
import { DESKTOP_PROTOCOL_RESTORE_ARGUMENT } from '../consts/deep-link-public-config.mjs';
import { DesktopAppCrashMonitor } from './app-crash-monitor';
import { completeEarlyLaunch } from './early-launch';
const main = async () => {
    const crashMonitor = new DesktopAppCrashMonitor(app);
    const launchAttemptId = completeEarlyLaunch();
    const recovery = new DesktopStartupRecovery(crashMonitor);
    try {
        const desktopApp = await DesktopMainApp.create({
            application: app,
            crashMonitor,
            launchAttemptId,
            ipc: ipcMain,
            lane: PACKAGED_BACKEND_LANE,
            logs: {
                postHogHost: PACKAGED_POSTHOG_HOST,
                postHogTokenDev: POSTHOG_TOKEN_DEV,
                postHogTokenProd: POSTHOG_TOKEN_PROD,
                postHogShadowHost: PACKAGED_POSTHOG_SHADOW_HOST,
                postHogShadowTokenDev: POSTHOG_SHADOW_TOKEN_DEV,
                postHogShadowTokenProd: POSTHOG_SHADOW_TOKEN_PROD,
                sentryDsn: PACKAGED_SENTRY_DSN,
            },
            recovery,
        });
        if (!desktopApp) {
            return;
        }
        await desktopApp.launch();
    }
    catch (error) {
        crashMonitor.markStartupFailed('main_startup_failed');
        if (process.argv.includes(DESKTOP_PROTOCOL_RESTORE_ARGUMENT)) {
            console.error('[desktop] protocol restoration failed; recovery is pending');
            crashMonitor.markHandledExit();
            app.exit(1);
            return;
        }
        console.error('[desktop] startup failed');
        await recovery.show(error);
    }
};
main();

// --- restored side-effect imports ---
import '../app/modules/base/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/about/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/check-for-updates/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/hide/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/hide-others/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/quit/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/services/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/settings/index';
import '../app/modules/shell/modules/menu/modules/template/modules/application/modules/unhide/index';
import '../app/modules/shell/modules/menu/modules/template/modules/base/index';
import '../app/modules/shell/modules/menu/modules/template/modules/debug/index';
import '../app/modules/shell/modules/menu/modules/template/modules/edit/index';
import '../app/modules/shell/modules/menu/modules/template/modules/edit/modules/copy/index';
import '../app/modules/shell/modules/menu/modules/template/modules/edit/modules/cut/index';
import '../app/modules/shell/modules/menu/modules/template/modules/edit/modules/paste/index';
import '../app/modules/shell/modules/menu/modules/template/modules/edit/modules/redo/index';
import '../app/modules/shell/modules/menu/modules/template/modules/edit/modules/select-all/index';
import '../app/modules/shell/modules/menu/modules/template/modules/edit/modules/undo/index';
import '../app/modules/shell/modules/menu/modules/template/modules/file/index';
import '../app/modules/shell/modules/menu/modules/template/modules/file/modules/close/index';
import '../app/modules/shell/modules/menu/modules/template/modules/file/modules/new-window/index';
import '../app/modules/shell/modules/menu/modules/template/modules/view/index';
import '../app/modules/shell/modules/menu/modules/template/modules/view/modules/force-reload/index';
import '../app/modules/shell/modules/menu/modules/template/modules/view/modules/reload/index';
import '../app/modules/shell/modules/menu/modules/template/modules/view/modules/reset-zoom/index';
import '../app/modules/shell/modules/menu/modules/template/modules/view/modules/toggle-fullscreen/index';
import '../app/modules/shell/modules/menu/modules/template/modules/view/modules/zoom-in/index';
import '../app/modules/shell/modules/menu/modules/template/modules/view/modules/zoom-out/index';
import '../app/modules/shell/modules/menu/modules/template/modules/window/index';
import '../app/modules/shell/modules/menu/modules/template/modules/window/modules/exit-fullscreen/index';
import '../app/network-bootstrap';
import '../consts/api';
import '../modules/error-page/index';
import '../utils/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/features/modules/base/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/features/modules/recording/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/features/modules/show-side-panel/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/console/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/posthog/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/base/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/meeting-detection/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/open-at-login/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/prevent-sleep/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/shortcuts/modules/base/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/shortcuts/modules/chat-history-search/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/shortcuts/modules/open-settings/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/shortcuts/modules/quick-chat/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/shortcuts/modules/toggle-sidebar/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/shortcuts/modules/toggle-speech-broadcast/index';
import '../../packages/client-node-adapter/src/aspects/sei/modules/shortcuts/modules/toggle-voice-input/index';
import '../../packages/client-node-adapter/src/index';
import '../../packages/platform-interface/generated/bridge/node-adapter-peer/index';
import '../../packages/platform-interface/generated/bridge/node-adapter-peer/services/index';
import '../../packages/platform-interface/generated/bridge/utils/index';
import '../../packages/platform-interface/generated/bridge/web-peer/index';
import '../../packages/platform-interface/generated/bridge/web-peer/services/index';
import '../../packages/platform-interface/generated/bridge/web-peer/utils/index';
import '../../packages/realtime-contract/src/chat/index';
import '../../packages/realtime-contract/src/chat/threads';
import '../../packages/realtime-contract/src/chat/voice';
import '../../packages/realtime-contract/src/socket/index';
