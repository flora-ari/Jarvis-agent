import { MEMORY_METRIC_NAMES } from './consts';



const MAX_ROUTE_LENGTH = 64;
const MAX_EVENT_ID_LENGTH = 96;
const PATH_COLLAPSE_PREFIXES = new Set([
    'admin',
    'artifacts',
    'file-preview',
    'files',
    'markdown'
]);
const ID_COLLAPSE_PREFIXES = new Set([
    'accept-invitation',
    'feed',
    'ongoing',
    'routines'
]);
/**
 * Neutralizes substrings matched by Sentry Relay's default PII/password scrubber
 * (relay-pii/src/regexes.rs) so `payload.top_events_10m` is not replaced wholesale
 * with `[Filtered]`. Order goes from most specific to most general.
 */ const MEMORY_EVENT_ID_REPLACEMENTS = [
    [
        /oauth/giu,
        'oidc'
    ],
    [
        /authorization/giu,
        'perm_grant'
    ],
    [
        /authentication/giu,
        'verification'
    ],
    [
        /authenticated/giu,
        'verified'
    ],
    [
        /authenticate/giu,
        'verify'
    ],
    [
        /auth/giu,
        'sign'
    ],
    [
        /password|passwd|passphrase/giu,
        'pw'
    ],
    [
        /mysql_pwd/giu,
        'db_pw'
    ],
    [
        /secret/giu,
        'scrt'
    ],
    [
        /credentials?/giu,
        'crdt'
    ],
    [
        /api[-_]?key/giu,
        'api_k'
    ],
    [
        /private[-_]?key/giu,
        'priv_k'
    ],
    [
        /access[-_]?key/giu,
        'acc_k'
    ],
    [
        /session[-_]?key/giu,
        'sess_k'
    ],
    [
        /token/giu,
        'tkn'
    ],
    [
        /bearer/giu,
        'brer'
    ],
    [
        /cookie/giu,
        'ckie'
    ],
    [
        /jwt/giu,
        'j_w_t'
    ],
    [
        /^otp$/iu,
        'one_time_code'
    ],
    [
        /^two[-_]factor$/iu,
        'mfa'
    ]
];
const LOCAL_PAGE_SURFACE_MAP = {
    'child-window-loading-page': 'child-loading-overlay',
    'loading-page': 'loading-overlay',
    'desktop-update': 'update-window',
    'error-page': 'error-page',
    'recording-capsule': 'recording-capsule',
    'meeting-reminder': 'meeting-reminder',
    'meeting-reminder-menu': 'meeting-reminder',
    'log-upload': 'log-upload-window',
    'tool-permissions': 'tool-permissions-window',
    debug: 'debug-window',
    'capture-debug': 'debug-window',
    'record-debug': 'debug-window',
    'deep-link-debug': 'debug-window'
};
const WEB_COUNTER_NUMERIC_KEYS = [
    'process_id',
    'web_contents_id',
    'sampled_at',
    'hidden_duration_ms',
    'dom_node_count',
    'video_element_count',
    'playing_video_count',
    'canvas_element_count',
    'iframe_element_count',
    'img_element_count',
    'preloaded_avatar_video_count',
    'canonical_runtime_count',
    'canonical_conversation_count',
    'canonical_resident_message_count',
    'canonical_resident_segment_count',
    'canonical_outbound_count',
    'canonical_presentation_count',
    'canonical_mounted_message_count',
    'canonical_message_window_count',
    'query_cache_entries',
    'pending_query_count',
    'fetching_query_count'
];
const WEB_COUNTER_STRING_KEYS = [
    'renderer_session_id',
    'surface',
    'document_visibility',
    'route_template'
];
const sanitizeMemoryRouteSegment = (segment)=>{
    if (/^\d{4}-\d{2}(?:-\d{2})?$/u.test(segment)) {
        return ':date';
    }
    if (/^[0-9]+$/u.test(segment) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(segment) || /^[0-9a-f]{16,}$/iu.test(segment) || /^(?:conv|msg|task|thread|user|agt|sess|run|vc|rec|call|doc|file|mem|note|art|share|inv|batch)[_-][A-Za-z0-9_-]{4,}$/iu.test(segment) || segment.length > 32) {
        return ':id';
    }
    return /^[A-Za-z0-9._-]+$/u.test(segment) ? segment : ':id';
};
const sanitizeMemoryEventId = (id)=>{
    let sanitized = id.trim();
    for (const [pattern, replacement] of MEMORY_EVENT_ID_REPLACEMENTS){
        sanitized = sanitized.replace(pattern, replacement);
    }
    return sanitized.length > MAX_EVENT_ID_LENGTH ? sanitized.slice(0, MAX_EVENT_ID_LENGTH) : sanitized;
};
const sanitizeMemoryRoute = (rawUrl)=>{
    if (!rawUrl) {
        return undefined;
    }
    let pathname;
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return undefined;
        }
        pathname = parsed.pathname;
    } catch  {
        if (!rawUrl.startsWith('/')) {
            return undefined;
        }
        pathname = rawUrl.split(/[?#]/u)[0] ?? '/';
    }
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length === 0) {
        return '/';
    }
    const [first, second] = segments;
    let route;
    if (first === 'memories') {
        if (segments.length === 1) {
            route = '/memories';
        } else if (second === 'audio-notes' || second === 'phone-calls') {
            route = segments.length === 2 ? `/memories/${second}` : `/memories/${second}/:id`;
        } else {
            route = '/memories/:path';
        }
    } else if (first === 'diary') {
        route = segments.length === 1 ? '/diary' : '/diary/:date';
    } else if (first === 'share') {
        if (segments.length === 1) {
            route = '/share';
        } else if (second === 'm') {
            route = segments.length === 2 ? '/share/m' : '/share/m/:id';
        } else {
            route = '/share/:id';
        }
    } else if (first === 'tasks') {
        if (segments.length === 1) {
            route = '/tasks';
        } else if (second === 'new') {
            route = '/tasks/new';
        } else if (second === 'routines') {
            route = segments.length === 2 ? '/tasks/routines' : '/tasks/routines/:id';
        } else {
            route = '/tasks/:id';
        }
    } else if (first === 'health' && second === 'notes' && segments.length >= 3) {
        route = '/health/notes/:id';
    } else if (first && PATH_COLLAPSE_PREFIXES.has(first)) {
        route = segments.length === 1 ? `/${first}` : `/${first}/:path`;
    } else if (first && ID_COLLAPSE_PREFIXES.has(first)) {
        route = segments.length === 1 ? `/${first}` : `/${first}/:id`;
    } else {
        route = `/${segments.map(sanitizeMemoryRouteSegment).join('/')}`;
    }
    return route.length > MAX_ROUTE_LENGTH ? route.slice(0, MAX_ROUTE_LENGTH) : route;
};
const classifyUnresolvedMemorySurface = (params)=>{
    const { type, rawUrl, trustedOriginUrl } = params;
    if (type === 'devtools') {
        return {
            surface: 'devtools'
        };
    }
    if (type === 'webview') {
        return {
            surface: 'webview'
        };
    }
    if (type === 'backgroundPage') {
        return {
            surface: 'background-page'
        };
    }
    if (!rawUrl) {
        return {
            surface: 'auxiliary-window'
        };
    }
    let parsed;
    try {
        parsed = new URL(rawUrl);
    } catch  {
        return {
            surface: 'auxiliary-window'
        };
    }
    if (parsed.protocol === 'devtools:') {
        return {
            surface: 'devtools'
        };
    }
    if (parsed.protocol === 'file:') {
        const segments = parsed.pathname.toLowerCase().split('/').filter(Boolean);
        const pagesIndex = segments.lastIndexOf('pages');
        const pageDir = pagesIndex >= 0 ? segments[pagesIndex + 1] : undefined;
        const mapped = pageDir ? LOCAL_PAGE_SURFACE_MAP[pageDir] : undefined;
        return {
            surface: mapped ?? 'local-overlay'
        };
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        const originClass = classifyFrameOrigin(parsed.origin, trustedOriginUrl);
        const route = sanitizeMemoryRoute(rawUrl);
        if (originClass === 'same_origin' || originClass === 'localhost') {
            const safeRoute = route && !/auth|token|secret|password/iu.test(route) ? route : undefined;
            if (route === '/artifact-preview') {
                return {
                    surface: 'artifact-window',
                    ...safeRoute ? {
                        route: safeRoute
                    } : {}
                };
            }
            if (route === '/file-preview' || route === '/file-preview/:path' || route === '/markdown' || route === '/markdown/:path') {
                return {
                    surface: 'preview-window',
                    ...safeRoute ? {
                        route: safeRoute
                    } : {}
                };
            }
            if (route === '/pay-package') {
                return {
                    surface: 'paywall-window',
                    ...safeRoute ? {
                        route: safeRoute
                    } : {}
                };
            }
            if (route?.startsWith('/oauth') || route?.startsWith('/login')) {
                return {
                    surface: 'signin-popup',
                    ...safeRoute ? {
                        route: safeRoute
                    } : {}
                };
            }
            return {
                surface: 'auxiliary-window',
                ...safeRoute ? {
                    route: safeRoute
                } : {}
            };
        }
        return {
            surface: 'popup-window',
            origin_class: originClass
        };
    }
    return {
        surface: 'auxiliary-window'
    };
};
const classifyFrameOrigin = (frameOrigin, parentUrl)=>{
    if (!frameOrigin || frameOrigin === 'null') {
        return 'opaque';
    }
    let parsedFrame;
    try {
        parsedFrame = new URL(frameOrigin);
    } catch  {
        return 'opaque';
    }
    if (parentUrl) {
        try {
            const parsedParent = new URL(parentUrl);
            if (parsedFrame.origin === parsedParent.origin) {
                return 'same_origin';
            }
        } catch  {
        // Fall through to hostname classification.
        }
    }
    const host = parsedFrame.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost')) {
        return 'localhost';
    }
    return 'third_party';
};
const extractWebCounterSnapshot = (payload, observedAt)=>{
    if (!payload) {
        return undefined;
    }
    const data = {};
    for (const key of WEB_COUNTER_NUMERIC_KEYS){
        const value = memoryInteger(payload[key]);
        if (value !== undefined) {
            data[key] = value;
        }
    }
    for (const key of WEB_COUNTER_STRING_KEYS){
        const value = payload[key];
        if (typeof value === 'string' && value.length > 0 && value.length <= MAX_ROUTE_LENGTH) {
            data[key] = key === 'route_template' ? sanitizeMemoryRoute(value) ?? '/' : value;
        }
    }
    if (Object.keys(data).length === 0) {
        return undefined;
    }
    const webContentsId = memoryInteger(data.web_contents_id);
    const sessionId = typeof data.renderer_session_id === 'string' ? data.renderer_session_id : undefined;
    const key = webContentsId !== undefined ? `wc:${webContentsId}` : sessionId !== undefined ? `session:${sessionId}` : undefined;
    if (!key) {
        return undefined;
    }
    return {
        key,
        observedAt,
        data
    };
};
const memoryInteger = (value)=>{
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
};
const memoryKiBToBytes = (value)=>{
    const number = memoryInteger(value);
    return number === undefined ? undefined : memoryInteger(number * 1024);
};
const memoryTimestamp = (value)=>{
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER ? value : undefined;
};
const memoryProcessRole = (metric, runtimeServiceName)=>{
    if (metric.pid === process.pid) {
        return 'main';
    }
    if (runtimeServiceName && (metric.serviceName === runtimeServiceName || metric.name === runtimeServiceName)) {
        return 'web_runtime';
    }
    switch(metric.type){
        case 'Browser':
            return 'main';
        case 'Tab':
            return 'renderer';
        case 'GPU':
            return 'gpu';
        case 'Utility':
            return 'utility';
        default:
            return 'other';
    }
};
/** Project only fixed numeric fields; Desktop ports never carry arbitrary log payloads. */ const memoryObservationPayload = (observation)=>{
    const payload = {
        role: observation.role,
        source: observation.source,
        status: observation.status,
        sampled_at: observation.sampledAt
    };
    for (const [source, target] of [
        [
            'pid',
            'pid'
        ],
        [
            'creationTime',
            'creation_time'
        ],
        [
            'webContentsId',
            'web_contents_id'
        ]
    ]){
        const value = source === 'creationTime' ? memoryTimestamp(observation[source]) : memoryInteger(observation[source]);
        if (value !== undefined) {
            payload[target] = value;
        }
    }
    if (observation.status !== 'ok') {
        return payload;
    }
    for (const [source, target] of Object.entries(MEMORY_METRIC_NAMES)){
        const value = memoryInteger(observation.metrics?.[source]);
        if (value !== undefined) {
            payload[target] = value;
        }
    }
    return payload;
};
const memoryAggregatePayload = (aggregate)=>{
    const duration = aggregate.lastAt - aggregate.firstAt;
    return {
        pid: aggregate.pid,
        creation_time: aggregate.creationTime,
        role: aggregate.role,
        metric: aggregate.metric,
        first_at: aggregate.firstAt,
        last_at: aggregate.lastAt,
        sample_count: aggregate.count,
        first_bytes: aggregate.first,
        last_bytes: aggregate.last,
        min_bytes: aggregate.min,
        max_bytes: aggregate.max,
        growth_bytes: aggregate.last - aggregate.first,
        ...duration > 0 ? {
            growth_bytes_per_hour: Math.round((aggregate.last - aggregate.first) * 3600000 / duration)
        } : {}
    };
};
const boundedMemoryRecords = (records)=>{
    const kept = [];
    let bytes = 2;
    for (const record of records){
        const length = Buffer.byteLength(JSON.stringify(record)) + (kept.length > 0 ? 1 : 0);
        if (bytes + length > (/* inlined export .MEMORY_REMOTE_ATTRIBUTE_MAX_BYTES */8192)) {
            break;
        }
        kept.push(record);
        bytes += length;
    }
    return {
        records: kept,
        omitted: records.length - kept.length
    };
};

;

export { MAX_ROUTE_LENGTH, MAX_EVENT_ID_LENGTH, PATH_COLLAPSE_PREFIXES, ID_COLLAPSE_PREFIXES, MEMORY_EVENT_ID_REPLACEMENTS, LOCAL_PAGE_SURFACE_MAP, WEB_COUNTER_NUMERIC_KEYS, WEB_COUNTER_STRING_KEYS, sanitizeMemoryRouteSegment, sanitizeMemoryEventId, sanitizeMemoryRoute, classifyUnresolvedMemorySurface, classifyFrameOrigin, extractWebCounterSnapshot, memoryInteger, memoryKiBToBytes, memoryTimestamp, memoryProcessRole, memoryObservationPayload, memoryAggregatePayload, boundedMemoryRecords };
