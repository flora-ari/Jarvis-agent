import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { interface_error_InterfaceError } from '../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { utils_hasOnlyKeys } from './utils';
import { normalizeShortcutBinding } from './utils';
import { areShortcutBindingsEqual } from './utils';
import { SHORTCUT_SHELL_ITEM } from './consts';
import { LegacyQuickChatShortcutMigration } from './modules/legacy-migration/index';
import { ShortcutsRuntime } from './modules/runtime/index';
import { ShortcutsState } from './modules/state/index';
import { __decorate, __metadata } from 'tslib';
import { multiInject, inject, postConstruct, injectable } from 'inversify';






















class ShortcutsShellService extends readonly_events_ReadonlyEvents {
    registerItems() {
        this.items.sort((left, right)=>(left.priority ?? 0) - (right.priority ?? 0));
        for (const item of this.items){
            const { id } = item;
            if (id.trim().length === 0 || id.trim() !== id) {
                throw new Error('The shortcut ID must not be empty.');
            }
            if (this.itemsById.has(id)) {
                throw new Error(`The shortcut ID "${id}" is registered more than once.`);
            }
            this.itemsById.set(id, item);
        }
    }
    async initialize() {
        if (this.unavailable) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Shortcuts are unavailable this session.');
        }
        if (this.initialized) {
            return;
        }
        if (this.initialization) {
            await this.initialization;
            return;
        }
        const initialization = this.load();
        this.initialization = initialization;
        try {
            await initialization;
        } finally{
            if (this.initialization === initialization) {
                this.initialization = undefined;
            }
        }
    }
    disableForLaunchFailure() {
        this.unavailable = true;
        this.dispose();
    }
    dispose() {
        this.initialized = false;
        const errors = [];
        for (const [id, registered] of this.registrationsById){
            try {
                registered.registration?.unregister();
                this.registrationsById.delete(id);
            } catch (error) {
                errors.push(error);
            }
        }
        if (errors.length > 0) {
            throw new AggregateError(errors, 'Shortcut registrations could not be released.');
        }
    }
    async listShortcuts() {
        await this.initialize();
        return Object.freeze(this.items.map((item)=>{
            const registered = this.registrationsById.get(item.id);
            if (!registered) {
                throw new Error(`The shortcut "${item.id}" is not initialized.`);
            }
            return registered.info;
        }));
    }
    async setShortcutBinding(params) {
        if (typeof params !== 'object' || params === null || Array.isArray(params)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The shortcut update is invalid.');
        }
        if (!utils_hasOnlyKeys(params, [
            'shortcutId',
            'binding'
        ])) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The shortcut update is invalid.');
        }
        const { shortcutId, binding } = params;
        if (typeof shortcutId !== 'string' || shortcutId.trim().length === 0 || shortcutId.trim() !== shortcutId) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The shortcut ID is invalid.');
        }
        if (binding !== null && (typeof binding !== 'object' || Array.isArray(binding))) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The shortcut binding is invalid.');
        }
        await this.initialize();
        const normalizedBinding = binding === null ? null : normalizeShortcutBinding(binding);
        const previous = this.mutation;
        const next = this.runBindingMutation(previous, shortcutId, normalizedBinding);
        this.mutation = next;
        await next;
    }
    async runBindingMutation(previous, shortcutId, binding) {
        try {
            await previous;
        } catch  {
        // A failed mutation must not poison the serial queue.
        }
        await this.updateBinding(shortcutId, binding);
    }
    async load() {
        await this.state.initialize();
        const platform = await this.runtime.getPlatform();
        await this.applyLegacyMigration(platform);
        const loaded = new Map();
        const registrationOrder = this.items.toSorted((a, b)=>Number(a.customizable !== false) - Number(b.customizable !== false));
        try {
            for (const item of registrationOrder){
                const enabled = item.isEnabled(platform);
                const binding = this.resolveBinding(item, platform, enabled);
                const hasInternalConflict = this.hasBindingConflict(item.id, binding, loaded);
                const registrationToken = binding === null ? null : {};
                const registration = binding === null || registrationToken === null || hasInternalConflict ? null : await this.runtime.register(binding, item.scope, ()=>{
                    this.handleTriggered(item.id, registrationToken);
                });
                const info = this.createInfo(item, binding, enabled, registration !== null);
                loaded.set(item.id, {
                    item,
                    info,
                    registration,
                    registrationToken: registration === null ? null : registrationToken
                });
            }
        } catch (error) {
            for (const [id, registered] of loaded){
                this.registrationsById.set(id, registered);
            }
            this.dispose();
            throw error;
        }
        for (const [id, registered] of loaded){
            this.registrationsById.set(id, registered);
        }
        this.initialized = true;
    }
    /**
   * The one-time legacy import runs before any binding is resolved, so the very first
   * registration already uses the migrated choice. A failure here must not block startup:
   * the platform default stays in effect and the migration is retried next launch.
   */ async applyLegacyMigration(platform) {
        try {
            await this.legacyMigration.apply(platform);
        } catch (error) {
            console.error('[client-node-adapter] failed to migrate the legacy Quick Chat shortcut', error);
        }
    }
    resolveBinding(item, platform, enabled) {
        if (!enabled) {
            return null;
        }
        const override = item.customizable === false ? undefined : this.state.getBindingOverride(item.id);
        const binding = override?.configured ? override.value : item.getDefaultBinding(platform);
        return binding === null ? null : normalizeShortcutBinding(binding);
    }
    assertBindingAvailable(shortcutId, binding, registrations = this.registrationsById) {
        if (this.hasBindingConflict(shortcutId, binding, registrations)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'The shortcut binding conflicts with another shortcut.');
        }
    }
    hasBindingConflict(shortcutId, binding, registrations) {
        if (binding === null) {
            return false;
        }
        for (const registered of registrations.values()){
            if (registered.item.id !== shortcutId && areShortcutBindingsEqual(registered.info.binding, binding)) {
                return true;
            }
        }
        return false;
    }
    async updateBinding(shortcutId, binding) {
        const current = this.registrationsById.get(shortcutId);
        if (!current) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.NotFound, 'The shortcut is not registered.');
        }
        if (!current.info.enabled) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'The shortcut is not supported by the current provider and platform.');
        }
        if (current.item.customizable === false) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'This shortcut has a fixed binding.');
        }
        this.assertBindingAvailable(shortcutId, binding);
        const effectiveBindingChanged = !areShortcutBindingsEqual(current.info.binding, binding);
        if (!effectiveBindingChanged && (binding === null || current.info.active)) {
            await this.state.setBinding(shortcutId, binding);
            return;
        }
        const registrationToken = binding === null ? null : {};
        const registration = binding === null || registrationToken === null ? null : await this.runtime.register(binding, current.item.scope, ()=>{
            this.handleTriggered(shortcutId, registrationToken);
        });
        if (binding !== null && registration === null) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'The shortcut binding could not be registered.');
        }
        try {
            await this.state.setBinding(shortcutId, binding);
        } catch (error) {
            registration?.unregister();
            throw error;
        }
        const info = this.createInfo(current.item, binding, true, registration !== null);
        this.registrationsById.set(shortcutId, {
            item: current.item,
            info,
            registration,
            registrationToken: registration === null ? null : registrationToken
        });
        current.registration?.unregister();
        this.emit('changed', info);
    }
    createInfo(item, binding, enabled, active) {
        return Object.freeze({
            id: item.id,
            binding,
            enabled,
            active,
            scope: item.scope
        });
    }
    handleTriggered(shortcutId, registrationToken) {
        const registered = this.registrationsById.get(shortcutId);
        if (!this.initialized || this.unavailable || !registered?.info.active || registered.registrationToken !== registrationToken) {
            return;
        }
        this.emit('triggered', Object.freeze({
            shortcutId
        }));
    }
    constructor(...args){
        super(...args), this.itemsById = new Map(), this.registrationsById = new Map(), this.initialized = false, this.unavailable = false, this.mutation = Promise.resolve();
    }
}
__decorate([
    multiInject(SHORTCUT_SHELL_ITEM),
    __metadata("design:type", Array)
], ShortcutsShellService.prototype, "items", void 0);
__decorate([
    inject(LegacyQuickChatShortcutMigration),
    __metadata("design:type", typeof LegacyQuickChatShortcutMigration === "undefined" ? Object : LegacyQuickChatShortcutMigration)
], ShortcutsShellService.prototype, "legacyMigration", void 0);
__decorate([
    inject(ShortcutsRuntime),
    __metadata("design:type", typeof ShortcutsRuntime === "undefined" ? Object : ShortcutsRuntime)
], ShortcutsShellService.prototype, "runtime", void 0);
__decorate([
    inject(ShortcutsState),
    __metadata("design:type", typeof ShortcutsState === "undefined" ? Object : ShortcutsState)
], ShortcutsShellService.prototype, "state", void 0);
__decorate([
    postConstruct(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ShortcutsShellService.prototype, "registerItems", null);
ShortcutsShellService = __decorate([
    injectable()
], ShortcutsShellService);

;

export { ShortcutsShellService };
