import { SYSTEM_FILE_PREVIEW_PATH } from './consts';
import { SYSTEM_FILE_PREVIEW_HEADER } from './consts';
import { hasLogicalOriginRequestContext } from '../cookie-bridge/utils';
import { isSystemFilePreviewFilename } from '../../../../../../packages/utils/src/system-file-preview';
import { isSystemFilePreviewResourcePath } from '../../../../../../packages/utils/src/system-file-preview';
import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { FILE_PREVIEW_REQUEST_HEADER } from '../file-cache/consts';
import { SYSTEM_FILE_PREVIEW_MAX_BYTES } from './consts';
import { SYSTEM_FILE_PREVIEW_CACHE_BYTES } from './consts';
import { SYSTEM_FILE_PREVIEW_CACHE_TTL_MS } from './consts';
import { ClientNodeAdapter } from '../../../../../../packages/client-node-adapter/src/adapter/index';
import { DesktopConfiguration } from '../../../configuration/index';
import * as external_node_crypto_ from 'node:crypto';
import * as external_electron_ from 'electron';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_url_ from 'node:url';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';

















const matchesSignature = (metadata, file)=>metadata.isFile() && !metadata.isSymbolicLink() && metadata.dev === file.signature.dev && metadata.ino === file.signature.ino && metadata.size === file.signature.size && metadata.mtimeNs === file.signature.mtimeNs && metadata.ctimeNs === file.signature.ctimeNs;
class DesktopSystemFilePreview {
    async fetch(request, forward) {
        const endpoint = new URL(request.url);
        if (endpoint.pathname !== SYSTEM_FILE_PREVIEW_PATH) {
            return null;
        }
        const respond = (status)=>new Response(null, {
                status,
                headers: {
                    'cache-control': 'no-store'
                }
            });
        if (![
            'darwin',
            'win32'
        ].includes(this.configuration.platform) || this.stopped || endpoint.username || endpoint.password || request.headers.get(SYSTEM_FILE_PREVIEW_HEADER) !== '1' || !hasLogicalOriginRequestContext(request)) {
            return respond(403);
        }
        if (request.method === 'GET') {
            const filenames = endpoint.searchParams.getAll('filename');
            if (filenames.length !== 1 || [
                ...endpoint.searchParams.keys()
            ].some((key)=>key !== 'filename') || !isSystemFilePreviewFilename(filenames[0] ?? '')) {
                return respond(400);
            }
            try {
                return respond(await this.hasFilenameAssociation(filenames[0]) ? 204 : 422);
            } catch  {
                return respond(502);
            }
        }
        if (endpoint.search) {
            return respond(400);
        }
        if (request.method !== 'POST') {
            return respond(405);
        }
        try {
            // The body is only a small descriptor, never file bytes or a local path.
            const body = await request.text();
            if (body.length > 8192) {
                return respond(400);
            }
            let params;
            try {
                params = JSON.parse(body);
            } catch  {
                return respond(400);
            }
            if (!params || typeof params !== 'object' || !('url' in params) || !('filename' in params)) {
                return respond(400);
            }
            const { url, filename } = params;
            if (typeof url !== 'string' || typeof filename !== 'string') {
                return respond(400);
            }
            let source;
            try {
                source = new URL(url, endpoint.origin);
            } catch  {
                return respond(400);
            }
            if (source.origin !== endpoint.origin || source.username || source.password || source.search || source.hash || !isSystemFilePreviewResourcePath(source.pathname) || !isSystemFilePreviewFilename(filename)) {
                return respond(400);
            }
            if (!await this.hasFilenameAssociation(filename)) {
                return respond(422);
            }
            const opened = await this.adapter.sei.fileCache.open({
                key: source.href
            });
            if (!opened) {
                return respond(401);
            }
            request.signal.throwIfAborted();
            await this.prune(opened.scopeId);
            // The extension belongs to the cache key, so a different descriptor cannot rename a hit.
            const key = (0,external_node_crypto_.createHash)('sha256').update(JSON.stringify([
                opened.scopeId,
                source.href,
                filename
            ])).digest('hex');
            let prepared = this.entries.get(key);
            if (prepared) {
                const cached = prepared;
                try {
                    const metadata = await (0,promises_.lstat)(prepared.path, {
                        bigint: true
                    });
                    if (!matchesSignature(metadata, prepared)) {
                        this.refreshAllocation(prepared.directory, metadata.size);
                        prepared = undefined;
                    }
                } catch  {
                    prepared = undefined;
                }
                if (!prepared) {
                    this.entries.delete(key);
                    // Preserve an editor's changed copy. A new generation avoids both overwriting
                    // it and reopening the editor's existing document model for the same path.
                    this.retired.set(cached.directory, cached);
                }
            }
            if (!prepared) {
                let preparation = this.pending.get(key);
                if (!preparation) {
                    if (this.pending.size >= 3) {
                        return respond(429);
                    }
                    preparation = this.prepare(request, source.href, filename, key, forward);
                    this.pending.set(key, preparation);
                }
                try {
                    prepared = await preparation;
                } finally{
                    if (this.pending.get(key) === preparation) {
                        this.pending.delete(key);
                    }
                }
                this.entries.set(key, prepared);
            }
            request.signal.throwIfAborted();
            const current = await this.adapter.sei.fileCache.open({
                key: source.href
            });
            if (this.stopped || current?.scopeId !== opened.scopeId) {
                this.entries.delete(key);
                this.retired.set(prepared.directory, prepared);
                await this.removeDirectory(prepared.directory);
                return respond(409);
            }
            if (!this.hasPathAssociation(prepared.path)) {
                return respond(422);
            }
            // openPath uses the OS file association and never invokes a command shell.
            const error = await external_electron_.shell.openPath(prepared.path);
            return respond(error ? 422 : 204);
        } catch  {
            // Never expose file paths, upstream errors or OS association details to Web.
            return respond(502);
        }
    }
    dispose() {
        this.stopped = true;
        if (this.root) {
            try {
                (0,external_node_fs_namespaceObject.rmSync)(this.root, {
                    recursive: true,
                    force: true
                });
            } catch  {
            // Windows players can keep a file handle open; the OS temp folder owns eventual cleanup.
            }
        }
        this.entries.clear();
        this.associationProbes.clear();
    }
    hasPathAssociation(path) {
        // Windows delegates missing associations to its native Open With chooser.
        return this.configuration.platform !== 'darwin' || Boolean(this.configuration.application.getApplicationNameForProtocol((0,external_node_url_.pathToFileURL)(path).href));
    }
    async hasFilenameAssociation(filename) {
        if (this.configuration.platform !== 'darwin') {
            return true;
        }
        const extension = (0,external_node_path_.extname)(filename).toLowerCase();
        let preparation = this.associationProbes.get(extension);
        if (!preparation) {
            preparation = this.createAssociationProbe(extension);
            this.associationProbes.set(extension, preparation);
        }
        try {
            // Cache only the bounded zero-byte probe, never the OS association result.
            return this.hasPathAssociation(await preparation);
        } catch (error) {
            if (this.associationProbes.get(extension) === preparation) {
                this.associationProbes.delete(extension);
            }
            throw error;
        }
    }
    async createAssociationProbe(extension) {
        const path = (0,external_node_path_.join)(await this.getRoot(), `association${extension}`);
        const file = await (0,promises_.open)(path, 'w', 384);
        await file.close();
        return path;
    }
    async getRoot() {
        if (!this.rootPromise) {
            this.rootPromise = this.createRoot();
        }
        try {
            return await this.rootPromise;
        } catch (error) {
            this.rootPromise = undefined;
            throw error;
        }
    }
    async createRoot() {
        const root = await (0,promises_.mkdtemp)((0,external_node_path_.join)(this.configuration.application.getPath('temp'), 'today-preview-'));
        this.root = root;
        this.configuration.application.once('before-quit', ()=>this.dispose());
        if (this.stopped) {
            this.dispose();
            throw new Error('Preview unavailable');
        }
        return root;
    }
    async prepare(request, url, filename, key, forward) {
        const root = await this.getRoot();
        const directory = await (0,promises_.mkdtemp)((0,external_node_path_.join)(root, `${key}-`));
        const extension = (0,external_node_path_.extname)(filename).toLowerCase();
        // Keep the OS-visible name descriptive and comfortably within byte-based filename limits.
        const stem = [
            ...filename.slice(0, -extension.length).replace(/[<>:"|?*]/gu, '_')
        ].slice(0, 60).join('');
        const path = (0,external_node_path_.join)(directory, `file-${stem}${extension}`);
        try {
            const headers = new Headers(request.headers);
            headers.delete('content-type');
            headers.delete('content-length');
            headers.delete(SYSTEM_FILE_PREVIEW_HEADER);
            headers.set(FILE_PREVIEW_REQUEST_HEADER, '1');
            const response = await forward(new Request(url, {
                headers,
                referrer: request.referrer,
                signal: AbortSignal.timeout((/* inlined export .SYSTEM_FILE_PREVIEW_DOWNLOAD_TIMEOUT_MS */600000)),
                redirect: 'manual'
            }));
            const declared = Number(response.headers.get('content-length'));
            if (response.status !== 200 || !response.body || response.headers.has('content-range') || declared > SYSTEM_FILE_PREVIEW_MAX_BYTES) {
                await response.body?.cancel();
                throw new Error('Preview download unavailable');
            }
            const file = await (0,promises_.open)(path, 'w', 384);
            const reader = response.body.getReader();
            let bytes = 0;
            try {
                while(true){
                    const { done, value } = await reader.read();
                    if (done) {
                        break;
                    }
                    bytes += value.byteLength;
                    if (bytes > SYSTEM_FILE_PREVIEW_MAX_BYTES || this.stopped || this.diskBytes + value.byteLength > SYSTEM_FILE_PREVIEW_CACHE_BYTES) {
                        throw new Error('Preview download unavailable');
                    }
                    // Reserve synchronously before I/O so concurrent downloads share a strict disk budget.
                    this.diskBytes += value.byteLength;
                    this.allocations.set(directory, (this.allocations.get(directory) ?? 0) + value.byteLength);
                    await file.writeFile(value);
                }
                if (bytes === 0 || response.headers.has('content-length') && declared !== bytes) {
                    throw new Error('Incomplete preview download');
                }
            } finally{
                try {
                    await reader.cancel();
                } finally{
                    reader.releaseLock();
                    await file.close();
                }
            }
            const signature = await (0,promises_.lstat)(path, {
                bigint: true
            });
            if (!signature.isFile() || signature.size !== BigInt(bytes)) {
                throw new Error('Incomplete preview download');
            }
            return {
                directory,
                path,
                bytes,
                createdAt: Date.now(),
                signature
            };
        } catch (error) {
            this.retired.set(directory, {
                directory,
                path,
                createdAt: Date.now()
            });
            await this.removeDirectory(directory);
            throw error;
        }
    }
    async prune(scope) {
        const changedScope = this.activeScope !== undefined && this.activeScope !== scope;
        this.activeScope = scope;
        for (const [directory, file] of this.retired){
            try {
                this.refreshAllocation(directory, (await (0,promises_.lstat)(file.path, {
                    bigint: true
                })).size);
            } catch  {
            // Missing or busy editor copies remain subject to the same cleanup policy.
            }
            if (changedScope || Date.now() - file.createdAt > SYSTEM_FILE_PREVIEW_CACHE_TTL_MS || this.allocations.size >= (/* inlined export .SYSTEM_FILE_PREVIEW_CACHE_ENTRIES */16) || this.diskBytes + SYSTEM_FILE_PREVIEW_MAX_BYTES > SYSTEM_FILE_PREVIEW_CACHE_BYTES) {
                await this.removeDirectory(directory);
            }
        }
        for (const [key, file] of this.entries){
            if (changedScope || Date.now() - file.createdAt > SYSTEM_FILE_PREVIEW_CACHE_TTL_MS || this.entries.size >= (/* inlined export .SYSTEM_FILE_PREVIEW_CACHE_ENTRIES */16) || this.diskBytes + SYSTEM_FILE_PREVIEW_MAX_BYTES > SYSTEM_FILE_PREVIEW_CACHE_BYTES) {
                this.entries.delete(key);
                this.retired.set(file.directory, file);
                await this.removeDirectory(file.directory);
            }
        }
    }
    refreshAllocation(directory, size) {
        const bytes = Number(size);
        this.diskBytes += bytes - (this.allocations.get(directory) ?? 0);
        this.allocations.set(directory, bytes);
    }
    async removeDirectory(directory) {
        try {
            await (0,promises_.rm)(directory, {
                recursive: true,
                force: true
            });
            this.diskBytes -= this.allocations.get(directory) ?? 0;
            this.allocations.delete(directory);
            this.retired.delete(directory);
        } catch  {
        // Windows players can retain handles. Keep failed deletions charged to the budget.
        }
    }
    constructor(){
        this.entries = new Map();
        this.pending = new Map();
        this.allocations = new Map();
        this.retired = new Map();
        this.associationProbes = new Map();
        this.diskBytes = 0;
        this.stopped = false;
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], DesktopSystemFilePreview.prototype, "adapter", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopSystemFilePreview.prototype, "configuration", void 0);
DesktopSystemFilePreview = __decorate([
    injectable()
], DesktopSystemFilePreview);

;

export { matchesSignature, DesktopSystemFilePreview };
