import React, { useState } from 'react';
import {
  AlertTriangle,
  Bluetooth,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  ScrollText,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useEarthGuard } from '../context/EarthGuardContext';
import { PageHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';
import { WifiService } from '../services/wifiService';
import { EXAMPLE_ESP32_PACKET } from '../services/defaults';
import { parseEsp32Packet } from '../services/esp32Parser';
import { formatDateTime, formatTime } from '../utils/format';

export const ConnectivityPage: React.FC = () => {
  const {
    transport,
    settings,
    connectionState,
    bleSupported,
    discoveredBleDevice,
    deviceInfo,
    commLogs,
    lastError,
    setTransport,
    updateSettings,
    connectBle,
    disconnectBle,
    connectWifi,
    disconnectWifi,
    clearLogs,
  } = useEarthGuard();

  const [validatorInput, setValidatorInput] = useState(EXAMPLE_ESP32_PACKET);
  const [validatorResult, setValidatorResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const bleConfig = settings.ble;
  const wifiConfig = settings.wifi;

  const updateBle = (patch: Partial<typeof bleConfig>) => {
    updateSettings({
      ...settings,
      ble: { ...bleConfig, ...patch },
    });
  };

  const updateWifi = (patch: Partial<typeof wifiConfig>) => {
    updateSettings({
      ...settings,
      wifi: { ...wifiConfig, ...patch },
    });
  };

  const handleValidateJson = () => {
    const res = parseEsp32Packet(validatorInput);
    if (res.ok) {
      setValidatorResult({
        ok: true,
        message: `Valid ESP32 packet (${res.packet.device_id}): continuity_raw=${res.packet.continuity_raw}, resistance_raw=${res.packet.resistance_raw}, leakage_raw=${res.packet.leakage_raw}.`,
      });
    } else {
      setValidatorResult({ ok: false, message: res.error });
    }
  };

  const handleCopySchema = async () => {
    try {
      await navigator.clipboard.writeText(EXAMPLE_ESP32_PACKET);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const computedEndpoint =
    wifiConfig.protocol === 'WEBSOCKET'
      ? WifiService.buildWsUrl(wifiConfig)
      : WifiService.buildHttpUrl(wifiConfig);

  const bleActive = transport === 'BLE';
  const wifiActive = transport === 'WIFI';

  return (
    <div>
      <PageHeader
        title="Device Connectivity & Management"
        subtitle="Configure real Web Bluetooth (BLE) or Wi-Fi (HTTP REST / WebSocket) communication with your ESP32."
      />

      {/* Active Transport Selection */}
      <section
        className="mb-6 rounded-2xl border border-line bg-pearl p-5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-ink">Active Communication Method</h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Select either Bluetooth Low Energy or Wi-Fi. EARTHGUARD never switches transports automatically.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTransport('BLE')}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                transport === 'BLE'
                  ? 'border-tomato bg-tomato text-pearl'
                  : 'border-line bg-lightgrey text-ink hover:border-line-strong'
              }`}
            >
              <Bluetooth size={14} />
              <span>Bluetooth LE (Web Bluetooth)</span>
            </button>
            <button
              type="button"
              onClick={() => setTransport('WIFI')}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                transport === 'WIFI'
                  ? 'border-tomato bg-tomato text-pearl'
                  : 'border-line bg-lightgrey text-ink hover:border-line-strong'
              }`}
            >
              <Wifi size={14} />
              <span>Wi-Fi (HTTP / WebSocket)</span>
            </button>
          </div>
        </div>

        {lastError ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-tomato bg-lightgrey p-3 text-xs text-ink">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-tomato" />
            <span>{lastError}</span>
          </div>
        ) : null}
      </section>

      {/* BLE & Wi-Fi Configuration Panels */}
      <section className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Bluetooth Low Energy Panel */}
        <div
          className={`flex flex-col rounded-2xl border bg-pearl p-5 ${
            transport === 'BLE' ? 'border-tomato' : 'border-line'
          }`}
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-lightgrey">
                <Bluetooth size={19} className="text-tomato" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">Bluetooth Low Energy (Web Bluetooth)</h2>
                <p className="text-xs text-ink-muted">
                  Real browser BLE scan, GATT connect & notifications
                </p>
              </div>
            </div>
            <StatusBadge
              status={bleActive ? connectionState : 'DISCONNECTED'}
              label={
                bleActive
                  ? connectionState === 'DISCONNECTED'
                    ? 'DEVICE DISCONNECTED'
                    : connectionState
                  : 'INACTIVE'
              }
            />
          </div>

          {!bleSupported ? (
            <div className="mb-4 rounded-xl border border-tomato bg-lightgrey p-3 text-xs text-ink">
              Web Bluetooth API is unavailable in this browser/context. Open EARTHGUARD in Google
              Chrome, Microsoft Edge, or Opera over <code className="font-mono">localhost</code> or{' '}
              <code className="font-mono">https://</code>.
            </div>
          ) : null}

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-ink-secondary">
                BLE Service UUID
              </label>
              <input
                type="text"
                value={bleConfig.serviceUuid}
                onChange={(e) => updateBle({ serviceUuid: e.target.value })}
                placeholder="4fafc201-1fb5-459e-8fcc-c5c9c331914b"
                className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-ink-secondary">
                Notify Characteristic UUID
              </label>
              <input
                type="text"
                value={bleConfig.characteristicUuid}
                onChange={(e) => updateBle({ characteristicUuid: e.target.value })}
                placeholder="beb5483e-36e1-4688-b7f5-ea07361b26a8"
                className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-ink-secondary">
                  Device Name Prefix (optional)
                </label>
                <input
                  type="text"
                  value={bleConfig.deviceNamePrefix}
                  onChange={(e) => updateBle({ deviceNamePrefix: e.target.value })}
                  placeholder="EARTHGUARD"
                  className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 text-xs text-ink"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 self-end rounded-xl border border-line bg-lightgrey px-3 py-2 font-medium text-ink">
                <input
                  type="checkbox"
                  checked={bleConfig.filterByService}
                  onChange={(e) => updateBle({ filterByService: e.target.checked })}
                  className="h-4 w-4 accent-tomato"
                />
                <span>Filter scan by Service UUID</span>
              </label>
            </div>

            <div className="rounded-xl border border-line bg-lightgrey p-3">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Discovered Device:</span>
                <span className="font-mono font-semibold text-ink">
                  {discoveredBleDevice ? discoveredBleDevice.name : 'None selected yet'}
                </span>
              </div>
              {discoveredBleDevice ? (
                <div className="mt-1 truncate font-mono text-[10px] text-ink-muted">
                  ID: {discoveredBleDevice.id}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              disabled={!bleSupported || (bleActive && connectionState === 'CONNECTING')}
              onClick={() => void connectBle()}
              className="inline-flex items-center gap-2 rounded-xl bg-tomato px-4 py-2 text-xs font-semibold text-pearl disabled:opacity-50"
            >
              <Bluetooth size={14} />
              <span>
                {bleActive && connectionState === 'CONNECTED'
                  ? 'Reconnect ESP32'
                  : 'Scan & Connect ESP32'}
              </span>
            </button>
            <button
              type="button"
              disabled={!bleActive || connectionState === 'DISCONNECTED'}
              onClick={disconnectBle}
              className="rounded-xl border border-line bg-lightgrey px-4 py-2 text-xs font-semibold text-ink hover:border-line-strong disabled:opacity-50"
            >
              Disconnect BLE
            </button>
          </div>
        </div>

        {/* Wi-Fi Panel */}
        <div
          className={`flex flex-col rounded-2xl border bg-pearl p-5 ${
            transport === 'WIFI' ? 'border-tomato' : 'border-line'
          }`}
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-lightgrey">
                <Wifi size={19} className="text-tomato" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">Wi-Fi Communication (HTTP / WS)</h2>
                <p className="text-xs text-ink-muted">
                  Real ESP32 REST polling or WebSocket stream with auto-reconnect
                </p>
              </div>
            </div>
            <StatusBadge
              status={wifiActive ? connectionState : 'DISCONNECTED'}
              label={
                wifiActive
                  ? connectionState === 'DISCONNECTED'
                    ? 'DEVICE DISCONNECTED'
                    : connectionState
                  : 'INACTIVE'
              }
            />
          </div>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-ink-secondary">Protocol</label>
                <select
                  value={wifiConfig.protocol}
                  onChange={(e) =>
                    updateWifi({ protocol: e.target.value as 'HTTP' | 'WEBSOCKET' })
                  }
                  className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 text-xs text-ink"
                >
                  <option value="HTTP">HTTP REST (GET)</option>
                  <option value="WEBSOCKET">WebSocket (WS)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-ink-secondary">
                  ESP32 IP / Host
                </label>
                <input
                  type="text"
                  value={wifiConfig.ipAddress}
                  onChange={(e) => updateWifi({ ipAddress: e.target.value })}
                  placeholder="192.168.4.1"
                  className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-ink-secondary">Port</label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={wifiConfig.port}
                  onChange={(e) => updateWifi({ port: Number(e.target.value) || 80 })}
                  className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-ink-secondary">
                  {wifiConfig.protocol === 'WEBSOCKET' ? 'WebSocket Path' : 'HTTP Endpoint Path'}
                </label>
                <input
                  type="text"
                  value={
                    wifiConfig.protocol === 'WEBSOCKET'
                      ? wifiConfig.wsPath
                      : wifiConfig.httpPath
                  }
                  onChange={(e) =>
                    wifiConfig.protocol === 'WEBSOCKET'
                      ? updateWifi({ wsPath: e.target.value })
                      : updateWifi({ httpPath: e.target.value })
                  }
                  placeholder={wifiConfig.protocol === 'WEBSOCKET' ? '/ws' : '/api/data'}
                  className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-ink-secondary">
                  {wifiConfig.protocol === 'WEBSOCKET'
                    ? 'Reconnect Delay (ms)'
                    : 'Poll Interval (ms)'}
                </label>
                <input
                  type="number"
                  min={500}
                  step={250}
                  value={
                    wifiConfig.protocol === 'WEBSOCKET'
                      ? wifiConfig.reconnectIntervalMs
                      : wifiConfig.pollIntervalMs
                  }
                  onChange={(e) => {
                    const val = Math.max(500, Number(e.target.value) || 1500);
                    if (wifiConfig.protocol === 'WEBSOCKET') {
                      updateWifi({ reconnectIntervalMs: val });
                    } else {
                      updateWifi({ pollIntervalMs: val });
                    }
                  }}
                  className="w-full rounded-xl border border-line bg-lightgrey px-3 py-2 font-mono text-xs text-ink"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-lightgrey p-3">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  Resolved Target Endpoint
                </div>
                <div className="truncate font-mono text-xs font-semibold text-ink">
                  {computedEndpoint}
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 font-medium text-ink">
                <input
                  type="checkbox"
                  checked={wifiConfig.autoReconnect}
                  onChange={(e) => updateWifi({ autoReconnect: e.target.checked })}
                  className="h-4 w-4 accent-tomato"
                />
                <span>Auto-reconnect</span>
              </label>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={connectWifi}
              className="inline-flex items-center gap-2 rounded-xl bg-tomato px-4 py-2 text-xs font-semibold text-pearl"
            >
              <Wifi size={14} />
              <span>
                {wifiActive && connectionState === 'CONNECTED'
                  ? 'Reconnect Wi-Fi'
                  : 'Connect to ESP32 Wi-Fi'}
              </span>
            </button>
            <button
              type="button"
              disabled={!wifiActive || connectionState === 'DISCONNECTED'}
              onClick={disconnectWifi}
              className="rounded-xl border border-line bg-lightgrey px-4 py-2 text-xs font-semibold text-ink hover:border-line-strong disabled:opacity-50"
            >
              Disconnect Wi-Fi
            </button>
          </div>
          <p className="mt-2.5 text-[11px] text-ink-muted">
            Note: ESP32 HTTP endpoints must send CORS header{' '}
            <code className="font-mono">Access-Control-Allow-Origin: *</code> when accessed from a
            browser.
          </p>
        </div>
      </section>

      {/* Sensor Availability + Last RX */}
      <section className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-line bg-pearl p-5 lg:col-span-1">
          <div className="mb-3 flex items-center gap-2">
            <Cpu size={17} className="text-tomato" />
            <h3 className="text-sm font-bold text-ink">Sensor Availability</h3>
          </div>
          <ul className="space-y-2 text-xs">
            {(['continuity', 'resistance', 'leakage'] as const).map((k) => {
              const available = connectionState === 'CONNECTED' && deviceInfo.sensors[k];
              return (
                <li
                  key={k}
                  className="flex items-center justify-between rounded-xl border border-line bg-lightgrey px-3 py-2"
                >
                  <span className="font-medium capitalize text-ink">{k} Sensor</span>
                  <StatusBadge
                    status={available ? 'CONNECTED' : 'UNKNOWN'}
                    label={available ? 'AVAILABLE' : 'UNAVAILABLE'}
                  />
                </li>
              );
            })}
          </ul>
          <div className="mt-3 border-t border-line pt-3 text-[11px] text-ink-muted">
            Last received data:{' '}
            <span className="font-mono font-semibold text-ink">
              {formatDateTime(deviceInfo.lastCommunicationAt)}
            </span>
          </div>
        </div>

        {/* Communication Logs */}
        <div className="rounded-2xl border border-line bg-pearl p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ScrollText size={17} className="text-tomato" />
              <h3 className="text-sm font-bold text-ink">Device Communication Logs</h3>
            </div>
            <button
              type="button"
              onClick={clearLogs}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-lightgrey px-2.5 py-1 text-[11px] font-medium text-ink hover:border-line-strong"
            >
              <Trash2 size={12} />
              <span>Clear</span>
            </button>
          </div>

          <div className="max-h-56 overflow-auto rounded-xl border border-line bg-lightgrey p-3 font-mono text-[11px]">
            {commLogs.length === 0 ? (
              <div className="py-8 text-center text-ink-muted">No communication events logged yet.</div>
            ) : (
              <ul className="space-y-1.5">
                {commLogs.map((log) => (
                  <li key={log.id} className="flex items-start gap-2 border-b border-line pb-1.5 last:border-b-0">
                    <span className="shrink-0 text-ink-muted">{formatTime(log.timestamp)}</span>
                    <span className="shrink-0 font-bold text-ink">[{log.channel}]</span>
                    <span
                      className={`shrink-0 font-bold ${
                        log.level === 'ERROR'
                          ? 'text-icon-crit'
                          : log.level === 'WARN'
                          ? 'text-icon-warn'
                          : 'text-icon-good'
                      }`}
                    >
                      {log.level}
                    </span>
                    <span className="text-ink">{log.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ESP32 JSON Format & Packet Validator */}
      <section
        className="rounded-2xl border border-line bg-pearl p-5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Code2 size={17} className="text-tomato" />
            <h3 className="text-sm font-bold text-ink">
              ESP32 JSON Data Format & Payload Validator
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void handleCopySchema()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-lightgrey px-3 py-1.5 text-xs font-medium text-ink hover:border-line-strong"
          >
            {copied ? <CheckCircle2 size={13} className="text-icon-good" /> : <Copy size={13} />}
            <span>{copied ? 'Copied!' : 'Copy Schema JSON'}</span>
          </button>
        </div>

        <p className="mb-3 text-xs text-ink-secondary">
          Validate an ESP32 firmware JSON payload against EARTHGUARD&apos;s parser before flashing.
          This tool only checks schema syntax and never populates dashboard readings or alerts.
        </p>

        <textarea
          value={validatorInput}
          onChange={(e) => setValidatorInput(e.target.value)}
          rows={11}
          className="w-full rounded-xl border border-line bg-lightgrey p-3 font-mono text-xs text-ink"
        />

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleValidateJson}
            className="rounded-xl bg-tomato px-4 py-2 text-xs font-semibold text-pearl"
          >
            Validate Payload Schema
          </button>
          {validatorResult ? (
            <span
              className={`text-xs font-medium ${
                validatorResult.ok ? 'text-icon-good' : 'text-icon-crit'
              }`}
            >
              {validatorResult.message}
            </span>
          ) : null}
        </div>
      </section>
    </div>
  );
};
