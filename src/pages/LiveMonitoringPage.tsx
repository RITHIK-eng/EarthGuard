import React, { useMemo } from 'react';
import { Terminal, Unplug } from 'lucide-react';
import { useEarthGuard } from '../context/EarthGuardContext';
import { PageHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';
import { TrendChart } from '../components/charts/TrendChart';
import { formatDateTime, formatTime } from '../utils/format';
import type { SensorKey } from '../types/earthguard';

export const LiveMonitoringPage: React.FC = () => {
  const {
    settings,
    latestSnapshot,
    history,
    connectionState,
    packetCount,
    transport,
  } = useEarthGuard();

  const deviceConnected = connectionState === 'CONNECTED';
  const liveSeries = useMemo(() => history.slice(-40), [history]);
  const sensorKeys: SensorKey[] = ['continuity', 'resistance', 'leakage'];

  return (
    <div>
      <PageHeader
        title="Live Monitoring"
        subtitle="Real-time ESP32 telemetry, raw 12-bit ADC potentiometer levels (0–4095), and incoming JSON packet inspector."
        actions={
          <StatusBadge
            status={connectionState}
            label={
              connectionState === 'DISCONNECTED'
                ? 'DEVICE DISCONNECTED'
                : `${transport} · ${connectionState}`
            }
            size="md"
          />
        }
      />

      {!deviceConnected ? (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border-2 border-tomato bg-pearl p-4 text-xs text-ink">
          <Unplug size={18} className="shrink-0 text-tomato" />
          <div>
            <span className="font-bold">DEVICE DISCONNECTED — </span>
            <span className="text-ink-secondary">
              Sensor readings show SENSOR DATA UNAVAILABLE until your ESP32 connects and transmits valid JSON telemetry.
            </span>
          </div>
        </div>
      ) : null}

      {/* Raw ADC vs Simulated Channels */}
      <section className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {sensorKeys.map((key) => {
          const cfg = settings.sensors[key];
          const reading = deviceConnected ? latestSnapshot?.[key] ?? null : null;
          const hasData = reading !== null && reading.connected;
          const pct = hasData ? Math.round((reading.rawAdc / 4095) * 100) : 0;

          return (
            <div
              key={key}
              className="rounded-2xl border border-line bg-pearl p-5"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-ink">{cfg.label}</h2>
                <StatusBadge
                  status={!deviceConnected ? 'DISCONNECTED' : reading?.status ?? 'UNKNOWN'}
                  label={
                    !deviceConnected
                      ? 'DISCONNECTED'
                      : !hasData
                      ? 'UNAVAILABLE'
                      : undefined
                  }
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-line bg-lightgrey p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Simulated Value
                  </div>
                  {hasData ? (
                    <>
                      <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                        {reading.simulatedValue.toFixed(1)}
                      </div>
                      <div className="text-[11px] text-ink-secondary">{cfg.unit}</div>
                    </>
                  ) : (
                    <div className="mt-2 text-xs font-bold text-ink-secondary">
                      SENSOR DATA UNAVAILABLE
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-line bg-lightgrey p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Raw ESP32 ADC
                  </div>
                  {hasData ? (
                    <>
                      <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                        {reading.rawAdc}
                      </div>
                      <div className="text-[11px] text-ink-secondary">12-bit (0–4095)</div>
                    </>
                  ) : (
                    <div className="mt-2 text-xs font-bold text-ink-secondary">
                      UNAVAILABLE
                    </div>
                  )}
                </div>
              </div>

              {/* Raw ADC Bar Gauge strictly using Light Grey track and Tomato fill */}
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-[11px] text-ink-muted tabular-nums">
                  <span>ADC Potentiometer Level</span>
                  <span>{hasData ? `${pct}%` : '—'}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full border border-line bg-lightgrey">
                  <div
                    className="h-full rounded-full bg-tomato transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 text-xs text-ink-secondary">
                {!deviceConnected
                  ? 'DEVICE DISCONNECTED'
                  : !hasData
                  ? 'SENSOR DATA UNAVAILABLE'
                  : reading.conditionLabel}
              </div>
            </div>
          );
        })}
      </section>

      {/* Live Multi-Channel Charts */}
      <section className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
        {sensorKeys.map((key) => {
          const cfg = settings.sensors[key];
          const data = liveSeries
            .filter((s) => s[key].connected)
            .map((s) => ({
              time: formatTime(s.receivedAt),
              value: s[key].simulatedValue,
              rawAdc: s[key].rawAdc,
            }));

          return (
            <div
              key={key}
              className="rounded-2xl border border-line bg-pearl p-5"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink">{cfg.label} Stream</h3>
                <span className="font-mono text-[11px] text-ink-muted">{cfg.unit}</span>
              </div>
              <TrendChart
                data={data}
                unit={cfg.unit}
                warningThreshold={cfg.warningThreshold}
                criticalThreshold={cfg.criticalThreshold}
                lineColor={key === 'leakage' ? '#E45B45' : key === 'resistance' ? '#A86408' : '#2B6E4F'}
                height={190}
                yDomain={[cfg.simMin, cfg.simMax]}
              />
            </div>
          );
        })}
      </section>

      {/* Live JSON Packet Inspector */}
      <section
        className="rounded-2xl border border-line bg-pearl p-5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal size={17} className="text-tomato" />
            <h3 className="text-sm font-bold text-ink">Latest Received JSON Packet</h3>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-muted">
            <span>Packets processed: {packetCount}</span>
            <span>
              Last RX: {latestSnapshot ? formatDateTime(latestSnapshot.receivedAt) : 'None'}
            </span>
          </div>
        </div>

        <pre className="max-h-64 overflow-auto rounded-xl border border-line bg-lightgrey p-4 font-mono text-xs leading-relaxed text-ink">
          {latestSnapshot
            ? JSON.stringify(latestSnapshot.rawPacket, null, 2)
            : '// DEVICE DISCONNECTED or SENSOR DATA UNAVAILABLE.\n// Waiting for actual ESP32 JSON telemetry over Bluetooth LE or Wi-Fi.'}
        </pre>
      </section>
    </div>
  );
};
