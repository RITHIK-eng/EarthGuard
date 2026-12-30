import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Trash2 } from 'lucide-react';
import { useEarthGuard } from '../context/EarthGuardContext';
import { PageHeader } from '../components/common/PageHeader';
import { TrendChart } from '../components/charts/TrendChart';
import { downloadCsv, formatDateTime, formatTime } from '../utils/format';

type TimeWindow = '1M' | '5M' | '15M' | 'ALL';
type TransportFilter = 'ALL' | 'BLE' | 'WIFI';

export const AnalyticsPage: React.FC = () => {
  const { history, alerts, settings, clearHistory } = useEarthGuard();
  const [windowFilter, setWindowFilter] = useState<TimeWindow>('ALL');
  const [transportFilter, setTransportFilter] = useState<TransportFilter>('ALL');

  const filteredHistory = useMemo(() => {
    const now = Date.now();
    const maxAgeMs =
      windowFilter === '1M'
        ? 60_000
        : windowFilter === '5M'
        ? 5 * 60_000
        : windowFilter === '15M'
        ? 15 * 60_000
        : Infinity;

    return history.filter((item) => {
      if (transportFilter !== 'ALL' && item.transport !== transportFilter) return false;
      if (now - item.receivedAt > maxAgeMs) return false;
      return true;
    });
  }, [history, windowFilter, transportFilter]);

  const continuityData = useMemo(
    () =>
      filteredHistory
        .filter((s) => s.continuity.connected)
        .map((s) => ({
          time: formatTime(s.receivedAt),
          value: s.continuity.simulatedValue,
          rawAdc: s.continuity.rawAdc,
        })),
    [filteredHistory]
  );

  const resistanceData = useMemo(
    () =>
      filteredHistory
        .filter((s) => s.resistance.connected)
        .map((s) => ({
          time: formatTime(s.receivedAt),
          value: s.resistance.simulatedValue,
          rawAdc: s.resistance.rawAdc,
        })),
    [filteredHistory]
  );

  const leakageData = useMemo(
    () =>
      filteredHistory
        .filter((s) => s.leakage.connected)
        .map((s) => ({
          time: formatTime(s.receivedAt),
          value: s.leakage.simulatedValue,
          rawAdc: s.leakage.rawAdc,
        })),
    [filteredHistory]
  );

  const faultStatsData = useMemo(() => {
    const scoped = alerts.filter((a) =>
      transportFilter === 'ALL' ? true : a.transport === transportFilter
    );
    return [
      {
        category: 'Continuity',
        warnings: scoped.filter((a) => a.sensor === 'continuity' && a.severity === 'WARNING').length,
        critical: scoped.filter((a) => a.sensor === 'continuity' && a.severity === 'CRITICAL').length,
      },
      {
        category: 'Resistance',
        warnings: scoped.filter((a) => a.sensor === 'resistance' && a.severity === 'WARNING').length,
        critical: scoped.filter((a) => a.sensor === 'resistance' && a.severity === 'CRITICAL').length,
      },
      {
        category: 'Leakage',
        warnings: scoped.filter((a) => a.sensor === 'leakage' && a.severity === 'WARNING').length,
        critical: scoped.filter((a) => a.sensor === 'leakage' && a.severity === 'CRITICAL').length,
      },
      {
        category: 'System/Comm',
        warnings: scoped.filter((a) => a.sensor === 'system' && a.severity === 'WARNING').length,
        critical: scoped.filter((a) => a.sensor === 'system' && a.severity === 'CRITICAL').length,
      },
    ];
  }, [alerts, transportFilter]);

  const handleExportCsv = () => {
    const rows: string[][] = [
      [
        'Timestamp',
        'Transport',
        'Device ID',
        'Overall Health',
        'Continuity (sim)',
        'Continuity ADC',
        'Continuity Status',
        'Resistance (sim)',
        'Resistance ADC',
        'Resistance Status',
        'Leakage (sim)',
        'Leakage ADC',
        'Leakage Status',
      ],
      ...filteredHistory.map((s) => [
        new Date(s.receivedAt).toISOString(),
        s.transport,
        s.deviceId,
        s.overallHealth,
        s.continuity.connected ? String(s.continuity.simulatedValue) : 'UNAVAILABLE',
        s.continuity.connected ? String(s.continuity.rawAdc) : 'UNAVAILABLE',
        s.continuity.status,
        s.resistance.connected ? String(s.resistance.simulatedValue) : 'UNAVAILABLE',
        s.resistance.connected ? String(s.resistance.rawAdc) : 'UNAVAILABLE',
        s.resistance.status,
        s.leakage.connected ? String(s.leakage.simulatedValue) : 'UNAVAILABLE',
        s.leakage.connected ? String(s.leakage.rawAdc) : 'UNAVAILABLE',
        s.leakage.status,
      ]),
    ];
    downloadCsv(`earthguard-analytics-${Date.now()}.csv`, rows);
  };

  return (
    <div>
      <PageHeader
        title="Analytics & Trends"
        subtitle="Historical ESP32 earthing trends, fault occurrence statistics, and exportable telemetry logs."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={filteredHistory.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-tomato px-3.5 py-2 text-xs font-semibold text-pearl disabled:opacity-50"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              disabled={history.length === 0}
              onClick={clearHistory}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-pearl px-3.5 py-2 text-xs font-semibold text-ink hover:border-line-strong disabled:opacity-50"
            >
              <Trash2 size={14} />
              <span>Clear History</span>
            </button>
          </div>
        }
      />

      {/* Filter Bar */}
      <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-pearl p-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink-secondary">Time Window:</span>
          {(['1M', '5M', '15M', 'ALL'] as TimeWindow[]).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWindowFilter(w)}
              className={`rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                windowFilter === w
                  ? 'border-tomato bg-tomato text-pearl'
                  : 'border-line bg-lightgrey text-ink hover:border-line-strong'
              }`}
            >
              {w === 'ALL' ? 'All Stored' : `Last ${w}`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink-secondary">Link:</span>
          {(['ALL', 'BLE', 'WIFI'] as TransportFilter[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTransportFilter(t)}
              className={`rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                transportFilter === t
                  ? 'border-tomato bg-tomato text-pearl'
                  : 'border-line bg-lightgrey text-ink hover:border-line-strong'
              }`}
            >
              {t}
            </button>
          ))}
          <span className="ml-2 font-mono text-[11px] text-ink-muted">
            {filteredHistory.length} pts
          </span>
        </div>
      </section>

      {/* Trend Charts */}
      <section className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-line bg-pearl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Earth Continuity Trend (Simulated Input)</h2>
            <span className="font-mono text-[11px] text-ink-muted">
              {settings.sensors.continuity.unit}
            </span>
          </div>
          <TrendChart
            data={continuityData}
            unit={settings.sensors.continuity.unit}
            warningThreshold={settings.sensors.continuity.warningThreshold}
            criticalThreshold={settings.sensors.continuity.criticalThreshold}
            lineColor="#2B6E4F"
            yDomain={[settings.sensors.continuity.simMin, settings.sensors.continuity.simMax]}
          />
        </div>

        <div className="rounded-2xl border border-line bg-pearl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Earth Resistance Trend (Simulated Input)</h2>
            <span className="font-mono text-[11px] text-ink-muted">
              {settings.sensors.resistance.unit}
            </span>
          </div>
          <TrendChart
            data={resistanceData}
            unit={settings.sensors.resistance.unit}
            warningThreshold={settings.sensors.resistance.warningThreshold}
            criticalThreshold={settings.sensors.resistance.criticalThreshold}
            lineColor="#A86408"
            yDomain={[settings.sensors.resistance.simMin, settings.sensors.resistance.simMax]}
          />
        </div>

        <div className="rounded-2xl border border-line bg-pearl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Leakage Current Trend (Simulated Input)</h2>
            <span className="font-mono text-[11px] text-ink-muted">
              {settings.sensors.leakage.unit}
            </span>
          </div>
          <TrendChart
            data={leakageData}
            unit={settings.sensors.leakage.unit}
            warningThreshold={settings.sensors.leakage.warningThreshold}
            criticalThreshold={settings.sensors.leakage.criticalThreshold}
            lineColor="#E45B45"
            yDomain={[settings.sensors.leakage.simMin, settings.sensors.leakage.simMax]}
          />
        </div>

        {/* Fault Occurrence Statistics */}
        <div className="rounded-2xl border border-line bg-pearl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Fault Occurrence Statistics</h2>
            <span className="text-[11px] text-ink-muted">Warnings vs Critical</span>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={faultStatsData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#CECBC4" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#6C6963' }} stroke="#CECBC4" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6C6963' }} stroke="#CECBC4" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#F8F6F0',
                    borderColor: '#CECBC4',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#22211F',
                  }}
                />
                <Bar dataKey="warnings" name="Warnings" fill="#A86408" radius={[6, 6, 0, 0]} />
                <Bar dataKey="critical" name="Critical" fill="#E45B45" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Historical Readings Table */}
      <section className="overflow-hidden rounded-2xl border border-line bg-pearl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h3 className="text-sm font-bold text-ink">Recent Historical Readings</h3>
          <span className="text-[11px] text-ink-muted">Showing latest 25 ESP32 entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-lightgrey text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Link</th>
                <th className="px-4 py-2.5">Overall</th>
                <th className="px-4 py-2.5">Continuity (Sim / ADC)</th>
                <th className="px-4 py-2.5">Resistance (Sim / ADC)</th>
                <th className="px-4 py-2.5">Leakage (Sim / ADC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono text-[11px]">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center font-sans text-xs text-ink-muted">
                    No ESP32 telemetry readings recorded yet. Connect your ESP32 to collect historical data.
                  </td>
                </tr>
              ) : (
                [...filteredHistory]
                  .reverse()
                  .slice(0, 25)
                  .map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2 text-ink-secondary">{formatDateTime(s.receivedAt)}</td>
                      <td className="px-4 py-2 text-ink">{s.transport}</td>
                      <td className="px-4 py-2 font-bold text-ink">{s.overallHealth}</td>
                      <td className="px-4 py-2 text-ink">
                        {s.continuity.connected
                          ? `${s.continuity.simulatedValue} / ${s.continuity.rawAdc}`
                          : 'UNAVAILABLE'}
                      </td>
                      <td className="px-4 py-2 text-ink">
                        {s.resistance.connected
                          ? `${s.resistance.simulatedValue} / ${s.resistance.rawAdc}`
                          : 'UNAVAILABLE'}
                      </td>
                      <td className="px-4 py-2 text-ink">
                        {s.leakage.connected
                          ? `${s.leakage.simulatedValue} / ${s.leakage.rawAdc}`
                          : 'UNAVAILABLE'}
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
