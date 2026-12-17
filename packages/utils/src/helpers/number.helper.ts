const isNumber = (value: any): boolean => {
    return typeof value === 'number' && !isNaN(value);
};

const isOdd = (number: number): boolean => {
    return number % 2 > 0;
};
const isEven = (number: number): boolean => {
    return number % 2 === 0;
};
const RandomInt = (min: number, max: number): number => {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const NumberHelper = {
    isNumber,
    isOdd,
    isEven,
    RandomInt,
};
