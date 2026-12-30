import React, { useEffect, useState } from 'react';
import { Clock, Menu, ShieldCheck } from 'lucide-react';
import { useEarthGuard } from '../../context/EarthGuardContext';
import { StatusBadge } from '../common/StatusBadge';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const { connectionState, overallHealth, transport } = useEarthGuard();
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dateStr = now.toLocaleDateString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const connLabel =
    connectionState === 'DISCONNECTED'
      ? 'DEVICE DISCONNECTED'
      : `${transport} · ${connectionState}`;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-pearl px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg border border-line bg-lightgrey p-2 text-ink hover:border-line-strong lg:hidden"
        >
          <Menu size={18} />
        </button>

        <div className="flex items-center gap-2 lg:hidden">
          <ShieldCheck size={18} className="text-tomato" />
          <span className="text-sm font-bold tracking-wider text-ink">EARTHGUARD</span>
        </div>

        <div className="hidden items-center gap-2 text-xs text-ink-secondary sm:flex">
          <Clock size={14} className="text-ink-muted" />
          <span>{dateStr}</span>
          <span className="text-line-strong">|</span>
          <span className="font-mono font-semibold text-ink tabular-nums">{timeStr}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <StatusBadge status={connectionState} label={connLabel} />
        <StatusBadge status={overallHealth} label={`HEALTH: ${overallHealth}`} />
      </div>
    </header>
  );
};
