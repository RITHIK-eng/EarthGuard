import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Radio,
  Unplug,
  XOctagon,
} from 'lucide-react';
import type { NavPage } from '../types/earthguard';
import { useEarthGuard } from '../context/EarthGuardContext';
import { PageHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';
import { MetricCard } from '../components/common/MetricCard';
import {
  formatDateTime,
  formatRelativeTime,
  formatTime,
  formatUptime,
} from '../utils/format';

interface OverviewPageProps {
  onNavigate: (page: NavPage) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigate }) => {
  const {
    settings,
    latestSnapshot,
    history,
    alerts,
    deviceInfo,
    overallHealth,
    connectionState,
    lastError,
  } = useEarthGuard();

  const deviceConnected = connectionState === 'CONNECTED';
  const recentHistory = useMemo(() => history.slice(-24), [history]);

  const continuitySpark = useMemo(
    () =>
      recentHistory
        .filter((h) => h.continuity.connected)
        .map((h) => ({ time: formatTime(h.receivedAt), value: h.continuity.simulatedValue })),
    [recentHistory]
  );

  const resistanceSpark = useMemo(
    () =>
      recentHistory
        .filter((h) => h.resistance.connected)
        .map((h) => ({ time: formatTime(h.receivedAt), value: h.resistance.simulatedValue })),
    [recentHistory]
  );

  const leakageSpark = useMemo(
    () =>
      recentHistory
        .filter((h) => h.leakage.connected)
        .map((h) => ({ time: formatTime(h.receivedAt), value: h.leakage.simulatedValue })),
    [recentHistory]
  );

  const recentAlerts = useMemo(() => alerts.slice(0, 5), [alerts]);
  const isLiveUpdating = deviceConnected && Boolean(latestSnapshot);

  const healthDescription = useMemo(() => {
    if (!deviceConnected) {
      return 'DEVICE DISCONNECTED — Connect your ESP32 via Bluetooth LE or Wi-Fi to receive live sensor readings. Unavailable data is not treated as a fault.';
    }
    if (!latestSnapshot) {
      return 'SENSOR DATA UNAVAILABLE — Connected to ESP32, waiting for the first valid JSON telemetry packet.';
    }
    if (overallHealth === 'GOOD') {
      return 'All three ESP32 earthing channels are within configured prototype normal bands.';
    }
    if (overallHealth === 'WARNING') {
      return 'One or more ESP32 earthing inputs crossed configured warning thresholds. Inspect monitoring cards.';
    }
    if (overallHealth === 'CRITICAL') {
      return 'Critical condition detected on one or more ESP32 earthing channels. Review alerts immediately.';
    }
    return 'One or more sensors are reporting unavailable/disconnected state. Verify physical ESP32 wiring.';
  }, [deviceConnected, latestSnapshot, overallHealth]);

  const HealthIcon = !deviceConnected
    ? Unplug
    : overallHealth === 'GOOD'
    ? CheckCircle2
    : overallHealth === 'WARNING'
    ? AlertTriangle
    : overallHealth === 'CRITICAL'
    ? XOctagon
    : HelpCircle;

  const statusTextForChannel = (channel: 'continuity' | 'resistance' | 'leakage') => {
    if (!deviceConnected || !latestSnapshot) return 'UNAVAILABLE';
    return latestSnapshot[channel].status === 'DISCONNECTED'
      ? 'UNAVAILABLE'
      : latestSnapshot[channel].status;
  };

  return (
    <div>
      <PageHeader
        title="System Overview"
        subtitle="Live ESP32 earthing health summary, device connectivity state, and active fault status."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('connectivity')}
            className="inline-flex items-center gap-2 rounded-xl bg-tomato px-4 py-2 text-xs font-semibold text-pearl transition-opacity hover:opacity-90"
          >
            <Radio size={14} />
            <span>{deviceConnected ? 'Manage ESP32 Link' : 'Connect ESP32'}</span>
          </button>
        }
      />

      {/* Disconnected banner */}
      {!deviceConnected ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border-2 border-tomato bg-pearl p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Unplug size={20} className="mt-0.5 shrink-0 text-tomato" />
            <div>
              <h2 className="text-sm font-bold text-ink">
                DEVICE DISCONNECTED
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {lastError ??
                  'No ESP32 device is currently connected. Readings display SENSOR DATA UNAVAILABLE until live data arrives over Bluetooth LE or Wi-Fi.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('connectivity')}
            className="shrink-0 rounded-xl border border-line bg-lightgrey px-3.5 py-2 text-xs font-semibold text-ink hover:border-line-strong"
          >
            Open Connectivity
          </button>
        </div>
      ) : null}

      {/* Overall Earthing Health Hero Card */}
      <section
        className={`mb-6 rounded-2xl border p-6 transition-colors ${
          overallHealth === 'CRITICAL'
            ? 'border-tomato bg-tomato text-pearl'
            : 'border-line bg-pearl text-ink'
        }`}
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${
                overallHealth === 'CRITICAL'
                  ? 'border-pearl/40 bg-pearl text-tomato'
                  : 'border-line bg-lightgrey'
              }`}
            >
              <HealthIcon
                size={28}
                className={
                  overallHealth === 'CRITICAL'
                    ? 'text-tomato'
                    : deviceConnected && overallHealth === 'WARNING'
                    ? 'text-icon-warn'
                    : deviceConnected && overallHealth === 'GOOD'
                    ? 'text-icon-good'
                    : 'text-ink-muted'
                }
              />
            </div>

            <div>
              <div
                className={`text-xs font-semibold uppercase tracking-wider ${
                  overallHealth === 'CRITICAL' ? 'text-pearl/85' : 'text-ink-muted'
                }`}
              >
                Overall Earthing Health
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {overallHealth}
                </h2>
                <span
                  className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold ${
                    overallHealth === 'CRITICAL'
                      ? 'border border-pearl/50 bg-pearl text-ink'
                      : 'border border-line bg-lightgrey text-ink-secondary'
                  }`}
                >
                  {deviceConnected
                    ? `SOURCE: ${deviceInfo.connectionMethod}`
                    : 'DEVICE DISCONNECTED'}
                </span>
              </div>
              <p
                className={`mt-2 max-w-2xl text-sm ${
                  overallHealth === 'CRITICAL' ? 'text-pearl/95' : 'text-ink-secondary'
                }`}
              >
                {healthDescription}
              </p>
            </div>
          </div>

          <div
            className={`grid grid-cols-3 gap-3 rounded-xl border p-3 sm:min-w-[310px] ${
              overallHealth === 'CRITICAL'
                ? 'border-pearl/35 bg-pearl text-ink'
                : 'border-line bg-lightgrey text-ink'
            }`}
          >
            <div className="text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Continuity
              </div>
              <div className="mt-1 text-[11px] font-bold text-ink">
                {statusTextForChannel('continuity')}
              </div>
            </div>
            <div className="border-x border-line text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Resistance
              </div>
              <div className="mt-1 text-[11px] font-bold text-ink">
                {statusTextForChannel('resistance')}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Leakage
              </div>
              <div className="mt-1 text-[11px] font-bold text-ink">
                {statusTextForChannel('leakage')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Individual Monitoring Cards */}
      <section className="mb-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          sensorKey="continuity"
          reading={latestSnapshot?.continuity ?? null}
          config={settings.sensors.continuity}
          sparklineData={continuitySpark}
          isLiveUpdating={isLiveUpdating}
          deviceConnected={deviceConnected}
        />
        <MetricCard
          sensorKey="resistance"
          reading={latestSnapshot?.resistance ?? null}
          config={settings.sensors.resistance}
          sparklineData={resistanceSpark}
          isLiveUpdating={isLiveUpdating}
          deviceConnected={deviceConnected}
        />
        <MetricCard
          sensorKey="leakage"
          reading={latestSnapshot?.leakage ?? null}
          config={settings.sensors.leakage}
          sparklineData={leakageSpark}
          isLiveUpdating={isLiveUpdating}
          deviceConnected={deviceConnected}
        />
      </section>

      {/* Bottom 2-column grid: Device Info + Recent Alerts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Device Information */}
        <div
          className="rounded-2xl border border-line bg-pearl p-5"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu size={18} className="text-tomato" />
              <h3 className="text-sm font-bold text-ink">Device Information</h3>
            </div>
            <StatusBadge
              status={deviceInfo.connectionState}
              label={
                deviceInfo.connectionState === 'DISCONNECTED'
                  ? 'DEVICE DISCONNECTED'
                  : deviceInfo.connectionState
              }
            />
          </div>

          <dl className="divide-y divide-line text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-xs text-ink-muted">ESP32 Device Name</dt>
              <dd className="font-medium text-ink">{deviceInfo.deviceName}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-xs text-ink-muted">Device ID</dt>
              <dd className="font-mono text-xs font-medium text-ink">{deviceInfo.deviceId}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-xs text-ink-muted">Connection Method</dt>
              <dd className="font-medium text-ink">{deviceInfo.connectionMethod}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-xs text-ink-muted">Last Communication</dt>
              <dd className="text-right">
                <div className="font-mono text-xs font-medium text-ink">
                  {formatRelativeTime(deviceInfo.lastCommunicationAt)}
                </div>
                <div className="text-[11px] text-ink-muted">
                  {formatDateTime(deviceInfo.lastCommunicationAt)}
                </div>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-xs text-ink-muted">Device Uptime</dt>
              <dd className="font-mono text-xs font-medium text-ink">
                {formatUptime(deviceInfo.uptimeSec)}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-3">
              <dt className="text-xs text-ink-muted">Sensor Availability</dt>
              <dd className="flex flex-wrap justify-end gap-1.5">
                {(['continuity', 'resistance', 'leakage'] as const).map((k) => {
                  const ok = deviceConnected && deviceInfo.sensors[k];
                  return (
                    <span
                      key={k}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${
                        ok
                          ? 'border-line bg-lightgrey text-ink'
                          : 'border-line-strong bg-lightgrey text-ink-secondary'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          ok ? 'bg-icon-good' : 'bg-icon-unknown'
                        }`}
                      />
                      {k}
                    </span>
                  );
                })}
              </dd>
            </div>
          </dl>
        </div>

        {/* Recent Alerts */}
        <div
          className="flex flex-col rounded-2xl border border-line bg-pearl p-5"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle size={18} className="text-tomato" />
              <h3 className="text-sm font-bold text-ink">Recent Alerts</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-tomato hover:underline"
            >
              <span>View all</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {recentAlerts.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-line bg-lightgrey p-6 text-center text-xs text-ink-muted">
              No fault or communication alerts recorded from ESP32 yet.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {recentAlerts.map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-line bg-lightgrey p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-xs font-semibold text-ink">
                        {alert.type}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        {formatTime(alert.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-secondary">
                      {alert.description}
                    </p>
                  </div>
                  <StatusBadge status={alert.severity} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
