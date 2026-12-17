import { useEffect, useState } from 'react';
import { greetingForTime } from '../../utils/timeGreeting';

/** Displays a local time-aware greeting and refreshes it when the current hour changes. @example <TimeGreeting name="Ana" /> */
export default function TimeGreeting({
    name,
}: {
    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */
    name: string;
}) {
    /**
     * Stores [now, set Now] for the current UI state or rendering flow.
     * @type {[Date, import("react").Dispatch<import("react").SetStateAction<Date>>]}
     * @example
     * const [now, setNow] = value;
     */

    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        /**
         * Stores timer for the current UI state or rendering flow.
         * @type {number}
         * @example
         * const timer = value;
         */

        const timer = window.setInterval(() => setNow(new Date()), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    return (
        <>
            {greetingForTime(now)}, {name}
        </>
    );
}
