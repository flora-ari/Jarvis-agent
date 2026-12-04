
/**
 * Desktop 发布身份中需要跨 app / package 共享的公共常量：发布地区与产品 URL scheme。
 *
 * 本文件不得引入任何 node 依赖，也不得经 index.ts 转出：它会进入 apps/web 的客户端 bundle，
 * 并被 apps/desktop-client 的 .mjs 构建脚本在纯 Node 下直接 import（依赖 Node 24 type stripping），
 * 因此只能使用可擦除的 TypeScript 语法——禁止 enum / namespace / 参数属性。
 */ /** Desktop 安装身份支持的发布地区；各平台必须使用相同的地区维度。 */ const DESKTOP_RELEASE_REGIONS = [
    'global',
    'cn'
];
const DEFAULT_DESKTOP_RELEASE_REGION = 'global';
const isDesktopReleaseRegion = (value)=>DESKTOP_RELEASE_REGIONS.includes(value);
/** 打包时写入 package.json 元数据，运行时据此判定自身地区。 */ const DESKTOP_RELEASE_REGION_METADATA_KEY = 'todayDesktopReleaseRegion';
const DESKTOP_BUILD_ENVIRONMENTS = [
    'dev',
    'staging',
    'prod'
];
/**
 * 产品 URL scheme 的唯一真相源：Info.plist 注册、运行时协议注册、内嵌 Web runtime
 * 生成深链、Web 侧回调与链接白名单全部由此派生。地区和渠道共同决定 scheme，保证浏览器引用唤起对应安装。旧渠道 scheme 的
 * OAuth 回调仍由 Desktop 的兼容读取处理。
 */ const DESKTOP_DEEP_LINK_BUILD_SCHEMES = {
    global: {
        dev: 'today-canary',
        staging: 'today',
        prod: 'today'
    },
    cn: {
        dev: 'today-cn-canary',
        staging: 'today-cn',
        prod: 'today-cn'
    }
};
const DESKTOP_DEEP_LINK_SCHEMES = [
    ...new Set(DESKTOP_RELEASE_REGIONS.flatMap((region)=>DESKTOP_BUILD_ENVIRONMENTS.map((environment)=>DESKTOP_DEEP_LINK_BUILD_SCHEMES[region][environment])))
];
const isDesktopDeepLinkScheme = (value)=>DESKTOP_DEEP_LINK_SCHEMES.includes(value);
/** `URL.protocol` 形式（带冒号），供 Web 侧直接比对。 */ const DESKTOP_DEEP_LINK_PROTOCOLS = new Set(DESKTOP_DEEP_LINK_SCHEMES.map((scheme)=>`${scheme}:`));

;

export { DESKTOP_RELEASE_REGIONS, DEFAULT_DESKTOP_RELEASE_REGION, isDesktopReleaseRegion, DESKTOP_RELEASE_REGION_METADATA_KEY, DESKTOP_BUILD_ENVIRONMENTS, DESKTOP_DEEP_LINK_BUILD_SCHEMES, DESKTOP_DEEP_LINK_SCHEMES, isDesktopDeepLinkScheme, DESKTOP_DEEP_LINK_PROTOCOLS };
