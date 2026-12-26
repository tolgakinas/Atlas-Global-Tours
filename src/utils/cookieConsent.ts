/**
 * The visitor's choice about website statistics (Google Analytics and Metricool).
 *
 * Both stay off until the visitor accepts. The choice is read before anything
 * loads, by the inline scripts in server/googleTag.ts (Google) and index.html
 * (Metricool), as window.agtConsent. Keep CONSENT_KEY, the "choice:time" format
 * and the one-year limit the same there.
 */
export type ConsentChoice = 'granted' | 'denied';

export const CONSENT_KEY = 'agt_cookie_consent';
const GA_DISABLE = 'ga-disable-G-GK15LKMN0M';
const OPEN_EVENT = 'agt:cookie-settings';

type ConsentWindow = Window & {
  agtConsent?: ConsentChoice | '';
  gtag?: (...args: unknown[]) => void;
  startMetricool?: () => void;
  [GA_DISABLE]?: boolean;
};
const win = () => window as unknown as ConsentWindow;

/** The choice made in the last year, or '' when the visitor still has to be asked. */
export const consentChoice = (): ConsentChoice | '' => win().agtConsent || '';

/** Google Analytics keeps its cookies on the widest domain it can, so try each one. */
function deleteAnalyticsCookies(): void {
  const parts = window.location.hostname.split('.');
  const domains = ['', ...parts.map((_, i) => `; domain=.${parts.slice(i).join('.')}`)];
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
  }
}

export function saveConsent(choice: ConsentChoice): void {
  const w = win();
  const before = w.agtConsent;
  w.agtConsent = choice;
  try {
    window.localStorage.setItem(CONSENT_KEY, `${choice}:${Date.now()}`);
  } catch {
    // Private mode: the choice holds until the page is reloaded.
  }
  try {
    w[GA_DISABLE] = choice !== 'granted';
    w.gtag?.('consent', 'update', { analytics_storage: choice });
    if (choice === 'denied') deleteAnalyticsCookies();
    else if (before !== 'granted') {
      // The view of this page was held back while we were asking.
      w.gtag?.('event', 'page_view');
      w.startMetricool?.();
    }
  } catch {
    // Statistics must never break the page.
  }
}

/** Shows the banner again, for the "Cookie settings" link in the footer. */
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));

export function onOpenCookieSettings(open: () => void): () => void {
  window.addEventListener(OPEN_EVENT, open);
  return () => window.removeEventListener(OPEN_EVENT, open);
}
