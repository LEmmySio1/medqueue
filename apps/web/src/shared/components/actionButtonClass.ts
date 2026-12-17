const tones = {
    primary: 'border-transparent bg-clinical text-white enabled:hover:bg-teal-800',
    secondary: 'border-slate-300 bg-white text-slate-800 enabled:hover:border-slate-500 enabled:hover:bg-slate-50',
    info: 'border-transparent bg-sky-700 text-white enabled:hover:bg-sky-800',
    success: 'border-transparent bg-emerald-700 text-white enabled:hover:bg-emerald-800',
    warning: 'border-transparent bg-amber-700 text-white enabled:hover:bg-amber-800',
    danger: 'border-transparent bg-red-700 text-white enabled:hover:bg-red-800',
    dangerOutline: 'border-red-300 bg-white text-red-800 enabled:hover:border-red-700 enabled:hover:bg-red-50',
};

const sizes = {
    regular: 'min-h-10 px-3 py-2 text-sm',
    compact: 'min-h-8 px-2.5 py-1 text-xs',
};

/** Styles a labeled portal action by intent and density. @example actionButtonClass('primary') */
export function actionButtonClass(tone: keyof typeof tones = 'primary', size: keyof typeof sizes = 'regular') {
    return `inline-flex items-center justify-center gap-2 rounded border font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinical disabled:cursor-not-allowed disabled:opacity-60 ${sizes[size]} ${tones[tone]}`;
}
