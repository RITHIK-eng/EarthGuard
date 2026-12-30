import React, { useMemo, useState } from 'react';
import { Check, CheckCheck, Filter, Trash2 } from 'lucide-react';
import type { AlertSeverity, AlertSource } from '../types/earthguard';
import { useEarthGuard } from '../context/EarthGuardContext';
import { PageHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatDateTime } from '../utils/format';

export const AlertsPage: React.FC = () => {
  const {
    alerts,
    unacknowledgedCount,
    acknowledgeAlert,
    acknowledgeAllAlerts,
    clearAlerts,
  } = useEarthGuard();

  const [severityFilter, setSeverityFilter] = useState<'ALL' | AlertSeverity>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | AlertSource>('ALL');
  const [ackFilter, setAckFilter] = useState<'ALL' | 'UNACK' | 'ACK'>('ALL');

  const stats = useMemo(() => {
    return {
      total: alerts.length,
      simulated: alerts.filter((a) => a.source === 'SIMULATED_FAULT').length,
      comm: alerts.filter((a) => a.source === 'COMMUNICATION_FAILURE').length,
      disconnect: alerts.filter((a) => a.source === 'SENSOR_DISCONNECTION').length,
    };
  }, [alerts]);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (severityFilter !== 'ALL' && a.severity !== severityFilter) return false;
      if (sourceFilter !== 'ALL' && a.source !== sourceFilter) return false;
      if (ackFilter === 'UNACK' && a.acknowledged) return false;
      if (ackFilter === 'ACK' && !a.acknowledged) return false;
      return true;
    });
  }, [alerts, severityFilter, sourceFilter, ackFilter]);

  const sourceLabel = (s: AlertSource) => {
    if (s === 'SIMULATED_FAULT') return 'Simulated Fault';
    if (s === 'COMMUNICATION_FAILURE') return 'Comm Failure';
    return 'Sensor Disconnect';
  };

  return (
    <div>
      <PageHeader
        title="Alerts & History"
        subtitle="Persistent ESP32 alert log distinguishing measurement faults (from simulated ADC inputs), communication failures, and sensor disconnections."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={unacknowledgedCount === 0}
              onClick={acknowledgeAllAlerts}
              className="inline-flex items-center gap-1.5 rounded-xl bg-tomato px-3.5 py-2 text-xs font-semibold text-pearl disabled:opacity-50"
            >
              <CheckCheck size={14} />
              <span>Acknowledge All ({unacknowledgedCount})</span>
            </button>
            <button
              type="button"
              disabled={alerts.length === 0}
              onClick={clearAlerts}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-pearl px-3.5 py-2 text-xs font-semibold text-ink hover:border-line-strong disabled:opacity-50"
            >
              <Trash2 size={14} />
              <span>Clear History</span>
            </button>
          </div>
        }
      />

      {/* Summary KPI Row */}
      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-pearl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Total Alerts
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-line bg-pearl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Simulated Faults
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink">{stats.simulated}</div>
        </div>
        <div className="rounded-2xl border border-line bg-pearl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Comm Failures
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink">{stats.comm}</div>
        </div>
        <div className="rounded-2xl border border-line bg-pearl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Sensor Disconnects
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink">{stats.disconnect}</div>
        </div>
      </section>

      {/* Filters */}
      <section className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-pearl p-4 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-ink-secondary">
          <Filter size={14} />
          <span>Filters:</span>
        </div>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | AlertSeverity)}
          className="rounded-lg border border-line bg-lightgrey px-3 py-1.5 text-xs text-ink"
        >
          <option value="ALL">All Severities</option>
          <option value="WARNING">Warning</option>
          <option value="CRITICAL">Critical</option>
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as 'ALL' | AlertSource)}
          className="rounded-lg border border-line bg-lightgrey px-3 py-1.5 text-xs text-ink"
        >
          <option value="ALL">All Sources</option>
          <option value="SIMULATED_FAULT">Simulated Measurement Fault</option>
          <option value="COMMUNICATION_FAILURE">Communication Failure</option>
          <option value="SENSOR_DISCONNECTION">Sensor Disconnection</option>
        </select>

        <select
          value={ackFilter}
          onChange={(e) => setAckFilter(e.target.value as 'ALL' | 'UNACK' | 'ACK')}
          className="rounded-lg border border-line bg-lightgrey px-3 py-1.5 text-xs text-ink"
        >
          <option value="ALL">All States</option>
          <option value="UNACK">Unacknowledged</option>
          <option value="ACK">Acknowledged</option>
        </select>

        <span className="ml-auto font-mono text-[11px] text-ink-muted">
          Showing {filtered.length} of {alerts.length} · Saved in browser storage
        </span>
      </section>

      {/* Alerts Table */}
      <section
        className="overflow-hidden rounded-2xl border border-line bg-pearl"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            No alerts recorded from ESP32 communication matching the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-lightgrey text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Alert Type & Description</th>
                  <th className="px-4 py-3">Sensor</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((alert) => (
                  <tr key={alert.id} className={alert.acknowledged ? 'opacity-70' : ''}>
                    <td className="px-4 py-3 align-top">
                      <StatusBadge status={alert.severity} />
                    </td>
                    <td className="max-w-md px-4 py-3 align-top">
                      <div className="font-semibold text-ink">{alert.type}</div>
                      <p className="mt-0.5 leading-relaxed text-ink-secondary">
                        {alert.description}
                      </p>
                      {alert.transport || alert.valueSummary ? (
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-ink-muted">
                          {alert.transport ? <span>LINK: {alert.transport}</span> : null}
                          {alert.valueSummary ? <span>· {alert.valueSummary}</span> : null}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 align-top capitalize text-ink">
                      {alert.sensor}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="inline-flex rounded-md border border-line bg-lightgrey px-2 py-0.5 text-[11px] font-medium text-ink">
                        {sourceLabel(alert.source)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-top font-mono text-[11px] text-ink-secondary">
                      {formatDateTime(alert.timestamp)}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          alert.acknowledged
                            ? 'border-line bg-lightgrey text-ink-secondary'
                            : 'border-tomato bg-pearl text-ink'
                        }`}
                      >
                        {alert.acknowledged ? 'Acknowledged' : 'Active'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      {alert.acknowledged ? (
                        <span className="text-[11px] text-ink-muted">Done</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => acknowledgeAlert(alert.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-lightgrey px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-tomato hover:bg-tomato hover:text-pearl"
                        >
                          <Check size={12} />
                          <span>Ack</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
