import { promises_ } from '../../../preferences/modules/runtime/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_child_process_namespaceObject from 'node:child_process';






const MAX_ROTATIONS = 3;
const MAX_BYTES_PER_FILE = 8 * 1024;
const MAX_RETRY_ERROR_AGE_MS = 60000;
const SHIPIT_FILES = [
    'stdout',
    'stderr'
].flatMap((stream)=>Array.from({
        length: MAX_ROTATIONS + 1
    }, (_, index)=>{
        const name = `ShipIt_${stream}.log`;
        const rotation = MAX_ROTATIONS - index;
        return rotation === 0 ? name : `${name}.${rotation}`;
    }));
const BUNDLE_IDENTIFIER = /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/u;
const SHIPIT_LINE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})\.(\d{3}) ShipIt\[\d+:\d+\] (.+)$/u;
const ERROR_FIELDS = /(?:^|: )(?:Error Domain=([A-Za-z]+) Code=(-?\d+)(?=\s|$)|NSError \{ domain: ([A-Za-z]+), code: (-?\d+)(?=[,\s}]|$))/u;
const ERROR_DOMAINS = [
    'NSCocoaErrorDomain',
    'NSMachErrorDomain',
    'NSOSStatusErrorDomain',
    'NSPOSIXErrorDomain',
    'NSURLErrorDomain',
    'SQRLCodeSignatureErrorDomain',
    'SQRLInstallerErrorDomain',
    'SQRLShipItLauncherErrorDomain',
    'SQRLShipItRequestErrorDomain',
    'SQRLUpdaterErrorDomain',
    'SQRLZipArchiverErrorDomain'
];
const resolveMacShipItDirectory = (executable, home)=>{
    try {
        return macos_shipItDirectory(executable, home);
    } catch  {
        return undefined;
    }
};
const macos_shipItDirectory = (executable, home)=>{
    if (!(0,external_node_path_.isAbsolute)(executable) || !(0,external_node_path_.isAbsolute)(home)) {
        return undefined;
    }
    const binary = (0,external_node_fs_namespaceObject.realpathSync)(executable);
    const macos = (0,external_node_path_.dirname)(binary);
    const contents = (0,external_node_path_.dirname)(macos);
    const plist = (0,external_node_path_.join)(contents, 'Info.plist');
    if ((0,external_node_path_.basename)(macos) !== 'MacOS' || (0,external_node_path_.basename)(contents) !== 'Contents' || !(0,external_node_path_.basename)((0,external_node_path_.dirname)(contents)).endsWith('.app') || !(0,external_node_fs_namespaceObject.lstatSync)(binary).isFile() || !(0,external_node_fs_namespaceObject.lstatSync)(plist).isFile()) {
        return undefined;
    }
    const identifier = (0,external_node_child_process_namespaceObject.execFileSync)('/usr/bin/plutil', [
        '-extract',
        'CFBundleIdentifier',
        'raw',
        '-o',
        '-',
        plist
    ], {
        encoding: 'utf8',
        maxBuffer: 4096,
        stdio: [
            'ignore',
            'pipe',
            'ignore'
        ],
        timeout: 1000
    }).trim();
    if (identifier.length > 255 || !BUNDLE_IDENTIFIER.test(identifier)) {
        return undefined;
    }
    const directory = (0,external_node_path_.join)((0,external_node_fs_namespaceObject.realpathSync)(home), 'Library', 'Caches', `${identifier}.ShipIt`);
    const stats = (0,external_node_fs_namespaceObject.lstatSync)(directory, {
        throwIfNoEntry: false
    });
    if (stats && (!stats.isDirectory() || (0,external_node_fs_namespaceObject.realpathSync)(directory) !== directory)) {
        return undefined;
    }
    return directory;
};
const fileCursor = (stats)=>{
    if (!stats.isFile() || stats.nlink !== 1n || stats.size > BigInt(Number.MAX_SAFE_INTEGER)) {
        return undefined;
    }
    return {
        device: String(stats.dev),
        inode: String(stats.ino),
        offset: Number(stats.size)
    };
};
const snapshotMacShipItLogs = (executable, home)=>{
    try {
        const directory = macos_shipItDirectory(executable, home);
        if (!directory) {
            return undefined;
        }
        return SHIPIT_FILES.flatMap((name)=>{
            const stats = (0,external_node_fs_namespaceObject.lstatSync)((0,external_node_path_.join)(directory, name), {
                bigint: true,
                throwIfNoEntry: false
            });
            const cursor = stats && fileCursor(stats);
            return cursor ? [
                cursor
            ] : [];
        });
    } catch  {
        return undefined;
    }
};
const readLogTime = (match)=>{
    const [year, month, day, hour, minute, second, millisecond] = match.slice(1, 8).map(Number);
    // ShipIt uses NSLog timestamps in local time and does not include a UTC offset.
    const time = new Date(year, month - 1, day, hour, minute, second, millisecond);
    if (time.getFullYear() !== year || time.getMonth() !== month - 1 || time.getDate() !== day || time.getHours() !== hour || time.getMinutes() !== minute || time.getSeconds() !== second) {
        return undefined;
    }
    return time.getTime();
};
const readErrorFields = (message)=>{
    const error = message.match(ERROR_FIELDS);
    const domain = error?.[1] ?? error?.[3];
    const errorDomain = ERROR_DOMAINS.find((allowed)=>allowed === domain);
    const code = Number(error?.[2] ?? error?.[4]);
    return {
        ...errorDomain === undefined ? {} : {
            errorDomain
        },
        ...errorDomain !== undefined && Number.isSafeInteger(code) && code >= -2147483648 && code <= 2147483647 ? {
            errorCode: code
        } : {}
    };
};
const readOutcomeMessage = (message, occurredAt)=>{
    if (message === 'Installation completed successfully') {
        return {
            kind: 'installed',
            occurredAt
        };
    }
    if (message === 'Too many attempts to install, aborting update') {
        return {
            kind: 'install_failed',
            occurredAt,
            terminal: true
        };
    }
    if (message.startsWith('Installation error: ')) {
        return {
            kind: 'install_failed',
            occurredAt,
            ...readErrorFields(message)
        };
    }
    if (message.startsWith('Could not launch application at ')) {
        return {
            kind: 'relaunch_failed',
            occurredAt,
            ...readErrorFields(message)
        };
    }
    return undefined;
};
const readShipItMarker = (message, occurredAt)=>{
    const outcome = readOutcomeMessage(message, occurredAt);
    if (outcome) return outcome;
    if (message === 'Detected this as an install request') return {
        kind: 'install_requested',
        occurredAt
    };
    if (message === 'Beginning installation') return {
        kind: 'installation_started',
        occurredAt
    };
    if (/^Resuming installation attempt \d+$/u.test(message)) return {
        kind: 'installation_resumed',
        occurredAt
    };
    if (/^Aborting update attempt because there are \d+ running instances of the target app$/u.test(message)) return {
        kind: 'running_instances',
        occurredAt
    };
    if (message.startsWith('Installation cancelled: ')) return {
        kind: 'installation_cancelled',
        occurredAt
    };
    if (message === 'Detected this as a launch request') return {
        kind: 'launch_requested',
        occurredAt
    };
    if (message.startsWith('Successfully launched application at ')) return {
        kind: 'relaunch_succeeded',
        occurredAt
    };
    if (message === 'Missing target bundle URL, cannot launch application') return {
        kind: 'missing_target',
        occurredAt
    };
    return undefined;
};
const readTail = async (directory, name)=>{
    const path = (0,external_node_path_.join)(directory, name);
    const file = await (0,promises_.open)(path, external_node_fs_namespaceObject.constants.O_RDONLY | external_node_fs_namespaceObject.constants.O_NOFOLLOW | external_node_fs_namespaceObject.constants.O_NONBLOCK);
    try {
        const before = await file.stat({
            bigint: true
        });
        const cursor = fileCursor(before);
        if (!cursor || (0,external_node_fs_namespaceObject.realpathSync)(path) !== path) return [];
        // Include only complete lines in the final 8 KiB of each known rotation.
        const start = Math.max(0, cursor.offset - MAX_BYTES_PER_FILE);
        const buffer = Buffer.alloc(cursor.offset - start);
        const { bytesRead } = await file.read(buffer, 0, buffer.length, start);
        const after = await file.stat({
            bigint: true
        });
        const current = (0,external_node_fs_namespaceObject.lstatSync)(path, {
            bigint: true
        });
        if (bytesRead !== buffer.length || after.size < before.size || after.nlink !== 1n || current.dev !== before.dev || current.ino !== before.ino || (0,external_node_fs_namespaceObject.realpathSync)(path) !== path) return [];
        const found = [];
        const stream = name.startsWith('ShipIt_stdout.') ? 'stdout' : 'stderr';
        let from = start === 0 ? 0 : buffer.indexOf(0x0a) + 1;
        if (start > 0 && from === 0) return [];
        for(let end = buffer.indexOf(0x0a, from); end >= 0; end = buffer.indexOf(0x0a, from)){
            const match = buffer.toString('utf8', from, end).trimEnd().match(SHIPIT_LINE);
            const time = match && readLogTime(match);
            const observation = time != null && match?.[8] ? readShipItMarker(match[8], time) : undefined;
            if (observation) found.push({
                cursor,
                start: start + from,
                stream,
                observation
            });
            from = end + 1;
        }
        return found;
    } finally{
        await file.close();
    }
};
const readShipItTails = async (executable, home)=>{
    const directory = macos_shipItDirectory(executable, home);
    if (!directory) return [];
    const files = await Promise.allSettled(SHIPIT_FILES.map((name)=>readTail(directory, name)));
    return files.flatMap((file)=>file.status === 'fulfilled' ? file.value : []).sort((left, right)=>left.observation.occurredAt - right.observation.occurredAt);
};
const appendedSince = (line, cursors, allowTruncate)=>{
    const before = cursors.find((cursor)=>cursor.device === line.cursor.device && cursor.inode === line.cursor.inode);
    return !before || line.start >= before.offset || allowTruncate && before.offset > line.cursor.offset;
};
const readMacShipItExcerpts = async (executable, home, windows)=>{
    const excerpts = new Map();
    if (!windows.length) return excerpts;
    try {
        const lines = await readShipItTails(executable, home);
        for (const window of windows){
            const allowed = lines.filter((line)=>line.observation.occurredAt >= window.start && line.observation.occurredAt < window.end && appendedSince(line, window.cursors, false));
            excerpts.set(window.id, allowed.slice(-16).map(({ observation, stream })=>({
                    ...observation,
                    stream
                })));
        }
    } catch  {
    // The attempt journal is still reportable if this bundle's native logs are unavailable.
    }
    return excerpts;
};
const readMacShipItOutcome = async (executable, home, cursors, appliedAt, observedAt)=>{
    if (!Number.isSafeInteger(appliedAt) || !Number.isSafeInteger(observedAt) || appliedAt > observedAt) {
        return undefined;
    }
    try {
        const lines = await readShipItTails(executable, home);
        const observations = lines.filter((line)=>line.observation.occurredAt >= appliedAt && line.observation.occurredAt <= observedAt && appendedSince(line, cursors, true)).map((line)=>line.observation).filter((item)=>item.kind === 'installed' || item.kind === 'install_failed' || item.kind === 'relaunch_failed');
        let retryError;
        let latest;
        for (const observation of observations){
            latest = observation;
            if (observation.kind === 'installed') {
                retryError = undefined;
            } else if (observation.kind === 'install_failed') {
                if (observation.terminal) {
                    // ShipIt can start a new process for every retry, including the abort.
                    if (retryError && observation.occurredAt - retryError.occurredAt <= MAX_RETRY_ERROR_AGE_MS) {
                        latest = {
                            ...retryError,
                            ...observation
                        };
                    }
                    retryError = undefined;
                } else {
                    retryError = observation;
                }
            }
        }
        return latest;
    } catch  {
        return undefined;
    }
};

;

export { MAX_ROTATIONS, MAX_BYTES_PER_FILE, MAX_RETRY_ERROR_AGE_MS, SHIPIT_FILES, BUNDLE_IDENTIFIER, SHIPIT_LINE, ERROR_FIELDS, ERROR_DOMAINS, resolveMacShipItDirectory, macos_shipItDirectory, fileCursor, snapshotMacShipItLogs, readLogTime, readErrorFields, readOutcomeMessage, readShipItMarker, readTail, readShipItTails, appendedSince, readMacShipItExcerpts, readMacShipItOutcome };
