/** Returns the appropriate local greeting for a given time. @example greetingForTime(new Date('2026-09-22T14:00:00')) // 'Good Afternoon' */
export const greetingForTime = (time: Date) => {
    /**
     * Stores hour for the current module operation.
     * @type {number}
     * @example
     * const hour = value;
     */

    const hour = time.getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
};
