import { LINUX_DEV_INSTANCE_ARGUMENT } from '../../../consts/linux-dev';
import { deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT } from '../../../consts/deep-link';
import { DESKTOP_OAUTH_CALLBACK_SCHEME } from '../../../consts/deep-link';




const escapeDesktopEntryValue = (value)=>{
    return value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t');
};
const quoteExecArgument = (value)=>{
    const escaped = value.replace(/(["`$\\])/gu, '\\$1').replaceAll('%', '%%');
    return `"${escaped}"`;
};
const resolveLaunchArguments = (options)=>{
    const arguments_ = [];
    if (options.isDevelopment) {
        arguments_.push('--development');
        if (options.localProfileId) {
            arguments_.push(`--local-profile-id=${options.localProfileId}`);
        }
        if (options.localWebOrigin) {
            arguments_.push(`--local-web-origin=${options.localWebOrigin}`);
        }
    }
    if (options.environmentOverride) {
        arguments_.push(`--environment=${options.environmentOverride}`);
    }
    return arguments_;
};
const createDesktopEntry = (options)=>{
    const arguments_ = [
        options.appImagePath,
        ...resolveLaunchArguments(options.launchOptions)
    ];
    if (options.launchOptions.isDevelopment) {
        arguments_.push(`${LINUX_DEV_INSTANCE_ARGUMENT}=${options.appImagePath}`);
    }
    if (options.sandboxDisabled) {
        arguments_.push('--no-sandbox');
    }
    if (options.passwordStore !== undefined) {
        arguments_.push(`--password-store=${options.passwordStore}`);
    }
    if (options.protocolCallback) {
        arguments_.push(deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT);
    }
    // Desktop values are unescaped before Exec quoting and literal-percent expansion.
    // Older xdg-mime treats a quoted executable as missing. Keep a fixed, unquoted
    // launcher while preserving the AppImage path and arguments as quoted values.
    const command = `/usr/bin/env ${arguments_.map(quoteExecArgument).join(' ')} %U`;
    const entry = [
        '[Desktop Entry]',
        'Type=Application',
        `Name=${escapeDesktopEntryValue(options.appName)}`,
        `Exec=${escapeDesktopEntryValue(command)}`,
        `Icon=${escapeDesktopEntryValue(options.iconPath)}`,
        `StartupWMClass=${options.appId}`,
        'Terminal=false',
        'Categories=Utility;'
    ];
    if (!options.launchOptions.isDevelopment || options.protocolCallback) {
        entry.push(`MimeType=x-scheme-handler/${options.scheme};x-scheme-handler/${DESKTOP_OAUTH_CALLBACK_SCHEME};`);
    }
    if (options.protocolCallback) {
        entry.push('NoDisplay=true');
    }
    return [
        ...entry,
        ''
    ].join('\n');
};

;

export { escapeDesktopEntryValue, quoteExecArgument, resolveLaunchArguments, createDesktopEntry };
