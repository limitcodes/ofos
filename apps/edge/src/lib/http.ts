import type { ZodSchema } from 'zod';

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export async function readJson<T>(request: Request, schema: ZodSchema<T>): Promise<T> {
  const payload = (await request.json()) as unknown;
  return schema.parse(payload);
}

export function errorResponse(message: string, status = 400): Response {
  return json({ ok: false, error: message }, status);
}
