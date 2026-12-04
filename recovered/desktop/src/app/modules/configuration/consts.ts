import { base_RuntimeEnvironment } from '../../../../packages/platform-interface/contract/base';
import { DESKTOP_REGION_USER_DATA_BASE_NAMES } from '../../../consts/user-data-public-config';




const BACKEND_LANE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u;
const DESKTOP_BUILD_ENVIRONMENT_METADATA_KEY = 'todayDesktopDefaultEnvironment';
const consts_DESKTOP_APPLICATION_BUILD_METADATA_KEY = 'todayDesktopBuild';
const DEFAULT_INSPECT_PORT = 9222;
const GLOBAL_SHORTCUTS_PORTAL_FEATURES = 'GlobalShortcutsPortal,GlobalShortcutsPortalPreferredTrigger';
const LINUX_DESKTOP_FILE_NAMES = {
    global: {
        [base_RuntimeEnvironment.Development]: 'ai.today.desktop.app.dev.desktop',
        [base_RuntimeEnvironment.Staging]: 'ai.today.desktop.app.staging.desktop',
        [base_RuntimeEnvironment.Production]: 'ai.today.desktop.app.desktop'
    },
    cn: {
        [base_RuntimeEnvironment.Development]: 'ai.today.desktop.app.cn.dev.desktop',
        [base_RuntimeEnvironment.Staging]: 'ai.today.desktop.app.cn.staging.desktop',
        [base_RuntimeEnvironment.Production]: 'ai.today.desktop.app.cn.desktop'
    }
};
const LINUX_DEVELOPMENT_DESKTOP_ID = 'ai.today.desktop.app.local-development';
const LOCAL_WEB_ORIGIN = 'http://localhost:4060';
/**
 * 此处 appId 仅用于 Windows 的 AppUserModelID（win32 门控）。macOS 的
 * bundle id 由构建脚本切到 native App ID（ai.today.macos.app[.canary]），
 * 见 scripts/build-environment.mjs 的 macAppId，与这里的值无关。
 */ const PRODUCT_IDENTITIES = {
    global: {
        [base_RuntimeEnvironment.Development]: {
            appId: 'ai.today.desktop.app.dev',
            productName: 'Today Dev'
        },
        [base_RuntimeEnvironment.Staging]: {
            // Windows Beta and Release occupy the same Today installation.
            appId: 'ai.today.desktop.app',
            productName: 'Today Staging'
        },
        [base_RuntimeEnvironment.Production]: {
            appId: 'ai.today.desktop.app',
            productName: 'Today'
        }
    },
    cn: {
        [base_RuntimeEnvironment.Development]: {
            appId: 'ai.today.desktop.app.cn.dev',
            productName: 'Today Dev'
        },
        [base_RuntimeEnvironment.Staging]: {
            // CN Beta and Release share their own stable installation identity.
            appId: 'ai.today.desktop.app.cn',
            productName: 'Today Staging'
        },
        [base_RuntimeEnvironment.Production]: {
            appId: 'ai.today.desktop.app.cn',
            productName: 'Today'
        }
    }
};
const DESKTOP_MAC_REGION_PRODUCT_NAMES = {
    global: {
        [base_RuntimeEnvironment.Development]: 'Today Canary',
        [base_RuntimeEnvironment.Staging]: 'Today Beta',
        [base_RuntimeEnvironment.Production]: 'Today'
    },
    cn: {
        [base_RuntimeEnvironment.Development]: 'Today CN Canary',
        [base_RuntimeEnvironment.Staging]: 'Today CN Beta',
        [base_RuntimeEnvironment.Production]: 'Today'
    }
};
const DESKTOP_WINDOWS_CHANNEL_PRODUCT_NAMES = {
    [base_RuntimeEnvironment.Development]: 'Today Canary',
    [base_RuntimeEnvironment.Staging]: 'Today',
    [base_RuntimeEnvironment.Production]: 'Today'
};
/**
 * Chromium profile names are deliberately independent from the visible macOS
 * product name. Keep the existing development profile and make beta/release
 * share the release profile so switching channels does not look like data loss.
 *
 * 地区维度不可省略：两地 release 包的 productName 同为 Today，若共用目录，
 * Electron 的单实例锁（锁文件位于 userData 根）会让后启动的包拉不起窗口，
 * 且登录态与 Chromium profile 互相覆盖。国际版取值保持原样，避免既有安装迁移。
 */ const toRuntimeEnvironmentNames = (names)=>({
        [base_RuntimeEnvironment.Development]: names.dev,
        [base_RuntimeEnvironment.Staging]: names.staging,
        [base_RuntimeEnvironment.Production]: names.prod
    });
const DESKTOP_REGION_USER_DATA_NAMES = {
    global: toRuntimeEnvironmentNames(DESKTOP_REGION_USER_DATA_BASE_NAMES.global),
    cn: toRuntimeEnvironmentNames(DESKTOP_REGION_USER_DATA_BASE_NAMES.cn)
};
const DESKTOP_NON_MAC_REGION_USER_DATA_NAMES = {
    global: {
        [base_RuntimeEnvironment.Development]: 'Today Dev',
        [base_RuntimeEnvironment.Staging]: 'Today Staging',
        [base_RuntimeEnvironment.Production]: 'Today'
    },
    cn: {
        [base_RuntimeEnvironment.Development]: 'Today CN Dev',
        [base_RuntimeEnvironment.Staging]: 'Today CN Staging',
        [base_RuntimeEnvironment.Production]: 'Today CN'
    }
};
const DESKTOP_WINDOWS_REGION_USER_DATA_NAMES = {
    global: DESKTOP_NON_MAC_REGION_USER_DATA_NAMES.global,
    cn: DESKTOP_REGION_USER_DATA_NAMES.cn
};

;

export { BACKEND_LANE_PATTERN, DESKTOP_BUILD_ENVIRONMENT_METADATA_KEY, consts_DESKTOP_APPLICATION_BUILD_METADATA_KEY, DEFAULT_INSPECT_PORT, GLOBAL_SHORTCUTS_PORTAL_FEATURES, LINUX_DESKTOP_FILE_NAMES, LINUX_DEVELOPMENT_DESKTOP_ID, LOCAL_WEB_ORIGIN, PRODUCT_IDENTITIES, DESKTOP_MAC_REGION_PRODUCT_NAMES, DESKTOP_WINDOWS_CHANNEL_PRODUCT_NAMES, toRuntimeEnvironmentNames, DESKTOP_REGION_USER_DATA_NAMES, DESKTOP_NON_MAC_REGION_USER_DATA_NAMES, DESKTOP_WINDOWS_REGION_USER_DATA_NAMES };
