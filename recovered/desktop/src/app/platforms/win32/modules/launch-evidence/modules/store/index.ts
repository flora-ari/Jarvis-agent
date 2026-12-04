import { promises_ } from '../../../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { LAUNCH_EVIDENCE_UUID } from '../../consts';
import { sanitizeClientNodeWindowsLaunchEvidence } from '../../../../../../../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/windows-launch-evidence/utils';
import { LAUNCH_EVIDENCE_MAX_AGE_MS } from '../../consts';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';










class WindowsLaunchEvidenceStore {
    prepare(config) {
        return this.run(()=>this.prepareDirectory(config), undefined);
    }
    readAll() {
        return this.run(()=>this.readRecords(), []);
    }
    read(id) {
        return this.run(()=>this.readRecord(id), undefined);
    }
    write(record) {
        return this.run(()=>this.writeRecord(record), false);
    }
    remove(id) {
        return this.run(()=>this.removeRecord(id), undefined);
    }
    /** Keep atomic writes, pruning and receipt removals ordered without blocking Main. */ async run(operation, fallback) {
        const previous = this.pending;
        let release;
        this.pending = new Promise((resolve)=>{
            release = resolve;
        });
        try {
            await previous;
            return await operation();
        } catch  {
            return fallback;
        } finally{
            release();
        }
    }
    async prepareDirectory(config) {
        this.directory = undefined;
        this.directories = [];
        this.config = undefined;
        try {
            if (config.platform !== 'windows' || ![
                'cn',
                'oversea'
            ].includes(config.region)) {
                return;
            }
            const logs = (0,external_node_path_.dirname)(config.filePath);
            const root = (0,external_node_path_.join)(logs, 'windows-launch-evidence-v1');
            const region = (0,external_node_path_.join)(root, config.region);
            const environment = (0,external_node_path_.join)(region, config.defaultEnvironment);
            for (const path of [
                logs,
                root,
                region,
                environment
            ]){
                try {
                    await (0,promises_.mkdir)(path, {
                        mode: 448
                    });
                } catch (error) {
                    if (error.code !== 'EEXIST') {
                        throw error;
                    }
                }
                await this.assertDirectory(path);
            }
            this.directories = [
                logs,
                root,
                region,
                environment
            ];
            this.directory = environment;
            this.config = config;
            await this.prune();
        } catch  {
        // Storage is optional, including a missing or inaccessible parent directory.
        }
    }
    async readRecords() {
        try {
            await this.assertParents();
            const names = (await (0,promises_.readdir)(this.directory)).filter((name)=>name.endsWith('.json') && LAUNCH_EVIDENCE_UUID.test(name.slice(0, -5))).slice(0, 64);
            const records = [];
            for (const name of names){
                const record = await this.readRecord(name.slice(0, -5));
                if (record) {
                    records.push(record);
                }
            }
            return records.sort((a, b)=>b.input.capturedAt - a.input.capturedAt).slice(0, (/* inlined export .LAUNCH_EVIDENCE_MAX_RECORDS */16));
        } catch  {
            return [];
        }
    }
    async readRecord(id) {
        let descriptor;
        try {
            const path = await this.path(id);
            const state = await (0,promises_.lstat)(path);
            if (!state.isFile() || state.isSymbolicLink() || state.size > (/* inlined export .LAUNCH_EVIDENCE_MAX_BYTES */32768)) {
                return undefined;
            }
            descriptor = await (0,promises_.open)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
            const opened = await descriptor.stat();
            if (!opened.isFile() || opened.ino !== state.ino || opened.dev !== state.dev || opened.size > (/* inlined export .LAUNCH_EVIDENCE_MAX_BYTES */32768)) {
                return undefined;
            }
            const buffer = Buffer.alloc((/* inlined export .LAUNCH_EVIDENCE_MAX_BYTES */32768) + 1);
            let offset = 0;
            while(offset < buffer.length){
                const { bytesRead: bytes } = await descriptor.read(buffer, offset, buffer.length - offset, null);
                if (bytes === 0) {
                    break;
                }
                offset += bytes;
            }
            if (offset > (/* inlined export .LAUNCH_EVIDENCE_MAX_BYTES */32768)) {
                return undefined;
            }
            const value = JSON.parse(buffer.subarray(0, offset).toString('utf8'));
            if (!value || typeof value !== 'object' || Array.isArray(value)) {
                return undefined;
            }
            const record = value;
            const input = sanitizeClientNodeWindowsLaunchEvidence(record.input);
            if (record.version !== 1 || !input || input.reportId !== id || input.environment !== this.config?.defaultEnvironment || input.capturedAt > Date.now() + 60000 || Date.now() - input.capturedAt > LAUNCH_EVIDENCE_MAX_AGE_MS) {
                return undefined;
            }
            return {
                version: 1,
                input,
                ...record.initialAccepted === true ? {
                    initialAccepted: true
                } : {}
            };
        } catch  {
            return undefined;
        } finally{
            if (descriptor !== undefined) {
                await descriptor.close();
            }
        }
    }
    async writeRecord(record) {
        let temporary;
        let descriptor;
        try {
            const input = sanitizeClientNodeWindowsLaunchEvidence(record.input);
            if (!input || input.environment !== this.config?.defaultEnvironment) {
                return false;
            }
            const text = JSON.stringify({
                version: 1,
                input,
                ...record.initialAccepted === true ? {
                    initialAccepted: true
                } : {}
            });
            if (Buffer.byteLength(text, 'utf8') > (/* inlined export .LAUNCH_EVIDENCE_MAX_BYTES */32768)) {
                return false;
            }
            const path = await this.path(input.reportId);
            temporary = await this.path(`${input.reportId}.${(0,external_node_crypto_.randomUUID)()}`, true);
            descriptor = await (0,promises_.open)(temporary, 'wx', 384);
            await descriptor.writeFile(text);
            await descriptor.sync();
            await descriptor.close();
            descriptor = undefined;
            await this.assertParents();
            await (0,promises_.rename)(temporary, path);
            temporary = undefined;
            await this.prune(input.reportId);
            return true;
        } catch  {
            return false;
        } finally{
            if (descriptor !== undefined) {
                try {
                    await descriptor.close();
                } catch  {
                // A failed optional close must not replace the write result or skip cleanup.
                }
            }
            if (temporary) {
                try {
                    await this.assertParents();
                    await (0,promises_.rm)(temporary, {
                        force: true
                    });
                } catch  {
                // A failed optional write never changes the product launch result.
                }
            }
        }
    }
    async removeRecord(id) {
        try {
            const path = await this.path(id);
            const state = await (0,promises_.lstat)(path);
            if (state.isFile() && !state.isSymbolicLink()) {
                await (0,promises_.rm)(path);
            }
        } catch  {
        // Keep inaccessible records for a later prepare/prune.
        }
    }
    async prune(retainId) {
        await this.assertParents();
        const records = [];
        for (const name of (await (0,promises_.readdir)(this.directory)).slice(0, 128)){
            const temporary = name.split('.');
            if (temporary.length === 3 && temporary[2] === 'tmp' && LAUNCH_EVIDENCE_UUID.test(temporary[0]) && LAUNCH_EVIDENCE_UUID.test(temporary[1])) {
                const path = (0,external_node_path_.join)(this.directory, name);
                const state = await (0,promises_.lstat)(path);
                if (state.isFile() && !state.isSymbolicLink()) {
                    await (0,promises_.rm)(path, {
                        force: true
                    });
                }
                continue;
            }
            if (!name.endsWith('.json') || !LAUNCH_EVIDENCE_UUID.test(name.slice(0, -5))) {
                continue;
            }
            const id = name.slice(0, -5);
            const record = await this.readRecord(id);
            if (!record) {
                await this.removeRecord(id);
            } else {
                records.push(record);
            }
        }
        records.sort((a, b)=>{
            if (a.input.reportId === retainId) {
                return -1;
            }
            if (b.input.reportId === retainId) {
                return 1;
            }
            return b.input.capturedAt - a.input.capturedAt;
        });
        for (const record of records.slice((/* inlined export .LAUNCH_EVIDENCE_MAX_RECORDS */16))){
            await this.removeRecord(record.input.reportId);
        }
    }
    async path(id, temporary = false) {
        await this.assertParents();
        if (temporary) {
            const parts = id.split('.');
            if (parts.length !== 2 || !parts.every((part)=>LAUNCH_EVIDENCE_UUID.test(part))) {
                throw new Error('Invalid evidence record identifier.');
            }
            return (0,external_node_path_.join)(this.directory, `${id}.tmp`);
        }
        if (!LAUNCH_EVIDENCE_UUID.test(id)) {
            throw new Error('Invalid evidence record identifier.');
        }
        return (0,external_node_path_.join)(this.directory, `${id}.json`);
    }
    async assertParents() {
        if (!this.directory || this.directories.length !== 4) {
            throw new Error('Evidence storage is unavailable.');
        }
        for (const path of this.directories){
            await this.assertDirectory(path);
        }
    }
    async assertDirectory(path) {
        const state = await (0,promises_.lstat)(path);
        if (!state.isDirectory() || state.isSymbolicLink()) {
            throw new Error('Evidence storage is unavailable.');
        }
    }
    constructor(){
        this.directories = [];
        this.pending = Promise.resolve();
    }
}
WindowsLaunchEvidenceStore = __decorate([
    injectable()
], WindowsLaunchEvidenceStore);

;

export { WindowsLaunchEvidenceStore };
