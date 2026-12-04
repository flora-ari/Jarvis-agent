import { NODE_INSPECTOR_HOST } from './consts';
import * as external_node_inspector_ from 'node:inspector';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class ShellNodeInspector {
    open() {
        const activeUrl = (0,external_node_inspector_.url)();
        if (activeUrl) {
            return activeUrl;
        }
        (0,external_node_inspector_.open)(0, NODE_INSPECTOR_HOST, false);
        const openedUrl = (0,external_node_inspector_.url)();
        if (openedUrl) {
            this.ownedUrl = openedUrl;
            return openedUrl;
        }
        (0,external_node_inspector_.close)();
        throw new Error('Electron Node inspector did not publish a debugger URL');
    }
    close() {
        const ownedUrl = this.ownedUrl;
        this.ownedUrl = undefined;
        if (!ownedUrl || (0,external_node_inspector_.url)() !== ownedUrl) {
            return;
        }
        (0,external_node_inspector_.close)();
    }
}
ShellNodeInspector = __decorate([
    injectable()
], ShellNodeInspector);

;

export { ShellNodeInspector };
