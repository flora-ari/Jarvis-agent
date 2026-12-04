import { __decorate } from 'tslib';
import { injectable } from 'inversify';




class DesktopPlatformSerialTask {
    async run(operation) {
        const previous = this.tail;
        let release;
        this.tail = new Promise((resolve)=>{
            release = resolve;
        });
        await previous;
        try {
            return await operation();
        } finally{
            release();
        }
    }
    constructor(){
        this.tail = Promise.resolve();
    }
}
DesktopPlatformSerialTask = __decorate([
    injectable()
], DesktopPlatformSerialTask);

;

export { DesktopPlatformSerialTask };
