import { asObject } from './utils';
import { FILE_TOOL_PATH_FIELDS } from './consts';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { base_ToolFileRoot } from '../../../../../../../../platform-interface/contract/base';
import { FILE_ROOT_TOOL_IDS } from './consts';
import { isAbsoluteFilePath } from './modules/path-resolver/utils';
import { isSupportedWindowsPath } from './modules/path-resolver/utils';
import { isWindowsAbsolutePath } from './modules/path-resolver/utils';
import { utils_filePath } from './modules/path-resolver/utils';
import { classifyNamedFileRoot } from './modules/path-resolver/utils';
import { isWithinPath } from './modules/path-resolver/utils';
import { windowsFileScopeDiagnostic } from './diagnostics';
import { resolveFileSchema } from './schema';
import { restrictPathSchema } from './schema';
import { replaceFileSchema } from './schema';
import { WINDOWS_PATH_GUARD_PATTERN } from './modules/path-resolver/utils';
import { pathPrefixPattern } from './utils';
import { WINDOWS_ABSOLUTE_PATH_PATTERN } from './modules/path-resolver/utils';
import { CROSS_PLATFORM_INTERFACE } from '../../../../../../consts/identifiers';
import { FileAuthorizationPathResolver } from './modules/path-resolver/index';
import { RuntimeDiagnosticRecorder } from '../../../logs/modules/runtime-diagnostics/modules/recorder/index';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';















