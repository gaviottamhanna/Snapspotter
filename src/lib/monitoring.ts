import * as Sentry from '@sentry/react-native';
import { config } from './config';

/**
 * Crash reports (Sentry) and product analytics (PostHog). Both are optional: without
 * SENTRY_DSN / POSTHOG_KEY nothing is sent and nothing breaks.
 * No personal data: no names, emails, phone numbers or messages are sent.
 */
let sentryOn = false;

export function initMonitoring() {
  if (!config.sentryDsn) return;
  try {
    Sentry.init({
      dsn: config.sentryDsn,
      sendDefaultPii: false,
      tracesSampleRate: 0.1,
      enabled: !__DEV__,
    });
    sentryOn = true;
  } catch {
    // Monitoring must never stop the app from starting.
  }
}

export function reportError(error: unknown, context?: Record<string, string>) {
  if (!sentryOn) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
}

/** Wraps the root component so Sentry can catch crashes (a no-op without a DSN). */
export const withMonitoring = (C: React.ComponentType): React.ComponentType =>
  config.sentryDsn ? (Sentry.wrap(C as React.ComponentType<Record<string, unknown>>) as React.ComponentType) : C;

/* --------------------------------- PostHog -------------------------------- */

type Props = Record<string, string | number | boolean | null>;
let distinctId = `anon-${Math.random().toString(36).slice(2)}`;

/** An anonymous id per app install (never the user's account id or email). */
export function setAnalyticsId(id: string) {
  distinctId = id;
}

/** Sends one event to PostHog's capture API when POSTHOG_KEY is set. */
export function capture(event: string, properties: Props = {}) {
  if (!config.posthogKey) return;
  fetch(`${config.posthogHost}/capture/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: config.posthogKey, event, distinct_id: distinctId, properties: { ...properties, $lib: 'snapspotter' } }),
  }).catch(() => {});
}
