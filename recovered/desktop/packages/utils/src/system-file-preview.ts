
/** Document extensions only: launching scripts, installers and shortcuts is intentionally excluded. */ const SYSTEM_FILE_PREVIEW_FORMATS = {
    document: [
        'pdf',
        'rtf',
        'doc',
        'dot',
        'docx',
        'dotx',
        'docm',
        'xls',
        'xlsx',
        'xlsm',
        'xlsb',
        'xltx',
        'ods',
        'csv',
        'tsv',
        'ppt',
        'pptx',
        'pptm',
        'pps',
        'ppsx'
    ],
    text: [
        'html',
        'htm',
        'xhtml',
        'md',
        'markdown',
        'mdown',
        'mkd',
        'mkdn',
        'tex',
        'latex',
        'txt',
        'log',
        'json',
        'jsonl',
        'xml',
        'yaml',
        'yml',
        'toml',
        'ini',
        'conf',
        'css',
        'scss',
        'sql'
    ],
    source: [
        'c',
        'cc',
        'cpp',
        'cxx',
        'h',
        'hpp',
        'java',
        'go',
        'rs'
    ],
    image: [
        'png',
        'jpg',
        'jpeg',
        'gif',
        'webp',
        'avif',
        'bmp',
        'tif',
        'tiff',
        'heic',
        'heif',
        'ico',
        'svg'
    ],
    audio: [
        'mp3',
        'mp2',
        'mpga',
        'm4a',
        'm4b',
        'aac',
        'wav',
        'wave',
        'ogg',
        'oga',
        'opus',
        'flac',
        'aif',
        'aiff',
        'aifc',
        'caf',
        'alac',
        'mka',
        'au',
        'snd',
        'wma',
        'amr',
        'ac3',
        'weba'
    ],
    video: [
        'mp4',
        'm4v',
        'mov',
        'webm',
        'ogv',
        'mkv',
        'avi',
        'wmv',
        'mpg',
        'mpeg',
        'mpe',
        'm2v',
        '3gp',
        '3g2',
        'm2ts',
        'm2t',
        'mts',
        'vob',
        'flv',
        'f4v',
        'asf',
        'mxf'
    ]
};
const extensions = new Set(Object.values(SYSTEM_FILE_PREVIEW_FORMATS).flat());
const isSystemFilePreviewFilename = (filename)=>{
    if (filename.length > 255 || /[\\/]/u.test(filename) || [
        ...filename
    ].some((character)=>{
        const code = character.codePointAt(0) ?? 0;
        return code < 32 || code === 127;
    })) {
        return false;
    }
    const dot = filename.lastIndexOf('.');
    return dot >= 0 && extensions.has(filename.slice(dot + 1).toLowerCase());
};
/** The caller still validates origin, credentials, query and fragment before using this path. */ const isSystemFilePreviewResourcePath = (pathname)=>/^\/api\/(?:chat-file\/v1\/files|chat-image\/v1\/images)\/[^?#]+$/u.test(pathname);

;

export { SYSTEM_FILE_PREVIEW_FORMATS, extensions, isSystemFilePreviewFilename, isSystemFilePreviewResourcePath };
