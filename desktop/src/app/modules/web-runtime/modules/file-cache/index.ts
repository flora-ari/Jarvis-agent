import { FILE_PREVIEW_REQUEST_HEADER } from './consts';
import { hasLogicalOriginRequestContext } from '../cookie-bridge/utils';
import { FILE_PREVIEW_REFRESH_HEADER } from './consts';
import { FILE_CACHE_HEADER } from './consts';
import { MAX_FILE_CACHE_BYTES } from './consts';
import { ClientNodeAdapter } from '../../../../../../packages/client-node-adapter/src/adapter/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class DesktopFileCache {
    async fetch(request, forward) {
        const url = new URL(request.url);
        const cache = this.adapter.sei.fileCache;
        if (!cache || request.method !== 'GET' || request.headers.get(FILE_PREVIEW_REQUEST_HEADER) !== '1' || request.headers.has('range') || !url.pathname.startsWith('/api/chat-file/v1/files/') || url.search || url.username || url.password || !hasLogicalOriginRequestContext(request)) {
            return await forward();
        }
        // The shared Node owner scopes both HTTP and WEI by account/environment/lane.
        const key = url.href;
        let opened = null;
        try {
            opened = await cache.open({
                key
            });
        } catch  {
        // Cache failure never replaces the normal HTTP path.
        }
        request.signal.throwIfAborted();
        if (opened?.entry && request.headers.get(FILE_PREVIEW_REFRESH_HEADER) !== '1' && this.pendingReads < (/* inlined export .MAX_PENDING_FILE_CACHE_COPIES */3)) {
            this.pendingReads += 1;
            let hit;
            try {
                hit = await this.read(opened, request.signal);
            } finally{
                this.pendingReads -= 1;
            }
            if (hit) {
                return new Response(hit, {
                    headers: {
                        'cache-control': 'no-store',
                        'content-type': 'application/octet-stream',
                        'content-length': String(hit.byteLength),
                        [FILE_CACHE_HEADER]: 'hit'
                    }
                });
            }
        }
        const response = await forward();
        if (response.status !== 200 || !response.body || response.headers.has('content-range')) {
            return response;
        }
        const reader = response.body.getReader();
        const declared = Number(response.headers.get('content-length'));
        let ownsCopy = Boolean(opened && declared < MAX_FILE_CACHE_BYTES && this.pendingCopies < (/* inlined export .MAX_PENDING_FILE_CACHE_COPIES */3));
        let chunks = ownsCopy ? [] : null;
        if (ownsCopy) {
            this.pendingCopies += 1;
        }
        const releaseCopy = ()=>{
            if (ownsCopy) {
                ownsCopy = false;
                this.pendingCopies -= 1;
            }
        };
        let length = 0;
        let cancelled = false;
        const stream = new ReadableStream({
            pull: async (controller)=>{
                try {
                    request.signal.throwIfAborted();
                    const { done, value } = await reader.read();
                    if (cancelled) {
                        return;
                    }
                    if (done) {
                        reader.releaseLock();
                        const complete = !response.headers.has('content-length') || declared === length;
                        if (complete && opened && chunks && length > 0) {
                            // Do not hold the renderer's first frame behind filesystem/RPC writes.
                            this.write(opened.scopeId, key, chunks, length, releaseCopy);
                        } else {
                            releaseCopy();
                        }
                        chunks = null;
                        controller.close();
                        return;
                    }
                    length += value.byteLength;
                    if (length >= MAX_FILE_CACHE_BYTES) {
                        chunks = null;
                        releaseCopy();
                    } else {
                        chunks?.push(value.slice());
                    }
                    controller.enqueue(value);
                } catch (error) {
                    chunks = null;
                    releaseCopy();
                    try {
                        await reader.cancel(error);
                    } finally{
                        reader.releaseLock();
                        if (!cancelled) {
                            controller.error(error);
                        }
                    }
                }
            },
            cancel: async (reason)=>{
                cancelled = true;
                chunks = null;
                releaseCopy();
                try {
                    await reader.cancel(reason);
                } finally{
                    reader.releaseLock();
                }
            }
        });
        return new Response(stream, {
            headers: response.headers,
            status: response.status,
            statusText: response.statusText
        });
    }
    async read(opened, signal) {
        const entry = opened.entry;
        if (!entry || entry.byteLength <= 0 || entry.byteLength >= MAX_FILE_CACHE_BYTES) {
            return null;
        }
        try {
            const bytes = new Uint8Array(entry.byteLength);
            let offset = 0;
            while(offset < bytes.byteLength){
                signal.throwIfAborted();
                const encoded = await this.adapter.sei.fileCache.read({
                    scopeId: opened.scopeId,
                    entryId: entry.entryId,
                    offset
                });
                if (!encoded || encoded.length > Math.ceil((/* inlined export .FILE_CACHE_CHUNK_BYTES */262144) / 3) * 4) {
                    return null;
                }
                const chunk = Buffer.from(encoded, 'base64');
                if (chunk.byteLength <= 0 || chunk.byteLength > (/* inlined export .FILE_CACHE_CHUNK_BYTES */262144) || offset + chunk.byteLength > bytes.byteLength) {
                    return null;
                }
                bytes.set(chunk, offset);
                offset += chunk.byteLength;
            }
            signal.throwIfAborted();
            return bytes;
        } catch  {
            signal.throwIfAborted();
            return null;
        }
    }
    async write(scopeId, key, chunks, byteLength, releaseCopy) {
        const cache = this.adapter.sei.fileCache;
        let writeId = null;
        try {
            writeId = await cache.beginWrite({
                scopeId,
                key,
                byteLength
            });
            if (!writeId) {
                return;
            }
            const bytes = Buffer.concat(chunks, byteLength);
            for(let offset = 0; offset < byteLength; offset += (/* inlined export .FILE_CACHE_CHUNK_BYTES */262144)){
                const accepted = await cache.writeChunk({
                    writeId,
                    offset,
                    dataBase64: bytes.subarray(offset, offset + (/* inlined export .FILE_CACHE_CHUNK_BYTES */262144)).toString('base64')
                });
                if (!accepted) {
                    return;
                }
            }
            if (await cache.commitWrite({
                writeId
            })) {
                writeId = null;
            }
        } catch  {
        // Full disk, account transitions and interrupted sessions disable only this optimization.
        } finally{
            if (writeId) {
                try {
                    await cache.abortWrite({
                        writeId
                    });
                } catch  {
                // The Node owner also retires abandoned transactions.
                }
            }
            releaseCopy();
        }
    }
    constructor(){
        this.pendingCopies = 0;
        this.pendingReads = 0;
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], DesktopFileCache.prototype, "adapter", void 0);
DesktopFileCache = __decorate([
    injectable()
], DesktopFileCache);

;

export { DesktopFileCache };
