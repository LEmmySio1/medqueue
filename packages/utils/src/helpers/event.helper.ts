const debounce = (func: () => void, delay: number) => {
    let timer: any | undefined = undefined;
    return () => {
        clearTimeout(timer);
        timer = setTimeout(() => func, delay);
    };
};

const throttle = (func: () => void, limit: number) => {
    let lastFunc: any | undefined = undefined;
    let lastRan: any | undefined = undefined;
    return function () {
        if (!lastRan) {
            func();
            lastRan = Date.now();
        } else {
            clearTimeout(lastFunc);
            lastFunc = setTimeout(
                () => {
                    if (Date.now() - lastRan >= limit) {
                        func();
                        lastRan = Date.now();
                    }
                },
                limit - (Date.now() - lastRan),
            );
        }
    };
};

const sleep = async (milliseconds: number) => {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
};

const retry = async (fn: () => Promise<any>, retries: number = 3) => {
    for (let i = 0; i < retries; i++) {
        try {
            return await fn();
        } catch (err) {
            if (i === retries - 1) throw err;
        }
    }
};

export const EventHelper = {
    debounce,
    throttle,
    sleep,
    retry,
};
