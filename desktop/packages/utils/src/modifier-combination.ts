
const modifier_combination_modifierNames = [
    'control',
    'alt',
    'shift',
    'meta'
];
const keyboardModifierState = (event)=>({
        control: event.ctrlKey,
        alt: event.altKey,
        shift: event.shiftKey,
        meta: event.metaKey
    });
const physicalModifiers = {
    ControlLeft: 'control',
    ControlRight: 'control',
    AltLeft: 'alt',
    AltRight: 'alt',
    ShiftLeft: 'shift',
    ShiftRight: 'shift',
    MetaLeft: 'meta',
    MetaRight: 'meta'
};
class ForegroundModifierTap {
    reset() {
        this.held.clear();
        this.modifiers.clear();
        this.released = false;
        this.invalid = false;
    }
    read(code, down, state) {
        if (down) {
            // System-reserved accelerators can consume even the modifier keyup on macOS.
            // A subsequent physical event reports which modifiers still belong to this tap.
            for (const key of this.held){
                const previous = physicalModifiers[key];
                if (previous && !state[previous]) {
                    this.reset();
                    break;
                }
            }
            if (this.held.has(code)) return null;
            const modifier = physicalModifiers[code];
            // macOS menu accelerators may consume the ordinary keyup (e.g. Cmd+S).
            // A companion invalidates this tap without extending its lifetime.
            const active = modifier_combination_modifierNames.filter((name)=>state[name]);
            if (!modifier && (active.length > 0 || this.modifiers.size > 0)) {
                if (this.modifiers.size > 0) this.invalid = true;
                return null;
            }
            this.held.add(code);
            if (modifier) this.modifiers.add(modifier);
            if (!modifier || this.released || active.some((name)=>!this.modifiers.has(name))) {
                this.invalid = true;
            }
            return null;
        }
        if (!this.held.delete(code)) return null;
        this.released = true;
        if (this.held.size) return null;
        const tapped = !this.invalid && this.modifiers.size >= 2 ? new Set(this.modifiers) : null;
        this.reset();
        return tapped;
    }
    constructor(){
        this.held = new Set();
        this.modifiers = new Set();
        this.released = false;
        this.invalid = false;
    }
}

;

export { modifier_combination_modifierNames, keyboardModifierState, physicalModifiers, ForegroundModifierTap };
