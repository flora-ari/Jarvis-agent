import * as external_node_url_ from 'node:url';



const hasExactFileUrl = (value, expectedPath)=>{
    try {
        const url = new URL(value);
        const expected = (0,external_node_url_.pathToFileURL)(expectedPath);
        url.hash = '';
        url.search = '';
        expected.hash = '';
        expected.search = '';
        return url.href === expected.href;
    } catch  {
        return false;
    }
};

;

export { hasExactFileUrl };
