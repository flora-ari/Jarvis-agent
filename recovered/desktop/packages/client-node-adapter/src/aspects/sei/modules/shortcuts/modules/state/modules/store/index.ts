import { promises_ } from '../../../../../preferences/modules/runtime/index';
import { parsePersistedShortcuts } from './utils';
import { utils_isFileNotFoundError } from './utils';
import * as external_node_path_ from 'node:path';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';







class ShortcutsStore {
    async read(filePath) {
        try {
            const contents = await (0,promises_.readFile)(filePath, 'utf8');
            return parsePersistedShortcuts(JSON.parse(contents));
        } catch (error) {
            if (utils_isFileNotFoundError(error) || error instanceof SyntaxError) {
                return {
                    bindings: {},
                    migrations: []
                };
            }
            throw error;
        }
    }
    async write(filePath, shortcuts) {
        await (0,promises_.mkdir)((0,external_node_path_.dirname)(filePath), {
            recursive: true
        });
        const temporaryPath = `${filePath}.tmp`;
        try {
            await (0,promises_.writeFile)(temporaryPath, `${JSON.stringify(shortcuts, null, 2)}\n`, 'utf8');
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
ShortcutsStore = __decorate([
    injectable()
], ShortcutsStore);

;

export { ShortcutsStore };
