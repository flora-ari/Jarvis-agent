import * as external_node_path_ from 'node:path';



const containsPath = (parent, child)=>{
    const path = (0,external_node_path_.relative)(parent, child);
    return path === '' || !(0,external_node_path_.isAbsolute)(path) && path !== '..' && !path.startsWith(`..${external_node_path_.sep}`);
};

;

export { containsPath };
