// Local, append-only log of every exposure and conversion (one JSON object per line).
// Flagsmith is the source of truth for the experiment; this log exists so we can
// break results down by device, which the Flagsmith results page doesn't show.
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const LOG_PATH = process.env.EVENT_LOG || 'data/events.jsonl';
mkdirSync(dirname(LOG_PATH), { recursive: true });

export function logEvent(record) {
  appendFileSync(LOG_PATH, JSON.stringify({ ts: new Date().toISOString(), ...record }) + '\n');
}
