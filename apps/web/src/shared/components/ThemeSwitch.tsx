import { useEffect, useState } from 'react';
import { IconMoon, IconSun } from '@tabler/icons-react';
import { applyPortalTheme, request, session, type PortalTheme } from '../../api.ts';

/**
 * Switches the signed-in user's saved portal theme from the protected top navigation.
 *
 * @example
 * <ThemeSwitch />
 */
export default function ThemeSwitch() {
    const current = session()!;
    const [theme, setTheme] = useState<PortalTheme>(() =>
        document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    );
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const syncTheme = (event: Event) => setTheme((event as CustomEvent<PortalTheme>).detail);
        document.addEventListener('medqueue-theme-change', syncTheme);
        return () => document.removeEventListener('medqueue-theme-change', syncTheme);
    }, []);

    const toggleTheme = async () => {
        if (saving) return;
        const previousTheme = theme;
        const nextTheme: PortalTheme = theme === 'light' ? 'dark' : 'light';
        setTheme(nextTheme);
        applyPortalTheme(nextTheme);
        setSaving(true);
        try {
            await request('/account/theme', { method: 'PUT', token: current.token, body: { theme: nextTheme } });
        } catch {
            setTheme(previousTheme);
            applyPortalTheme(previousTheme);
        } finally {
            setSaving(false);
        }
    };

    const isDark = theme === 'dark';
    return (
        <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            disabled={saving}
            onClick={() => void toggleTheme()}
            className="theme-switch"
        >
            <span className="theme-switch__track" aria-hidden="true">
                <IconSun aria-hidden="true" className="theme-switch__icon" />
                <span className="theme-switch__thumb" />
                <IconMoon aria-hidden="true" className="theme-switch__icon" />
            </span>
        </button>
    );
}
