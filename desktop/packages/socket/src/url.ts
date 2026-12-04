
function trimTrailingSlashes(value) {
    let end = value.length;
    while(end > 0 && value.charCodeAt(end - 1) === 47){
        end -= 1;
    }
    return end === value.length ? value : value.slice(0, end);
}

;

export { trimTrailingSlashes };
