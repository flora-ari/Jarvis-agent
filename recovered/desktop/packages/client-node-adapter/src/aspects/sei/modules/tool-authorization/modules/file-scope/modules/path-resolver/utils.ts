import * as external_node_path_ from 'node:path';



// Colons after the drive letter address alternate streams; trailing dots/spaces are Win32 aliases.
// A standalone "." remains valid for the existing root-relative tools.
const WINDOWS_PATH_GUARD_PATTERN = '(?!.*:.*:)(?:(?=[A-Za-z]:)|(?!.*:))(?!.*[^\\\\/]\\.(?:[\\\\/]|$))(?!.* (?:[\\\\/]|$))';
// Standard drive and UNC paths, excluding the Windows device namespaces.
const WINDOWS_ABSOLUTE_PATH_PATTERN = `${WINDOWS_PATH_GUARD_PATTERN}(?:[A-Za-z]:[\\\\/]|[\\\\/]{2}(?![?.][\\\\/])[^\\\\/\\u0000]+[\\\\/][^\\\\/\\u0000]+(?:[\\\\/]|$))[^\\u0000]*`;
const windowsAbsolutePath = new RegExp(`^${WINDOWS_ABSOLUTE_PATH_PATTERN}$`, 'u');
const windowsPathGuard = new RegExp(`^${WINDOWS_PATH_GUARD_PATTERN}`, 'u');
const isWindowsAbsolutePath = (value)=>windowsAbsolutePath.test(value);
/** Configured paths use the host filesystem; Windows paths also remain testable on other hosts. */ const utils_filePath = (value)=>isWindowsAbsolutePath(value) ? external_node_path_.win32 : external_node_path_;
const isAbsoluteFilePath = (value)=>utils_filePath(value).isAbsolute(value);
const isSupportedWindowsPath = (value)=>{
    if (!windowsPathGuard.test(value)) {
        return false;
    }
    if (!external_node_path_.win32.isAbsolute(value) && !/^[A-Za-z]:/u.test(value)) {
        return true;
    }
    return isWindowsAbsolutePath(value) || external_node_path_.sep === '/' && external_node_path_.isAbsolute(value) && !value.startsWith('//');
};
const isWithinPath = (root, target)=>{
    const paths = utils_filePath(root);
    const remainder = paths.relative(root, target);
    return remainder === '' || !remainder.startsWith(`..${paths.sep}`) && remainder !== '..' && !paths.isAbsolute(remainder);
};
/** Earlier roots win equal-path ties; deeper roots always win over their parent. */ const classifyNamedFileRoot = (path, boundaries)=>{
    let match = null;
    for (const boundary of boundaries){
        if (isWithinPath(boundary.path, path) && (!match || boundary.path.length > match.path.length)) {
            match = boundary;
        }
    }
    return match?.root ?? null;
};

;

export { WINDOWS_PATH_GUARD_PATTERN, WINDOWS_ABSOLUTE_PATH_PATTERN, windowsAbsolutePath, windowsPathGuard, isWindowsAbsolutePath, utils_filePath, isAbsoluteFilePath, isSupportedWindowsPath, isWithinPath, classifyNamedFileRoot };
