/** Settles as `promise`, or with `onTimeout()` (its value, or its throw) after `ms`. */
export function within(promise, ms, onTimeout) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((resolve, reject) => { timer = setTimeout(() => { try { resolve(onTimeout()); } catch (error) { reject(error); } }, ms); }),
  ]).finally(() => clearTimeout(timer));
}
