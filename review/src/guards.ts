// Type guards for checks the code makes with plain JavaScript, so the library's typings need no widening.

/** What `filter(Boolean)` keeps: a truthy value, which is never null or undefined. */
export const truthy = <T>(value: T): value is NonNullable<T> => Boolean(value);
