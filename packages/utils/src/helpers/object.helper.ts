import type { ObjectType } from '../types.ts';

const isObject = (value: unknown) => {
    return value && typeof value === 'object' && value.constructor === Object;
};

const merge = (obj1: ObjectType[], obj2: ObjectType[]) => {
    return { ...obj1, ...obj2 };
};

const isNonEmptyObject = (obj: ObjectType) => {
    return typeof obj === 'object' && obj !== null && Object.keys(obj).length > 0;
};

const jsonClone = (obj: ObjectType) => {
    return JSON.parse(JSON.stringify(obj));
};

const objectToQueryString = (obj: ObjectType) => {
    return Object.keys(obj)
        .reduce((carry, key) => {
            if (obj[key] || obj[key] === 0) {
                return carry + `${key}=${obj[key]}&`;
            }
            return carry;
        }, '')
        .replace(/&+$/, '');
};

const isFunction = (value: unknown) => {
    return typeof value === 'function';
};

export const ObjectHelper = {
    isObject,
    merge,
    isNonEmptyObject,
    jsonClone,
    objectToQueryString,
    isFunction,
};
