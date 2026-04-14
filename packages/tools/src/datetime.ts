export interface DateTimeSnapshot {
  iso: string;
  epochMs: number;
  weekdayUtc: string;
  dateUtc: string;
  timeUtc: string;
}

export function getCurrentDateTime(now = new Date()): DateTimeSnapshot {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const lookup = new Map(parts.map((part) => [part.type, part.value]));
  const year = lookup.get('year') ?? '0000';
  const month = lookup.get('month') ?? '00';
  const day = lookup.get('day') ?? '00';
  const hour = lookup.get('hour') ?? '00';
  const minute = lookup.get('minute') ?? '00';
  const second = lookup.get('second') ?? '00';

  return {
    iso: now.toISOString(),
    epochMs: now.getTime(),
    weekdayUtc: lookup.get('weekday') ?? 'Unknown',
    dateUtc: `${year}-${month}-${day}`,
    timeUtc: `${hour}:${minute}:${second}`,
  };
}
