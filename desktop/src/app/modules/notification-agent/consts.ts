
/** 打进 `Contents/MacOS` 的通知系统代理可执行文件名，与 build-macos-tools.mjs 一致。 */ const NOTIFICATION_AGENT_EXECUTABLE_NAME = 'today-notification-agent';
/** 代理的清角标模式参数，与 `TodayNotificationAgentProcess/main.swift` 的契约一致。 */ const NOTIFICATION_AGENT_CLEAR_BADGE_FLAG = '--clear-badge';
/**
 * 父进程侧超时。代理内部有 5 秒超时，但只在它跑到 main 之后才生效——
 * dyld 阶段挂住（签名 / 公证问题、损坏的二进制）时子进程永远不退出。
 */ const NOTIFICATION_AGENT_TIMEOUT_MS = 8000;
const NOTIFICATION_DEMO_AUTHORIZE_TIMEOUT_MS = 120000;
const NOTIFICATION_DEMO_SCHEDULE_TIMEOUT_MS = 10000;
/** 256 KiB preset plus a bounded private scheduling envelope. */ const NOTIFICATION_DEMO_MAX_INPUT_BYTES = 264 * 1024;
const NOTIFICATION_AGENT_MAX_OUTPUT_BYTES = 64 * 1024;

;

export { NOTIFICATION_AGENT_EXECUTABLE_NAME, NOTIFICATION_AGENT_CLEAR_BADGE_FLAG, NOTIFICATION_AGENT_TIMEOUT_MS, NOTIFICATION_DEMO_AUTHORIZE_TIMEOUT_MS, NOTIFICATION_DEMO_SCHEDULE_TIMEOUT_MS, NOTIFICATION_DEMO_MAX_INPUT_BYTES, NOTIFICATION_AGENT_MAX_OUTPUT_BYTES };
