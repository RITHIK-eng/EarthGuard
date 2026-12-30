import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AlertItem,
  AppSettings,
  CommLogEntry,
  ConnectionState,
  DeviceInfo,
  HealthStatus,
  SensorStatus,
  TelemetrySnapshot,
  TransportMethod,
} from '../types/earthguard';
import { DEFAULT_SETTINGS } from '../services/defaults';
import {
  clearAllStoredData,
  loadAlerts,
  loadCommLogs,
  loadHistory,
  loadSettings,
  purgeLegacyDemoStorage,
  saveAlerts,
  saveCommLogs,
  saveHistory,
  saveSettings,
} from '../services/storage';
import { parseEsp32Packet } from '../services/esp32Parser';
import {
  buildTelemetrySnapshot,
  createCommFailureAlert,
  evaluateAlertsForSnapshot,
} from '../services/faultEngine';
import { BleService } from '../services/bleService';
import { WifiService } from '../services/wifiService';

interface EarthGuardContextValue {
  transport: TransportMethod;
  settings: AppSettings;
  /** Latest real telemetry received during an active ESP32 connection; null when disconnected or before first packet. */
  latestSnapshot: TelemetrySnapshot | null;
  /** Persisted real ESP32 telemetry history only. */
  history: TelemetrySnapshot[];
  /** Persisted real ESP32 fault & communication alerts only. */
  alerts: AlertItem[];
  commLogs: CommLogEntry[];
  deviceInfo: DeviceInfo;
  overallHealth: HealthStatus;
  connectionState: ConnectionState;
  bleSupported: boolean;
  discoveredBleDevice: { name: string; id: string } | null;
  lastError: string | null;
  packetCount: number;
  unacknowledgedCount: number;

  // Actions
  setTransport: (transport: TransportMethod) => void;
  connectBle: () => Promise<void>;
  disconnectBle: () => void;
  connectWifi: () => void;
  disconnectWifi: () => void;
  acknowledgeAlert: (id: string) => void;
  acknowledgeAllAlerts: () => void;
  clearAlerts: () => void;
  updateSettings: (next: AppSettings) => void;
  resetSettings: () => void;
  clearHistory: () => void;
  clearLogs: () => void;
  clearAllData: () => void;
}

const EarthGuardContext = createContext<EarthGuardContextValue | null>(null);

