export const APP_TIMEZONE = 'America/Maceio';

export const toDate = (value: string | Date) => (value instanceof Date ? value : new Date(value));

export const formatDateTime = (value: string | Date) => {
  const d = toDate(value);
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString();
  }
};

export const formatDateOnly = (value: string | Date) => {
  const d = toDate(value);
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
};

export const dayKeyInTz = (value: string | Date) => {
  const d = toDate(value);
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const year = parts.find((p) => p.type === 'year')?.value || '0000';
    const month = parts.find((p) => p.type === 'month')?.value || '00';
    const day = parts.find((p) => p.type === 'day')?.value || '00';
    return `${year}-${month}-${day}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
};

export const isTodayInTz = (value: string | Date) => dayKeyInTz(value) === dayKeyInTz(new Date());

export const isWithinLastHours = (value: string | Date, hours: number) => {
  const d = toDate(value);
  const diffMs = Date.now() - d.getTime();
  return diffMs >= 0 && diffMs <= hours * 60 * 60 * 1000;
};

