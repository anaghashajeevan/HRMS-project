export const formatDistance = (m: number) =>
  m < 1000
    ? `${Math.round(m)} m`
    : `${(m / 1000).toLocaleString('en-IN', { maximumFractionDigits: m < 100000 ? 1 : 0 })} km`;

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export const MISMATCH_METERS = 50000;
