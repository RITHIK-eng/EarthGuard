import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Unplug,
  XOctagon,
} from 'lucide-react';
import type { ConnectionState, HealthStatus, SensorStatus } from '../../types/earthguard';

type BadgeStatus = HealthStatus | SensorStatus | ConnectionState;

interface StatusBadgeProps {
  status: BadgeStatus;
  label?: string;
  size?: 'sm' | 'md';
}

/**
 * Strict-palette status badge:
 * Uses ONLY #F8F6F0 (Pearl), #E5E5E5 (Light Grey), or #E45B45 (Tomato) backgrounds.
 * Semantic distinction is conveyed via crisp icons and dark neutral or Pearl typography.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  size = 'sm',
}) => {
  const padding = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs';
  const iconSize = size === 'sm' ? 13 : 14;
  const text = label ?? status.replace(/_/g, ' ');

  if (status === 'GOOD' || status === 'NORMAL' || status === 'CONNECTED') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-pearl font-semibold tracking-wide text-ink ${padding}`}
      >
        <CheckCircle2 size={iconSize} className="shrink-0 text-icon-good" />
        <span>{text}</span>
      </span>
    );
  }

  if (status === 'WARNING' || status === 'CONNECTING' || status === 'RECONNECTING') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-lightgrey font-semibold tracking-wide text-ink ${padding}`}
      >
        <AlertTriangle size={iconSize} className="shrink-0 text-icon-warn" />
        <span>{text}</span>
      </span>
    );
  }

  if (status === 'CRITICAL' || status === 'ERROR') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-tomato font-semibold tracking-wide text-pearl ${padding}`}
      >
        <XOctagon size={iconSize} className="shrink-0 text-pearl" />
        <span>{text}</span>
      </span>
    );
  }

  if (status === 'DISCONNECTED') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-lightgrey font-semibold tracking-wide text-ink-secondary ${padding}`}
      >
        <Unplug size={iconSize} className="shrink-0 text-icon-unknown" />
        <span>{text}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-lightgrey font-semibold tracking-wide text-ink-secondary ${padding}`}
    >
      <HelpCircle size={iconSize} className="shrink-0 text-icon-unknown" />
      <span>{text}</span>
    </span>
  );
};
