import { base_InterfaceErrorCode } from '../../../../../../packages/platform-interface/contract/base';
import { base_LogLevel } from '../../../../../../packages/platform-interface/contract/base';
import { ClientNodeAdapter } from '../../../../../../packages/client-node-adapter/src/adapter/index';
import { DesktopConfiguration } from '../../../configuration/index';
import { DesktopRequestLanguage } from '../../../request-language/index';
import { ShellUpdateWindow } from './modules/window/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











const ACTION_ERROR_CODES = new Set(Object.values(base_InterfaceErrorCode));
const versionKey = (state)=>{
    const version = state.availableUpdate ?? state.currentVersion;
    return `${version.version}:${version.build}`;
};
const actionDiagnosticIdentity = (state)=>({
        ...state?.attempt ? {
            attempt_id: state.attempt.id,
            check_trigger: state.attempt.trigger
        } : {},
        ...state ? {
            current_build: state.currentVersion.build,
            current_version: state.currentVersion.version
        } : {},
        ...state?.availableUpdate ? {
            target_build: state.availableUpdate.build,
            target_version: state.availableUpdate.version
        } : {}
    });
class ShellUpdatePresentation {
    async launch() {
        if (this.started) {
            return;
        }
        this.started = true;
        this.locale = this.configuration.application.getLocale();
        this.window.install({
            action: ()=>this.action(),
            manualDownload: ()=>this.manualDownload(),
            visibilityChanged: (visible)=>this.recordExposure(visible)
        });
        try {
            const update = this.adapter.sei.update;
            this.subscriptions.push(await update.subscribe('stateChanged', this.handleState));
            this.subscriptions.push(await update.subscribe('installationFailed', this.handleInstallationFailed));
            this.subscriptions.push(await update.subscribe('presentationRequested', this.handlePresentation));
            const revision = this.revision;
            const state = await update.getUpdateState();
            if (this.revision === revision) {
                this.handleState(state);
            }
            external_electron_.session.defaultSession.cookies.on('changed', this.handleCookieChanged);
            this.configuration.application.once('before-quit', this.handleQuit);
            this.refreshLanguage();
        } catch (error) {
            await this.dispose();
            throw error;
        }
    }
    async dispose() {
        this.started = false;
        external_electron_.session.defaultSession.cookies.removeListener('changed', this.handleCookieChanged);
        this.configuration.application.removeListener('before-quit', this.handleQuit);
        this.window.dispose();
        for (const subscription of this.subscriptions.splice(0)){
            try {
                await subscription.unsubscribe();
            } catch  {
            // Update shutdown cannot block application shutdown.
            }
        }
    }
    async refreshLanguage() {
        const revision = ++this.languageRevision;
        try {
            const language = await this.language.get();
            if (this.started && revision === this.languageRevision) {
                this.locale = language.split(',')[0]?.split(';')[0] ?? this.locale;
                this.publish();
            }
        } catch  {
        // Keep the OS language if the independent preference read is unavailable.
        }
    }
    isRequired() {
        return this.requiredPresentation || this.state?.requirement === (/* inlined export .UpdateRequirement.Required */"required");
    }
    presentationMode() {
        const state = this.state ?? this.presentationState;
        if (!state || this.dismissedInstallation && (!state.availableUpdate || state.availableUpdate.build === this.dismissedInstallation.targetBuild)) {
            return 'silent';
        }
        if (this.isRequired()) {
            return 'required';
        }
        if (state.status === (/* inlined export .UpdateStatus.Ready */"ready") || state.status === (/* inlined export .UpdateStatus.Applying */"applying")) {
            return 'ready';
        }
        const intent = this.intent?.version === versionKey(state) ? this.intent.mode : undefined;
        if (state.status === (/* inlined export .UpdateStatus.Failed */"failed")) {
            return intent ? 'error' : 'silent';
        }
        if (state.status === (/* inlined export .UpdateStatus.Available */"available") || state.status === (/* inlined export .UpdateStatus.Downloading */"downloading")) {
            return intent ?? 'silent';
        }
        return 'silent';
    }
    publish() {
        const previous = this.mode;
        this.mode = this.presentationMode();
        const snapshot = {
            state: this.state ?? this.presentationState,
            mode: this.mode,
            pending: this.pending,
            locale: this.locale
        };
        this.window.setState(snapshot);
        if (previous !== this.mode) {
            const reasons = {
                silent: 'automatic-policy',
                summary: 'manual-request',
                progress: 'progress-revealed',
                ready: 'ready',
                error: 'manual-failure',
                required: 'required-policy'
            };
            this.record('desktop_update_presentation_changed_v2', {
                previous_presentation_mode: previous,
                reason: reasons[this.mode]
            });
        }
    }
    async action() {
        const state = this.state;
        await this.recordActionDiagnostic('received', {});
        if (!state || this.pending || this.mode === 'silent') {
            await this.recordActionDiagnostic('ignored', {
                reason_code: !state ? 'state-unavailable' : this.pending ? 'action-pending' : 'silent-presentation'
            });
            return;
        }
        if (!this.isRequired() && (state.status === (/* inlined export .UpdateStatus.Available */"available") || state.status === (/* inlined export .UpdateStatus.Downloading */"downloading"))) {
            this.record('desktop_update_action_clicked_v2', {
                action: 'reveal-progress'
            });
            this.intent = {
                mode: 'progress',
                version: versionKey(state)
            };
            this.publish();
            return;
        }
        let action;
        if (state.status === (/* inlined export .UpdateStatus.Ready */"ready")) {
            action = (/* inlined export .UpdateAction.Restart */"restart");
        } else if (state.status === (/* inlined export .UpdateStatus.Failed */"failed")) {
            action = (/* inlined export .UpdateAction.Check */"check");
            this.retryMode = this.intent?.mode ?? 'summary';
        } else if (this.isRequired() && state.status === (/* inlined export .UpdateStatus.Available */"available")) {
            action = (/* inlined export .UpdateAction.Download */"download");
            this.autoRestartArmedFor = versionKey(state);
            this.autoRestartStartedFor = undefined;
        }
        if (!action || !state.supportedActions.includes(action)) {
            await this.recordActionDiagnostic('ignored', {
                reason_code: 'action-not-supported'
            });
            return;
        }
        if (action === (/* inlined export .UpdateAction.Restart */"restart")) {
            this.intent = {
                mode: this.intent?.mode ?? 'summary',
                version: versionKey(state)
            };
        }
        this.record('desktop_update_action_clicked_v2', {
            action: action === (/* inlined export .UpdateAction.Restart */"restart") ? 'install-restart' : action === (/* inlined export .UpdateAction.Check */"check") ? 'retry' : 'required-update'
        });
        await this.perform(action);
    }
    async perform(action) {
        const identity = actionDiagnosticIdentity(this.state);
        this.pending = true;
        this.publish();
        await this.recordActionDiagnostic('dispatched', {
            action
        }, identity);
        try {
            await this.adapter.sei.update.performUpdateAction({
                action
            });
            await this.recordActionDiagnostic('accepted', {
                action
            }, identity);
        } catch (error) {
            // The update service records the original provider stack before returning
            // its safe InterfaceError. Preserve the shell boundary without duplicating
            // raw IPC arguments, paths, or credentials into presentation telemetry.
            await this.recordActionDiagnostic('rejected', {
                action,
                action_error_code: actionErrorCode(error)
            }, identity);
            this.pending = false;
            this.retryMode = undefined;
            this.publish();
        }
    }
    async recordActionDiagnostic(result, payload, identity) {
        const scope = identity ? String(identity.attempt_id ?? 'unavailable') : this.state?.attempt?.id ?? this.state?.status ?? 'unavailable';
        if (scope !== this.diagnosticScope) {
            this.diagnosticScope = scope;
            this.diagnosticCount = 0;
        }
        if (this.diagnosticCount >= 32 && result !== 'rejected') {
            return;
        }
        if (result === 'ignored') {
            const key = `${this.state?.attempt?.id ?? 'none'}:${this.state?.status ?? 'none'}:${payload.reason_code}`;
            if (this.ignoredActions.has(key)) {
                return;
            }
            if (this.ignoredActions.size >= 64) {
                this.ignoredActions.delete(this.ignoredActions.values().next().value);
            }
            this.ignoredActions.add(key);
        }
        this.diagnosticCount += 1;
        const checkpoint = this.record('desktop_update_action_diagnostic_v2', {
            ...payload,
            operation: 'dispatch-action',
            action_result: result,
            report_kind: 'diagnostic',
            result: result === 'rejected' ? 'failure' : 'pending',
            pending: this.pending
        }, identity);
        let timer;
        try {
            await Promise.race([
                checkpoint,
                new Promise((resolve)=>{
                    timer = setTimeout(resolve, 500);
                })
            ]);
        } finally{
            clearTimeout(timer);
        }
    }
    async manualDownload() {
        if (!this.isRequired()) {
            return;
        }
        this.record('desktop_update_action_clicked_v2', {
            action: 'manual-download'
        });
        try {
            // Canonical account configuration remains available when the local Web server is dead.
            await external_electron_.shell.openExternal(new URL('/downloads', this.adapter.sei.account.runtimeSnapshot.webOrigin).href);
        } catch  {
        // External-browser failures must leave the local upgrade controls usable.
        }
    }
    recordExposure(visible) {
        const state = this.state;
        if (!visible || !state) {
            this.exposure = undefined;
            return;
        }
        const phase = state.status === (/* inlined export .UpdateStatus.Available */"available") || state.status === (/* inlined export .UpdateStatus.Downloading */"downloading") ? 'download' : state.status;
        const exposure = `${state.attempt?.id ?? 'no-attempt'}:${versionKey(state)}:${phase}:${this.mode}`;
        if (exposure !== this.exposure) {
            this.exposure = exposure;
            this.record('desktop_update_prompt_viewed_v2', {
                document_visibility: 'visible'
            });
        }
    }
    async record(id, payload, identity) {
        const state = this.state;
        if (!state && id !== 'desktop_update_action_diagnostic_v2') {
            return;
        }
        try {
            const params = {
                id,
                issue: false,
                level: base_LogLevel.Info,
                target: [
                    (/* inlined export .PushTarget.PostHog */"posthog"),
                    (/* inlined export .PushTarget.Sentry */"sentry")
                ],
                payload: {
                    ...payload,
                    ...identity ?? actionDiagnosticIdentity(state),
                    ...state ? {
                        phase: state.status,
                        status: state.status
                    } : {},
                    operation_kind: 'upgrade',
                    report_kind: id === 'desktop_update_action_diagnostic_v2' ? 'diagnostic' : 'lifecycle',
                    result: payload.action_result === 'rejected' ? 'failure' : 'pending',
                    ...state?.error && payload.reason_code === undefined ? {
                        reason_code: state.error.code
                    } : {},
                    presentation_mode: this.mode,
                    requirement: this.isRequired() ? 'required' : 'optional',
                    user_visible: this.window.isVisible()
                }
            };
            if (id === 'desktop_update_action_diagnostic_v2') {
                try {
                    await this.adapter.sei.logs.pushAnonymous({
                        ...params,
                        target: [
                            (/* inlined export .PushTarget.File */"file")
                        ]
                    });
                    await this.adapter.sei.logs.flushLocalDiagnostics();
                } finally{
                    this.recordRemoteDiagnostic(params);
                }
                return;
            }
            await this.adapter.sei.logs.push(params);
        } catch  {
        // Telemetry must never interrupt the independent update surface.
        }
    }
    async recordRemoteDiagnostic(params) {
        try {
            await this.adapter.sei.logs.pushAnonymousRemoteDiagnostics(params);
        } catch  {
        // A remote outage cannot affect the local action checkpoint or the update.
        }
    }
    constructor(){
        this.state = null;
        this.presentationState = null;
        this.requiredPresentation = false;
        this.pending = false;
        this.locale = 'en';
        this.started = false;
        this.revision = 0;
        this.languageRevision = 0;
        this.mode = 'silent';
        this.ignoredActions = new Set();
        this.diagnosticScope = '';
        this.diagnosticCount = 0;
        this.subscriptions = [];
        this.handleQuit = ()=>{
            this.dispose();
        };
        this.handleCookieChanged = (_event, cookie)=>{
            if (cookie.name === 'i18next') {
                this.refreshLanguage();
            }
        };
        this.handleState = (state)=>{
            this.revision += 1;
            if (this.dismissedInstallation && state.availableUpdate && (state.availableUpdate.build !== this.dismissedInstallation.targetBuild || state.attempt && state.attempt.id !== this.dismissedInstallation.attemptId)) {
                // The service owns the persisted cooldown. A new authoritative attempt
                // means that this target is eligible again; stale presentation hints do not.
                this.dismissedInstallation = undefined;
            }
            if (state.status === (/* inlined export .UpdateStatus.Failed */"failed") && this.state?.status === (/* inlined export .UpdateStatus.Applying */"applying")) {
                this.intent = {
                    mode: this.intent?.mode ?? 'summary',
                    version: versionKey(state)
                };
            }
            if (this.state?.status !== state.status) {
                this.pending = false;
            }
            this.state = state;
            if (this.retryMode && state.status !== (/* inlined export .UpdateStatus.Checking */"checking")) {
                this.intent = {
                    mode: this.retryMode,
                    version: versionKey(state)
                };
                this.retryMode = undefined;
            }
            if (this.isRequired() && state.status === (/* inlined export .UpdateStatus.Downloading */"downloading")) {
                this.autoRestartArmedFor = versionKey(state);
                this.autoRestartStartedFor = undefined;
            }
            this.publish();
            if (this.mode !== 'silent' && state.status === (/* inlined export .UpdateStatus.Ready */"ready") && state.supportedActions.includes((/* inlined export .UpdateAction.Restart */"restart")) && (state.requirement === (/* inlined export .UpdateRequirement.Required */"required") || this.autoRestartArmedFor === versionKey(state)) && this.autoRestartStartedFor !== versionKey(state)) {
                this.autoRestartStartedFor = versionKey(state);
                this.perform((/* inlined export .UpdateAction.Restart */"restart"));
            }
        };
        this.handleInstallationFailed = (failure)=>{
            this.revision += 1;
            this.dismissedInstallation = failure;
            this.intent = undefined;
            this.retryMode = undefined;
            this.requiredPresentation = false;
            this.autoRestartArmedFor = undefined;
            this.autoRestartStartedFor = undefined;
            this.pending = false;
            this.presentationState = null;
            this.publish();
        };
        this.handlePresentation = (state)=>{
            if (this.dismissedInstallation && (!state.availableUpdate || state.availableUpdate.build === this.dismissedInstallation.targetBuild)) {
                return;
            }
            if (state.requirement === (/* inlined export .UpdateRequirement.Required */"required")) {
                this.requiredPresentation = true;
            } else {
                const version = versionKey(state);
                this.intent = {
                    mode: this.intent?.version === version && this.intent.mode === 'progress' ? 'progress' : 'summary',
                    version
                };
            }
            // Presentation is only a UX hint. Never replace a newer authoritative state or
            // invalidate a pending initial query with its potentially older snapshot.
            this.presentationState = state;
            if (this.isRequired() && this.state?.status === (/* inlined export .UpdateStatus.Downloading */"downloading")) {
                this.autoRestartArmedFor = versionKey(this.state);
                this.autoRestartStartedFor = undefined;
            }
            this.publish();
            this.refreshLanguage();
        };
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], ShellUpdatePresentation.prototype, "adapter", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellUpdatePresentation.prototype, "configuration", void 0);
__decorate([
    inject(DesktopRequestLanguage),
    __metadata("design:type", typeof DesktopRequestLanguage === "undefined" ? Object : DesktopRequestLanguage)
], ShellUpdatePresentation.prototype, "language", void 0);
__decorate([
    inject(ShellUpdateWindow),
    __metadata("design:type", typeof ShellUpdateWindow === "undefined" ? Object : ShellUpdateWindow)
], ShellUpdatePresentation.prototype, "window", void 0);
ShellUpdatePresentation = __decorate([
    injectable()
], ShellUpdatePresentation);
const actionErrorCode = (error)=>{
    try {
        const descriptor = error !== null && typeof error === 'object' ? Object.getOwnPropertyDescriptor(error, 'code') : undefined;
        const code = descriptor && 'value' in descriptor ? descriptor.value : undefined;
        return typeof code === 'string' && ACTION_ERROR_CODES.has(code) ? code : 'unknown';
    } catch  {
        return 'unknown';
    }
};

;

export { ACTION_ERROR_CODES, versionKey, actionDiagnosticIdentity, ShellUpdatePresentation, actionErrorCode };
