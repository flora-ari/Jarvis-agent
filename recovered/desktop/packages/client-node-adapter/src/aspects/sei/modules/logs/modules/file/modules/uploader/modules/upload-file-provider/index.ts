import { FileLogUploadFile } from './modules/upload-file/index';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class FileLogUploadFileProvider {
    async create(path, fileName, onProgress) {
        const blob = await (0,external_node_fs_namespaceObject.openAsBlob)(path, {
            type: 'application/zip'
        });
        return new FileLogUploadFile(blob, fileName, onProgress);
    }
}
FileLogUploadFileProvider = __decorate([
    injectable()
], FileLogUploadFileProvider);

;

export { FileLogUploadFileProvider };
