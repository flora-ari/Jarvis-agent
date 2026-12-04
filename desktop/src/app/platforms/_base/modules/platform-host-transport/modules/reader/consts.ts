
const PLATFORM_HOST_READ_FAILURE_MESSAGES = {
    utf8_decode: 'Platform host returned invalid UTF-8 NDJSON',
    json_parse: 'Platform host returned invalid JSON NDJSON',
    message_shape: 'Platform host returned a non-object NDJSON message',
    consumer_callback: 'Platform host NDJSON consumer failed',
    stream_error: 'Platform host NDJSON input failed',
    unterminated_frame: 'Platform host closed with an unterminated NDJSON message',
    frame_limit: 'Platform host NDJSON message exceeds the size limit'
};

;

export { PLATFORM_HOST_READ_FAILURE_MESSAGES };
