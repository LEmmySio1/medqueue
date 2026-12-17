import { useEffect, useState } from 'react';
import { fetchAvatar, request } from '../../api.ts';
import UserAvatar from './UserAvatar.tsx';

/**
 * Defines the sidebar Account Avatar Props type.
 * @example
 * const value: SidebarAccountAvatarProps = undefined as SidebarAccountAvatarProps;
 */

type SidebarAccountAvatarProps = {
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */

    name: string;

    /**
     * Represents token.
     * @type {string}
     * @example
     * token: undefined
     */

    token: string;
};

/** Loads the signed-in operational user's private photo for the persistent sidebar identity block. */
export default function SidebarAccountAvatar({ name, token }: SidebarAccountAvatarProps) {
    /**
     * Stores [avatar Source, set Avatar Source] for the current UI state or rendering flow.
     * @type {[string | null, import("react").Dispatch<import("react").SetStateAction<string | null>>]}
     * @example
     * const [avatarSource, setAvatarSource] = value;
     */

    const [avatarSource, setAvatarSource] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        let objectUrl: string | null = null;

        /**
         * Performs the load Avatar operation.
         * @returns () => Promise<void>, the result of the operation.
         * @example
         * loadAvatar()
         */

        const loadAvatar = async () => {
            let source: string | null = null;
            void request<{
                /**
                 * Represents data.
                 * @type {{ avatarUrl?: string | null; }}
                 * @example
                 * data: undefined
                 */
                data: {
                    /**
                     * Represents avatar Url.
                     * @type {string | null | undefined}
                     * @example
                     * avatarUrl: undefined
                     */
                    avatarUrl?: string | null;
                };
            }>('/admin/profile/mine', { token })
                .then(async ({ data }) => {
                    /**
                     * Stores avatar Url for the current UI state or rendering flow.
                     * @type {string | undefined}
                     * @example
                     * const avatarUrl = value;
                     */

                    const avatarUrl = data.avatarUrl?.trim();
                    if (!avatarUrl) return null;
                    return avatarUrl.startsWith('/api/avatars/') ? fetchAvatar(avatarUrl, token, 64) : avatarUrl;
                })
                .then((resolvedSource) => {
                    source = resolvedSource ?? null;
                    if (!active) {
                        if (source?.startsWith('blob:')) URL.revokeObjectURL(source);
                        return;
                    }
                    if (objectUrl) URL.revokeObjectURL(objectUrl);
                    objectUrl = source?.startsWith('blob:') ? source : null;
                    setAvatarSource(source);
                })
                .catch(() => active && setAvatarSource(null));
        };
        void loadAvatar();
        window.addEventListener('medqueue:avatar-updated', loadAvatar);
        return () => {
            active = false;
            window.removeEventListener('medqueue:avatar-updated', loadAvatar);
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [token]);

    return <UserAvatar avatarUrl={avatarSource} name={name} size="md" />;
}
