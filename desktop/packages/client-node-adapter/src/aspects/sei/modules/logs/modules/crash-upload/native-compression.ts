import { CrashUploadFailure } from './type';
import * as external_node_stream_ from 'node:stream';
import * as external_node_module_namespaceObject from 'node:module';
import * as external_node_path_ from 'node:path';
import * as external_electron_ from 'electron';
import * as external_node_child_process_namespaceObject from 'node:child_process';








// A fixed, credential-free encoder. Keeping Rust in its own process lets timeout
// kill its CPU work rather than merely cancelling the JavaScript stream bridge.
const ENCODER_SCRIPT = `
const { dirname, join } = require('node:path');
const { pipeline } = require('node:stream/promises');
try {
  const entry = process.argv[1];
  const binding = require(join(dirname(entry), 'index.js'));
  if (typeof binding.xz?.compressStream !== 'function') process.exit(1);
  const codec = require(entry);
  const compressor = codec.createCompressStream({ preset: Number(process.argv[2]) });
  process.stderr.write('ready\\n');
  pipeline(process.stdin, compressor, process.stdout)
    .catch(() => { process.exitCode = 1; });
} catch { process.exit(1); }
`;
class NativeDumpCompressor extends external_node_stream_.Duplex {
    constructor(child){
        super(), this.child = child, this.closedChild = false;
        const killChild = ()=>{
            child.kill('SIGKILL');
        };
        process.once('exit', killChild);
        child.once('close', ()=>process.removeListener('exit', killChild));
        child.stdin.on('error', ()=>this.destroy(new CrashUploadFailure('archive', 'archive_failed')));
        child.stdout.on('error', ()=>this.destroy(new CrashUploadFailure('archive', 'archive_failed')));
        child.stderr.on('error', ()=>this.destroy(new CrashUploadFailure('archive', 'archive_failed')));
        child.stdout.on('data', (bytes)=>{
            if (!this.push(bytes)) {
                child.stdout.pause();
            }
        });
        child.stdout.on('end', ()=>this.push(null));
        child.on('error', ()=>this.destroy(new CrashUploadFailure('archive', 'compression_unavailable')));
        child.on('close', (code)=>{
            this.closedChild = true;
            if (code !== 0 && !this.destroyed) {
                this.destroy(new CrashUploadFailure('archive', 'archive_failed'));
            }
        });
    }
    _read() {
        this.child.stdout.resume();
    }
    _write(chunk, encoding, callback) {
        this.child.stdin.write(chunk, encoding, callback);
    }
    _final(callback) {
        this.child.stdin.end();
        if (this.closedChild) {
            callback();
            return;
        }
        this.child.once('close', ()=>callback());
    }
    _destroy(error, callback) {
        this.child.stdin.destroy();
        this.child.stdout.destroy();
        this.child.stderr.destroy();
        if (this.closedChild) {
            callback(error);
            return;
        }
        // On Windows SIGKILL maps to TerminateProcess. Do not release the queue lock
        // until close confirms the native encoder and its inherited pipes are gone.
        this.child.once('close', ()=>callback(error));
        this.child.kill('SIGKILL');
    }
}
/** Lazy Windows-artifact dependency; other platforms never start or load this addon. */ const createNativeDumpCompressor = async (preset)=>{
    try {
        const require = (0,external_node_module_namespaceObject.createRequire)((0,external_node_path_.join)(external_electron_.app.getAppPath(), 'package.json'));
        const entry = require.resolve('@napi-rs/lzma/xz');
        const environment = {
            ELECTRON_RUN_AS_NODE: '1'
        };
        // The encoder needs OS/DLL/temp locations, never account credentials or
        // NODE_OPTIONS/NODE_PATH/NAPI/WASM overrides inherited from the application.
        for (const name of [
            'SystemRoot',
            'WINDIR',
            'TEMP',
            'TMP'
        ]){
            const value = process.env[name];
            if (value !== undefined) {
                environment[name] = value;
            }
        }
        const child = (0,external_node_child_process_namespaceObject.spawn)(process.execPath, [
            '-e',
            ENCODER_SCRIPT,
            entry,
            String(preset)
        ], {
            env: environment,
            windowsHide: true,
            stdio: [
                'pipe',
                'pipe',
                'pipe'
            ]
        });
        const stream = new NativeDumpCompressor(child);
        await new Promise((resolve, reject)=>{
            const timer = setTimeout(()=>{
                stream.destroy(new CrashUploadFailure('archive', 'compression_unavailable'));
            }, 5000);
            const fail = ()=>{
                clearTimeout(timer);
                reject(new CrashUploadFailure('archive', 'compression_unavailable'));
            };
            stream.once('error', fail);
            child.stderr.once('data', (bytes)=>{
                clearTimeout(timer);
                if (bytes.toString('ascii') !== 'ready\n') {
                    stream.destroy(new CrashUploadFailure('archive', 'compression_unavailable'));
                    return;
                }
                resolve();
            });
        });
        return stream;
    } catch (error) {
        if (error instanceof CrashUploadFailure) {
            throw error;
        }
        throw new CrashUploadFailure('archive', 'compression_unavailable', {
            cause: error
        });
    }
};

;

export { ENCODER_SCRIPT, NativeDumpCompressor, createNativeDumpCompressor };
