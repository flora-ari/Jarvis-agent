

const audioArchiveTimestamp = (epochMs)=>{
    const date = new Date(epochMs);
    if (!Number.isFinite(epochMs) || Number.isNaN(date.getTime())) {
        throw new Error('The recording archive start time is invalid.');
    }
    const year = date.getFullYear();
    if (year < 0 || year > 9999) {
        throw new Error('The recording archive start year is invalid.');
    }
    const pad = (value)=>String(value).padStart(2, '0');
    const day = `${String(year).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const time = [
        date.getHours(),
        date.getMinutes(),
        date.getSeconds()
    ].map(pad).join('-');
    return `${day}T${time}`;
};
/** Reserve ds64 space and persist the business session association inside the single audio file. */ const createAudioArchiveHeader = (sessionId)=>{
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(sessionId)) {
        throw new Error('The recording archive session identifier is invalid.');
    }
    const header = Buffer.alloc(136);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(128, 4);
    header.write('WAVEJUNK', 8, 'ascii');
    header.writeUInt32LE(28, 16);
    header.write('fmt ', 48, 'ascii');
    header.writeUInt32LE(16, 52);
    header.writeUInt16LE(1, 56);
    header.writeUInt16LE(1, 58);
    header.writeUInt32LE((/* inlined export .AUDIO_ARCHIVE_SAMPLE_RATE */48000), 60);
    header.writeUInt32LE((/* inlined export .AUDIO_ARCHIVE_SAMPLE_RATE */48000) * 2, 64);
    header.writeUInt16LE(2, 68);
    header.writeUInt16LE(16, 70);
    header.write('LIST', 72, 'ascii');
    header.writeUInt32LE(48, 76);
    header.write('INFOICMT', 80, 'ascii');
    header.writeUInt32LE(36, 88);
    header.write(sessionId, 92, 'ascii');
    header.write('data', 128, 'ascii');
    return header;
};
const isAudioArchiveFileName = (value)=>{
    return /^\d{4}-\d{2}-\d{2}T\d{2}([:-])\d{2}\1\d{2}(?:-[1-9]\d*)?\.wav$/.test(value);
};

;

export { audioArchiveTimestamp, createAudioArchiveHeader, isAudioArchiveFileName };
