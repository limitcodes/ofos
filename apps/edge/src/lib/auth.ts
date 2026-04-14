import { createDb, userQueries } from '@ofos/db';

import type { Env } from '../env';
import { hashSessionToken, readSessionToken } from './session';

export async function requireUser(request: Request, env: Env) {
  const sessionToken = readSessionToken(request);
  if (!sessionToken) {
    return null;
  }

  const db = createDb(env.OFOS_DB);
  const tokenHash = await hashSessionToken(sessionToken);
  const session = await userQueries.getSessionByTokenHash(db, tokenHash);
  if (!session) {
    return null;
  }

  return userQueries.getUserById(db, session.userId);
}
