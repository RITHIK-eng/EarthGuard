import React, { useEffect, useState } from 'react';
import { RotateCcw, Save, Trash2, CheckCircle2 } from 'lucide-react';
import type { AppSettings, SensorKey } from '../types/earthguard';
import { useEarthGuard } from '../context/EarthGuardContext';
import { PageHeader } from '../components/common/PageHeader';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, resetSettings, clearAllData } = useEarthGuard();
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const sensorKeys: SensorKey[] = ['continuity', 'resistance', 'leakage'];

  const updateSensorField = (
    key: SensorKey,
    field: keyof AppSettings['sensors'][SensorKey],
    value: string | number
  ) => {
    setDraft((prev) => ({
      ...prev,
      sensors: {
        ...prev.sensors,
        [key]: {
          ...prev.sensors[key],
          [field]: value,
        },
      },
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(draft);
    setSavedMsg(true);
    window.setTimeout(() => setSavedMsg(false), 2200);
  };

  return (
    <form onSubmit={handleSave}>
      <PageHeader
        title="Settings & Thresholds"
        subtitle="Configure simulated potentiometer scaling ranges, fault detection thresholds, alert deduplication cooldown, and data storage."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={resetSettings}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-pearl px-3.5 py-2 text-xs font-semibold text-ink hover:border-line-strong"
            >
              <RotateCcw size={14} />
              <span>Restore Defaults</span>
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-tomato px-4 py-2 text-xs font-semibold text-pearl"
            >
              <Save size={14} />
              <span>Save Settings</span>
            </button>
          </div>
        }
      />

      {savedMsg ? (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-line bg-pearl px-4 py-2.5 text-xs font-semibold text-ink">
          <CheckCircle2 size={15} className="text-icon-good" />
          <span>Settings saved to browser storage and applied immediately.</span>
        </div>
      ) : null}

      {/* Configurable Sensor Ranges & Thresholds */}
      <section className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
        {sensorKeys.map((key) => {
          const cfg = draft.sensors[key];
          return (
            <div key={key} className="rounded-2xl border border-line bg-pearl p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">{cfg.label}</h2>
                <span className="rounded-md border border-line bg-lightgrey px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-secondary">
                  {cfg.direction === 'higher_is_worse' ? 'High = Fault' : 'Low = Fault'}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-ink-secondary">
                    Display Unit (Simulated)
                  </label>
                  <input
                    type="text"
                    value={cfg.unit}
                    onChange={(e) => updateSensorField(key, 'unit', e.target.value)}
                    className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 text-xs text-ink"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-ink-secondary">
                      Simulated Min
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={cfg.simMin}
                      onChange={(e) => updateSensorField(key, 'simMin', Number(e.target.value))}
                      className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-ink-secondary">
                      Simulated Max
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={cfg.simMax}
                      onChange={(e) => updateSensorField(key, 'simMax', Number(e.target.value))}
                      className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-ink-secondary">
                      Warning ({cfg.direction === 'higher_is_worse' ? '≥' : '≤'})
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={cfg.warningThreshold}
                      onChange={(e) =>
                        updateSensorField(key, 'warningThreshold', Number(e.target.value))
                      }
                      className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-ink-secondary">
                      Critical ({cfg.direction === 'higher_is_worse' ? '≥' : '≤'})
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={cfg.criticalThreshold}
                      onChange={(e) =>
                        updateSensorField(key, 'criticalThreshold', Number(e.target.value))
                      }
                      className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-line pt-3">
                  <div>
                    <label className="mb-1 block font-semibold text-ink-muted">ADC Min</label>
                    <input
                      type="number"
                      min={0}
                      max={4095}
                      value={cfg.adcMin}
                      onChange={(e) => updateSensorField(key, 'adcMin', Number(e.target.value))}
                      className="w-full rounded-xl border border-line bg-lightgrey px-3 py-1.5 font-mono text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-ink-muted">ADC Max</label>
                    <input
                      type="number"
                      min={0}
                      max={4095}
                      value={cfg.adcMax}
                      onChange={(e) => updateSensorField(key, 'adcMax', Number(e.target.value))}
                      className="w-full rounded-xl border border-line bg-lightgrey px-3 py-1.5 font-mono text-xs text-ink"
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Engine & Persistence Settings */}
      <section className="mb-6 rounded-2xl border border-line bg-pearl p-5">
        <h2 className="mb-4 text-sm font-bold text-ink">Alerting & Storage Parameters</h2>
        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-ink-secondary">
              Repeated Alert Cooldown (seconds)
            </label>
            <input
              type="number"
              min={5}
              max={600}
              value={Math.round(draft.alertCooldownMs / 1000)}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  alertCooldownMs: Math.max(5, Number(e.target.value) || 30) * 1000,
                }))
              }
              className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
            />
            <p className="mt-1 text-[11px] text-ink-muted">
              Prevents identical alerts from firing on every incoming sensor packet while a fault persists.
            </p>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-ink-secondary">
              Max Historical Points Stored
            </label>
            <input
              type="number"
              min={30}
              max={1000}
              value={draft.maxHistoryPoints}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  maxHistoryPoints: Math.max(30, Math.min(1000, Number(e.target.value) || 240)),
                }))
              }
              className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
            />
            <p className="mt-1 text-[11px] text-ink-muted">
              Higher limits keep more history in browser localStorage for analytics charts.
            </p>
          </div>
        </div>
      </section>

      {/* Safety Disclaimer & Reset */}
      <section className="rounded-2xl border border-line bg-pearl p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-ink">Prototype Reset & Safety Notice</h2>
            <p className="mt-1 max-w-2xl text-xs text-ink-secondary">
              Prototype simulation: Measurement values are simulated from potentiometer ADC inputs
              and do not establish actual electrical safety. Future production versions should use
              isolated, certified earth-testing instruments.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Clear all saved alerts, telemetry history, communication logs, and settings?'
                )
              ) {
                clearAllData();
              }
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-tomato bg-lightgrey px-4 py-2 text-xs font-semibold text-ink hover:bg-tomato hover:text-pearl"
          >
            <Trash2 size={14} />
            <span>Reset All Data</span>
          </button>
        </div>
      </section>
    </form>
  );
};
