import { consts_MAX_FILE_BYTES } from './consts';
import { CACHE_TTL_MS } from './consts';
import * as external_node_crypto_ from 'node:crypto';




const cacheHash = (value)=>(0,external_node_crypto_.createHash)('sha256').update(value).digest('hex');
const validCacheKey = (key)=>typeof key === 'string' && key.length > 0 && key.length <= 16384;
const validFileSize = (size)=>Number.isSafeInteger(size) && size > 0 && size < consts_MAX_FILE_BYTES;
const isCacheId = (value)=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const freshCacheEntry = (entry, now)=>entry.storedAt <= now && now - entry.storedAt < CACHE_TTL_MS;
const parseCacheEntry = (value)=>{
    if (!value || typeof value !== 'object') {
        return undefined;
    }
    const entry = value;
    if (typeof entry.id !== 'string' || !isCacheId(entry.id) || !/^[a-f0-9]{64}$/.test(entry.namespace) || !/^[a-f0-9]{64}$/.test(entry.keyHash) || !validFileSize(entry.byteLength) || !Number.isSafeInteger(entry.storedAt) || !Number.isSafeInteger(entry.lastAccessAt) || entry.lastAccessAt < entry.storedAt) {
        return undefined;
    }
    return entry;
};
const decodeCacheChunk = (value)=>{
    if (typeof value !== 'string' || value.length === 0 || value.length > Math.ceil((/* inlined export .CHUNK_BYTES */262144) / 3) * 4 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
        return undefined;
    }
    const bytes = Buffer.from(value, 'base64');
    if (bytes.length > (/* inlined export .CHUNK_BYTES */262144) || bytes.toString('base64') !== value) {
        return undefined;
    }
    return bytes;
};

;

export { cacheHash, validCacheKey, validFileSize, isCacheId, freshCacheEntry, parseCacheEntry, decodeCacheChunk };
