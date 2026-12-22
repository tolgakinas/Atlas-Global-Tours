import { useEffect, useState } from 'react';

export interface CardPayment {
  /** Card payment can be offered on this page view. */
  available: boolean;
  /** Advisors can pay by card with their payment code. */
  advisors: boolean;
}

const OFF: CardPayment = { available: false, advisors: false };
const TEST_FLAG = 'atlas_stripe_test';

let request: Promise<CardPayment> | null = null;

/** With Stripe test keys, only a tab opened once with ?stripe_test=1 sees card payment. */
function isTestTab(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('stripe_test') === '1') {
      sessionStorage.setItem(TEST_FLAG, '1');
    }
    return sessionStorage.getItem(TEST_FLAG) === '1';
  } catch {
    return false;
  }
}

function loadCardPayment(): Promise<CardPayment> {
  if (!request) {
    const testTab = isTestTab();
    request = fetch('/api/stripe/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; publishableKey?: string | null; mode?: string; advisorCards?: boolean } | null) => {
        const available = Boolean(data?.configured && data.publishableKey && (data.mode === 'live' || testTab));
        return { available, advisors: available && Boolean(data?.advisorCards) };
      })
      .catch(() => {
        request = null;
        return OFF;
      });
  }
  return request;
}

/**
 * Whether card payment is set up (see server/static/payments.php). It decides the
 * wording everywhere: instant booking with it, booking requests without it.
 */
export function useCardPayment(): CardPayment {
  const [state, setState] = useState(OFF);
  useEffect(() => {
    let active = true;
    void loadCardPayment().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);
  return state;
}
