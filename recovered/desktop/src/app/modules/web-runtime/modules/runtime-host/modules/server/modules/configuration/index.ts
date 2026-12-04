import { readDesktopWebRuntimeJson } from '../../../../../resource-diagnostics/index';
import { reportDesktopWebRuntimeResource } from '../../../../../resource-diagnostics/index';
import * as external_node_path_ from 'node:path';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class DesktopWebRuntimeServerConfiguration {
    async read(runtimeDirectory, report) {
        const manifestPath = (0,external_node_path_.join)(runtimeDirectory, '.next', 'required-server-files.json');
        let evidence;
        const manifest = await readDesktopWebRuntimeJson(manifestPath, 'required_server_files', (detail)=>{
            evidence = detail;
            reportDesktopWebRuntimeResource(report, detail);
        });
        if (!manifest || !manifest.config || typeof manifest.config !== 'object' || Array.isArray(manifest.config)) {
            reportDesktopWebRuntimeResource(report, {
                ...evidence,
                role: 'required_server_files',
                operation: 'validate',
                outcome: 'failed',
                mismatch: 'next_config'
            });
            throw new Error(`Packaged Next runtime configuration is invalid: ${manifestPath}`);
        }
        reportDesktopWebRuntimeResource(report, {
            ...evidence,
            role: 'required_server_files',
            operation: 'validate',
            outcome: 'completed'
        });
        return manifest.config;
    }
}
DesktopWebRuntimeServerConfiguration = __decorate([
    injectable()
], DesktopWebRuntimeServerConfiguration);

;

export { DesktopWebRuntimeServerConfiguration };
