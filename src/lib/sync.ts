import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Outbox for writes to the server.
 *
 * The app changes its local state at once (so it works on a weak connection) and puts
 * the matching server write here. Jobs run one at a time, in order (a conversation is
 * created before its first message, a page before its photos). A job that fails because
 * of the network waits and retries with growing delays; a job the server refuses
 * (a rule such as the photo limit) is dropped and reported.
 */

export type Job = { id: string; type: string; payload: any; attempts: number; nextAt: number; createdAt: number };
export type Handler = (payload: any) => Promise<void>;

const KEY = 'snapspotter-outbox-v1';
const MAX_DELAY = 5 * 60_000;
const PARALLEL = new Set(['photo.save']);
const PARALLEL_MAX = 3;

/** Delay before retry n (1-based): 2s, 4s, 8s … capped at 5 minutes, with jitter. */
export const backoff = (attempt: number) => Math.min(MAX_DELAY, 1000 * 2 ** attempt) * (0.75 + Math.random() * 0.5);

/** Network trouble, timeouts and server overload are worth retrying; refusals are not. */
export function isTransient(err: unknown): boolean {
  const e = err as { message?: string; code?: string; status?: number; statusCode?: string | number; name?: string };
  const status = Number(e?.status ?? e?.statusCode ?? 0);
  if (status === 408 || status === 429 || status >= 500) return true;
  if (e?.code && /^[0-9A-Z]{5}$/.test(e.code)) return false; // a Postgres error: the server said no
  if (status >= 400 && status < 500) return false;
  return /network|fetch|timed? ?out|timeout|offline|connection|abort|socket|ECONN|ENOTFOUND|JWT/i.test(`${e?.name} ${e?.message}`);
}

type Listener = (pending: number) => void;

class Outbox {
  private jobs: Job[] = [];
  private handlers: Record<string, Handler> = {};
  private loaded: Promise<void>;
  private running = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<Listener>();
  private canRun: () => boolean = () => true;
  /** Goes up on every new write, so a reload that started earlier can tell it is out of date. */
  enqueued = 0;
  onRefused: (job: Job, err: unknown) => void = () => {};

  constructor() {
    this.loaded = AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) this.jobs = [...(JSON.parse(raw) as Job[]), ...this.jobs];
      })
      .catch(() => {});
  }

  register(handlers: Record<string, Handler>, canRun: () => boolean) {
    this.handlers = handlers;
    this.canRun = canRun;
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    fn(this.jobs.length);
    return () => this.listeners.delete(fn);
  }

  whenLoaded() {
    return this.loaded;
  }

  has(match: (job: Job) => boolean) {
    return this.jobs.some(match);
  }

  get pending() {
    return this.jobs.length;
  }

  private changed() {
    AsyncStorage.setItem(KEY, JSON.stringify(this.jobs)).catch(() => {});
    this.listeners.forEach((fn) => fn(this.jobs.length));
  }

  enqueue(type: string, payload: unknown) {
    const now = Date.now();
    this.enqueued += 1;
    this.jobs.push({ id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, type, payload, attempts: 0, nextAt: now, createdAt: now });
    this.changed();
    void this.flush();
  }

  /** Drop everything (used on log-out: the next user must not send the last user's writes). */
  clear() {
    this.jobs = [];
    this.changed();
  }

  /** Try now, ignoring any waiting delay (e.g. the connection just came back). */
  retryNow() {
    this.jobs.forEach((j) => (j.nextAt = 0));
    void this.flush();
  }

  async flush(): Promise<void> {
    await this.loaded;
    if (this.running || !this.canRun()) return;
    this.running = true;
    try {
      while (this.jobs.length) {
        const job = this.jobs[0];
        if (job.nextAt > Date.now()) {
          this.schedule(job.nextAt - Date.now());
          return;
        }
        const handler = this.handlers[job.type];
        if (!handler) {
          // Written by an older app version: drop it rather than block the queue.
          this.jobs.shift();
          this.changed();
          continue;
        }
        // Photo uploads don't depend on each other: send up to 3 at once (owner: uploads must not
        // feel slow). They are side by side in the queue, so the order of other jobs is kept.
        if (PARALLEL.has(job.type)) {
          const batch: Job[] = [];
          for (const j of this.jobs) {
            if (j.type !== job.type || batch.length >= PARALLEL_MAX || j.nextAt > Date.now()) break;
            batch.push(j);
          }
          const results = await Promise.allSettled(batch.map((j) => handler(j.payload)));
          let wait = 0;
          results.forEach((r, i) => {
            const j = batch[i];
            if (r.status === 'rejected' && isTransient(r.reason)) {
              j.attempts += 1;
              j.nextAt = Date.now() + backoff(j.attempts);
              wait = wait ? Math.min(wait, j.nextAt) : j.nextAt;
              return;
            }
            this.jobs = this.jobs.filter((x) => x.id !== j.id);
            if (r.status === 'rejected') this.onRefused(j, r.reason);
          });
          this.changed();
          if (wait) {
            this.schedule(wait - Date.now());
            return;
          }
          continue;
        }
        try {
          await handler(job.payload);
          this.jobs.shift();
          this.changed();
        } catch (err) {
          if (isTransient(err)) {
            job.attempts += 1;
            job.nextAt = Date.now() + backoff(job.attempts);
            this.changed();
            this.schedule(job.nextAt - Date.now());
            return;
          }
          this.jobs.shift();
          this.changed();
          this.onRefused(job, err);
        }
      }
    } finally {
      this.running = false;
    }
  }

  private schedule(ms: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, Math.max(250, ms));
  }
}

export const outbox = new Outbox();
