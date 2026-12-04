
const INDEPENDENT_HOST_FIELDS = new Set([
    'failureKind',
    'errorCode',
    'exitCode',
    'exitCodeHex',
    'exitCodeOwner',
    'observedExitCode',
    'observedExitSource',
    'observedExceptionCode',
    'observedFatalMarker',
    'managedExitReason',
    'managedExitAfterTermination',
    'rpcOutputFailureHResult',
    'rpcOutputFailureAfterTermination',
    'miniDumpCaptureReason',
    'startupStdoutCaptureOutcome',
    'exitSignal',
    'terminationRequested',
    'exitAfterTerminationRequested',
    'handshakeState',
    'managedFailureKind',
    'managedFailureHResult',
    'managedFailureAfterTermination',
    'standardErrorFailureKind',
    'standardErrorFailureHResult',
    'miniDumpWorkerExitCode',
    'miniDumpWorkerProgressStatus',
    'miniDumpWorkerStage',
    'fullDumpWorkerExitCode',
    'fullDumpWorkerProgressStatus',
    'fullDumpWorkerStage',
    'fatalStderrObserved',
    'fatalStderrPhase',
    'fatalStderrKind',
    'fatalStderrHResult',
    'fatalStderrAfterTerminationRequested',
    'captureId',
    'captureLaunchAttemptId',
    'observedProcessId',
    'miniDumpStatus',
    'fullDumpStatus',
    'miniDumpCaptured',
    'fullDumpCaptured',
    'fatalStderrCaptured',
    'miniDumpUploadStatus',
    'fullDumpUploadStatus',
    'fatalStderrUploadStatus',
    'miniDumpDiagnosticUploadId',
    'fullDumpDiagnosticUploadId',
    'fatalStderrDiagnosticUploadId',
    'miniDumpLogUploadId',
    'fullDumpLogUploadId',
    'fatalStderrLogUploadId'
]);
const getPlatformHostFailurePayload = (snapshot, reader, connection)=>{
    const host = {};
    // The startup DTO already contains only safe values. Its prefix is redundant under `host`.
    for (const [key, value] of Object.entries(snapshot)){
        if (value === undefined || !key.startsWith('nativeHost')) {
            continue;
        }
        const field = key.slice('nativeHost'.length).replace(/^Stdout/u, 'StandardOutput').replace(/^Stderr/u, 'StandardError');
        if (field.length > 0) {
            host[`${field[0].toLowerCase()}${field.slice(1)}`] = value;
        }
    }
    const { firstObserver, pendingMethods, structure, ...failure } = reader ?? {};
    // Node Logs serializes nested payload objects into one Sentry string. A sensitive-looking
    // method or parser category can redact that whole string, so keep independent safe scalars.
    const readerAttributes = reader ? {
        reader_stage: reader.stage,
        reader_error_type: reader.errorType,
        reader_bytes: reader.bytes,
        reader_fragments: reader.fragments,
        reader_sequence: reader.sequence,
        reader_shape: reader.shape,
        reader_pending_count: reader.pendingCount,
        reader_pending_overflow: reader.pendingOverflow,
        reader_observer_failures: reader.observerFailures
    } : {};
    if (reader?.reason !== undefined) {
        readerAttributes.reader_reason = reader.reason;
    }
    if (reader?.position !== undefined) {
        readerAttributes.reader_position = reader.position;
    }
    if (reader?.method !== undefined) {
        readerAttributes.reader_method = reader.method;
    }
    if (reader?.lastMethod !== undefined) {
        readerAttributes.reader_last_method = reader.lastMethod;
    }
    if (structure !== undefined) {
        readerAttributes.reader_structure_first = structure.first;
        readerAttributes.reader_structure_last = structure.last;
        readerAttributes.reader_structure_characters = structure.characters;
        readerAttributes.reader_structure_complete = structure.complete;
        readerAttributes.reader_structure_depth = structure.depth;
        readerAttributes.reader_structure_mismatch = structure.mismatch;
        readerAttributes.reader_structure_open_string = structure.openString;
        readerAttributes.reader_structure_open_escape = structure.openEscape;
        readerAttributes.reader_structure_string_control = structure.stringControl;
        readerAttributes.reader_structure_trailing_content = structure.trailingContent;
    }
    if (firstObserver !== undefined) {
        readerAttributes.reader_first_observer_stage = firstObserver.stage;
        readerAttributes.reader_first_observer_operation = firstObserver.operation;
        readerAttributes.reader_first_observer_error_type = firstObserver.errorType;
        readerAttributes.reader_first_observer_bytes = firstObserver.bytes;
        readerAttributes.reader_first_observer_fragments = firstObserver.fragments;
        readerAttributes.reader_first_observer_sequence = firstObserver.sequence;
    }
    return {
        host,
        ...connection ?? {},
        ...connection ? Object.fromEntries(Object.entries(host).filter(([key, value])=>INDEPENDENT_HOST_FIELDS.has(key) && (typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number')).map(([key, value])=>[
                `host_${key.replace(/[A-Z]/gu, (character)=>`_${character.toLowerCase()}`)}`,
                value
            ])) : {},
        ...readerAttributes,
        ...reader ? {
            // Keep classification readable when Sentry scrubs the full snapshot as one string.
            readerStage: reader.stage,
            readerErrorType: reader.errorType,
            readerBytes: reader.bytes,
            ...reader.reason === undefined ? {} : {
                readerReason: reader.reason
            },
            ...reader.position === undefined ? {} : {
                readerPosition: reader.position
            },
            reader: {
                ...failure,
                ...structure ? {
                    structure: {
                        ...structure
                    }
                } : {},
                pendingMethods: [
                    ...pendingMethods ?? []
                ],
                ...firstObserver ? {
                    firstObserver: {
                        ...firstObserver
                    }
                } : {}
            }
        } : {}
    };
};
const asError = (error)=>{
    if (error instanceof Error) {
        return error;
    }
    return new Error(String(error));
};
const utils_assertNonEmpty = (value, name)=>{
    if (value.trim().length === 0) {
        throw new TypeError(`${name} must not be empty`);
    }
    return value;
};

;

export { INDEPENDENT_HOST_FIELDS, getPlatformHostFailurePayload, asError, utils_assertNonEmpty };
