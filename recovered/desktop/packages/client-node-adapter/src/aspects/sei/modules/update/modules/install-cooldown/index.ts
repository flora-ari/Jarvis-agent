import * as external_node_crypto_ from 'node:crypto';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_path_ from 'node:path';





const INSTALL_FAILURE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
/** Separate from legacy install receipts and user preferences; absent data means no cooldown. */ class UpdateInstallCooldown {
    constructor(resolvePath){
        this.resolvePath = resolvePath;
        this.loaded = false;
    }
    getRetryAfter(targetBuild) {
        this.load();
        const receipt = this.receipt;
        if (!receipt || Date.now() >= receipt.retryAfter || targetBuild !== undefined && targetBuild !== receipt.targetBuild) {
            return undefined;
        }
        return receipt.retryAfter;
    }
    block(targetBuild) {
        const failedAt = Date.now();
        this.loaded = true;
        this.receipt = {
            schema: 1,
            targetBuild,
            failedAt,
            retryAfter: failedAt + INSTALL_FAILURE_COOLDOWN_MS
        };
        const path = this.resolvePath();
        const temporary = `${path}.${(0,external_node_crypto_.randomUUID)()}.tmp`;
        try {
            (0,external_node_fs_namespaceObject.mkdirSync)((0,external_node_path_.dirname)(path), {
                recursive: true
            });
            (0,external_node_fs_namespaceObject.writeFileSync)(temporary, JSON.stringify(this.receipt), {
                mode: 384
            });
            (0,external_node_fs_namespaceObject.renameSync)(temporary, path);
        } finally{
            (0,external_node_fs_namespaceObject.rmSync)(temporary, {
                force: true
            });
        }
    }
    load() {
        if (this.loaded) {
            return;
        }
        this.loaded = true;
        try {
            const path = this.resolvePath();
            if ((0,external_node_fs_namespaceObject.statSync)(path).size > 4096) {
                return;
            }
            const value = JSON.parse((0,external_node_fs_namespaceObject.readFileSync)(path, 'utf8'));
            if (value?.schema === 1 && typeof value.targetBuild === 'string' && value.targetBuild.length > 0 && value.targetBuild.length <= 128 && typeof value.failedAt === 'number' && Number.isFinite(value.failedAt) && typeof value.retryAfter === 'number' && Number.isFinite(value.retryAfter) && value.retryAfter - value.failedAt === INSTALL_FAILURE_COOLDOWN_MS && value.retryAfter <= Date.now() + INSTALL_FAILURE_COOLDOWN_MS) {
                this.receipt = value;
            }
        } catch  {
        // Missing, unreadable or corrupt new-format data must not change legacy update behavior.
        }
    }
}

;

export { INSTALL_FAILURE_COOLDOWN_MS, UpdateInstallCooldown };
