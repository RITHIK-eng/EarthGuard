export type HealthStatus = 'GOOD' | 'WARNING' | 'CRITICAL' | 'UNKNOWN';
export type SensorStatus = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'DISCONNECTED' | 'UNKNOWN';
export type TransportMethod = 'BLE' | 'WIFI';
export type WifiProtocol = 'HTTP' | 'WEBSOCKET';
export type ConnectionState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'ERROR';

export type NavPage =
  | 'overview'
  | 'live'
  | 'connectivity'
  | 'alerts'
  | 'analytics'
  | 'settings';

export type SensorKey = 'continuity' | 'resistance' | 'leakage';

export type AlertSource = 'SIMULATED_FAULT' | 'COMMUNICATION_FAILURE' | 'SENSOR_DISCONNECTION';
export type AlertSeverity = 'WARNING' | 'CRITICAL';

/**
 * Documented ESP32 JSON communication payload.
 * Firmware publishes this JSON object via BLE GATT notification
 * or Wi-Fi HTTP REST (/api/data) / WebSocket (/ws).
 */
export interface Esp32Packet {
  device_id: string;
  timestamp: number; // Unix ms or firmware millis()
  uptime_sec?: number; // Optional device uptime in seconds
  continuity_raw: number; // ESP32 12-bit ADC raw reading (0 - 4095)
  resistance_raw: number; // ESP32 12-bit ADC raw reading (0 - 4095)
  leakage_raw: number; // ESP32 12-bit ADC raw reading (0 - 4095)
  continuity_status?: 'NORMAL' | 'WARNING' | 'CRITICAL';
  resistance_status?: 'NORMAL' | 'WARNING' | 'CRITICAL';
  leakage_status?: 'NORMAL' | 'WARNING' | 'CRITICAL';
  sensors: {
    continuity: boolean;
    resistance: boolean;
    leakage: boolean;
  };
  firmware_version?: string;
}

export interface SensorReading {
  rawAdc: number; // 0 - 4095
  simulatedValue: number; // Mapped value in configured simulated range
  unit: string;
  status: SensorStatus;
  connected: boolean;
  conditionLabel: string;
}

export interface TelemetrySnapshot {
  id: string;
  receivedAt: number; // Browser timestamp ms
  transport: TransportMethod;
  deviceId: string;
  deviceUptimeSec?: number;
  firmwareVersion?: string;
  overallHealth: HealthStatus;
  continuity: SensorReading;
  resistance: SensorReading;
  leakage: SensorReading;
  rawPacket: Esp32Packet;
}

export interface SensorRangeConfig {
  label: string;
  unit: string;
  adcMin: number;
  adcMax: number;
  simMin: number;
  simMax: number;
  warningThreshold: number;
  criticalThreshold: number;
  /** 'higher_is_worse' for resistance & leakage; 'lower_is_worse' for continuity quality */
  direction: 'higher_is_worse' | 'lower_is_worse';
}

export interface BleConfig {
  serviceUuid: string;
  characteristicUuid: string;
  deviceNamePrefix: string;
  filterByService: boolean;
}

export interface WifiConfig {
  protocol: WifiProtocol;
  ipAddress: string;
  port: number;
  httpPath: string;
  wsPath: string;
  pollIntervalMs: number;
  autoReconnect: boolean;
  reconnectIntervalMs: number;
  requestTimeoutMs: number;
}

export interface AppSettings {
  sensors: Record<SensorKey, SensorRangeConfig>;
  ble: BleConfig;
  wifi: WifiConfig;
  maxHistoryPoints: number;
  alertCooldownMs: number;
}

export interface AlertItem {
  id: string;
  dedupeKey: string;
  type: string;
  description: string;
  severity: AlertSeverity;
  timestamp: number;
  sensor: SensorKey | 'system';
  source: AlertSource;
  acknowledged: boolean;
  acknowledgedAt?: number;
  valueSummary?: string;
  transport?: TransportMethod;
}

export interface CommLogEntry {
  id: string;
  timestamp: number;
  channel: 'BLE' | 'WIFI' | 'SYSTEM';
  level: 'INFO' | 'WARN' | 'ERROR';
  message: string;
}

export interface DeviceInfo {
  deviceName: string;
  deviceId: string;
  connectionMethod: 'Bluetooth LE' | 'Wi-Fi (HTTP REST)' | 'Wi-Fi (WebSocket)' | 'None';
  connectionState: ConnectionState;
  lastCommunicationAt: number | null;
  uptimeSec: number | null;
  firmwareVersion: string | null;
  lastError: string | null;
  sensors: Record<SensorKey, boolean>;
}
