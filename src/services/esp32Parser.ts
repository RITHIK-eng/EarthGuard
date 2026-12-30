import type { Esp32Packet } from '../types/earthguard';

export interface ParseResult {
  ok: true;
  packet: Esp32Packet;
}

export interface ParseError {
  ok: false;
  error: string;
}

function clampAdc(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(4095, Math.round(value)));
}

function normalizeStatus(
  value: unknown
): 'NORMAL' | 'WARNING' | 'CRITICAL' | undefined {
  if (value === 'NORMAL' || value === 'WARNING' || value === 'CRITICAL') {
    return value;
  }
  return undefined;
}

/**
 * Validates and parses a raw JSON string or object received from the ESP32.
 * Rejects malformed or incomplete payloads cleanly instead of inventing data.
 */
export function parseEsp32Packet(input: string | unknown): ParseResult | ParseError {
  let obj: Record<string, unknown>;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return { ok: false, error: 'Empty payload received from ESP32.' };
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return { ok: false, error: 'ESP32 payload must be a JSON object.' };
      }
      obj = parsed as Record<string, unknown>;
    } catch (err) {
      return {
        ok: false,
        error: `Invalid JSON payload: ${err instanceof Error ? err.message : 'parse error'}`,
      };
    }
  } else if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
    obj = input as Record<string, unknown>;
  } else {
    return { ok: false, error: 'Unsupported payload type received.' };
  }

  const deviceId =
    typeof obj.device_id === 'string' && obj.device_id.trim().length > 0
      ? obj.device_id.trim()
      : 'EARTHGUARD_ESP32';

  const continuityRaw = clampAdc(obj.continuity_raw);
  const resistanceRaw = clampAdc(obj.resistance_raw);
  const leakageRaw = clampAdc(obj.leakage_raw);

  if (continuityRaw === null || resistanceRaw === null || leakageRaw === null) {
    return {
      ok: false,
      error:
        'Missing or invalid ADC fields. Expected numeric continuity_raw, resistance_raw, and leakage_raw (0–4095).',
    };
  }

  const rawSensors =
    typeof obj.sensors === 'object' && obj.sensors !== null
      ? (obj.sensors as Record<string, unknown>)
      : {};

  const packet: Esp32Packet = {
    device_id: deviceId,
    timestamp: typeof obj.timestamp === 'number' && Number.isFinite(obj.timestamp) ? obj.timestamp : Date.now(),
    uptime_sec:
      typeof obj.uptime_sec === 'number' && Number.isFinite(obj.uptime_sec) && obj.uptime_sec >= 0
        ? Math.floor(obj.uptime_sec)
        : undefined,
    continuity_raw: continuityRaw,
    resistance_raw: resistanceRaw,
    leakage_raw: leakageRaw,
    continuity_status: normalizeStatus(obj.continuity_status),
    resistance_status: normalizeStatus(obj.resistance_status),
    leakage_status: normalizeStatus(obj.leakage_status),
    sensors: {
      continuity: typeof rawSensors.continuity === 'boolean' ? rawSensors.continuity : true,
      resistance: typeof rawSensors.resistance === 'boolean' ? rawSensors.resistance : true,
      leakage: typeof rawSensors.leakage === 'boolean' ? rawSensors.leakage : true,
    },
    firmware_version:
      typeof obj.firmware_version === 'string' ? obj.firmware_version : undefined,
  };

  return { ok: true, packet };
}
