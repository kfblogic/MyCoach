// lib/verify/debounce.ts
export function makeDebounce<F extends (...args: any[]) => Promise<any> | any>(
  fn: F,
  delay = 600
) {
  let t: any = null;
  let lastArgs: any[] | null = null;

  const call = (...args: any[]) => {
    lastArgs = args;
    clearTimeout(t);
    t = setTimeout(() => {
      t = null;
      fn(...(lastArgs as any[]));
      lastArgs = null;
    }, delay);
  };

  const flush = async () => {
    if (t && lastArgs) {
      clearTimeout(t);
      t = null;
      const args = lastArgs;
      lastArgs = null;
      return await fn(...args);
    }
  };

  return { call, flush };
}
