const dateTimeToStringHMA = (value?: Date): string => {
    return value
        ? value.toISOString().replace('T', ' ').substring(0, 19)
        : new Date().toISOString().replace('T', ' ').substring(0, 19);
};

const dateToStringYMD = (value?: Date): string => {
    return value ? value.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
};

const to = {
    Pad: (str: string, fillCount: number, fillWith: string) => str.padStart(fillCount, fillWith),
    UpperCaseWords: (str: string): string => {
        return str.toLowerCase().replace(/\b[a-z]/g, (l) => l.toUpperCase());
    },
    UpperCaseFirst: (str: string): string => {
        if (str.length > 0) {
            return String(str)[0].toUpperCase() + String(str).substring(1);
        }
        return str;
    },
    PascalCase: (str: string): string => {
        let subj = str.replace('-', ' ');
        subj = subj.replaceAll('_', ' ');
        return subj
            .split(' ')
            .map((s) => s[0].toUpperCase() + s.substring(1).toLowerCase())
            .join('');
    },
    SnakeCase: (str: string, glue = '_'): string => {
        return str
            .replace(/\W+/g, ' ')
            .split(/ |\B(?=[A-Z])/)
            .map((word) => word.toLowerCase())
            .join(glue);
    },
    KebabCase: (str: string): string => {
        return to.SnakeCase(str, '-');
    },
    CamelCase: (str: string): string => {
        return str
            .trim()
            .toLowerCase()
            .replace(/[^a-zA-Z0-9\s-_]/g, '')
            .replace(/[_\s-]+(?<char>[a-zA-Z0-9])/g, (_, char) => char.toUpperCase());
    },
};

const contains = {
    upperCase: (val: string): boolean => /(?=.*?[A-Z])/.test(val),
    lowerCase: (val: string): boolean => /(?=.*?[a-z])/.test(val),
    numbers: (val: string): boolean => /(?=.*[0-9])/.test(val),
    specialCharacter: (val: string): boolean => /(?=.*[$&+,:;=?@#|'<>.^*_()%!-])/.test(val),
};

const textTruncate = (str: string, length: number = 0, ending = '...') => {
    if (length == null) {
        length = 50;
    }
    if (ending == null) {
        ending = '...';
    }
    if (str.length > length) {
        return str.substring(0, length - ending.length) + ending;
    } else {
        return str;
    }
};

const slugify = (text: string) => {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-') // Replace spaces with -
        .replace(/[^\w-]+/g, '') // Remove all non-word chars
        .replace(/--+/g, '-') // Replace multiple - with single -
        .replace(/^-+/, '') // Trim - from start of text
        .replace(/-+$/, ''); // Trim - from end of text
};

const uniqueId = (prefix: string = '') => {
    return prefix + Math.random().toString(36).substring(2, 9);
};

const randomString = (length: number) => {
    let str = '';
    for (let i = 0; i < length; i++) {
        const randomNumber = Math.floor(Math.random() * 94) + 33;
        str += String.fromCharCode(randomNumber);
    }
    return str;
};

export const randomLetters = (length: number): string => {
    const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '';

    for (let i = 0; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * letters.length);
        result += letters.charAt(randomIndex);
    }

    return result;
};

const extract = {
    emails: (subject: string): RegExpMatchArray | null => {
        return subject.toLowerCase().match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gm);
    },
    links: (subject: string): RegExpMatchArray | null => {
        return subject.toLowerCase().match(/(http|ftp|https)+[:.].*?(?=\s)$/gm);
    },
};

export const StringHelper = {
    dateToStringYMD,
    dateTimeToStringHMA,
    to,
    textTruncate,
    contains,
    slugify,
    uniqueId,
    randomString,
    randomLetters,
    extract,
};
