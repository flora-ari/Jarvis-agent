import { promises_ } from '../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_child_process_namespaceObject from 'node:child_process';
import * as external_node_events_ from 'node:events';







// Chromium can leave non-CLOEXEC descriptors open. Close them before waiting so
// neither the helper nor the next AppImage retains the previous app's listeners.
// Only validated descriptor numbers enter eval; launch arguments stay positional.
const WAIT_FOR_EXIT = `for descriptor_path in /dev/fd/*; do
  descriptor="\${descriptor_path##*/}"
  case "$descriptor" in
    ''|0|1|2|*[!0-9]*) continue ;;
  esac
  eval "exec \${descriptor}>&-"
done
parent_pid="$1"
app_image="$2"
remaining="$3"
shift 3
while kill -0 "$parent_pid" 2>/dev/null; do
  [ "$remaining" -gt 0 ] || exit 1
  /bin/sleep 1
  remaining=$((remaining - 1))
done
exec "$app_image" "$@"`;
const scheduleLinuxAppImageRestart = async (options)=>{
    const { args, destination, environment, parentPid = process.pid, timeoutSeconds = 120 } = options;
    if (!(0,external_node_path_.isAbsolute)(destination) || destination.includes('\0')) {
        throw new Error('The AppImage restart executable must be an absolute path.');
    }
    if (!Number.isSafeInteger(parentPid) || parentPid <= 0 || !Number.isSafeInteger(timeoutSeconds) || timeoutSeconds <= 0) {
        throw new Error('Invalid AppImage restart wait configuration.');
    }
    const appImagePath = await (0,promises_.realpath)(destination);
    const appImageStat = await (0,promises_.stat)(appImagePath);
    if (!appImageStat.isFile()) {
        throw new Error('The AppImage restart executable must be a regular file.');
    }
    await (0,promises_.access)(appImagePath, external_node_fs_namespaceObject.constants.X_OK);
    // Electron's Linux relauncher sets NoNewPrivs, preventing AppImage FUSE mounts.
    // A detached system shell keeps the current privilege context and survives its mount.
    const helper = (0,external_node_child_process_namespaceObject.spawn)('/bin/bash', [
        // Ignore inherited Bash startup files, functions, and shell options.
        '-p',
        '-c',
        WAIT_FOR_EXIT,
        'today-appimage-restart',
        String(parentPid),
        appImagePath,
        String(timeoutSeconds),
        ...args
    ], {
        cwd: (0,external_node_path_.dirname)(appImagePath),
        detached: true,
        env: environment,
        stdio: 'ignore'
    });
    // A failed asynchronous spawn must reject before the current application quits.
    await (0,external_node_events_.once)(helper, 'spawn');
    helper.unref();
    return helper;
};

;

export { WAIT_FOR_EXIT, scheduleLinuxAppImageRestart };
