import { promises_ } from '../../../runtime/index';
import { parsePersistedPreferences } from './utils';
import { isFileNotFoundError } from './utils';
import * as external_node_path_ from 'node:path';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';







class PreferencesStore {
    async read(filePath, defaultEnvironment) {
        try {
            const contents = await (0,promises_.readFile)(filePath, 'utf8');
            return parsePersistedPreferences(JSON.parse(contents), defaultEnvironment);
        } catch (error) {
            if (isFileNotFoundError(error) || error instanceof SyntaxError) {
                return {
                    environment: defaultEnvironment
                };
            }
            throw error;
        }
    }
    async write(filePath, preferences) {
        await (0,promises_.mkdir)((0,external_node_path_.dirname)(filePath), {
            recursive: true
        });
        const temporaryPath = `${filePath}.tmp`;
        try {
            await (0,promises_.writeFile)(temporaryPath, `${JSON.stringify(preferences, null, 2)}\n`, 'utf8');
            await (0,promises_.rename)(temporaryPath, filePath);
        } catch (error) {
            try {
                await (0,promises_.rm)(temporaryPath, {
                    force: true
                });
            } catch  {
            // Preserve the primary persistence failure.
            }
            throw error;
        }
    }
}
PreferencesStore = __decorate([
    injectable()
], PreferencesStore);

;

export { PreferencesStore };
