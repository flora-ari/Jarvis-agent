import { TOOL_AUTHORIZATION_DIRECTORY } from './consts';
import { parseToolAuthorization } from './utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { parseLegacyAuthorization } from './utils';
import { LEGACY_TOOL_AUTHORIZATION_DIRECTORY } from './consts';
import { promises_ } from '../../../preferences/modules/runtime/index';
import { startupErrorDiagnostic } from '../../../logs/modules/startup-failure/diagnostics';
import { toolAuthorizationScopeKey } from '../../utils';
import { PreferencesShellService } from '../../../preferences/index';
import { AdapterLogger } from '../../../../../../base/logger/index';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class ToolAuthorizationStore {
    async read(scope) {
        const value = await this.readFile(scope, TOOL_AUTHORIZATION_DIRECTORY);
        if (value === undefined) {
            return null;
        }
        const record = parseToolAuthorization(value);
        if (!record) {
            const error = new Error('Invalid authorization version or state');
            this.reportReadFailure('validate', false, error);
            throw interface_error_InterfaceError(error, 'Local connector access could not be read.');
        }
        return record;
    }
    async readLegacy(scope) {
        return parseLegacyAuthorization(await this.readFile(scope, LEGACY_TOOL_AUTHORIZATION_DIRECTORY, true));
    }
    async readFile(scope, directory, legacy = false) {
        let contents;
        try {
            contents = await (0,promises_.readFile)(this.filePath(scope, directory), 'utf8');
        } catch (error) {
            if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
                return undefined;
            }
            this.reportReadFailure('read', legacy, error);
            throw interface_error_InterfaceError(error, 'Local connector access could not be read.');
        }
        try {
            return JSON.parse(contents);
        } catch (error) {
            if (legacy && error instanceof SyntaxError) {
                return undefined;
            }
            this.reportReadFailure('parse', legacy, error);
            throw interface_error_InterfaceError(error, 'Local connector access could not be read.');
        }
    }
    reportReadFailure(stage, legacy, error) {
        try {
            this.logger.warn('tools.authorization', `store read failed: ${JSON.stringify({
                stage,
                storage: legacy ? 'legacy' : 'current',
                error: startupErrorDiagnostic(error)
            })}`);
        } catch  {
        // Diagnostics must never replace the original storage failure.
        }
    }
    filePath(scope, directory = TOOL_AUTHORIZATION_DIRECTORY) {
        return (0,external_node_path_.join)((0,external_node_path_.dirname)(this.preferences.settingsPath), directory, `${toolAuthorizationScopeKey(scope)}.json`);
    }
    async write(scope, record) {
        const filePath = this.filePath(scope);
        await (0,promises_.mkdir)((0,external_node_path_.dirname)(filePath), {
            recursive: true
        });
        this.temporaryFileSequence += 1;
        const temporaryPath = `${filePath}.${process.pid}.${this.temporaryFileSequence}.tmp`;
        const state = {
            version: 2,
            ...record
        };
        try {
            await (0,promises_.writeFile)(temporaryPath, `${JSON.stringify(state)}\n`, {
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
            throw interface_error_InterfaceError(error, 'Local connector access could not be saved.');
        }
    }
    constructor(){
        this.temporaryFileSequence = 0;
    }
}
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], ToolAuthorizationStore.prototype, "preferences", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], ToolAuthorizationStore.prototype, "logger", void 0);
ToolAuthorizationStore = __decorate([
    injectable()
], ToolAuthorizationStore);

;

export { ToolAuthorizationStore };
