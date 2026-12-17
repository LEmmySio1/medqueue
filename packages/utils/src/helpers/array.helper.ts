const uniqueArray = (arr: []) => {
    return [...new Set(arr)];
};

const sortByProperty = (arr: { [key: string]: any }[] | object[], property_name: string) => {
    return arr.sort((a, b) => (a[property_name] > b[property_name] ? 1 : -1));
};

const flattenArray = (arr: any[]) => {
    return arr.reduce((flat, toFlatten) => {
        return flat.concat(Array.isArray(toFlatten) ? flattenArray(toFlatten) : toFlatten);
    }, []);
};

const formatArrayToSentence = (stringArr: string[]) => {
    if (!stringArr?.length) return '';

    return stringArr.join(', ').replace(/, ([^,]*)$/, ' and $1.');
};

export const ArrayHelper = {
    uniqueArray,
    sortByProperty,
    flattenArray,
    formatArrayToSentence,
};
