import { KEY_STORE_PAYLOAD_MAGIC } from './consts';
import { KEY_STORE_ALGORITHM } from './consts';
import * as external_node_crypto_ from 'node:crypto';




const HEADER_LENGTH = KEY_STORE_PAYLOAD_MAGIC.length + (/* inlined export .KEY_STORE_IV_LENGTH */12) + (/* inlined export .KEY_STORE_TAG_LENGTH */16);
const isKeyStorePayload = (payload)=>payload.length >= HEADER_LENGTH && payload.subarray(0, KEY_STORE_PAYLOAD_MAGIC.length).equals(KEY_STORE_PAYLOAD_MAGIC);
const isValidKeyStoreKey = (key)=>Buffer.isBuffer(key) && key.length === (/* inlined export .KEY_STORE_KEY_LENGTH */32);
const generateKeyStoreKey = ()=>(0,external_node_crypto_.randomBytes)((/* inlined export .KEY_STORE_KEY_LENGTH */32));
/** 载荷布局：magic(4) + iv(12) + tag(16) + ciphertext。magic 参与 AAD，防止跨格式重放。 */ const encryptWithKeyStoreKey = (key, plainText)=>{
    const iv = (0,external_node_crypto_.randomBytes)((/* inlined export .KEY_STORE_IV_LENGTH */12));
    const cipher = (0,external_node_crypto_.createCipheriv)(KEY_STORE_ALGORITHM, key, iv, {
        authTagLength: (/* inlined export .KEY_STORE_TAG_LENGTH */16)
    });
    cipher.setAAD(KEY_STORE_PAYLOAD_MAGIC);
    const cipherText = Buffer.concat([
        cipher.update(plainText, 'utf8'),
        cipher.final()
    ]);
    return Buffer.concat([
        KEY_STORE_PAYLOAD_MAGIC,
        iv,
        cipher.getAuthTag(),
        cipherText
    ]);
};
const decryptWithKeyStoreKey = (key, payload)=>{
    if (!isKeyStorePayload(payload)) {
        throw new Error('The payload is not a key-store credential payload.');
    }
    let offset = KEY_STORE_PAYLOAD_MAGIC.length;
    const iv = payload.subarray(offset, offset + (/* inlined export .KEY_STORE_IV_LENGTH */12));
    offset += (/* inlined export .KEY_STORE_IV_LENGTH */12);
    const tag = payload.subarray(offset, offset + (/* inlined export .KEY_STORE_TAG_LENGTH */16));
    offset += (/* inlined export .KEY_STORE_TAG_LENGTH */16);
    const decipher = (0,external_node_crypto_.createDecipheriv)(KEY_STORE_ALGORITHM, key, iv, {
        authTagLength: (/* inlined export .KEY_STORE_TAG_LENGTH */16)
    });
    decipher.setAAD(KEY_STORE_PAYLOAD_MAGIC);
    decipher.setAuthTag(tag);
    return Buffer.concat([
        decipher.update(payload.subarray(offset)),
        decipher.final()
    ]).toString('utf8');
};

;

export { HEADER_LENGTH, isKeyStorePayload, isValidKeyStoreKey, generateKeyStoreKey, encryptWithKeyStoreKey, decryptWithKeyStoreKey };
