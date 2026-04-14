import { and, eq, gt } from 'drizzle-orm';

import type { OfosDatabase } from '../client';
import { sessions, users } from '../schema';
import { firstOrNull, makeId } from './_utils';

export async function createUser(params: {
  db: OfosDatabase;
  email: string;
  passwordHash: string;
  verificationTokenHash: string;
}) {
  const id = makeId('usr');
  await params.db.insert(users).values({
    id,
    email: params.email,
    passwordHash: params.passwordHash,
    verificationTokenHash: params.verificationTokenHash,
  });

  return id;
}

export async function getUserByEmail(db: OfosDatabase, email: string) {
  return firstOrNull(db.select().from(users).where(eq(users.email, email)).limit(1));
}

export async function getUserById(db: OfosDatabase, userId: string) {
  return firstOrNull(db.select().from(users).where(eq(users.id, userId)).limit(1));
}

export async function verifyUserEmailByTokenHash(db: OfosDatabase, tokenHash: string) {
  const row = await firstOrNull(
    db
      .select()
      .from(users)
      .where(and(eq(users.verificationTokenHash, tokenHash), eq(users.emailVerified, false)))
      .limit(1),
  );

  if (!row) {
    return null;
  }

  await db
    .update(users)
    .set({
      emailVerified: true,
      verificationTokenHash: null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(users.id, row.id));

  return row.id;
}

export async function createSession(params: {
  db: OfosDatabase;
  userId: string;
  tokenHash: string;
  expiresAt: string;
}) {
  const id = makeId('ses');
  await params.db.insert(sessions).values({
    id,
    userId: params.userId,
    tokenHash: params.tokenHash,
    expiresAt: params.expiresAt,
  });
  return id;
}

export async function getSessionByTokenHash(db: OfosDatabase, tokenHash: string) {
  return firstOrNull(
    db
      .select({
        sessionId: sessions.id,
        userId: sessions.userId,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date().toISOString())))
      .limit(1),
  );
}

export async function deleteSessionByTokenHash(db: OfosDatabase, tokenHash: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}
