import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { drizzle } from 'drizzle-orm/d1';

import * as schema from './schema';

export type OfosDatabase = DrizzleD1Database<typeof schema>;

type D1LikeDatabase = Parameters<typeof drizzle>[0];

export function createDb(db: D1LikeDatabase): OfosDatabase {
  return drizzle(db, { schema });
}
