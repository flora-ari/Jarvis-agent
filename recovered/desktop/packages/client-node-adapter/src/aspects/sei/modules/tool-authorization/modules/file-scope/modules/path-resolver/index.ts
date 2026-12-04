import { base_ToolFileRoot } from '../../../../../../../../../../platform-interface/contract/base';
import { cpi_SystemPlatform } from '../../../../../../../../../../platform-interface/contract/cpi';
import { promises_ } from '../../../../../preferences/modules/runtime/index';
import { classifyNamedFileRoot } from './utils';
import { isWithinPath } from './utils';
import { isSupportedWindowsPath } from './utils';
import { isAbsoluteFilePath } from './utils';
import { utils_filePath } from './utils';
import * as external_electron_ from 'electron';
import * as external_node_path_ from 'node:path';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';









class FileAuthorizationPathResolver {
    rootPath(root) {
        if (root === base_ToolFileRoot.OtherFiles) {
            return this.homePath();
        }
        return external_electron_.app.getPath(root);
    }
    homePath() {
        return external_electron_.app.getPath('home');
    }
    async rootPaths(root, platform) {
        const configured = [
            this.rootPath(root)
        ];
        if (root === base_ToolFileRoot.OtherFiles && platform === cpi_SystemPlatform.MacOS) {
            configured.push('/Applications');
        }
        const paths = [];
        for (const path of configured){
            paths.push(path);
            try {
                paths.push(await (0,promises_.realpath)(path));
            } catch  {}
        }
        return [
            ...new Set(paths)
        ];
    }
    async otherFileExclusions() {
        return (await this.namedRootBoundaries()).map((boundary)=>boundary.path);
    }
    async namedRootBoundaries() {
        const paths = [];
        for (const root of [
            base_ToolFileRoot.Documents,
            base_ToolFileRoot.Downloads,
            base_ToolFileRoot.Desktop
        ]){
            paths.push(...(await this.rootPaths(root)).map((path)=>({
                    root,
                    path
                })));
        }
        return paths;
    }
    async excludedRootPaths(root) {
        const boundaries = await this.namedRootBoundaries();
        if (root === base_ToolFileRoot.OtherFiles) {
            return boundaries.map((boundary)=>boundary.path);
        }
        const selectedPaths = await this.rootPaths(root);
        return boundaries.filter((boundary)=>boundary.root !== root && classifyNamedFileRoot(boundary.path, boundaries) === boundary.root && selectedPaths.some((path)=>isWithinPath(path, boundary.path))).map((boundary)=>boundary.path);
    }
    async isWithin(path, root, relativeRoot, platform, allowExcludedRootAncestors = false, onDenied) {
        if (path.includes('\0') || path.split(/[\\/]/u).includes('..') || platform === cpi_SystemPlatform.Windows && !isSupportedWindowsPath(path)) {
            onDenied?.({
                reason: 'invalid_path',
                stage: 'request'
            });
            return false;
        }
        let expanded = path;
        if (path.startsWith('~/')) {
            expanded = (0,external_node_path_.join)(this.homePath(), path.slice(2));
        } else if (!isAbsoluteFilePath(path) && relativeRoot) {
            let base;
            try {
                base = this.rootPath(relativeRoot);
            } catch (error) {
                onDenied?.({
                    reason: 'path_lookup_failed',
                    stage: 'known_folder_lookup',
                    error
                });
                throw error;
            }
            expanded = utils_filePath(base).resolve(base, path);
        }
        if (!isAbsoluteFilePath(expanded)) {
            onDenied?.({
                reason: 'invalid_path',
                stage: 'request'
            });
            return false;
        }
        let stage = 'target_resolution';
        try {
            const target = utils_filePath(expanded).resolve(expanded);
            const targetPath = await this.resolveExistingAncestor(target);
            stage = 'known_folder_lookup';
            const boundaries = await this.namedRootBoundaries();
            if (root !== base_ToolFileRoot.OtherFiles) {
                const configuredRoot = classifyNamedFileRoot(target, boundaries);
                const resolvedRoot = classifyNamedFileRoot(targetPath, boundaries);
                if (configuredRoot !== root || resolvedRoot !== root) {
                    onDenied?.({
                        reason: 'outside_named_root',
                        stage: 'scope',
                        matchedRoot: (configuredRoot !== root ? configuredRoot : resolvedRoot) ?? undefined
                    });
                    return false;
                }
                if (!allowExcludedRootAncestors) {
                    const nestedRoot = boundaries.find((boundary)=>boundary.root !== root && classifyNamedFileRoot(boundary.path, boundaries) === boundary.root && (isWithinPath(target, boundary.path) || isWithinPath(targetPath, boundary.path)));
                    if (nestedRoot) {
                        onDenied?.({
                            reason: 'excluded_named_root',
                            stage: 'scope',
                            matchedRoot: nestedRoot.root
                        });
                        return false;
                    }
                }
            }
            if (root === base_ToolFileRoot.OtherFiles) {
                for (const { path: excluded, root: excludedRoot } of boundaries){
                    if (isWithinPath(excluded, target) || isWithinPath(excluded, targetPath) || !allowExcludedRootAncestors && (isWithinPath(target, excluded) || isWithinPath(targetPath, excluded))) {
                        onDenied?.({
                            reason: 'excluded_named_root',
                            stage: 'scope',
                            matchedRoot: excludedRoot
                        });
                        return false;
                    }
                }
                // On Windows this category spans all filesystem locations outside the named roots.
                if (platform === cpi_SystemPlatform.Windows) {
                    return true;
                }
            }
            const configuredRoots = await this.rootPaths(root, platform);
            stage = 'granted_root_realpath';
            for (const configuredRoot of configuredRoots){
                const rootPath = await (0,promises_.realpath)(configuredRoot);
                // Both the path acted on and its target must remain in the same permitted root.
                if ((isWithinPath(configuredRoot, target) || isWithinPath(rootPath, target)) && isWithinPath(rootPath, targetPath)) {
                    return true;
                }
            }
            onDenied?.({
                reason: 'outside_named_root',
                stage: 'scope'
            });
            return false;
        } catch (error) {
            onDenied?.({
                reason: 'path_lookup_failed',
                stage,
                error
            });
            return false;
        }
    }
    async resolveExistingAncestor(path) {
        try {
            return await (0,promises_.realpath)(path);
        } catch (error) {
            if (error.code !== 'ENOENT') {
                throw error;
            }
            // A dangling link must not be mistaken for a safe, newly created descendant.
            try {
                const metadata = await (0,promises_.lstat)(path);
                if (metadata.isSymbolicLink()) {
                    throw error;
                }
            } catch (inspectionError) {
                if (inspectionError === error || inspectionError.code !== 'ENOENT') {
                    throw inspectionError;
                }
            }
            const paths = utils_filePath(path);
            const parent = paths.dirname(path);
            if (parent === path) {
                throw error;
            }
            return paths.join(await this.resolveExistingAncestor(parent), paths.relative(parent, path));
        }
    }
}
FileAuthorizationPathResolver = __decorate([
    injectable()
], FileAuthorizationPathResolver);

;

export { FileAuthorizationPathResolver };
