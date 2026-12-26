/**
 * Every release renames the site's code files and removes the old ones. A page
 * that was open before a release then fails to download the code of the next
 * page. Loading the address again brings the new version, so the ErrorBoundary
 * does that once instead of showing an error.
 */
const RELOADED_AT = 'atlas:reloaded-for-new-version';
/** A second failure this soon after a reload means that reloading does not help. */
const RETRY_AFTER_MS = 60_000;

/** The messages browsers give when a code file or its styles cannot be loaded. */
const LOAD_FAILURE =
  /dynamically imported module|importing a module script failed|unable to preload css|is not a valid javascript mime type/i;

export function isCodeLoadFailure(message: string): boolean {
  return LOAD_FAILURE.test(message);
}

/** False after a recent reload, when offline, and where the reload could not be remembered. */
export function canReloadForNewVersion(): boolean {
  try {
    if (navigator.onLine === false) return false;
    const last = Number(window.sessionStorage.getItem(RELOADED_AT) || 0);
    return Date.now() - last > RETRY_AFTER_MS;
  } catch {
    return false;
  }
}

export function reloadForNewVersion(): void {
  try {
    window.sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    // Storage is blocked: the visitor asked for this reload with the button.
  }
  window.location.reload();
}
