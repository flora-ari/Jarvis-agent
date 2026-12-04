
/** 密钥保管箱载荷的格式标记；与 Electron `safeStorage` 的 `v10` 前缀互斥。 */ const KEY_STORE_PAYLOAD_MAGIC = Buffer.from('TDK1', 'ascii');
const KEY_STORE_ALGORITHM = 'aes-256-gcm';
const KEY_STORE_KEY_LENGTH = 32;
const KEY_STORE_IV_LENGTH = 12;
const KEY_STORE_TAG_LENGTH = 16;

;

export { KEY_STORE_PAYLOAD_MAGIC, KEY_STORE_ALGORITHM, KEY_STORE_KEY_LENGTH, KEY_STORE_IV_LENGTH, KEY_STORE_TAG_LENGTH };
