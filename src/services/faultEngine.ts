import type {
  AlertItem,
  AppSettings,
  Esp32Packet,
  HealthStatus,
  SensorKey,
  SensorRangeConfig,
  SensorReading,
  SensorStatus,
  TelemetrySnapshot,
  TransportMethod,
} from '../types/earthguard';

/**
 * Linearly maps a raw 12-bit ADC value received from the ESP32
 * into the user-configured simulated engineering scale.
 */
export function mapAdcToSimulated(rawAdc: number, config: SensorRangeConfig): number {
  const spanAdc = Math.max(1, config.adcMax - config.adcMin);
  const ratio = Math.max(0, Math.min(1, (rawAdc - config.adcMin) / spanAdc));
  const value = config.simMin + ratio * (config.simMax - config.simMin);
  return Math.round(value * 10) / 10;
}

export function evaluateSensorStatus(
  simulatedValue: number,
  connected: boolean,
  config: SensorRangeConfig
): SensorStatus {
  if (!connected) return 'DISCONNECTED';

  if (config.direction === 'higher_is_worse') {
    if (simulatedValue >= config.criticalThreshold) return 'CRITICAL';
    if (simulatedValue >= config.warningThreshold) return 'WARNING';
    return 'NORMAL';
  }

  // lower_is_worse (continuity quality)
  if (simulatedValue <= config.criticalThreshold) return 'CRITICAL';
  if (simulatedValue <= config.warningThreshold) return 'WARNING';
  return 'NORMAL';
}

export function describeSensorCondition(key: SensorKey, status: SensorStatus): string {
  if (status === 'DISCONNECTED') return 'SENSOR DATA UNAVAILABLE';
  if (status === 'UNKNOWN') return 'SENSOR DATA UNAVAILABLE';

  if (key === 'continuity') {
    if (status === 'NORMAL') return 'Continuous path (sim)';
    if (status === 'WARNING') return 'Degraded continuity (sim)';
    return 'Open / fault path (sim)';
  }
  if (key === 'resistance') {
    if (status === 'NORMAL') return 'Within target band (sim)';
    if (status === 'WARNING') return 'Elevated resistance (sim)';
    return 'Excessive resistance (sim)';
  }
  // leakage
  if (status === 'NORMAL') return 'Low leakage band (sim)';
  if (status === 'WARNING') return 'Rising leakage (sim)';
  return 'High leakage fault (sim)';
}

export function calculateOverallHealth(
  continuity: SensorStatus,
  resistance: SensorStatus,
  leakage: SensorStatus
): HealthStatus {
  const statuses = [continuity, resistance, leakage];
  if (statuses.some((s) => s === 'CRITICAL')) return 'CRITICAL';
  if (statuses.some((s) => s === 'DISCONNECTED' || s === 'UNKNOWN')) return 'UNKNOWN';
  if (statuses.some((s) => s === 'WARNING')) return 'WARNING';
  if (statuses.every((s) => s === 'NORMAL')) return 'GOOD';
  return 'UNKNOWN';
}

function buildReading(
  key: SensorKey,
  rawAdc: number,
  connected: boolean,
  config: SensorRangeConfig
): SensorReading {
  const simulatedValue = connected ? mapAdcToSimulated(rawAdc, config) : 0;
  const status = evaluateSensorStatus(simulatedValue, connected, config);
  return {
    rawAdc,
    simulatedValue,
    unit: config.unit,
    status,
    connected,
    conditionLabel: describeSensorCondition(key, status),
  };
}

export function buildTelemetrySnapshot(
  packet: Esp32Packet,
  settings: AppSettings,
  transport: TransportMethod
): TelemetrySnapshot {
  const continuity = buildReading(
    'continuity',
    packet.continuity_raw,
    packet.sensors.continuity,
    settings.sensors.continuity
  );
  const resistance = buildReading(
    'resistance',
    packet.resistance_raw,
    packet.sensors.resistance,
    settings.sensors.resistance
  );
  const leakage = buildReading(
    'leakage',
    packet.leakage_raw,
    packet.sensors.leakage,
    settings.sensors.leakage
  );

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    receivedAt: Date.now(),
    transport,
    deviceId: packet.device_id,
    deviceUptimeSec: packet.uptime_sec,
    firmwareVersion: packet.firmware_version,
    overallHealth: calculateOverallHealth(
      continuity.status,
      resistance.status,
      leakage.status
    ),
    continuity,
    resistance,
    leakage,
    rawPacket: packet,
  };
}

