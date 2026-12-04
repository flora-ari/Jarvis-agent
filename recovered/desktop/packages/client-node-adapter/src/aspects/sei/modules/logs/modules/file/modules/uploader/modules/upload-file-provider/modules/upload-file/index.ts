
/** Per-attempt file resource; the multipart encoder consumes its stream without buffering it. */ class FileLogUploadFile extends File {
    constructor(blob, fileName, onProgress){
        super([
            blob
        ], fileName, {
            type: 'application/zip'
        });
        this.onProgress = onProgress;
    }
    stream() {
        let uploadedBytes = 0;
        return super.stream().pipeThrough(new TransformStream({
            transform: (chunk, controller)=>{
                uploadedBytes += chunk.byteLength;
                controller.enqueue(chunk);
                try {
                    this.onProgress(Math.min(1, uploadedBytes / Math.max(1, this.size)));
                } catch  {
                // A presentation observer must never interrupt transfer of the archive.
                }
            }
        }));
    }
}

;

export { FileLogUploadFile };
