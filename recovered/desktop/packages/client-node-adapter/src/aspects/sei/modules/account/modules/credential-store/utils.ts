import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { max as lodash_es_max, isSafeInteger as lodash_es_isSafeInteger } from 'lodash-es';





const getNextGeneration = (slots)=>{
    const latest = lodash_es_max(slots.map((slot)=>slot.generation)) ?? -1;
    const generation = latest + 1;
    if (!lodash_es_isSafeInteger(generation)) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The account credential generation is exhausted.');
    }
    return generation;
};
const selectSlot = (slots, committedIndex)=>{
    if (committedIndex === 0) {
        return 1;
    }
    if (committedIndex === 1) {
        return 0;
    }
    const first = slots[0];
    if (!first) {
        return 0;
    }
    const second = slots[1];
    if (!second) {
        if (first.index === 0) {
            return 1;
        }
        return 0;
    }
    if (first.generation <= second.generation) {
        return first.index;
    }
    return second.index;
};

;

export { getNextGeneration, selectSlot };
