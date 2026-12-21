import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

// On Vercel serverless functions, only /tmp is writable; locally use ./data
const baseDir = process.env.VERCEL ? '/tmp/factoryiq-data' : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(baseDir)) {
  fs.mkdirSync(baseDir, { recursive: true });
}

const dbPath = path.join(baseDir, 'factoryiq.db');
export const db = new DatabaseSync(dbPath);

// Enable WAL mode locally (in /tmp on serverless, DELETE journal mode is safest)
if (!process.env.VERCEL) {
  db.exec('PRAGMA journal_mode = WAL;');
}
db.exec('PRAGMA foreign_keys = ON;');

export function queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  const stmt = db.prepare(sql);
  return stmt.all(...(params as never[])) as T[];
}

export function queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
  const stmt = db.prepare(sql);
  return stmt.get(...(params as never[])) as T | undefined;
}

export function execute(sql: string, params: unknown[] = []) {
  const stmt = db.prepare(sql);
  return stmt.run(...(params as never[]));
}
