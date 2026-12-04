import { HOP_BY_HOP_HEADERS } from './consts';
import * as external_node_zlib_ from 'node:zlib';




const stripHopByHopHeaders = (headers)=>{
    const connectionHeaders = headers.get('connection')?.split(',') ?? [];
    for (const name of connectionHeaders){
        if (name.trim()) {
            headers.delete(name.trim());
        }
    }
    for (const name of HOP_BY_HOP_HEADERS){
        headers.delete(name);
    }
};
const utils_asError = (reason)=>{
    if (reason instanceof Error) {
        return reason;
    }
    return new Error('The private Web runtime request was interrupted.');
};
const createDecoders = (encoding)=>{
    if (!encoding) {
        return [];
    }
    return encoding.split(',').reverse().flatMap((name)=>{
        switch(name.trim().toLowerCase()){
            case 'identity':
                return [];
            case 'gzip':
            case 'x-gzip':
                return [
                    (0,external_node_zlib_.createGunzip)()
                ];
            case 'deflate':
                return [
                    (0,external_node_zlib_.createInflate)()
                ];
            case 'br':
                return [
                    (0,external_node_zlib_.createBrotliDecompress)()
                ];
            case 'zstd':
                return [
                    (0,external_node_zlib_.createZstdDecompress)()
                ];
            default:
                throw new Error('The private Web runtime returned an unsupported content encoding.');
        }
    });
};

;

export { stripHopByHopHeaders, utils_asError, createDecoders };
