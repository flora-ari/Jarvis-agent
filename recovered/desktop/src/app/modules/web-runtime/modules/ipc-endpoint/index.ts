import { consts_DESKTOP_WEB_RUNTIME_PIPE_PREFIX } from './consts';
import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { consts_DESKTOP_WEB_RUNTIME_SOCKET_DIRECTORY_PREFIX } from './consts';
import { consts_DESKTOP_WEB_RUNTIME_SOCKET_NAME } from './consts';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';









class DesktopWebRuntimeIpcEndpoint {
    async create() {
        this.dispose();
        if (process.platform === 'win32') {
            return `${consts_DESKTOP_WEB_RUNTIME_PIPE_PREFIX}${(0,external_node_crypto_.randomUUID)()}`;
        }
        const directory = await (0,promises_.mkdtemp)((0,external_node_path_.join)((/* inlined export .DESKTOP_WEB_RUNTIME_SOCKET_ROOT */"/tmp"), consts_DESKTOP_WEB_RUNTIME_SOCKET_DIRECTORY_PREFIX));
        this.directory = directory;
        try {
            // mkdtemp is private by default; make the invariant explicit for inherited umasks.
            await (0,promises_.chmod)(directory, 448);
            return (0,external_node_path_.join)(directory, consts_DESKTOP_WEB_RUNTIME_SOCKET_NAME);
        } catch (error) {
            this.dispose();
            throw error;
        }
    }
    dispose() {
        const directory = this.directory;
        this.directory = undefined;
        if (directory) {
            try {
                (0,external_node_fs_namespaceObject.rmSync)(directory, {
                    recursive: true,
                    force: true
                });
            } catch (error) {
                const code = error instanceof Error ? error.code : undefined;
                // A stale private socket directory must not replace the startup failure.
                console.warn('The packaged Web runtime could not remove its IPC directory.', {
                    code
                });
            }
        }
    }
}
DesktopWebRuntimeIpcEndpoint = __decorate([
    injectable()
], DesktopWebRuntimeIpcEndpoint);

;

export { DesktopWebRuntimeIpcEndpoint };
