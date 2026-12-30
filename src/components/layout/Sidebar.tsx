import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  LayoutDashboard,
  Radio,
  Settings,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { NavPage } from '../../types/earthguard';
import { useEarthGuard } from '../../context/EarthGuardContext';

interface SidebarProps {
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: NavPage;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live', label: 'Live Monitoring', icon: Activity },
  { id: 'connectivity', label: 'Device Connectivity', icon: Radio },
  { id: 'alerts', label: 'Alerts & History', icon: Bell },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  mobileOpen,
  onCloseMobile,
}) => {
  const { unacknowledgedCount, overallHealth, connectionState, transport } = useEarthGuard();

  const handleNav = (id: NavPage) => {
    onSelectPage(id);
    onCloseMobile();
  };

  const linkLabel =
    connectionState === 'DISCONNECTED'
      ? 'DEVICE DISCONNECTED'
      : connectionState;

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-line bg-pearl">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tomato text-pearl">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wider text-ink">EARTHGUARD</div>
            <div className="text-[10px] font-medium uppercase tracking-widest text-ink-muted">
              ESP32 Health Monitor
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-ink-secondary hover:bg-lightgrey lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* Real ESP32 Link Indicator */}
      <div className="px-4 pt-4">
        <div
          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-semibold ${
            connectionState === 'CONNECTED'
              ? 'border-line bg-lightgrey text-ink'
              : 'border-tomato bg-tomato text-pearl'
          }`}
        >
          <span className="truncate">{linkLabel}</span>
          <span className="ml-2 shrink-0 font-mono text-[10px] opacity-90">
            {transport}
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="mt-4 flex-1 space-y-1 px-3" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-tomato text-pearl'
                  : 'text-ink-secondary hover:bg-lightgrey hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon size={18} />
                <span>{item.label}</span>
              </span>
              {item.id === 'alerts' && unacknowledgedCount > 0 ? (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                    active ? 'bg-pearl text-ink' : 'bg-tomato text-pearl'
                  }`}
                >
                  {unacknowledgedCount > 99 ? '99+' : unacknowledgedCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Footer status summary */}
      <div className="border-t border-line p-4">
        <div className="rounded-xl border border-line bg-lightgrey p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-ink-muted">
            <span>System Health</span>
            <span className="font-mono font-semibold text-ink">{overallHealth}</span>
          </div>
          <div className="mt-1.5 text-[11px] leading-relaxed text-ink-secondary">
            ESP32 Live Telemetry Only · Simulated ADC inputs, not certified test gear.
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-lightgrey/80 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  );
};
