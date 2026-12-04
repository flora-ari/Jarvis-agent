import { promises_ } from '../../../../../../../../../preferences/modules/runtime/index';
import { isRemotePushRegistrationState } from './utils';
import { store_utils_isFileNotFoundError } from './utils';
import { createEmptyRemotePushRegistrationState } from './utils';
import { REMOTE_PUSH_REGISTRATION_STATE_FILE_NAME } from './consts';
import { PreferencesShellService } from '../../../../../../../../../preferences/index';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class RemotePushRegistrationStore {
    async read() {
        try {
            const contents = await (0,promises_.readFile)(this.filePath, 'utf8');
            const parsed = JSON.parse(contents);
            if (isRemotePushRegistrationState(parsed)) {
                return parsed;
            }
            throw new Error(`Invalid remote push registration state at ${this.filePath}`);
        } catch (error) {
            if (store_utils_isFileNotFoundError(error)) {
                return createEmptyRemotePushRegistrationState();
            }
            throw error;
        }
    }
    async write(state) {
        const filePath = this.filePath;
        await (0,promises_.mkdir)((0,external_node_path_.dirname)(filePath), {
            recursive: true
        });
        const temporaryPath = `${filePath}.${process.pid}.tmp`;
        try {
            await (0,promises_.writeFile)(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, {
                encoding: 'utf8',
                mode: 384
            });
            await (0,promises_.rename)(temporaryPath, filePath);
        } catch (error) {
            try {
                await (0,promises_.rm)(temporaryPath, {
                    force: true
                });
            } catch  {}
            throw error;
        }
    }
    get filePath() {
        return (0,external_node_path_.join)((0,external_node_path_.dirname)(this.preferences.settingsPath), REMOTE_PUSH_REGISTRATION_STATE_FILE_NAME);
    }
}
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], RemotePushRegistrationStore.prototype, "preferences", void 0);
RemotePushRegistrationStore = __decorate([
    injectable()
], RemotePushRegistrationStore);

;

export { RemotePushRegistrationStore };
