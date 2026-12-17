import { useEffect, useRef, useState } from 'react';
import { IconPhoto, IconUpload } from '@tabler/icons-react';
import { uploadAvatar } from '../../api.ts';

/**
 * Defines the avatar Upload Props type.
 * @example
 * const value: AvatarUploadProps = undefined as AvatarUploadProps;
 */

type AvatarUploadProps = {
    /**
     * Represents token.
     * @type {string}
     * @example
     * token: undefined
     */

    token: string;

    /**
     * Represents current Url.
     * @type {string | undefined}
     * @example
     * currentUrl: undefined
     */

    currentUrl?: string;

    /**
     * Represents on Complete.
     * @type {(avatarUrl: string, previewUrl: string) => void}
     * @example
     * onComplete: undefined
     */

    onComplete: (avatarUrl: string, previewUrl: string) => void;

    /**
     * Represents on Error.
     * @type {(message: string) => void}
     * @example
     * onError: undefined
     */

    onError: (message: string) => void;
};

/**
 * Stores maximum Bytes for the current UI state or rendering flow.
 * @type {number}
 * @example
 * const maximumBytes = value;
 */

const maximumBytes = 5 * 1024 * 1024;

/** Crops one local image into a 256px square and uploads it as the authenticated user's avatar. */
export default function AvatarUpload({ token, currentUrl, onComplete, onError }: AvatarUploadProps) {
    /**
     * Stores [source Url, set Source Url] for the current UI state or rendering flow.
     * @type {[string | undefined, import("react").Dispatch<import("react").SetStateAction<string | undefined>>]}
     * @example
     * const [sourceUrl, setSourceUrl] = value;
     */

    const [sourceUrl, setSourceUrl] = useState<string>();

    /**
     * Stores [source Size, set Source Size] for the current UI state or rendering flow.
     * @type {[{ width: number; height: number; }, import("react").Dispatch<import("react").SetStateAction<{ width: number; height: number; }>>]}
     * @example
     * const [sourceSize, setSourceSize] = value;
     */

    const [sourceSize, setSourceSize] = useState({ width: 0, height: 0 });

    /**
     * Stores [zoom, set Zoom] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [zoom, setZoom] = value;
     */

    const [zoom, setZoom] = useState(1);

    /**
     * Stores [x, set X] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [x, setX] = value;
     */

    const [x, setX] = useState(50);

    /**
     * Stores [y, set Y] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [y, setY] = value;
     */

    const [y, setY] = useState(50);

    /**
     * Stores [saving, set Saving] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [saving, setSaving] = value;
     */

    const [saving, setSaving] = useState(false);

    /**
     * Stores input Ref for the current UI state or rendering flow.
     * @type {import("react").RefObject<HTMLInputElement | null>}
     * @example
     * const inputRef = value;
     */

    const inputRef = useRef<HTMLInputElement>(null);

    /**
     * Stores canvas Ref for the current UI state or rendering flow.
     * @type {import("react").RefObject<HTMLCanvasElement | null>}
     * @example
     * const canvasRef = value;
     */

    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        return () => {
            if (sourceUrl) URL.revokeObjectURL(sourceUrl);
        };
    }, [sourceUrl]);
    useEffect(() => {
        /**
         * Stores canvas for the current UI state or rendering flow.
         * @type {HTMLCanvasElement | null}
         * @example
         * const canvas = value;
         */

        const canvas = canvasRef.current;
        if (!canvas || !sourceUrl || !sourceSize.width || !sourceSize.height) return;

        /**
         * Stores image for the current UI state or rendering flow.
         * @type {HTMLImageElement}
         * @example
         * const image = value;
         */

        const image = new Image();
        image.onload = () => {
            /**
             * Stores crop Side for the current UI state or rendering flow.
             * @type {number}
             * @example
             * const cropSide = value;
             */

            const cropSide = Math.min(sourceSize.width, sourceSize.height) / zoom;

            /**
             * Stores left for the current UI state or rendering flow.
             * @type {number}
             * @example
             * const left = value;
             */

            const left = ((sourceSize.width - cropSide) * x) / 100;

            /**
             * Stores top for the current UI state or rendering flow.
             * @type {number}
             * @example
             * const top = value;
             */

            const top = ((sourceSize.height - cropSide) * y) / 100;

            /**
             * Stores context for the current UI state or rendering flow.
             * @type {CanvasRenderingContext2D | null}
             * @example
             * const context = value;
             */

            const context = canvas.getContext('2d');
            if (!context) return;
            context.clearRect(0, 0, 256, 256);
            context.drawImage(image, left, top, cropSide, cropSide, 0, 0, 256, 256);
        };
        image.src = sourceUrl;
    }, [sourceSize, sourceUrl, x, y, zoom]);

    /**
     * Performs the select File operation.
     * @param file - File | undefined, used as input for file.
     * @returns (file?: File) => void, the result of the operation.
     * @example
     * selectFile()
     */

    const selectFile = (file?: File) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) return onError('Choose an image file.');
        if (file.size > maximumBytes) return onError('Choose an image smaller than 5 MB.');

        /**
         * Stores next Url for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const nextUrl = value;
         */

        const nextUrl = URL.createObjectURL(file);

        /**
         * Stores image for the current UI state or rendering flow.
         * @type {HTMLImageElement}
         * @example
         * const image = value;
         */

        const image = new Image();
        image.onload = () => {
            setSourceSize({ width: image.naturalWidth, height: image.naturalHeight });
            setZoom(1);
            setX(50);
            setY(50);
            setSourceUrl(nextUrl);
        };
        image.onerror = () => {
            URL.revokeObjectURL(nextUrl);
            onError('Unable to read that image.');
        };
        image.src = nextUrl;
    };

    /**
     * Performs the reset Selection operation.
     * @returns () => void, the result of the operation.
     * @example
     * resetSelection()
     */

    const resetSelection = () => {
        setSourceUrl(undefined);
        setSourceSize({ width: 0, height: 0 });
        if (inputRef.current) inputRef.current.value = '';
    };

    /**
     * Performs the save operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * save()
     */

    const save = async () => {
        /**
         * Stores canvas for the current UI state or rendering flow.
         * @type {HTMLCanvasElement | null}
         * @example
         * const canvas = value;
         */

        const canvas = canvasRef.current;
        if (!canvas || saving) return;
        setSaving(true);
        try {
            /**
             * Stores blob for the current UI state or rendering flow.
             * @type {Blob | null}
             * @example
             * const blob = value;
             */

            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
            if (!blob) throw new Error('Unable to prepare this image.');

            /**
             * Stores preview Url for the current UI state or rendering flow.
             * @type {string}
             * @example
             * const previewUrl = value;
             */

            const previewUrl = URL.createObjectURL(blob);

            /**
             * Stores result for the current UI state or rendering flow.
             * @type {{ data: { avatarUrl: string; }; }}
             * @example
             * const result = value;
             */

            const result = await uploadAvatar(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }), token);
            onComplete(result.data.avatarUrl, previewUrl);
            setSourceUrl(undefined);
        } catch (error) {
            onError(error instanceof Error ? error.message : 'Unable to upload your avatar.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <section
            aria-labelledby="avatar-heading"
            className="avatar-upload @container h-full w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
            <div className="flex items-start gap-4 border-b border-slate-100 pb-5">
                <div className="avatar-upload-heading-icon grid size-11 shrink-0 place-items-center rounded-lg border border-teal-100 bg-mint text-gray-500">
                    <IconPhoto aria-hidden="true" className="size-5" />
                </div>
                <div>
                    <div className="flex items-center gap-2">
                        <h2 id="avatar-heading" className="text-balance text-xl font-extrabold text-ink">
                            Profile photo
                        </h2>
                        <span className="rounded-full bg-mint px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-teal-800">
                            Private
                        </span>
                    </div>
                    <p className="mt-1 text-pretty text-sm leading-6 text-slate-600">
                        Add a JPEG, PNG, or WebP under 5 MB, then position it in a square crop.
                    </p>
                </div>
            </div>
            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => selectFile(event.target.files?.[0])}
                id="avatar-file"
            />
            {!sourceUrl ? (
                <label
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                        event.preventDefault();
                        selectFile(event.dataTransfer.files.item(0) ?? undefined);
                    }}
                    className="avatar-upload-dropzone group relative mt-5 flex min-h-56 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-gray-300 bg-gradient-to-br from-slate-50 to-teal-50/70 p-5 text-center text-sm text-slate-600 transition hover:border-clinical hover:from-mint hover:to-teal-50 focus-within:border-clinical focus-within:ring-2 focus-within:ring-teal-200"
                    htmlFor="avatar-file"
                >
                    <span className="avatar-upload-placeholder-icon mb-3 grid size-12 place-items-center rounded-full bg-white text-teal-700 shadow-sm ring-1 ring-teal-100 transition group-hover:scale-105">
                        <IconUpload aria-hidden="true" className="size-6" />
                    </span>
                    {currentUrl && (
                        <img
                            src={currentUrl}
                            alt="Current profile photo"
                            className="mb-3 size-16 rounded-full border-2 border-white object-cover shadow-md ring-2 ring-teal-100"
                        />
                    )}
                    <span className="font-bold text-teal-950">Drop your photo here</span>
                    <span className="mt-1 text-slate-500">or browse from your device · JPEG, PNG, or WebP</span>
                    <span className="mt-4 rounded-lg bg-white px-3.5 py-2 font-bold text-teal-800 shadow-sm ring-1 ring-inset ring-teal-100 transition group-hover:bg-teal-700 group-hover:text-white">
                        Choose image
                    </span>
                </label>
            ) : (
                <div className="mt-5 grid gap-5 @lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.85fr)] @lg:items-start">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <canvas
                            ref={canvasRef}
                            width="256"
                            height="256"
                            className="mx-auto aspect-square w-full max-w-72 rounded-lg bg-slate-100 shadow-sm @lg:max-w-full"
                            aria-label="Avatar crop preview"
                        />
                    </div>
                    <div className="grid gap-4">
                        <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                            Zoom
                            <input
                                type="range"
                                min="1"
                                max="3"
                                step="0.05"
                                value={zoom}
                                onChange={(event) => setZoom(Number(event.target.value))}
                            />
                        </label>
                        <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                            Horizontal crop
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={x}
                                onChange={(event) => setX(Number(event.target.value))}
                            />
                        </label>
                        <label className="grid gap-1.5 text-sm font-bold text-slate-700">
                            Vertical crop
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={y}
                                onChange={(event) => setY(Number(event.target.value))}
                            />
                        </label>
                        <div className="grid gap-3 pt-2 @sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={resetSelection}
                                disabled={saving}
                                className="w-full rounded-lg border border-slate-700 bg-slate-700 px-4 py-2.5 text-sm font-bold text-white transition hover:border-slate-800 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void save()}
                                disabled={saving}
                                className="w-full rounded-lg bg-clinical px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70"
                            >
                                {saving ? 'Uploading…' : 'Save photo'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
