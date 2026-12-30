import type { BleConfig, ConnectionState } from '../types/earthguard';

export interface BleCallbacks {
  onStateChange: (state: ConnectionState, detail?: string) => void;
  onDeviceDiscovered: (name: string, id: string) => void;
  onData: (rawText: string) => void;
  onLog: (level: 'INFO' | 'WARN' | 'ERROR', message: string) => void;
}

/**
 * Real Web Bluetooth API client for ESP32 BLE GATT communication.
 * Requires a Chromium-based browser on HTTPS or localhost.
 * Never simulates fake scanning or fake connection success.
 */
export class BleService {
  private device: BluetoothDevice | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private callbacks: BleCallbacks;
  private decoder = new TextDecoder('utf-8');
  private manualDisconnect = false;
  private textBuffer = '';

  constructor(callbacks: BleCallbacks) {
    this.callbacks = callbacks;
  }

  public static isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.bluetooth !== 'undefined';
  }

  public isConnected(): boolean {
    return Boolean(this.device?.gatt?.connected);
  }

  public getDeviceName(): string | null {
    return this.device?.name ?? null;
  }

  private handleDisconnected = () => {
    const devName = this.device?.name || this.device?.id || 'ESP32';
    this.characteristic?.removeEventListener(
      'characteristicvaluechanged',
      this.handleCharacteristicValueChanged
    );
    this.characteristic = null;

    if (this.manualDisconnect) {
      this.callbacks.onLog('INFO', `BLE disconnected cleanly from ${devName}.`);
      this.callbacks.onStateChange('DISCONNECTED');
    } else {
      this.callbacks.onLog(
        'ERROR',
        `Unexpected BLE disconnection detected from ${devName}.`
      );
      this.callbacks.onStateChange(
        'DISCONNECTED',
        `DEVICE DISCONNECTED — Lost BLE link with ${devName}.`
      );
    }
    this.manualDisconnect = false;
  };

  private handleCharacteristicValueChanged = (event: Event) => {
    const target = event.target as BluetoothRemoteGATTCharacteristic;
    const value = target.value;
    if (!value) return;

    const chunk = this.decoder.decode(value, { stream: true });
    // Support both complete JSON packets and newline-delimited chunked BLE notifications
    if (chunk.trim().startsWith('{') && chunk.trim().endsWith('}')) {
      this.textBuffer = '';
      this.callbacks.onData(chunk.trim());
      return;
    }

    this.textBuffer += chunk;
    if (this.textBuffer.length > 4096) {
      this.callbacks.onLog('WARN', 'BLE buffer exceeded 4KB; clearing incomplete frame.');
      this.textBuffer = '';
      return;
    }

    const newlineIndex = this.textBuffer.indexOf('\n');
    if (newlineIndex !== -1) {
      const complete = this.textBuffer.slice(0, newlineIndex).trim();
      this.textBuffer = this.textBuffer.slice(newlineIndex + 1);
      if (complete) this.callbacks.onData(complete);
      return;
    }

    // Attempt parse if braces appear balanced
    const trimmed = this.textBuffer.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      this.textBuffer = '';
      this.callbacks.onData(trimmed);
    }
  };

  public async connect(config: BleConfig): Promise<boolean> {
    if (!BleService.isSupported() || !navigator.bluetooth) {
      const msg =
        'Web Bluetooth API is not supported in this browser. Use Chrome, Edge, or Opera over HTTPS or localhost.';
      this.callbacks.onLog('ERROR', msg);
      this.callbacks.onStateChange('ERROR', msg);
      return false;
    }

    const serviceUuid = config.serviceUuid.trim().toLowerCase();
    const charUuid = config.characteristicUuid.trim().toLowerCase();

    if (!serviceUuid || !charUuid) {
      const msg = 'BLE Service UUID and Characteristic UUID must be configured before connecting.';
      this.callbacks.onLog('ERROR', msg);
      this.callbacks.onStateChange('ERROR', msg);
      return false;
    }

    this.manualDisconnect = false;
    this.textBuffer = '';
    this.callbacks.onStateChange('CONNECTING');
    this.callbacks.onLog('INFO', `Opening real Web Bluetooth device chooser (service: ${serviceUuid}).`);

    try {
      const options: RequestDeviceOptions = config.filterByService
        ? {
            filters: [{ services: [serviceUuid] }],
            optionalServices: [serviceUuid],
          }
        : config.deviceNamePrefix.trim()
        ? {
            filters: [{ namePrefix: config.deviceNamePrefix.trim() }],
            optionalServices: [serviceUuid],
          }
        : {
            acceptAllDevices: true,
            optionalServices: [serviceUuid],
          };

      const device = await navigator.bluetooth.requestDevice(options);

      if (this.device) {
        this.device.removeEventListener('gattserverdisconnected', this.handleDisconnected);
      }
      this.device = device;
      const label = device.name || `BLE-${device.id.slice(0, 6)}`;
      this.callbacks.onDeviceDiscovered(label, device.id);
      this.callbacks.onLog('INFO', `Selected BLE device: ${label} (${device.id}).`);

      device.addEventListener('gattserverdisconnected', this.handleDisconnected);

      if (!device.gatt) {
        throw new Error('Selected BLE device does not expose a GATT server.');
      }

      this.callbacks.onLog('INFO', `Connecting GATT server on ${label}...`);
      const server = await device.gatt.connect();

      this.callbacks.onLog('INFO', `Discovering primary service ${serviceUuid}...`);
      const service = await server.getPrimaryService(serviceUuid);

      this.callbacks.onLog('INFO', `Discovering notify characteristic ${charUuid}...`);
      const characteristic = await service.getCharacteristic(charUuid);
      this.characteristic = characteristic;

      characteristic.addEventListener(
        'characteristicvaluechanged',
        this.handleCharacteristicValueChanged
      );
      await characteristic.startNotifications();

      this.callbacks.onLog('INFO', `Subscribed to BLE notifications on ${label}.`);
      this.callbacks.onStateChange('CONNECTED');
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unknown Bluetooth error during scan/connection.';

      const userCancelled =
        message.toLowerCase().includes('cancelled') ||
        message.toLowerCase().includes('canceled');

      this.callbacks.onLog(
        userCancelled ? 'WARN' : 'ERROR',
        userCancelled ? 'BLE scan cancelled by user.' : `BLE connection failed: ${message}`
      );
      this.callbacks.onStateChange(
        userCancelled ? 'DISCONNECTED' : 'ERROR',
        userCancelled ? undefined : message
      );
      return false;
    }
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    if (this.characteristic) {
      try {
        this.characteristic.removeEventListener(
          'characteristicvaluechanged',
          this.handleCharacteristicValueChanged
        );
        void this.characteristic.stopNotifications().catch(() => {});
      } catch {
        // ignore
      }
      this.characteristic = null;
    }
    if (this.device?.gatt?.connected) {
      this.device.gatt.disconnect();
    } else {
      this.manualDisconnect = false;
      this.callbacks.onStateChange('DISCONNECTED');
    }
  }
}
