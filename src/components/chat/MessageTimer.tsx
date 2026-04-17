import { useEffect, useRef, useState } from 'react';
import { formatTimeRemaining, getTimerColor } from '../../lib/messageTimer';

interface MessageTimerProps {
  expiresAt: string;
  total: number;
  onExpire: () => void;
}

export default function MessageTimer({ expiresAt, total, onExpire }: MessageTimerProps) {
  const [remaining, setRemaining] = useState(0);
  const expiredRef = useRef(false);

  useEffect(() => {
    expiredRef.current = false;

    function tick() {
      const now = Date.now();
      const end = new Date(expiresAt).getTime();
      const left = Math.max(0, end - now);
      setRemaining(left);

      if (left === 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpire();
      }
    }

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [expiresAt, onExpire]);

  const color = getTimerColor(remaining, total);
  const progress = total > 0 ? remaining / total : 0;
  const circumference = 2 * Math.PI * 10;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="flex items-center gap-1.5" title={`Message disappears in ${formatTimeRemaining(remaining)}`}>
      <svg width="24" height="24" viewBox="0 0 24 24" className="-rotate-90">
        <circle cx="12" cy="12" r="10" fill="none" stroke="#1e1e22" strokeWidth="2" />
        <circle
          cx="12"
          cy="12"
          r="10"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.5s ease' }}
        />
      </svg>
      <span className="text-xs font-mono tabular-nums" style={{ color }}>{formatTimeRemaining(remaining)}</span>
    </div>
  );
}
