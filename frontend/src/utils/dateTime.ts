export const DISPLAY_TIMEZONE = 'Asia/Kolkata';

function getIntlLocale(lang: string): string {
  return lang.startsWith('hi') ? 'hi-IN' : 'en-IN';
}

export function formatIstTime(iso?: string, lang = 'en'): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(getIntlLocale(lang), {
    timeZone: DISPLAY_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatIstDateTime(iso?: string, lang = 'en'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(getIntlLocale(lang), {
    timeZone: DISPLAY_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}
