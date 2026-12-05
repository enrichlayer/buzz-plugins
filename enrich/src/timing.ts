/** Settles as `promise`, or with `onTimeout()` (its value, or its throw) after `ms`. */
export function within<T, U>(promise: T | PromiseLike<T>, ms: number, onTimeout: () => U | PromiseLike<U>): Promise<T | U> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    Promise.resolve(promise),
    new Promise<U>((resolve, reject) => { timer = setTimeout(() => { try { resolve(onTimeout()); } catch (error) { reject(error); } }, ms); }),
  ]).finally(() => clearTimeout(timer));
}
