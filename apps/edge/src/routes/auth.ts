import { ZodError } from 'zod';

import { createDb, userQueries } from '@ofos/db';
import {
  authLoginRequestSchema,
  authSignupRequestSchema,
  authVerifyEmailRequestSchema,
} from '@ofos/shared/contracts';

import type { Env } from '../env';
import { requireUser } from '../lib/auth';
import { randomToken, sha256Hex } from '../lib/crypto';
import { errorResponse, json, readJson } from '../lib/http';
import { hashPassword, verifyPassword } from '../lib/password';
import { buildSessionCookie, clearSessionCookie, hashSessionToken, issueSessionToken, readSessionToken } from '../lib/session';

async function handleSignup(request: Request, env: Env): Promise<Response> {
  const db = createDb(env.OFOS_DB);
  const payload = await readJson(request, authSignupRequestSchema);

  const existing = await userQueries.getUserByEmail(db, payload.email);
  if (existing) {
    return errorResponse('Email already registered', 409);
  }

  const passwordHash = await hashPassword(payload.password);
  const verificationToken = randomToken();
  const verificationTokenHash = await sha256Hex(verificationToken);
  await userQueries.createUser({
    db,
    email: payload.email,
    passwordHash,
    verificationTokenHash,
  });

  // v1 placeholder until outbound provider is wired.
  console.log('Verification token created', payload.email);

  return json(
    {
      ok: true,
      verificationToken,
    },
    201,
  );
}

async function handleVerifyEmail(request: Request, env: Env): Promise<Response> {
  const db = createDb(env.OFOS_DB);
  const payload = await readJson(request, authVerifyEmailRequestSchema);
  const tokenHash = await sha256Hex(payload.token);
  const userId = await userQueries.verifyUserEmailByTokenHash(db, tokenHash);

  if (!userId) {
    return errorResponse('Invalid or expired verification token', 400);
  }

  return json({ ok: true, userId });
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  const db = createDb(env.OFOS_DB);
  const payload = await readJson(request, authLoginRequestSchema);
  const user = await userQueries.getUserByEmail(db, payload.email);

  if (!user || !user.passwordHash) {
    return errorResponse('Invalid credentials', 401);
  }

  const ok = await verifyPassword(payload.password, user.passwordHash);
  if (!ok) {
    return errorResponse('Invalid credentials', 401);
  }

  if (!user.emailVerified) {
    return errorResponse('Email not verified', 403);
  }

  return json(
    {
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
      },
    },
    200,
  );
}

async function handleLogout(request: Request, env: Env): Promise<Response> {
  const db = createDb(env.OFOS_DB);
  const sessionToken = readSessionToken(request);
  if (sessionToken) {
    const tokenHash = await hashSessionToken(sessionToken);
    await userQueries.deleteSessionByTokenHash(db, tokenHash);
  }

  const response = json({ ok: true });
  response.headers.set('Set-Cookie', clearSessionCookie());
  return response;
}

async function handleSession(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return errorResponse('Not authenticated', 401);
  }

  return json({
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
    },
  });
}

export async function handleAuthRoute(request: Request, env: Env, pathname: string): Promise<Response | null> {
  try {
    if (pathname === '/api/auth/signup' && request.method === 'POST') {
      return await handleSignup(request, env);
    }

    if (pathname === '/api/auth/verify-email' && request.method === 'POST') {
      return await handleVerifyEmail(request, env);
    }

    if (pathname === '/api/auth/login' && request.method === 'POST') {
      const response = await handleLogin(request, env);
      if (response.status !== 200) {
        return response;
      }

      const data = (await response.clone().json()) as { ok: true; user: { id: string } };
      const sessionToken = await issueSessionToken();
      const db = createDb(env.OFOS_DB);
      await userQueries.createSession({
        db,
        userId: data.user.id,
        tokenHash: sessionToken.tokenHash,
        expiresAt: sessionToken.expiresAt,
      });
      response.headers.set('Set-Cookie', buildSessionCookie(sessionToken.token));
      return response;
    }

    if (pathname === '/api/auth/logout' && request.method === 'POST') {
      return await handleLogout(request, env);
    }

    if (pathname === '/api/auth/session' && request.method === 'GET') {
      return await handleSession(request, env);
    }

    return null;
  } catch (error) {
    console.error('Auth route error', error);
    if (error instanceof ZodError) {
      return errorResponse('Invalid request payload', 400);
    }

    return errorResponse('Internal server error', 500);
  }
}
