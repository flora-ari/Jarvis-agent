
const getFromContainer = (container, ...classes)=>{
    return classes.map((Class)=>container.get(Class));
};

;

export { getFromContainer };