class FileToolAuthorization {
    async allows(toolId, input, roots, invocationId) {
        return await this.authorizeArguments(toolId, input, roots, invocationId) !== undefined;
    }
    async authorizeRemoteArguments(toolId, input, roots, invocationId) {
        return await this.authorizeArguments(toolId, input, roots, invocationId, true);
    }
    async authorizeArguments(toolId, input, roots, invocationId, allowRerouting = false) {
        if (!toolId.startsWith('fs.')) {
            return input;
        }
        const args = asObject(input);
        const fields = FILE_TOOL_PATH_FIELDS[toolId];
        if (!args || roots.length === 0) {
            return undefined;
        }
        const { platform } = await this.cpi.system.getSystemInfo();
        // Volume metadata spans the machine, so a single folder grant is insufficient.
        if (toolId === 'fs.volumes.list' && platform !== cpi_SystemPlatform.MacOS) {
            return roots.includes(base_ToolFileRoot.OtherFiles) ? input : undefined;
        }
        if (!fields) {
            return undefined;
        }
        // Metadata describes only the requested directory; it does not scan its descendants.
        const allowExcludedRootAncestors = toolId === 'fs.stat';
        if (platform !== cpi_SystemPlatform.MacOS && FILE_ROOT_TOOL_IDS.has(toolId)) {
            return await this.authorizeNamedRoot(toolId, args, roots, platform, invocationId, allowRerouting);
        }
        for (const field of fields){
            const value = args[field];
            const requestedPaths = typeof value === 'string' ? [
                value
            ] : value;
            if (!Array.isArray(requestedPaths) || requestedPaths.length === 0 || !requestedPaths.every((path)=>typeof path === 'string' && path.length > 0) || Array.isArray(value) && toolId !== 'fs.trash') {
                return undefined;
            }
            for (const path of requestedPaths){
                if (platform !== cpi_SystemPlatform.MacOS && path.startsWith('~/')) {
                    return undefined;
                }
                let allowed = false;
                const relativeRoot = platform === cpi_SystemPlatform.MacOS ? undefined : base_ToolFileRoot.Documents;
                for (const root of roots){
                    if (await this.paths.isWithin(path, root, relativeRoot, platform, allowExcludedRootAncestors)) {
                        allowed = true;
                        break;
                    }
                }
                if (!allowed) {
                    return undefined;
                }
            }
        }
        return input;
    }
    async authorizeNamedRoot(toolId, args, roots, platform, invocationId, allowRerouting) {
        const windows = platform === cpi_SystemPlatform.Windows;
        const requestedRoot = Object.values(base_ToolFileRoot).find((root)=>root === args['root']);
        const path = args['path'] ?? '';
        const allowExcludedRootAncestors = toolId === 'fs.stat' || toolId === 'fs.list';
        const validPath = typeof path === 'string' && !path.startsWith('~/') && (toolId !== 'fs.read' || path.length > 0);
        let denial;
        if (!requestedRoot || !roots.includes(requestedRoot)) {
            denial = {
                reason: 'requested_root_not_granted',
                stage: 'request'
            };
        } else if (!validPath || isAbsoluteFilePath(path) && !(windows && requestedRoot === base_ToolFileRoot.OtherFiles)) {
            denial = {
                reason: 'invalid_path',
                stage: 'request'
            };
        } else {
            try {
                const allowed = await this.paths.isWithin(path, requestedRoot, requestedRoot, platform, allowExcludedRootAncestors, (failure)=>{
                    denial = failure;
                });
                if (allowed) {
                    return args;
                }
            } catch (error) {
                if (denial) {
                    this.recordWindowsDecision(invocationId, windows, toolId, requestedRoot, path, denial);
                }
                throw error;
            }
        }
        if (windows && allowRerouting && requestedRoot && validPath && denial && denial.reason !== 'path_lookup_failed') {
            const alternative = await this.windowsAlternateRoot(path, requestedRoot);
            if (!alternative || toolId === 'fs.read' && alternative.path.length === 0) {
                denial = {
                    ...denial,
                    rerouteDenial: 'no_alternate_root'
                };
            } else if (!roots.includes(alternative.root)) {
                denial = {
                    ...denial,
                    matchedRoot: alternative.root,
                    rerouteDenial: 'alternate_root_not_granted'
                };
            } else {
                const { root, target } = alternative;
                let alternateFailure;
                const allowed = await this.paths.isWithin(target, root, root, platform, allowExcludedRootAncestors, (failure)=>{
                    alternateFailure = failure;
                });
                if (allowed) {
                    this.recordWindowsDecision(invocationId, windows, toolId, requestedRoot, target, denial, root);
                    return {
                        ...args,
                        root,
                        path: alternative.path
                    };
                }
                denial = {
                    ...alternateFailure?.reason === 'path_lookup_failed' ? alternateFailure : denial,
                    rerouteDenial: 'alternate_scope_denied'
                };
            }
        }
        if (denial) {
            this.recordWindowsDecision(invocationId, windows, toolId, args['root'], path, denial);
        }
        return undefined;
    }
    async windowsAlternateRoot(path, requestedRoot) {
        if (!isSupportedWindowsPath(path) || path.includes('\0') || path.split(/[\\/]/u).includes('..') || /^~(?:[\\/]|$)/u.test(path)) {
            return undefined;
        }
        try {
            const base = isWindowsAbsolutePath(path) ? path : this.paths.rootPath(requestedRoot);
            if (!isWindowsAbsolutePath(base)) {
                return undefined;
            }
            // Resolve relative input against the root the agent named, preserving the target.
            const target = utils_filePath(base).resolve(base, path);
            const root = classifyNamedFileRoot(target, await this.paths.namedRootBoundaries()) ?? base_ToolFileRoot.OtherFiles;
            if (root === requestedRoot) {
                return undefined;
            }
            if (root === base_ToolFileRoot.OtherFiles) {
                return {
                    root,
                    path: target,
                    target
                };
            }
            const configuredRoot = this.paths.rootPath(root);
            // Native also uses the configured root, so keep the original lexical path.
            if (isWindowsAbsolutePath(configuredRoot) && isWithinPath(configuredRoot, target)) {
                return {
                    root,
                    path: utils_filePath(configuredRoot).relative(configuredRoot, target),
                    target
                };
            }
        } catch  {
        // An unavailable folder configuration cannot establish an alternate scope.
        }
        return undefined;
    }
    recordWindowsDecision(invocationId, windows, toolId, root, path, denial, effectiveRoot) {
        if (!windows || !invocationId) {
            return;
        }
        try {
            this.diagnostics.record(windowsFileScopeDiagnostic(invocationId, toolId, root, path, denial, (folder)=>this.paths.rootPath(folder), effectiveRoot));
        } catch  {
        // Diagnostic collection must not affect the authorization decision.
        }
    }
    async restrictRegistration(registration, roots) {
        if (!registration.id.startsWith('fs.')) {
            return registration;
        }
        const fields = FILE_TOOL_PATH_FIELDS[registration.id];
        const { platform } = await this.cpi.system.getSystemInfo();
        if (registration.id === 'fs.volumes.list' && platform !== cpi_SystemPlatform.MacOS) {
            return {
                ...registration,
                enabled: registration.enabled && roots.includes(base_ToolFileRoot.OtherFiles)
            };
        }
        if (!fields || roots.length === 0) {
            return {
                ...registration,
                enabled: false
            };
        }
        const resolved = resolveFileSchema(registration.inputSchema);
        const properties = asObject(resolved?.schema['properties']);
        if (!resolved || !properties) {
            return {
                ...registration,
                enabled: false
            };
        }
        const inputSchema = resolved.schema;
        const usesNamedRoot = platform !== cpi_SystemPlatform.MacOS && FILE_ROOT_TOOL_IDS.has(registration.id);
        const scopedProperties = {
            ...properties
        };
        const required = new Set(Array.isArray(inputSchema['required']) ? inputSchema['required'] : []);
        const pattern = await this.pathPattern(roots, platform, usesNamedRoot, registration.id === 'fs.stat' || usesNamedRoot && registration.id === 'fs.list');
        const allOf = Array.isArray(inputSchema['allOf']) ? [
            ...inputSchema['allOf']
        ] : [];
        if (usesNamedRoot) {
            const rootProperty = asObject(properties['root']);
            const rootSchema = rootProperty ? resolveFileSchema(registration.inputSchema, rootProperty)?.schema : null;
            if (!rootProperty || !rootSchema) {
                return {
                    ...registration,
                    enabled: false
                };
            }
            const declaredRoots = rootSchema['enum'];
            const allowedRoots = roots.filter((root)=>!Array.isArray(declaredRoots) || declaredRoots.includes(root));
            if (rootProperty['$ref'] !== undefined) {
                scopedProperties['root'] = {
                    allOf: [
                        rootProperty,
                        {
                            enum: allowedRoots
                        }
                    ]
                };
            } else {
                scopedProperties['root'] = {
                    ...rootProperty,
                    enum: allowedRoots
                };
            }
            required.add('root');
            if (allowedRoots.length === 0) {
                return {
                    ...registration,
                    enabled: false
                };
            }
            for (const root of allowedRoots){
                allOf.push({
                    if: {
                        properties: {
                            root: {
                                const: root
                            }
                        }
                    },
                    then: {
                        properties: {
                            path: {
                                pattern: await this.rootRelativePattern(root, platform, registration.id === 'fs.stat' || registration.id === 'fs.list')
                            }
                        }
                    }
                });
            }
        }
        for (const field of fields){
            if (usesNamedRoot && properties[field] === undefined && registration.id !== 'fs.read') {
                continue;
            }
            const restricted = restrictPathSchema(properties[field], pattern, registration.inputSchema);
            if (!restricted) {
                return {
                    ...registration,
                    enabled: false
                };
            }
            scopedProperties[field] = restricted;
            if (!usesNamedRoot) {
                required.add(field);
            }
        }
        return {
            ...registration,
            inputSchema: replaceFileSchema(registration.inputSchema, resolved.path, {
                ...inputSchema,
                properties: scopedProperties,
                required: [
                    ...required
                ],
                ...allOf.length === 0 ? {} : {
                    allOf
                }
            })
        };
    }
    async pathPattern(roots, platform, usesNamedRoot, allowExcludedRootAncestors) {
        const windows = platform === cpi_SystemPlatform.Windows;
        const separator = windows ? '[\\\\/]' : '/';
        const noTraversal = `${windows ? WINDOWS_PATH_GUARD_PATTERN : ''}(?!.*(?:^|${separator})\\.\\.(?:${separator}|$))`;
        const relativePath = `(?!${separator}|[A-Za-z]:|~(?:${separator}|$))[^\\u0000]*`;
        if (usesNamedRoot) {
            const absolute = windows && roots.includes(base_ToolFileRoot.OtherFiles) ? `|${await this.windowsOtherFilesPattern(allowExcludedRootAncestors)}` : '';
            return `^${noTraversal}(?:${relativePath}${absolute})$`;
        }
        const prefixes = [];
        for (const root of roots){
            if (windows && root === base_ToolFileRoot.OtherFiles) {
                prefixes.push(await this.windowsOtherFilesPattern(allowExcludedRootAncestors));
                continue;
            }
            const rootPath = this.paths.rootPath(root);
            const values = [
                ...await this.paths.rootPaths(root, platform)
            ];
            if (platform === cpi_SystemPlatform.MacOS) {
                if (root === base_ToolFileRoot.OtherFiles) {
                    values.push('~');
                }
                const homeRelative = (0,external_node_path_.relative)(this.paths.homePath(), rootPath);
                if (homeRelative && !homeRelative.startsWith(`..${external_node_path_.sep}`) && homeRelative !== '..' && !(0,external_node_path_.isAbsolute)(homeRelative)) {
                    values.push(`~/${homeRelative}`);
                }
            }
            const scoped = values.map((value)=>pathPrefixPattern(value, windows));
            const excludedPaths = await this.paths.excludedRootPaths(root);
            if (excludedPaths.length > 0) {
                const excluded = [
                    ...excludedPaths
                ];
                const home = this.paths.homePath();
                if (platform === cpi_SystemPlatform.MacOS) {
                    for (const path of excludedPaths){
                        const homeRelative = (0,external_node_path_.relative)(home, path);
                        if (homeRelative && !homeRelative.startsWith(`..${external_node_path_.sep}`) && !(0,external_node_path_.isAbsolute)(homeRelative)) {
                            excluded.push(`~/${homeRelative}`);
                        }
                    }
                }
                const exclusions = excluded.map((value)=>pathPrefixPattern(value, windows)).join('|');
                const ancestors = new Set();
                for (const path of (await this.paths.rootPaths(root, platform))){
                    if (excludedPaths.some((excludedPath)=>{
                        const remainder = (0,external_node_path_.relative)(path, excludedPath);
                        return remainder && !remainder.startsWith(`..${external_node_path_.sep}`) && !(0,external_node_path_.isAbsolute)(remainder);
                    })) {
                        ancestors.add(path);
                        if (platform === cpi_SystemPlatform.MacOS) {
                            const homeRelative = (0,external_node_path_.relative)(home, path);
                            if (homeRelative === '') {
                                ancestors.add('~');
                            } else if (!homeRelative.startsWith(`..${external_node_path_.sep}`) && !(0,external_node_path_.isAbsolute)(homeRelative)) {
                                ancestors.add(`~/${homeRelative}`);
                            }
                        }
                    }
                }
                for (const excludedPath of excludedPaths){
                    const homeRelative = (0,external_node_path_.relative)(home, excludedPath);
                    if (homeRelative.startsWith(`..${external_node_path_.sep}`) || (0,external_node_path_.isAbsolute)(homeRelative)) {
                        continue;
                    }
                    const components = homeRelative.split(external_node_path_.sep);
                    while(components.length > 1){
                        components.pop();
                        ancestors.add(`${home}${external_node_path_.sep}${components.join(external_node_path_.sep)}`);
                        if (platform === cpi_SystemPlatform.MacOS) {
                            ancestors.add(`~/${components.join('/')}`);
                        }
                    }
                }
                if (platform === cpi_SystemPlatform.MacOS && root === base_ToolFileRoot.OtherFiles) {
                    ancestors.add('~');
                }
                const ancestorPattern = [
                    ...ancestors
                ].map((value)=>pathPrefixPattern(value, windows)).join('|');
                const ancestorExclusion = !allowExcludedRootAncestors && ancestorPattern ? `(?!(?:${ancestorPattern})${separator}?$)` : '';
                const exclusion = `(?!(?:${exclusions})(?:${separator}|$))${ancestorExclusion}`;
                prefixes.push(`${exclusion}(?:${scoped.join('|')})`);
            } else {
                prefixes.push(...scoped);
            }
        }
        const absolutePath = `(?:${prefixes.join('|')})(?:${separator}[^\\u0000]*)?`;
        if (platform !== cpi_SystemPlatform.MacOS && roots.includes(base_ToolFileRoot.Documents)) {
            const scopedRelativePattern = await this.rootRelativePattern(base_ToolFileRoot.Documents, platform);
            return `^${noTraversal}(?:${absolutePath}|${scopedRelativePattern.slice(1, -1)})$`;
        }
        return `^${noTraversal}${absolutePath}$`;
    }
    async rootRelativePattern(root, platform, allowExcludedRootAncestors = false) {
        const windows = platform === cpi_SystemPlatform.Windows;
        const separator = windows ? '[\\\\/]' : '/';
        const prefixes = [];
        let excludesRelativeRoot = false;
        const excludedPaths = await this.paths.excludedRootPaths(root);
        for (const rootPath of (await this.paths.rootPaths(root))){
            for (const path of excludedPaths){
                const rootRelative = utils_filePath(rootPath).relative(rootPath, path);
                if (rootRelative === '') {
                    excludesRelativeRoot = true;
                    continue;
                }
                if (isWithinPath(rootPath, path)) {
                    prefixes.push(pathPrefixPattern(rootRelative, windows));
                }
            }
        }
        const exclusion = prefixes.length > 0 ? `(?!(?:${prefixes.join('|')})(?:${separator}|$))` : '';
        const relativePattern = excludesRelativeRoot ? '(?!)' : `${exclusion}(?!.*(?:^|${separator})\\.\\.(?:${separator}|$))(?!${separator}|[A-Za-z]:|~(?:${separator}|$))[^\\u0000]*`;
        const absolute = windows && root === base_ToolFileRoot.OtherFiles ? `|${await this.windowsOtherFilesPattern(allowExcludedRootAncestors)}` : '';
        return `^${windows ? WINDOWS_PATH_GUARD_PATTERN : ''}(?:${relativePattern}${absolute})$`;
    }
    async windowsOtherFilesPattern(allowExcludedRootAncestors) {
        const separator = '[\\\\/]';
        const excluded = await this.paths.excludedRootPaths(base_ToolFileRoot.OtherFiles);
        const prefix = (value)=>pathPrefixPattern(value.replace(/[\\/]+$/u, ''), true);
        const exclusions = excluded.map((value)=>`${prefix(value)}(?:${separator}|$)`).join('|');
        const ancestors = new Set();
        if (!allowExcludedRootAncestors) {
            for (const value of excluded){
                const paths = utils_filePath(value);
                let ancestor = paths.dirname(value);
                while(ancestor !== value){
                    ancestors.add(`${prefix(ancestor)}${separator}?$`);
                    const parent = paths.dirname(ancestor);
                    if (parent === ancestor) {
                        break;
                    }
                    ancestor = parent;
                }
            }
        }
        const exclusion = exclusions ? `(?!(?:${exclusions}))` : '';
        const ancestorExclusion = ancestors.size > 0 ? `(?!(?:${[
            ...ancestors
        ].join('|')}))` : '';
        // Keep configured host roots usable when inspecting a catalog on another host.
        const configured = (await this.paths.rootPaths(base_ToolFileRoot.OtherFiles, cpi_SystemPlatform.Windows)).filter((value)=>!isWindowsAbsolutePath(value) && (0,external_node_path_.isAbsolute)(value)).map((value)=>`${pathPrefixPattern(value, true)}(?:${separator}[^\\u0000]*)?`);
        const absolute = [
            WINDOWS_ABSOLUTE_PATH_PATTERN,
            ...configured
        ].join('|');
        return `${exclusion}${ancestorExclusion}(?:${absolute})`;
    }
}
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof ICrossPlatformInterface === "undefined" ? Object : ICrossPlatformInterface)
], FileToolAuthorization.prototype, "cpi", void 0);
__decorate([
    inject(FileAuthorizationPathResolver),
    __metadata("design:type", typeof FileAuthorizationPathResolver === "undefined" ? Object : FileAuthorizationPathResolver)
], FileToolAuthorization.prototype, "paths", void 0);
__decorate([
    inject(RuntimeDiagnosticRecorder),
    __metadata("design:type", typeof RuntimeDiagnosticRecorder === "undefined" ? Object : RuntimeDiagnosticRecorder)
], FileToolAuthorization.prototype, "diagnostics", void 0);
FileToolAuthorization = __decorate([
    injectable()
], FileToolAuthorization);

;

export { FileToolAuthorization };
