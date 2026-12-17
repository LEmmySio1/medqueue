type SeedLogLevel = 'success' | 'warning' | 'failure';

const colorByLevel: Record<SeedLogLevel, string> = {
    success: '\u001b[32m',
    warning: '\u001b[38;5;208m',
    failure: '\u001b[31m',
};
const resetColor = '\u001b[0m';

function write(level: SeedLogLevel, scope: string, message: string): void {
    const output = `${colorByLevel[level]}[seed] ${scope}: ${message}${resetColor}`;
    if (level === 'failure') {
        console.error(output);
        return;
    }
    console.log(output);
}

/** Provides consistently coloured, non-sensitive output for database seed stages. */
export const SeedLogger = {
    success(scope: string, message: string): void {
        write('success', scope, message);
    },
    warning(scope: string, message: string): void {
        write('warning', scope, message);
    },
    failure(scope: string, message: string): void {
        write('failure', scope, message);
    },
};
