
const deliverSafely = async (listener, payload)=>{
    try {
        await listener(payload);
    } catch  {
    // One debug consumer must not prevent delivery to the others.
    }
};

;

export { deliverSafely };
