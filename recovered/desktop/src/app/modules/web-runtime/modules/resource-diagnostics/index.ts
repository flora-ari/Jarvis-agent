import { projectDesktopWebRuntimeStartupError } from '../startup-error/utils';
import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { parseDesktopWebRuntimeStartupError } from '../startup-error/utils';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_util_ from 'node:util';






const HASH_BYTE_LIMIT = 1048576;
const MAX_RESOURCE_BYTES = 1073741824;
const reportDesktopWebRuntimeResource = (report, evidence)=>{
    try {
        report?.(Object.freeze(evidence));
    } catch  {
    // Resource diagnostics cannot change a successful read or replace its original exception.
    }
};
const desktopWebRuntimeResourceErrorCode = (error)=>{
    const code = projectDesktopWebRuntimeStartupError(error).code;
    return code ? {
        errorCode: code
    } : {};
};
const resourceBytes = (bytes)=>({
        byteLength: Math.min(MAX_RESOURCE_BYTES, bytes.length),
        sha256: (0,external_node_crypto_.createHash)('sha256').update(bytes.subarray(0, HASH_BYTE_LIMIT)).digest('hex'),
        hashScope: bytes.length <= HASH_BYTE_LIMIT ? 'complete' : 'prefix_1mib',
        utf8Bom: bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf
    });
const parseError = (error)=>{
    const message = error && typeof error === 'object' && !external_node_util_.types.isProxy(error) ? Object.getOwnPropertyDescriptor(error, 'message')?.value : undefined;
    const text = typeof message === 'string' ? message.slice(0, 4096) : '';
    const position = /\bposition (\d{1,9})\b/u.exec(text);
    const syntaxError = projectDesktopWebRuntimeStartupError(error).name === 'SyntaxError';
    return {
        parseCategory: syntaxError ? /Unexpected end of JSON input/u.test(text) ? 'unexpected_end' : 'syntax_error' : 'other_error',
        ...position ? {
            parsePosition: Math.min(MAX_RESOURCE_BYTES, Number(position[1]))
        } : {}
    };
};
/** Hash only original bytes, distinguish a bounded prefix, and never copy file text into evidence. */ const readDesktopWebRuntimeJson = async (path, role, report)=>{
    reportDesktopWebRuntimeResource(report, {
        role,
        operation: 'read',
        outcome: 'started'
    });
    let bytes;
    try {
        const content = await (0,promises_.readFile)(path);
        if (typeof content === 'string') {
            bytes = Buffer.from(content, 'utf8');
        } else if (Buffer.isBuffer(content) && !external_node_util_.types.isProxy(content)) {
            bytes = content;
        } else {
            throw new TypeError('Packaged JSON resources must contain bytes.');
        }
    } catch (error) {
        reportDesktopWebRuntimeResource(report, {
            role,
            operation: 'read',
            outcome: 'failed',
            ...desktopWebRuntimeResourceErrorCode(error)
        });
        throw error;
    }
    let detail = {};
    try {
        detail = resourceBytes(bytes);
    } catch  {
    // A hashing failure must not turn otherwise valid JSON into a startup failure.
    }
    reportDesktopWebRuntimeResource(report, {
        role,
        operation: 'json_parse',
        outcome: 'started',
        ...detail
    });
    try {
        const value = JSON.parse(bytes.toString('utf8'));
        reportDesktopWebRuntimeResource(report, {
            role,
            operation: 'json_parse',
            outcome: 'completed',
            ...detail
        });
        return value;
    } catch (error) {
        reportDesktopWebRuntimeResource(report, {
            role,
            operation: 'json_parse',
            outcome: 'failed',
            ...detail,
            ...parseError(error)
        });
        throw error;
    }
};
const parseDesktopWebRuntimeResourceDiagnostic = (value)=>{
    try {
        if (!value || typeof value !== 'object' || Array.isArray(value) || external_node_util_.types.isProxy(value)) {
            return undefined;
        }
        const fields = Object.getOwnPropertyDescriptors(value);
        const allowed = [
            'role',
            'operation',
            'outcome',
            'errorCode',
            'byteLength',
            'sha256',
            'hashScope',
            'utf8Bom',
            'parseCategory',
            'parsePosition',
            'mismatch'
        ];
        if (Object.entries(fields).some(([key, descriptor])=>!allowed.includes(key) || !('value' in descriptor))) {
            return undefined;
        }
        const data = Object.fromEntries(Object.entries(fields).map(([key, descriptor])=>[
                key,
                descriptor.value
            ]));
        const matches = (field, choices, optional = true)=>optional && data[field] === undefined || typeof data[field] === 'string' && choices.includes(data[field]);
        const bounded = (value)=>value === undefined || typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_RESOURCE_BYTES;
        if (!matches('role', [
            'manifest',
            'runtime_server',
            'runtime_host',
            'required_server_files'
        ], false) || !matches('operation', [
            'stat',
            'read',
            'json_parse',
            'validate'
        ], false) || !matches('outcome', [
            'started',
            'completed',
            'failed'
        ], false) || !matches('hashScope', [
            'complete',
            'prefix_1mib'
        ]) || !matches('parseCategory', [
            'unexpected_end',
            'syntax_error',
            'other_error'
        ]) || !matches('mismatch', [
            'root_shape',
            'schema_version',
            'default_environment',
            'runtime_missing',
            'runtime_environment',
            'archive_name',
            'deep_link_scheme',
            'build_id',
            'next_config',
            'not_file'
        ]) || !bounded(data.byteLength) || !bounded(data.parsePosition) || data.sha256 !== undefined && (typeof data.sha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(data.sha256)) || data.utf8Bom !== undefined && typeof data.utf8Bom !== 'boolean' || data.errorCode !== undefined && parseDesktopWebRuntimeStartupError({
            code: data.errorCode
        })?.code !== data.errorCode) {
            return undefined;
        }
        return data;
    } catch  {
        return undefined;
    }
};

;

export { HASH_BYTE_LIMIT, MAX_RESOURCE_BYTES, reportDesktopWebRuntimeResource, desktopWebRuntimeResourceErrorCode, resourceBytes, parseError, readDesktopWebRuntimeJson, parseDesktopWebRuntimeResourceDiagnostic };
