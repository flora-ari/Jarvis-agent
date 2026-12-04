import { BROWSER_COMMANDS } from './consts';
import { BROWSER_READONLY_COMMANDS } from './consts';



const readBrowserRecord = (value)=>{
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    return value;
};
/** The stream server enforces ticket expiry when the response Date is unavailable. */ const parseBrowserTicket = (value, baseUrl, target, serverDate)=>{
    const envelope = readBrowserRecord(value);
    const data = readBrowserRecord(envelope?.data);
    const expiresAt = typeof data?.expiresAt === 'string' ? Date.parse(data.expiresAt) : Number.NaN;
    const serverNow = Date.parse(serverDate ?? '');
    if (envelope?.success !== true || envelope.code !== 'common.ok' || !data || typeof data.wsUrl !== 'string' || typeof data.ticket !== 'string' || !/^[A-Za-z0-9_.-]{1,4000}$/.test(data.ticket) || !Number.isFinite(expiresAt) || Number.isFinite(serverNow) && expiresAt <= serverNow) {
        throw new Error('Invalid browser ticket');
    }
    const base = new URL(baseUrl);
    const address = new URL(data.wsUrl, base);
    if (address.protocol === 'https:') {
        address.protocol = 'wss:';
    } else if (address.protocol === 'http:') {
        address.protocol = 'ws:';
    }
    const secure = base.protocol === 'https:';
    if (!secure && ![
        'localhost',
        '127.0.0.1',
        '[::1]'
    ].includes(base.hostname) || address.protocol !== (secure ? 'wss:' : 'ws:') || address.host !== base.host || address.pathname !== `/v1/browser/${target}/stream` || address.search || address.hash || address.username || address.password) {
        throw new Error('Invalid browser endpoint');
    }
    return {
        address: address.href,
        ticket: data.ticket
    };
};
const isBrowserCommandAllowed = (message, mode)=>{
    if (message.length > (/* inlined export .BROWSER_COMMAND_MAX_BYTES */65536)) {
        return false;
    }
    try {
        const value = readBrowserRecord(JSON.parse(message));
        if (!value || typeof value.type !== 'string' || !BROWSER_COMMANDS.has(value.type)) {
            return false;
        }
        if (mode === 'view' && !BROWSER_READONLY_COMMANDS.has(value.type)) {
            return false;
        }
        return true;
    } catch  {
        return false;
    }
};
const publicBrowserErrorCode = (value)=>{
    const envelope = readBrowserRecord(value);
    if (envelope?.success === false && envelope.data === null && typeof envelope.code === 'string' && /^browser\.[a-z_]{1,64}$/.test(envelope.code)) {
        return envelope.code;
    }
    return undefined;
};

;

export { readBrowserRecord, parseBrowserTicket, isBrowserCommandAllowed, publicBrowserErrorCode };