/**
 * Evaluates a real ESP32 snapshot and produces deduplicated alert items.
 * Tracks active state transitions AND cooldowns so identical alerts
 * are not spammed on every incoming telemetry reading.
 */
export function evaluateAlertsForSnapshot(
  snapshot: TelemetrySnapshot,
  settings: AppSettings,
  lastAlertStateMap: Map<string, { status: SensorStatus; emittedAt: number }>
): AlertItem[] {
  const emitted: AlertItem[] = [];
  const now = snapshot.receivedAt;
  const sensorKeys: SensorKey[] = ['continuity', 'resistance', 'leakage'];

  for (const key of sensorKeys) {
    const reading = snapshot[key];
    const cfg = settings.sensors[key];
    const stateKey = `${snapshot.transport}:${key}`;
    const dedupeKey = `${stateKey}:${reading.status}`;
    const prev = lastAlertStateMap.get(stateKey);

    if (reading.status === 'NORMAL' || reading.status === 'UNKNOWN') {
      lastAlertStateMap.set(stateKey, {
        status: reading.status,
        emittedAt: prev?.emittedAt ?? 0,
      });
      continue;
    }

    const statusChanged = !prev || prev.status !== reading.status;
    const cooldownElapsed = !prev || now - prev.emittedAt >= settings.alertCooldownMs;

    if (!statusChanged && !cooldownElapsed) {
      continue;
    }

    if (reading.status === 'DISCONNECTED') {
      emitted.push({
        id: `alert-${now}-${key}-${Math.random().toString(36).slice(2, 6)}`,
        dedupeKey,
        type: `${cfg.label} Sensor Disconnected`,
        description: `ESP32 reported ${cfg.label.toLowerCase()} input is unavailable or disconnected.`,
        severity: 'CRITICAL',
        timestamp: now,
        sensor: key,
        source: 'SENSOR_DISCONNECTION',
        acknowledged: false,
        valueSummary: 'SENSOR DATA UNAVAILABLE',
        transport: snapshot.transport,
      });
    } else {
      const severity = reading.status === 'CRITICAL' ? 'CRITICAL' : 'WARNING';
      const threshold =
        severity === 'CRITICAL' ? cfg.criticalThreshold : cfg.warningThreshold;
      const comparison = cfg.direction === 'higher_is_worse' ? '≥' : '≤';

      emitted.push({
        id: `alert-${now}-${key}-${Math.random().toString(36).slice(2, 6)}`,
        dedupeKey,
        type: `${cfg.label} ${severity === 'CRITICAL' ? 'Critical' : 'Warning'} (Simulated Input)`,
        description: `ESP32 ${cfg.label.toLowerCase()} reading (${reading.simulatedValue} ${reading.unit}) crossed ${comparison} ${threshold} ${cfg.unit} prototype threshold. Raw ADC: ${reading.rawAdc}.`,
        severity,
        timestamp: now,
        sensor: key,
        source: 'SIMULATED_FAULT',
        acknowledged: false,
        valueSummary: `${reading.simulatedValue} ${reading.unit} (ADC ${reading.rawAdc})`,
        transport: snapshot.transport,
      });
    }

    lastAlertStateMap.set(stateKey, {
      status: reading.status,
      emittedAt: now,
    });
  }

  return emitted;
}

export function createCommFailureAlert(
  transportLabel: string,
  description: string,
  transport: TransportMethod,
  severity: 'WARNING' | 'CRITICAL' = 'CRITICAL'
): AlertItem {
  const now = Date.now();
  return {
    id: `alert-comm-${now}-${Math.random().toString(36).slice(2, 6)}`,
    dedupeKey: `COMM:${transportLabel}:${severity}`,
    type: `${transportLabel} Communication Failure`,
    description,
    severity,
    timestamp: now,
    sensor: 'system',
    source: 'COMMUNICATION_FAILURE',
    acknowledged: false,
    transport,
  };
}
