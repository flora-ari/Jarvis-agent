
const removeMimeAssociation = (content, mime, desktopFile)=>{
    let section = '';
    return content.split(/\r?\n/u).map((line)=>{
        const heading = /^\[([^\]]+)\]$/u.exec(line.trim());
        if (heading) {
            section = heading[1];
            return line;
        }
        if (![
            'Default Applications',
            'Added Associations'
        ].includes(section)) {
            return line;
        }
        const separator = line.indexOf('=');
        if (separator < 0 || line.slice(0, separator).trim() !== mime) {
            return line;
        }
        const values = line.slice(separator + 1).split(';').filter(Boolean);
        if (!values.includes(desktopFile)) {
            return line;
        }
        const remaining = values.filter((value)=>value !== desktopFile);
        if (remaining.length === 0) {
            return '';
        }
        return `${mime}=${remaining.join(';')};`;
    }).join('\n');
};
const validateDesktopFileName = (value)=>{
    if (!/^[a-zA-Z0-9._-]+\.desktop$/u.test(value)) {
        throw new Error('The Linux protocol handler has an invalid desktop entry.');
    }
    return value;
};

;

export { removeMimeAssociation, validateDesktopFileName };
