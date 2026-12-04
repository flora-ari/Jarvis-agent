import { withConsoleOutput } from '../../../console-output/index';
import * as external_node_console_ from 'node:console';




/** Diagnostic stderr failures must not escape into the application lifecycle. */ class AdapterStderrLogSink {
    constructor(stream = process.stderr){
        this.stream = stream;
        this.output = new external_node_console_.Console({
            stdout: stream,
            stderr: stream,
            ignoreErrors: true,
            colorMode: false
        });
    }
    write(line) {
        // formatLogLine supplies the final LF; Console appends it again. A fixed format keeps
        // percent signs in the message literal while preserving embedded/trailing newlines.
        withConsoleOutput(this.stream, ()=>{
            this.output.log('%s', line.slice(0, -1));
        });
    }
}

;

export { AdapterStderrLogSink };
