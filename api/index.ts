import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

// On Vercel's read-only serverless filesystem, copy the pre-seeded SQLite template to /tmp/dev.db
if (process.env.VERCEL === '1') {
  const tmpDb = '/tmp/dev.db';
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.startsWith('file:./')) {
    process.env.DATABASE_URL = `file:${tmpDb}`;
  }
  if (process.env.DATABASE_URL === `file:${tmpDb}` && !fs.existsSync(tmpDb)) {
    const candidates = [
      path.join(process.cwd(), 'backend', 'prisma', 'template.db'),
      path.join(__dirname, '..', 'backend', 'prisma', 'template.db'),
    ];
    for (const src of candidates) {
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, tmpDb);
        break;
      }
    }
  }
}

import { dsaRuntime } from '../backend/src/dsa/dsaRuntime';
import { createApp } from '../backend/src/server';

const app = createApp();
let initPromise: Promise<void> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!initPromise) {
    initPromise = dsaRuntime.syncFromDatabase().catch((err) => {
      initPromise = null;
      console.error('DSA runtime init failed:', err);
    });
  }
  await initPromise;
  return app(req as never, res as never);
}