export const EarthGuardProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Remove any legacy v1 demo records left in browser storage
  useEffect(() => {
    purgeLegacyDemoStorage();
  }, []);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [transport, setTransportState] = useState<TransportMethod>('BLE');
  const [history, setHistory] = useState<TelemetrySnapshot[]>(() => loadHistory());
  const [alerts, setAlerts] = useState<AlertItem[]>(() => loadAlerts());
  const [commLogs, setCommLogs] = useState<CommLogEntry[]>(() => loadCommLogs());

  const [bleState, setBleState] = useState<ConnectionState>('DISCONNECTED');
  const [wifiState, setWifiState] = useState<ConnectionState>('DISCONNECTED');
  const [discoveredBleDevice, setDiscoveredBleDevice] = useState<{
    name: string;
    id: string;
  } | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [liveSnapshot, setLiveSnapshot] = useState<TelemetrySnapshot | null>(null);
  const [lastRxAt, setLastRxAt] = useState<number | null>(null);
  const [packetCount, setPacketCount] = useState<number>(0);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const lastAlertStateRef = useRef<
    Map<string, { status: SensorStatus; emittedAt: number }>
  >(new Map());
  const lastCommAlertAtRef = useRef<Map<string, number>>(new Map());

  const appendLog = useCallback(
    (channel: CommLogEntry['channel'], level: CommLogEntry['level'], message: string) => {
      const entry: CommLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        channel,
        level,
        message,
      };
      setCommLogs((prev) => [entry, ...prev].slice(0, 200));
    },
    []
  );

  const emitCommAlert = useCallback(
    (
      transportLabel: string,
      description: string,
      sourceTransport: TransportMethod,
      severity: 'WARNING' | 'CRITICAL' = 'CRITICAL'
    ) => {
      const now = Date.now();
      const key = `${transportLabel}:${severity}`;
      const last = lastCommAlertAtRef.current.get(key) ?? 0;
      if (now - last < Math.min(15000, settingsRef.current.alertCooldownMs)) {
        return;
      }
      lastCommAlertAtRef.current.set(key, now);
      const alert = createCommFailureAlert(
        transportLabel,
        description,
        sourceTransport,
        severity
      );
      setAlerts((prev) => [alert, ...prev].slice(0, 500));
    },
    []
  );

  const ingestPacket = useCallback(
    (raw: string | unknown, sourceTransport: TransportMethod) => {
      const parsed = parseEsp32Packet(raw);
      if (!parsed.ok) {
        appendLog(sourceTransport, 'ERROR', `Packet rejected: ${parsed.error}`);
        return;
      }

      const snapshot = buildTelemetrySnapshot(
        parsed.packet,
        settingsRef.current,
        sourceTransport
      );

      setPacketCount((c) => c + 1);
      setLiveSnapshot(snapshot);
      setLastRxAt(snapshot.receivedAt);

      setHistory((prev) => {
        const next = [...prev, snapshot];
        return next.slice(-settingsRef.current.maxHistoryPoints);
      });

      const newAlerts = evaluateAlertsForSnapshot(
        snapshot,
        settingsRef.current,
        lastAlertStateRef.current
      );
      if (newAlerts.length > 0) {
        setAlerts((prev) => [...newAlerts, ...prev].slice(0, 500));
      }
    },
    [appendLog]
  );

  // Instantiate real BLE & Wi-Fi services once
  const bleServiceRef = useRef<BleService | null>(null);
  const wifiServiceRef = useRef<WifiService | null>(null);

  useEffect(() => {
    bleServiceRef.current = new BleService({
      onStateChange: (state, detail) => {
        setBleState(state);
        if (state !== 'CONNECTED') {
          // Clear live snapshot so stale readings are never shown as live while disconnected
          setLiveSnapshot(null);
        }
        if (detail) {
          setLastError(detail);
          if (state === 'DISCONNECTED' || state === 'ERROR') {
            emitCommAlert(
              'Bluetooth LE',
              detail,
              'BLE',
              state === 'ERROR' ? 'WARNING' : 'CRITICAL'
            );
          }
        } else if (state === 'CONNECTED') {
          setLastError(null);
        }
      },
      onDeviceDiscovered: (name, id) => {
        setDiscoveredBleDevice({ name, id });
      },
      onData: (rawText) => {
        ingestPacket(rawText, 'BLE');
      },
      onLog: (level, message) => appendLog('BLE', level, message),
    });

    wifiServiceRef.current = new WifiService({
      onStateChange: (state, detail) => {
        setWifiState(state);
        if (state !== 'CONNECTED') {
          // Clear live snapshot so stale readings are never shown as live while disconnected
          setLiveSnapshot(null);
        }
        if (detail) {
          setLastError(detail);
          if (detail.startsWith('DEVICE DISCONNECTED') || state === 'ERROR') {
            emitCommAlert(
              settingsRef.current.wifi.protocol === 'WEBSOCKET'
                ? 'Wi-Fi (WebSocket)'
                : 'Wi-Fi (HTTP REST)',
              detail,
              'WIFI',
              detail.startsWith('DEVICE DISCONNECTED') ? 'CRITICAL' : 'WARNING'
            );
          }
        } else if (state === 'CONNECTED') {
          setLastError(null);
        }
      },
      onData: (rawText) => {
        ingestPacket(rawText, 'WIFI');
      },
      onLog: (level, message) => appendLog('WIFI', level, message),
    });

    return () => {
      bleServiceRef.current?.disconnect();
      wifiServiceRef.current?.disconnect(true);
    };
  }, [appendLog, emitCommAlert, ingestPacket]);

  // Persist real data to localStorage
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveAlerts(alerts);
  }, [alerts]);

  useEffect(() => {
    saveHistory(history, settings.maxHistoryPoints);
  }, [history, settings.maxHistoryPoints]);

  useEffect(() => {
    saveCommLogs(commLogs);
  }, [commLogs]);

  const setTransport = useCallback(
    (nextTransport: TransportMethod) => {
      if (nextTransport === transport) return;
      // Disconnect the previously selected transport explicitly when the user switches
      if (nextTransport === 'BLE') {
        wifiServiceRef.current?.disconnect(true);
        setWifiState('DISCONNECTED');
      } else {
        bleServiceRef.current?.disconnect();
        setBleState('DISCONNECTED');
      }
      setLiveSnapshot(null);
      setLastError(null);
      setTransportState(nextTransport);
      appendLog(
        'SYSTEM',
        'INFO',
        `Active communication method set to ${
          nextTransport === 'BLE' ? 'Bluetooth Low Energy' : 'Wi-Fi'
        }.`
      );
    },
    [appendLog, transport]
  );

  const connectBle = useCallback(async () => {
    wifiServiceRef.current?.disconnect(true);
    setWifiState('DISCONNECTED');
    setTransportState('BLE');
    setLiveSnapshot(null);
    setLastError(null);
    await bleServiceRef.current?.connect(settingsRef.current.ble);
  }, []);

  const disconnectBle = useCallback(() => {
    bleServiceRef.current?.disconnect();
    setLiveSnapshot(null);
    setLastError(null);
  }, []);

  const connectWifi = useCallback(() => {
    bleServiceRef.current?.disconnect();
    setBleState('DISCONNECTED');
    setTransportState('WIFI');
    setLiveSnapshot(null);
    setLastError(null);
    wifiServiceRef.current?.connect(settingsRef.current.wifi);
  }, []);

  const disconnectWifi = useCallback(() => {
    wifiServiceRef.current?.disconnect(false);
    setLiveSnapshot(null);
    setLastError(null);
  }, []);

  const acknowledgeAlert = useCallback((id: string) => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, acknowledged: true, acknowledgedAt: Date.now() } : a
      )
    );
  }, []);

  const acknowledgeAllAlerts = useCallback(() => {
    const now = Date.now();
    setAlerts((prev) =>
      prev.map((a) => (a.acknowledged ? a : { ...a, acknowledged: true, acknowledgedAt: now }))
    );
  }, []);

  const clearAlerts = useCallback(() => {
    setAlerts([]);
    lastAlertStateRef.current.clear();
  }, []);

  const updateSettings = useCallback(
    (next: AppSettings) => {
      setSettings(next);
      appendLog('SYSTEM', 'INFO', 'Configuration and thresholds updated.');
    },
    [appendLog]
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    appendLog('SYSTEM', 'INFO', 'Settings restored to default values.');
  }, [appendLog]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setLiveSnapshot(null);
    appendLog('SYSTEM', 'INFO', 'Historical telemetry readings cleared.');
  }, [appendLog]);

  const clearLogs = useCallback(() => {
    setCommLogs([]);
  }, []);

  const clearAllData = useCallback(() => {
    clearAllStoredData();
    setAlerts([]);
    setHistory([]);
    setCommLogs([]);
    setSettings(DEFAULT_SETTINGS);
    setLiveSnapshot(null);
    setLastRxAt(null);
    lastAlertStateRef.current.clear();
    appendLog('SYSTEM', 'INFO', 'All stored data cleared.');
  }, [appendLog]);

  const activeConnectionState: ConnectionState =
    transport === 'BLE' ? bleState : wifiState;

  const latestSnapshot =
    activeConnectionState === 'CONNECTED' ? liveSnapshot : null;

  const overallHealth: HealthStatus =
    activeConnectionState !== 'CONNECTED' || !latestSnapshot
      ? 'UNKNOWN'
      : latestSnapshot.overallHealth;

  const deviceInfo: DeviceInfo = useMemo(() => {
    const method =
      transport === 'BLE'
        ? 'Bluetooth LE'
        : settings.wifi.protocol === 'WEBSOCKET'
        ? 'Wi-Fi (WebSocket)'
        : 'Wi-Fi (HTTP REST)';

    const name =
      transport === 'BLE'
        ? discoveredBleDevice?.name ?? 'No BLE device connected'
        : latestSnapshot?.deviceId ?? `ESP32 @ ${settings.wifi.ipAddress}`;

    return {
      deviceName: name,
      deviceId: latestSnapshot?.deviceId ?? '—',
      connectionMethod: method,
      connectionState: activeConnectionState,
      lastCommunicationAt: lastRxAt,
      uptimeSec: latestSnapshot?.deviceUptimeSec ?? null,
      firmwareVersion: latestSnapshot?.firmwareVersion ?? null,
      lastError,
      sensors: latestSnapshot
        ? {
            continuity: latestSnapshot.continuity.connected,
            resistance: latestSnapshot.resistance.connected,
            leakage: latestSnapshot.leakage.connected,
          }
        : { continuity: false, resistance: false, leakage: false },
    };
  }, [
    transport,
    settings.wifi.protocol,
    settings.wifi.ipAddress,
    discoveredBleDevice,
    latestSnapshot,
    activeConnectionState,
    lastRxAt,
    lastError,
  ]);

  const unacknowledgedCount = useMemo(
    () => alerts.filter((a) => !a.acknowledged).length,
    [alerts]
  );

  const bleSupported = useMemo(() => BleService.isSupported(), []);

  const value = useMemo<EarthGuardContextValue>(
    () => ({
      transport,
      settings,
      latestSnapshot,
      history,
      alerts,
      commLogs,
      deviceInfo,
      overallHealth,
      connectionState: activeConnectionState,
      bleSupported,
      discoveredBleDevice,
      lastError,
      packetCount,
      unacknowledgedCount,
      setTransport,
      connectBle,
      disconnectBle,
      connectWifi,
      disconnectWifi,
      acknowledgeAlert,
      acknowledgeAllAlerts,
      clearAlerts,
      updateSettings,
      resetSettings,
      clearHistory,
      clearLogs,
      clearAllData,
    }),
    [
      transport,
      settings,
      latestSnapshot,
      history,
      alerts,
      commLogs,
      deviceInfo,
      overallHealth,
      activeConnectionState,
      bleSupported,
      discoveredBleDevice,
      lastError,
      packetCount,
      unacknowledgedCount,
      setTransport,
      connectBle,
      disconnectBle,
      connectWifi,
      disconnectWifi,
      acknowledgeAlert,
      acknowledgeAllAlerts,
      clearAlerts,
      updateSettings,
      resetSettings,
      clearHistory,
      clearLogs,
      clearAllData,
    ]
  );

  return (
    <EarthGuardContext.Provider value={value}>{children}</EarthGuardContext.Provider>
  );
};

export function useEarthGuard(): EarthGuardContextValue {
  const ctx = useContext(EarthGuardContext);
  if (!ctx) throw new Error('useEarthGuard must be used inside EarthGuardProvider');
  return ctx;
}
