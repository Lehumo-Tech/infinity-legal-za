/**
 * Bun test preload: ensures secrets from .env.local are visible in test mode.
 * Bun skips .env.local when NODE_ENV=test (bun test default), which makes the
 * fail-fast secret guards in src/lib/security.ts / local-auth.ts throw and
 * every encrypt/decrypt + auth test fail. This preload re-loads .env.local
 * explicitly (registered via bunfig.toml [test] preload) without overriding
 * variables already set by the environment.
 */
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const envPath = join(import.meta.dir, '..', '.env.local');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}
