import express from 'express';

const sanitize = (url: string): string => {
    return url.replace(/([^:]\/)\/+/g, '$1').replace(/\/$/, '');
};

const make = (path: string = '/'): string => {
    return sanitize(`${process.env.HTTP_PROTOCOL}://${process.env.DOMAIN_NAME}:${process.env.PORT}/${path}`);
};

const isApi = (req: express.Request) => req?.path.toLowerCase().startsWith('/api');

const isRoot = (req: express.Request) => req?.path === '' || req?.path === '/';

const extractLinks = (text: string): string[] => {
    // Regular expression to match common URL patterns
    // This pattern looks for http/https, optional www, domain, and paths/query parameters.
    const urlRegex =
        /(https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|https?:\/\/[a-zA-Z0-9]+\.[^\s]{2,}|[a-zA-Z0-9]+\.[^\s]{2,})/g;

    const matches = text.match(urlRegex);

    // If matches are found, return them as an array of strings, otherwise return an empty array.
    return matches ? matches : [];
};

const baseUrl = (req: express.Request): string => {
    return `${req.protocol}://${req.get('host')}`;
};

export const UrlHelper = { make, sanitize, isApi, isRoot, extractLinks, baseUrl };
