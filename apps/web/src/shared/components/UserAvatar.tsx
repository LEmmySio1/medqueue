import { useEffect, useState } from 'react';
import { IconUser } from '@tabler/icons-react';
import { fetchAvatar } from '../../api';

/**
 * Defines the user Avatar Props type.
 * @example
 * const value: UserAvatarProps = undefined as UserAvatarProps;
 */

type UserAvatarProps = {
    /**
     * Represents avatar Url.
     * @type {string | null | undefined}
     * @example
     * avatarUrl: undefined
     */

    avatarUrl?: string | null;

    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */

    name: string;

    /**
     * Represents size.
     * @type {"sm" | "md" | undefined}
     * @example
     * size: undefined
     */

    size?: 'sm' | 'md';

    /**
     * Represents token.
     * @type {string | undefined}
     * @example
     * token: undefined
     */

    token?: string;
};

/**
 * Defines the avatar Size type.
 * @example
 * const value: AvatarSize = undefined as AvatarSize;
 */

type AvatarSize = NonNullable<UserAvatarProps['size']>;

/**
 * Stores size Class Name for the current UI state or rendering flow.
 * @type {{ sm: string; md: string; }}
 * @example
 * const sizeClassName = value;
 */

const sizeClassName = { sm: 'h-8 w-8', md: 'h-10 w-10' };

/** Displays a directory user's photo, falling back to the shared person icon when no usable image is available. */
export default function UserAvatar({ avatarUrl, name, size = 'sm', token }: UserAvatarProps) {
    /**
     * Stores source for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const source = value;
     */

    const source = avatarUrl?.trim() ?? '';

    /**
     * Stores [secured Source, set Secured Source] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [securedSource, setSecuredSource] = value;
     */

    const [securedSource, setSecuredSource] = useState('');

    useEffect(() => {
        if (!source.startsWith('/api/avatars/') || !token) {
            setSecuredSource('');
            return;
        }
        let active = true;
        let objectUrl = '';
        void fetchAvatar(source, token, size === 'md' ? 128 : 64)
            .then((url) => {
                objectUrl = url;
                if (active) setSecuredSource(url);
                else URL.revokeObjectURL(url);
            })
            .catch(() => active && setSecuredSource(''));
        return () => {
            active = false;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [source, token, size]);

    /**
     * Stores display Source for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const displaySource = value;
     */

    const displaySource = source.startsWith('/api/avatars/') ? securedSource : source;
    return displaySource ? (
        <AvatarImage key={displaySource} source={displaySource} name={name} size={size} />
    ) : (
        <AvatarFallback name={name} size={size} />
    );
} /**
 * Renders the avatar Image interface.
 * @param { source, name, size } - { source: string; name: string; size: AvatarSize; }, used as input for { source, name, size }.
 * @returns ({ source, name, size }: { source: string; name: string; size: AvatarSize; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <AvatarImage />
 */

function AvatarImage({
    source,
    name,
    size,
}: {
    /**
     * Represents source.
     * @type {string}
     * @example
     * source: undefined
     */
    source: string;
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */
    name: string;
    /**
     * Represents size.
     * @type {AvatarSize}
     * @example
     * size: undefined
     */
    size: AvatarSize;
}) {
    /**
     * Stores [failed, set Failed] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [failed, setFailed] = value;
     */

    const [failed, setFailed] = useState(false);
    if (failed) return <AvatarFallback name={name} size={size} />;

    return (
        <img
            src={source}
            alt={`${name}'s profile photo`}
            onError={() => setFailed(true)}
            className={`shrink-0 rounded-full border border-teal-100 bg-mint object-cover ${sizeClassName[size]}`}
        />
    );
} /**
 * Renders the avatar Fallback interface.
 * @param { name, size } - { name: string; size: AvatarSize; }, used as input for { name, size }.
 * @returns ({ name, size }: { name: string; size: AvatarSize; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <AvatarFallback />
 */

function AvatarFallback({
    name,
    size,
}: {
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */
    name: string;
    /**
     * Represents size.
     * @type {AvatarSize}
     * @example
     * size: undefined
     */
    size: AvatarSize;
}) {
    return (
        <span
            aria-label={`${name} has no profile photo`}
            role="img"
            className={`portal-avatar-fallback grid shrink-0 place-items-center rounded-full border border-teal-100 bg-mint text-teal-800 ${sizeClassName[size]}`}
        >
            <IconUser aria-hidden="true" className="h-4/5 w-4/5" stroke={1.7} />
        </span>
    );
}
