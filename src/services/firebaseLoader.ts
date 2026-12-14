/**
 * Firebase (auth + Firestore) is a large download that most visitors never
 * use, so it is loaded on demand instead of with the first page.
 */
export const loadAccounts = () => import('./accounts');

export const loadFirebaseAuth = async () => {
  const [{ auth }, { onAuthStateChanged, signOut }] = await Promise.all([
    import('../firebase'),
    import('firebase/auth'),
  ]);
  return { auth, onAuthStateChanged, signOut };
};

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

/** Runs `task` once the page has loaded and the browser is idle. Returns a cancel function. */
export function whenPageIdle(task: () => void, timeoutMs = 3000): () => void {
  const w = window as IdleWindow;
  let cancelled = false;
  let idleId: number | undefined;
  let timerId: number | undefined;
  const schedule = () => {
    if (cancelled) return;
    if (w.requestIdleCallback) idleId = w.requestIdleCallback(() => !cancelled && task(), { timeout: timeoutMs });
    else timerId = window.setTimeout(() => !cancelled && task(), 200);
  };
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', schedule);
    if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
    if (timerId !== undefined) window.clearTimeout(timerId);
  };
}
