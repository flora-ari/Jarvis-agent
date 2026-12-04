import { app } from 'electron';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolveDesktopLocalMode } from './local-mode.mjs';

// Read the selected app's metadata, not a cwd-relative file or the installed original.
const desktopMetadata = JSON.parse(readFileSync(join(app.getAppPath(), 'package.json'), 'utf8'));
const DESKTOP_LOCAL_RUNTIME = resolveDesktopLocalMode(desktopMetadata, process.env);
export { DESKTOP_LOCAL_RUNTIME };
