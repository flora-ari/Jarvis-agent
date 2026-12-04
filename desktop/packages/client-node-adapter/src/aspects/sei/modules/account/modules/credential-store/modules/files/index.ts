import { getCredentialPaths } from './utils';
import { pathExists } from './utils';
import { TOMBSTONE_CONTENT } from './consts';
import { promises_ } from '../../../../../preferences/modules/runtime/index';
import { syncDirectory } from './utils';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { STORAGE_UNAVAILABLE_MESSAGE } from '../../consts';
import { hasFileErrorCode } from './utils';
import { CREDENTIAL_BASE_NAME } from './consts';
import * as external_node_path_ from 'node:path';
import * as external_electron_ from 'electron';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';












class AccountCredentialFiles {
    async hasTombstone() {
        const paths = getCredentialPaths(this.path);
        return await pathExists(paths.tombstone);
    }
    async hasCredentials() {
        const paths = getCredentialPaths(this.path);
        const credentials = [
            paths.head,
            ...paths.slots
        ].flatMap((path)=>[
                path,
                `${path}.tmp`
            ]);
        const exists = await Promise.all(credentials.map(async (path)=>await pathExists(path)));
        return exists.some(Boolean);
    }
    async readHead() {
        const paths = getCredentialPaths(this.path);
        return await this.read(paths.head);
    }
    async readSlot(index) {
        const paths = getCredentialPaths(this.path);
        return await this.read(paths.slots[index]);
    }
    async readTemporarySlot(index) {
        const paths = getCredentialPaths(this.path);
        return await this.read(`${paths.slots[index]}.tmp`);
    }
    async writeHead(contents) {
        const paths = getCredentialPaths(this.path);
        await this.writeAtomic(paths.head, contents);
    }
    async writeSlot(index, contents) {
        const paths = getCredentialPaths(this.path);
        await this.writeAtomic(paths.slots[index], contents);
    }
    async ensureTombstone() {
        const paths = getCredentialPaths(this.path);
        if (await pathExists(paths.tombstone)) {
            return;
        }
        await this.writeAtomic(paths.tombstone, Buffer.from(TOMBSTONE_CONTENT, 'utf8'));
    }
    async removeTombstone() {
        const paths = getCredentialPaths(this.path);
        try {
            await (0,promises_.rm)(paths.tombstone, {
                force: true
            });
            await syncDirectory((0,external_node_path_.dirname)(this.path));
        } catch (error) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
                cause: error
            });
        }
    }
    /** 删除单个 slot（含临时文件）。迁移完成后用来清掉仍需旧 cipher 才能解开的残留副本。 */ async removeSlot(index) {
        const paths = getCredentialPaths(this.path);
        const slotPath = paths.slots[index];
        try {
            await (0,promises_.rm)(slotPath, {
                force: true
            });
            await (0,promises_.rm)(`${slotPath}.tmp`, {
                force: true
            });
            await syncDirectory((0,external_node_path_.dirname)(this.path));
        } catch (error) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
                cause: error
            });
        }
    }
    async removeTemporarySlot(index) {
        const paths = getCredentialPaths(this.path);
        try {
            await (0,promises_.rm)(`${paths.slots[index]}.tmp`, {
                force: true
            });
            await syncDirectory((0,external_node_path_.dirname)(this.path));
        } catch (error) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
                cause: error
            });
        }
    }
    async clear() {
        const paths = getCredentialPaths(this.path);
        await this.ensureTombstone();
        try {
            await Promise.all([
                ...paths.slots,
                paths.head
            ].flatMap((path)=>[
                    (0,promises_.rm)(path, {
                        force: true
                    }),
                    (0,promises_.rm)(`${path}.tmp`, {
                        force: true
                    })
                ]));
            await syncDirectory((0,external_node_path_.dirname)(this.path));
        } catch (error) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
                cause: error
            });
        }
    }
    async read(path) {
        try {
            return await (0,promises_.readFile)(path);
        } catch (error) {
            if (hasFileErrorCode(error, 'ENOENT')) {
                return null;
            }
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
                cause: error
            });
        }
    }
    async writeAtomic(path, contents) {
        const directory = (0,external_node_path_.dirname)(path);
        const temporary = `${path}.tmp`;
        try {
            await (0,promises_.mkdir)(directory, {
                recursive: true,
                mode: 448
            });
            await (0,promises_.rm)(temporary, {
                force: true
            });
            const file = await (0,promises_.open)(temporary, 'wx', 384);
            try {
                await file.writeFile(contents);
                await file.sync();
            } finally{
                await file.close();
            }
            await (0,promises_.chmod)(temporary, 384);
            await (0,promises_.rm)(path, {
                force: true
            });
            await (0,promises_.rename)(temporary, path);
            await syncDirectory(directory);
        } catch (error) {
            try {
                await (0,promises_.rm)(temporary, {
                    force: true
                });
            } catch  {}
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
                cause: error
            });
        }
    }
    get path() {
        return (0,external_node_path_.join)(external_electron_.app.getPath('userData'), CREDENTIAL_BASE_NAME);
    }
}
AccountCredentialFiles = __decorate([
    injectable()
], AccountCredentialFiles);

;

export { AccountCredentialFiles };
