import * as external_node_path_ from 'node:path';
import * as external_node_net_ from 'node:net';
import * as external_node_timers_promises_namespaceObject from 'node:timers/promises';





const GUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/u;
const NONCE = /^[\da-f]{32}$/u;
const windowsUpdateTrial = (platform = process.platform, executable = process.execPath, environment = process.env)=>{
    if (platform !== 'win32') return undefined;
    const id = environment.TODAY_UPDATE_TRIAL_ID;
    const pipe = environment.TODAY_UPDATE_TRIAL_PIPE;
    if (!id || !GUID.test(id) || !pipe) return undefined;
    const directory = external_node_path_.win32.dirname(executable);
    const prefix = `TodayUpdateTrial-${id}-`;
    if (external_node_path_.win32.basename(directory) !== id || external_node_path_.win32.basename(external_node_path_.win32.dirname(directory)).toLowerCase() !== 'versions' || !pipe.startsWith(prefix) || !NONCE.test(pipe.slice(prefix.length))) return undefined;
    return {
        id,
        pipe
    };
};
const sendReady = (pipe, message)=>new Promise((resolve)=>{
        const socket = (0,external_node_net_.createConnection)(`\\\\.\\pipe\\${pipe}`);
        socket.setTimeout(1500, ()=>socket.destroy());
        socket.on('error', ()=>resolve(false));
        socket.on('close', ()=>resolve(false));
        // Keep the handle open until the broker reads and authenticates this
        // message. A local write callback only confirms a copy to the OS buffer.
        socket.once('connect', ()=>socket.write(message, 'ascii'));
        let reply = '';
        socket.on('data', (data)=>{
            reply += data.toString('ascii');
            if (reply === 'OK\n') resolve(true);
            if (!'OK\n'.startsWith(reply) || reply === 'OK\n') socket.destroy();
        });
    });
const signalWindowsUpdateTrialReady = async (window)=>{
    const trial = windowsUpdateTrial();
    if (!trial) return;
    // Only the main app surface calls this after loading its page. A native or
    // Chromium splash, a process handoff, or another running instance cannot ACK.
    for(let attempt = 0; attempt < 4; attempt++){
        if (window.isDestroyed() || !window.isVisible()) return;
        const handle = window.getNativeWindowHandle();
        if (handle.length !== 4 && handle.length !== 8) return;
        const hwnd = handle.length === 8 ? handle.readBigUInt64LE() : BigInt(handle.readUInt32LE());
        if (!hwnd) return;
        if (await sendReady(trial.pipe, `READY ${trial.id} ${process.pid} ${hwnd.toString(16)}\n`)) {
            delete process.env.TODAY_UPDATE_TRIAL_ID;
            delete process.env.TODAY_UPDATE_TRIAL_PIPE;
            return;
        }
        await (0,external_node_timers_promises_namespaceObject.setTimeout)(200);
    }
};

;

export { GUID, NONCE, windowsUpdateTrial, sendReady, signalWindowsUpdateTrialReady };
