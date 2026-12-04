import { BaseDesktopPlatform } from '../_base/index';
import { resolvePlatformHostPath } from './utils';
import { assertPlatformHostExecutable } from './utils';
import { createWindowsPlatformHostEnvironment } from './utils';
import { PLATFORM_HOST_LOG_PREFIX } from './consts';
import { getOwnDiagnosticValue } from '../_base/modules/platform-host-transport/modules/diagnostics/utils';
import { ContextedError } from '../../../../packages/utils/src/error';
import { reportClientNodeStartupIntegrationError } from '../../../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/startup-failure/startup-integration-error';
import { DesktopConfiguration } from '../../modules/configuration/index';
import { DesktopPlatformSerialTask } from '../_base/modules/serial-task/index';
import { PlatformHostTransport } from '../_base/modules/platform-host-transport/index';
import { WindowsStatusMenuForeground } from './modules/foreground/index';
import { WindowsNativeMinidumps } from './modules/native-minidumps/index';
import { WindowsLaunchEvidence } from './modules/launch-evidence/index';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';



















class SelectedDesktopPlatform extends BaseDesktopPlatform {
    getStartupDiagnostics() {
        return {
            ...this.transport.getStartupDiagnostics(),
            ...this.minidumps.getCaptureDiagnostics()
        };
    }
    prepareStatusMenu() {
        this.foreground.grant(this.minidumps.processId(this.transport.processId));
    }
    readWindowsRegistryString(hive, subkey, valueName = '') {
        return this.foreground.readRegistryString(hive, subkey, valueName);
    }
    queryNativeProcessMemory(processId) {
        return this.foreground.queryProcessMemory(processId);
    }
    prepareCrashDiagnostics(launchAttemptId) {
        this.startupAttemptId = launchAttemptId;
        this.minidumps.prepare(launchAttemptId);
        try {
            this.launchEvidence.prepare(launchAttemptId);
        } catch  {
        // Optional evidence storage must not prevent Native startup.
        }
    }
    recordHostInitialization(outcome, error) {
        this.recordLaunchEvidence(outcome, error);
    }
    completeCrashDiagnostics() {
        this.minidumps.completeLaunch();
        this.transport.completeLaunchDiagnostics();
    }
    async waitForCrashDiagnostics() {
        await this.transport.waitForClose();
        await this.minidumps.waitForUploads();
        try {
            await this.launchEvidence.waitForPending();
        } catch  {
        // The durable evidence can be replayed on a later launch.
        }
    }
    hasPendingCrashDiagnostics() {
        if (this.minidumps.hasPendingCrashDiagnostics()) {
            return true;
        }
        try {
            return this.launchEvidence.hasPending();
        } catch  {
            return false;
        }
    }
    get desktopConfiguration() {
        return this.configuration;
    }
    get platformSerialTask() {
        return this.serialTask;
    }
    async waitForStartupDiagnostics() {
        await this.refreshLaunchTransportEvidence();
    }
    async waitForStartupFailureCapture() {
        await this.transport.waitForStartupStdoutCapture();
    }
    async startPlatformHost() {
        const configuration = this.desktopConfiguration;
        const application = configuration.application;
        const binaryPath = this.prepareHostStep('resolve_host', 'platform_host', ()=>resolvePlatformHostPath({
                appPath: application.getAppPath(),
                environment: configuration.environment,
                isPackaged: application.isPackaged,
                resourcesPath: configuration.resourcesPath
            }));
        this.prepareHostStep('verify_host', 'platform_host', ()=>assertPlatformHostExecutable(binaryPath));
        this.prepareHostStep('foreground_prepare', 'foreground_addon', ()=>this.foreground.prepare());
        const environment = this.prepareHostStep('environment_prepare', 'environment', ()=>createWindowsPlatformHostEnvironment({
                homeRoot: this.getEnvironmentPath('home'),
                desktopRoot: this.getOptionalFileRoot('desktop'),
                documentsRoot: this.getOptionalFileRoot('documents'),
                downloadsRoot: this.getOptionalFileRoot('downloads'),
                sourceEnvironment: configuration.environment,
                stateDirectory: (0,external_node_path_.join)(application.getPath('userData'), 'windows-platform-host')
            }));
        try {
            this.transport.setEvidenceReader(()=>this.minidumps.getRuntimeDiagnostics());
            this.minidumps.setEvidenceObserver(()=>this.transport.reportEvidence());
            const launch = this.minidumps.prepareHost({
                binaryPath,
                environment
            });
            this.transport.setNativeProcessIdReader(launch.binaryPath === binaryPath ? undefined : ()=>this.minidumps.getNativeProcessIdForDiagnostics());
            // Allow both the opt-in crash monitor and direct Host launches (CoreCLR createdump.exe)
            // to finish exiting and flushing minidumps after stdout closes before escalating to SIGTERM.
            this.transport.setUnexpectedStdoutCloseGraceMs((/* inlined export .PLATFORM_HOST_MONITOR_EXIT_GRACE_MS */11000));
            if (launch.binaryPath !== binaryPath) {
                this.transport.setStartupStdoutCapture(()=>this.minidumps.captureStartupStdoutClose());
            }
            this.transport.observeExit(()=>{
                this.minidumps.hostExited(this.transport.getFatalStderr());
            });
            this.transport.start({
                ...launch,
                logPrefix: PLATFORM_HOST_LOG_PREFIX,
                ...launch.binaryPath === binaryPath ? {} : {
                    onSpawnFailure: (error)=>{
                        // Any synchronous spawn failure of the optional crash monitor (e.g. AV quarantine
                        // returning ENOENT/-4058, EPERM/-4048, EACCES/-4092, EBUSY/-4082) occurs before a
                        // child is returned. Fall back cleanly to direct Host launch; never retry
                        // asynchronous errors, a running monitor, or the Host's own failure.
                        const code = getOwnDiagnosticValue(error, 'code');
                        const errno = getOwnDiagnosticValue(error, 'errno');
                        const syscall = getOwnDiagnosticValue(error, 'syscall');
                        if (typeof code !== 'string' || !/^[A-Z][A-Z0-9_]{1,31}$/u.test(code) || typeof errno !== 'number' || !Number.isInteger(errno) || errno < -2147483648 || errno > 2147483647 || typeof syscall !== 'string' || syscall.length > 8192 || !/^spawn(?: |$)/u.test(syscall)) {
                            return;
                        }
                        this.minidumps.retireUnstartedMonitor();
                        this.transport.setNativeProcessIdReader(undefined);
                        this.transport.setStartupStdoutCapture(undefined);
                        try {
                            this.launchEvidence.begin({
                                monitorPath: launch.binaryPath,
                                hostPath: binaryPath,
                                bindingPath: this.foreground.getDiagnosticsBindingPath()
                            });
                        } catch  {
                        // Evidence collection is optional; always retain the direct Host attempt.
                        }
                        return {
                            binaryPath,
                            environment
                        };
                    }
                }
            });
            this.refreshLaunchTransportEvidence();
            try {
                if (this.transport.processId > 0) {
                    this.recordLaunchEvidence('host_spawned');
                }
            } catch  {
            // An asynchronous spawn failure may have no PID; failure reporting handles that case.
            }
        } catch (error) {
            this.recordLaunchEvidence('spawn_failed', error);
            await this.transport.stop();
            throw error;
        }
        return this.transport.connection;
    }
    prepareForPlatformHostShutdown() {
        this.transport.prepareForShutdown();
    }
    async stopPlatformHost() {
        try {
            this.launchEvidence.stop();
        } catch  {
        // Pending diagnostic work cannot block Host shutdown.
        }
        await this.transport.waitForStartupStdoutCapture();
        await this.transport.waitForLaunchFatalExit();
        this.minidumps.captureFatalStderr(this.transport.getFatalStderr());
        this.minidumps.completeLaunch();
        await this.transport.stop();
    }
    recordLaunchEvidence(outcome, error) {
        try {
            this.launchEvidence.markOutcome(outcome, error, this.transport.getStartupDiagnostics());
        } catch  {
        // Diagnostic failures never alter a successful initialization or replace its error.
        }
    }
    async refreshLaunchTransportEvidence() {
        try {
            await this.transport.waitForSpawnDiagnostics();
            this.launchEvidence.refreshTransportSnapshot(this.transport.getStartupDiagnostics());
        } catch  {
        // Late file-probe evidence must enrich successful fallback too, without delaying it.
        }
    }
    prepareHostStep(startupOperation, startupResourceKind, operation) {
        try {
            return operation();
        } catch (cause) {
            throw new ContextedError('The Windows platform host could not prepare a startup component.', {
                startupPhase: 'native_prepare',
                startupOperation,
                startupResourceKind
            }, {
                cause
            });
        }
    }
    getEnvironmentPath(key) {
        try {
            return this.configuration.application.getPath(key);
        } catch (cause) {
            throw new ContextedError(`The Windows platform host could not resolve its ${key} root.`, {
                startupPhase: 'native_environment',
                startupPathKey: key
            }, {
                cause
            });
        }
    }
    getOptionalFileRoot(key) {
        try {
            const path = this.configuration.application.getPath(key);
            if (!path.trim() || path.length > 32767 || path.includes('\0')) {
                throw new TypeError('The optional file root is invalid.');
            }
            return path;
        } catch (error) {
            this.reportFileRootFailure(key, error);
            return undefined;
        }
    }
    async reportFileRootFailure(key, cause) {
        try {
            await reportClientNodeStartupIntegrationError(this.configuration.logsConfig, `windows_${key}`, new ContextedError('A Windows file root is unavailable.', {
                startupPhase: 'native_environment',
                startupPathKey: key
            }, {
                cause
            }), this.startupAttemptId);
        } catch  {
        // Reporting an unavailable file root must not prevent the host from starting.
        }
    }
    constructor(...args){
        super(...args), this.target = 'win32';
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], SelectedDesktopPlatform.prototype, "configuration", void 0);
__decorate([
    inject(DesktopPlatformSerialTask),
    __metadata("design:type", typeof DesktopPlatformSerialTask === "undefined" ? Object : DesktopPlatformSerialTask)
], SelectedDesktopPlatform.prototype, "serialTask", void 0);
__decorate([
    inject(PlatformHostTransport),
    __metadata("design:type", typeof PlatformHostTransport === "undefined" ? Object : PlatformHostTransport)
], SelectedDesktopPlatform.prototype, "transport", void 0);
__decorate([
    inject(WindowsStatusMenuForeground),
    __metadata("design:type", typeof WindowsStatusMenuForeground === "undefined" ? Object : WindowsStatusMenuForeground)
], SelectedDesktopPlatform.prototype, "foreground", void 0);
__decorate([
    inject(WindowsNativeMinidumps),
    __metadata("design:type", typeof WindowsNativeMinidumps === "undefined" ? Object : WindowsNativeMinidumps)
], SelectedDesktopPlatform.prototype, "minidumps", void 0);
__decorate([
    inject(WindowsLaunchEvidence),
    __metadata("design:type", typeof WindowsLaunchEvidence === "undefined" ? Object : WindowsLaunchEvidence)
], SelectedDesktopPlatform.prototype, "launchEvidence", void 0);
SelectedDesktopPlatform = __decorate([
    injectable()
], SelectedDesktopPlatform);

;

export { SelectedDesktopPlatform };
