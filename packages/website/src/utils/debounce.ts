export const debounce = (fn: () => void, timeout: number) => {
  let timeoutId: number | undefined;
  const cancel = () => window.clearTimeout(timeoutId);
  return Object.assign(
    () => {
      cancel();
      timeoutId = window.setTimeout(fn, timeout);
    },
    { cancel },
  );
};
