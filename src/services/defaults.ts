import type { AppSettings } from '../types/earthguard';

/**
 * Default configurable simulated ranges for the ESP32 12-bit ADC (0–4095).
 * IMPORTANT: These are prototype simulation scales only and do NOT represent
 * calibrated electrical measurements or certified safety thresholds.
 */
export const DEFAULT_SETTINGS: AppSettings = {
  sensors: {
    continuity: {
      label: 'Earth Continuity',
      unit: '% (sim)',
      adcMin: 0,
      adcMax: 4095,
      simMin: 0,
      simMax: 100,
      warningThreshold: 70, // Below 70% = WARNING
      criticalThreshold: 40, // Below 40% = CRITICAL
      direction: 'lower_is_worse',
    },
    resistance: {
      label: 'Earth Resistance',
      unit: 'Ω (sim)',
      adcMin: 0,
      adcMax: 4095,
      simMin: 0,
      simMax: 20,
      warningThreshold: 5, // Above 5 Ω (sim) = WARNING
      criticalThreshold: 10, // Above 10 Ω (sim) = CRITICAL
      direction: 'higher_is_worse',
    },
    leakage: {
      label: 'Leakage Current',
      unit: 'mA (sim)',
      adcMin: 0,
      adcMax: 4095,
      simMin: 0,
      simMax: 50,
      warningThreshold: 15, // Above 15 mA (sim) = WARNING
      criticalThreshold: 30, // Above 30 mA (sim) = CRITICAL
      direction: 'higher_is_worse',
    },
  },
  ble: {
    serviceUuid: '4fafc201-1fb5-459e-8fcc-c5c9c331914b',
    characteristicUuid: 'beb5483e-36e1-4688-b7f5-ea07361b26a8',
    deviceNamePrefix: 'EARTHGUARD',
    filterByService: true,
  },
  wifi: {
    protocol: 'HTTP',
    ipAddress: '192.168.4.1',
    port: 80,
    httpPath: '/api/data',
    wsPath: '/ws',
    pollIntervalMs: 1500,
    autoReconnect: true,
    reconnectIntervalMs: 4000,
    requestTimeoutMs: 3000,
  },
  maxHistoryPoints: 240,
  alertCooldownMs: 30000,
};

export const EXAMPLE_ESP32_PACKET = `{
  "device_id": "EARTHGUARD_ESP32",
  "timestamp": 1734965120000,
  "uptime_sec": 342,
  "continuity_raw": 3680,
  "resistance_raw": 520,
  "leakage_raw": 410,
  "continuity_status": "NORMAL",
  "resistance_status": "NORMAL",
  "leakage_status": "NORMAL",
  "sensors": {
    "continuity": true,
    "resistance": true,
    "leakage": true
  },
  "firmware_version": "1.0.0-proto"
}`;
