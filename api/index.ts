import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from '../server.ts';

type ExpressApp = Awaited<ReturnType<typeof createApp>>;

let cachedAppPromise: Promise<ExpressApp> | null = null;

function getApp(): Promise<ExpressApp> {
  if (!cachedAppPromise) {
    cachedAppPromise = createApp();
  }
  return cachedAppPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const app = await getApp();
  return new Promise<void>((resolve, reject) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    res.once('finish', done);
    res.once('close', done);

    try {
      app(req as Parameters<ExpressApp>[0], res as Parameters<ExpressApp>[1], (err?: unknown) => {
        if (err && !settled) {
          settled = true;
          reject(err);
        } else {
          done();
        }
      });
    } catch (err) {
      if (!settled) {
        settled = true;
        reject(err);
      }
    }
  });
}
