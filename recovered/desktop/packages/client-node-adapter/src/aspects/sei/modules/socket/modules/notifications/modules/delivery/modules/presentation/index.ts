import { readonly_events_ReadonlyEvents } from '../../../../../../../../../../base/readonly-events/index';
import * as external_electron_ from 'electron';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';







class DesktopNotificationPresentation extends readonly_events_ReadonlyEvents {
    dismissAll() {
        const notifications = [
            ...this.presented.values()
        ];
        this.presented.clear();
        for (const notification of notifications){
            this.closeSafely(notification);
        }
    }
    isSupported() {
        return external_electron_.Notification.isSupported();
    }
    present(notification) {
        this.replaceExisting(notification.id);
        const shown = new external_electron_.Notification({
            id: this.nativeIdentifier(notification.id),
            ...notification.groupId === undefined ? {} : {
                groupId: this.nativeIdentifier(notification.groupId)
            },
            title: notification.title,
            ...notification.subtitle === undefined ? {} : {
                subtitle: notification.subtitle
            },
            ...notification.body === undefined ? {} : {
                body: notification.body
            },
            silent: notification.silent
        });
        this.presented.set(notification.id, shown);
        const release = ()=>{
            if (this.presented.get(notification.id) === shown) {
                this.presented.delete(notification.id);
            }
        };
        shown.on('click', ()=>{
            release();
            this.emit('activated', Object.freeze({
                id: notification.id
            }));
        });
        shown.on('close', release);
        shown.on('show', ()=>{
            this.emit('shown', undefined);
        });
        shown.on('failed', (_event, error)=>{
            release();
            this.emit('failed', Object.freeze({
                id: notification.id,
                reason: typeof error === 'string' ? error : ''
            }));
        });
        try {
            shown.show();
        } catch (error) {
            release();
            throw error;
        }
    }
    nativeIdentifier(id) {
        // WinRT Tag/Group accept 64 UTF-16 units; logical protocol IDs may be longer.
        if (process.platform !== 'win32' || id.length <= 64) {
            return id;
        }
        return (0,external_node_crypto_.createHash)('sha256').update(id).digest('hex');
    }
    closeSafely(notification) {
        try {
            notification.close();
        } catch (error) {
            console.warn('[desktop] failed to close a notification', error);
        }
    }
    replaceExisting(id) {
        const existing = this.presented.get(id);
        if (!existing) {
            return;
        }
        this.presented.delete(id);
        this.closeSafely(existing);
    }
    constructor(...args){
        super(...args), this.presented = new Map();
    }
}
DesktopNotificationPresentation = __decorate([
    injectable()
], DesktopNotificationPresentation);

;

export { DesktopNotificationPresentation };
