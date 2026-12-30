import React from 'react';
import { Activity, Gauge, Zap, type LucideIcon } from 'lucide-react';
import type { SensorKey, SensorRangeConfig, SensorReading } from '../../types/earthguard';
import { StatusBadge } from './StatusBadge';
import { Sparkline } from '../charts/Sparkline';

interface MetricCardProps {
  sensorKey: SensorKey;
  reading: SensorReading | null;
  config: SensorRangeConfig;
  sparklineData: { time: string; value: number }[];
  isLiveUpdating: boolean;
  deviceConnected: boolean;
}

const ICONS: Record<SensorKey, LucideIcon> = {
  continuity: Activity,
  resistance: Gauge,
  leakage: Zap,
};

export const MetricCard: React.FC<MetricCardProps> = ({
  sensorKey,
  reading,
  config,
  sparklineData,
  isLiveUpdating,
  deviceConnected,
}) => {
  const Icon = ICONS[sensorKey];
  const hasData = deviceConnected && reading !== null && reading.connected;
  const status = !deviceConnected
    ? 'DISCONNECTED'
    : reading?.status ?? 'UNKNOWN';
  const isCriticalFault = hasData && status === 'CRITICAL';

  const strokeColor = !hasData
    ? '#6C6963'
    : status === 'CRITICAL'
    ? '#E45B45'
    : status === 'WARNING'
    ? '#A86408'
    : status === 'NORMAL'
    ? '#2B6E4F'
    : '#6C6963';

  const conditionText = !deviceConnected
    ? 'DEVICE DISCONNECTED'
    : !hasData
    ? 'SENSOR DATA UNAVAILABLE'
    : reading.conditionLabel;

  const badgeLabel = !deviceConnected
    ? 'DISCONNECTED'
    : !reading
    ? 'UNAVAILABLE'
    : reading.status === 'DISCONNECTED'
    ? 'UNAVAILABLE'
    : undefined;

  return (
    <div
      className={`flex flex-col rounded-2xl border bg-pearl p-5 transition-all duration-200 ${
        isCriticalFault ? 'border-tomato border-2' : 'border-line'
      }`}
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-lightgrey">
            <Icon
              size={18}
              className={
                isCriticalFault
                  ? 'text-icon-crit'
                  : hasData && status === 'WARNING'
                  ? 'text-icon-warn'
                  : hasData && status === 'NORMAL'
                  ? 'text-icon-good'
                  : 'text-ink-secondary'
              }
            />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">{config.label}</h3>
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Simulated · ESP32 ADC Input
            </p>
          </div>
        </div>
        <StatusBadge status={status} label={badgeLabel} />
      </div>

      {/* Primary Reading */}
      <div className="mt-5 flex items-baseline justify-between gap-2">
        {hasData ? (
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-bold tracking-tight text-ink tabular-nums">
              {reading.simulatedValue.toFixed(1)}
            </span>
            <span className="text-xs font-medium text-ink-secondary">{config.unit}</span>
          </div>
        ) : (
          <div className="text-sm font-bold tracking-wide text-ink-secondary">
            SENSOR DATA UNAVAILABLE
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              isLiveUpdating
                ? 'animate-pulse-soft bg-tomato'
                : 'border border-line-strong bg-lightgrey'
            }`}
          />
          <span>{isLiveUpdating ? 'LIVE' : 'OFFLINE'}</span>
        </div>
      </div>

      {/* Condition & Raw ADC */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink-secondary">{conditionText}</span>
        <span className="rounded-md border border-line bg-lightgrey px-2 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
          ADC: {hasData ? `${reading.rawAdc} / 4095` : 'Unavailable'}
        </span>
      </div>

      {/* Sparkline */}
      <div className="mt-4">
        <Sparkline data={sparklineData} strokeColor={strokeColor} unit={config.unit} height={58} />
      </div>

      {/* Threshold footer */}
      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[11px] text-ink-muted tabular-nums">
        <span>
          Range: {config.simMin}–{config.simMax} {config.unit}
        </span>
        <span>
          Warn {config.direction === 'higher_is_worse' ? '≥' : '≤'} {config.warningThreshold} · Crit{' '}
          {config.direction === 'higher_is_worse' ? '≥' : '≤'} {config.criticalThreshold}
        </span>
      </div>
    </div>
  );
};
