import * as external_node_util_ from 'node:util';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_crypto_ from 'node:crypto';
import * as external_electron_ from 'electron';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';








const MAX_ICON_BYTES = 1048576;
const MAX_HASH_BYTES = 65536;
const SAFE_ERRNOS = new Set([
    'EACCES',
    'EBADF',
    'EBUSY',
    'EINTR',
    'EINVAL',
    'EIO',
    'EISDIR',
    'ELOOP',
    'EMFILE',
    'ENFILE',
    'ENOENT',
    'ENOMEM',
    'ENOTDIR',
    'EPERM'
]);
const safeErrno = (error)=>{
    try {
        if (typeof error === 'object' && error !== null && !external_node_util_.types.isProxy(error)) {
            const code = Object.getOwnPropertyDescriptor(error, 'code')?.value;
            if (typeof code === 'string' && SAFE_ERRNOS.has(code)) {
                return code;
            }
        }
    } catch  {
    // Inspecting an error is optional; never read its message, path, or accessors.
    }
    return 'UNKNOWN';
};
class ShellIconBufferRecovery {
    recover(iconPath, role) {
        let diagnostic = {
            resource_role: role,
            operation: 'native_image_load',
            outcome: 'icon_skipped',
            path_decode: 'empty',
            buffer_decode: 'not_attempted',
            fallback_used: false,
            read_outcome: 'not_attempted',
            errno: null,
            file_size: null,
            bytes_read: 0,
            sha256: null,
            hash_scope: 'none'
        };
        let descriptor;
        let image;
        try {
            // A raced FIFO must not block startup before the descriptor type check.
            descriptor = (0,external_node_fs_namespaceObject.openSync)(iconPath, external_node_fs_namespaceObject.constants.O_RDONLY | external_node_fs_namespaceObject.constants.O_NONBLOCK);
            const stat = (0,external_node_fs_namespaceObject.fstatSync)(descriptor);
            const size = stat.size;
            if (Number.isSafeInteger(size) && size >= 0) {
                diagnostic = {
                    ...diagnostic,
                    file_size: size
                };
            }
            if (!stat.isFile()) {
                diagnostic = {
                    ...diagnostic,
                    read_outcome: 'not_file'
                };
                return {
                    image,
                    diagnostic
                };
            }
            if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_ICON_BYTES) {
                diagnostic = {
                    ...diagnostic,
                    read_outcome: 'size_limit'
                };
                return {
                    image,
                    diagnostic
                };
            }
            // One extra byte detects growth without reading an unbounded replacement file.
            const bytes = Buffer.alloc(size + 1);
            let length = 0;
            while(length < bytes.length){
                const count = (0,external_node_fs_namespaceObject.readSync)(descriptor, bytes, length, bytes.length - length, length);
                if (count === 0) {
                    break;
                }
                length += count;
            }
            diagnostic = {
                ...diagnostic,
                bytes_read: length
            };
            if (length !== size) {
                diagnostic = {
                    ...diagnostic,
                    read_outcome: 'changed'
                };
                return {
                    image,
                    diagnostic
                };
            }
            const data = bytes.subarray(0, length);
            const hashBytes = data.subarray(0, MAX_HASH_BYTES);
            diagnostic = {
                ...diagnostic,
                read_outcome: 'read',
                sha256: (0,external_node_crypto_.createHash)('sha256').update(hashBytes).digest('hex'),
                hash_scope: length <= MAX_HASH_BYTES ? 'full_file' : 'first_65536_bytes',
                fallback_used: true
            };
            // Unknown Native exceptions retain their original failure semantics. Only empty
            // decoder results are optional; this is not a general Native startup catch.
            image = external_electron_.nativeImage.createFromBuffer(data);
            if (image.isEmpty()) {
                diagnostic = {
                    ...diagnostic,
                    buffer_decode: 'empty'
                };
                image = undefined;
            } else {
                diagnostic = {
                    ...diagnostic,
                    outcome: 'buffer_recovered',
                    buffer_decode: 'decoded'
                };
            }
        } catch (error) {
            // Filesystem errors are bounded to this optional resource read. Native decode
            // calls below run after the descriptor has been read and must still propagate.
            if (diagnostic.fallback_used) {
                throw error;
            }
            diagnostic = {
                ...diagnostic,
                read_outcome: 'failed',
                errno: safeErrno(error)
            };
        } finally{
            if (descriptor !== undefined) {
                try {
                    (0,external_node_fs_namespaceObject.closeSync)(descriptor);
                } catch  {
                // A closing failure must not replace the decoder result or original error.
                }
            }
        }
        return {
            image,
            diagnostic
        };
    }
}
ShellIconBufferRecovery = __decorate([
    injectable()
], ShellIconBufferRecovery);

;

export { MAX_ICON_BYTES, MAX_HASH_BYTES, SAFE_ERRNOS, safeErrno, ShellIconBufferRecovery };
