import { DATA_RESET_REQUEST_FILE_NAME } from './consts';
import { DATA_RESET_PROFILE_CLEARED_CONTENT } from './consts';
import { DATA_RESET_REQUEST_CONTENT } from './consts';
import { DesktopConfiguration } from '../../../configuration/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class DesktopDataResetState {
    get path() {
        return (0,external_node_path_.join)(this.configuration.application.getPath('userData'), DATA_RESET_REQUEST_FILE_NAME);
    }
    get pending() {
        return this.read() !== undefined;
    }
    get profileCleared() {
        return this.read() === DATA_RESET_PROFILE_CLEARED_CONTENT;
    }
    request() {
        if (this.pending) {
            return;
        }
        this.write(DATA_RESET_REQUEST_CONTENT);
    }
    markProfileCleared() {
        if (!this.pending) {
            throw new Error('The local data reset request is missing.');
        }
        if (this.profileCleared) {
            return;
        }
        this.write(DATA_RESET_PROFILE_CLEARED_CONTENT);
    }
    complete() {
        (0,external_node_fs_namespaceObject.rmSync)(this.path, {
            force: true
        });
    }
    read() {
        if (!(0,external_node_fs_namespaceObject.existsSync)(this.path)) {
            return undefined;
        }
        if (!(0,external_node_fs_namespaceObject.lstatSync)(this.path).isFile()) {
            throw new Error('The local data reset request is invalid.');
        }
        const content = (0,external_node_fs_namespaceObject.readFileSync)(this.path, 'utf8');
        if (content !== DATA_RESET_REQUEST_CONTENT && content !== DATA_RESET_PROFILE_CLEARED_CONTENT) {
            throw new Error('The local data reset request is invalid.');
        }
        return content;
    }
    write(content) {
        (0,external_node_fs_namespaceObject.mkdirSync)(this.configuration.application.getPath('userData'), {
            recursive: true
        });
        const temporaryPath = `${this.path}.${(0,external_node_crypto_.randomUUID)()}.tmp`;
        try {
            (0,external_node_fs_namespaceObject.writeFileSync)(temporaryPath, content, {
                flag: 'wx',
                mode: 384,
                flush: true
            });
            (0,external_node_fs_namespaceObject.renameSync)(temporaryPath, this.path);
        } finally{
            (0,external_node_fs_namespaceObject.rmSync)(temporaryPath, {
                force: true
            });
        }
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopDataResetState.prototype, "configuration", void 0);
DesktopDataResetState = __decorate([
    injectable()
], DesktopDataResetState);

;

export { DesktopDataResetState };
