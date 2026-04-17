export function calculateReadDuration(content: string, type: 'text' | 'photo'): number {
  if (type === 'photo') return 30_000;

  const chars = content.length;
  if (chars <= 40) return 12_000;
  if (chars <= 100) return 20_000;
  if (chars <= 250) return 35_000;
  if (chars <= 500) return 60_000;
  if (chars <= 1000) return 90_000;
  return 120_000;
}

export function formatTimeRemaining(ms: number): string {
  const secs = Math.ceil(ms / 1000);
  if (secs >= 60) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
  return `${secs}s`;
}

export function getTimerColor(ms: number, total: number): string {
  const ratio = ms / total;
  if (ratio > 0.5) return '#00c9a7';
  if (ratio > 0.25) return '#f59e0b';
  return '#ef4444';
}
