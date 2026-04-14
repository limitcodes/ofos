export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function firstOrNull<T>(queryPromise: Promise<T[]>): Promise<T | null> {
  const rows = await queryPromise;
  return rows[0] ?? null;
}
