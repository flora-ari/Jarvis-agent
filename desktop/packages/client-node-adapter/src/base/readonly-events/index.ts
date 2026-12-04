import node_modules_eventemitter3 from 'eventemitter3';
import * as __wp_7997 from 'node:timers';



class readonly_events_ReadonlyEvents {
    async subscribe(eventName, listener) {
        const safeListener = async (event)=>{
            try {
                await listener(event);
            } catch  {}
        };
        this.events.on(eventName, safeListener);
        return Object.freeze({
            unsubscribe: async ()=>{
                this.events.off(eventName, safeListener);
            }
        });
    }
    emit(eventName, event) {
        return this.events.emit(eventName, event);
    }
    listenerCount(eventName) {
        return this.events.listenerCount(eventName);
    }
    constructor(){
        this.events = new node_modules_eventemitter3();
    }
}

// EXTERNAL MODULE: external "node:timers"
var external_node_timers_ = __wp_7997;
;

export { readonly_events_ReadonlyEvents, external_node_timers_ };
