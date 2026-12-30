import type {
  AlertItem,
  AppSettings,
  CommLogEntry,
  TelemetrySnapshot,
} from '../types/earthguard';
import { DEFAULT_SETTINGS } from './defaults';

const KEYS = {
  settings: 'earthguard_settings_v1',
  alerts: 'earthguard_alerts_v2',
  history: 'earthguard_history_v2',
  logs: 'earthguard_comm_logs_v2',
};

// Legacy v1 keys that may contain previously generated demo data
const LEGACY_DEMO_KEYS = [
  'earthguard_alerts_v1',
  'earthguard_history_v1',
  'earthguard_comm_logs_v1',
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

/** Purge any legacy v1 demo storage entries so no fabricated readings or alerts reappear. */
export function purgeLegacyDemoStorage(): void {
  LEGACY_DEMO_KEYS.forEach((k) => {
    try {
      window.localStorage.removeItem(k);
    } catch {
      // no-op
    }
  });
}

export function loadSettings(): AppSettings {
  const stored = safeRead<Partial<AppSettings>>(KEYS.settings, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    sensors: {
      continuity: {
        ...DEFAULT_SETTINGS.sensors.continuity,
        ...(stored.sensors?.continuity ?? {}),
      },
      resistance: {
        ...DEFAULT_SETTINGS.sensors.resistance,
        ...(stored.sensors?.resistance ?? {}),
      },
      leakage: {
        ...DEFAULT_SETTINGS.sensors.leakage,
        ...(stored.sensors?.leakage ?? {}),
      },
    },
    ble: {
      ...DEFAULT_SETTINGS.ble,
      ...(stored.ble ?? {}),
    },
    wifi: {
      ...DEFAULT_SETTINGS.wifi,
      ...(stored.wifi ?? {}),
    },
  };
}

export function saveSettings(settings: AppSettings): void {
  safeWrite(KEYS.settings, settings);
}

export function loadAlerts(): AlertItem[] {
  const items = safeRead<AlertItem[]>(KEYS.alerts, []);
  return items.filter(
    (a) => a && (a.transport === 'BLE' || a.transport === 'WIFI' || a.source === 'COMMUNICATION_FAILURE')
  );
}

export function saveAlerts(alerts: AlertItem[]): void {
  safeWrite(KEYS.alerts, alerts.slice(0, 500));
}

export function loadHistory(): TelemetrySnapshot[] {
  const items = safeRead<TelemetrySnapshot[]>(KEYS.history, []);
  return items.filter((h) => h && (h.transport === 'BLE' || h.transport === 'WIFI'));
}

export function saveHistory(history: TelemetrySnapshot[], maxPoints: number): void {
  safeWrite(KEYS.history, history.slice(-maxPoints));
}

export function loadCommLogs(): CommLogEntry[] {
  const items = safeRead<CommLogEntry[]>(KEYS.logs, []);
  return items.filter(
    (l) => l && (l.channel === 'BLE' || l.channel === 'WIFI' || l.channel === 'SYSTEM')
  );
}

export function saveCommLogs(logs: CommLogEntry[]): void {
  safeWrite(KEYS.logs, logs.slice(0, 200));
}

export function clearAllStoredData(): void {
  [...Object.values(KEYS), ...LEGACY_DEMO_KEYS].forEach((k) => {
    try {
      window.localStorage.removeItem(k);
    } catch {
      // no-op
    }
  });
}
