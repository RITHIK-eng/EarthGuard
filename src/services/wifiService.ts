import type { ConnectionState, WifiConfig } from '../types/earthguard';

export interface WifiCallbacks {
  onStateChange: (state: ConnectionState, detail?: string) => void;
  onData: (rawText: string) => void;
  onLog: (level: 'INFO' | 'WARN' | 'ERROR', message: string) => void;
}

/**
 * Real ESP32 Wi-Fi communication client supporting HTTP REST polling and WebSocket.
 * Performs actual network calls with timeouts, reconnection logic, and disconnect detection.
 * Never simulates network success.
 */
export class WifiService {
  private callbacks: WifiCallbacks;
  private ws: WebSocket | null = null;
  private pollTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private activeAbort: AbortController | null = null;
  private running = false;
  private currentConfig: WifiConfig | null = null;
  private wasConnected = false;
  private consecutiveErrors = 0;

  constructor(callbacks: WifiCallbacks) {
    this.callbacks = callbacks;
  }

  public static buildHttpUrl(config: WifiConfig): string {
    const cleanHost = config.ipAddress.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const path = config.httpPath.startsWith('/') ? config.httpPath : `/${config.httpPath}`;
    const portPart = config.port && config.port !== 80 ? `:${config.port}` : '';
    return `http://${cleanHost}${portPart}${path}`;
  }

  public static buildWsUrl(config: WifiConfig): string {
    const cleanHost = config.ipAddress.trim().replace(/^wss?:\/\//i, '').replace(/\/+$/, '');
    const path = config.wsPath.startsWith('/') ? config.wsPath : `/${config.wsPath}`;
    const portPart = config.port && config.port !== 80 ? `:${config.port}` : '';
    return `ws://${cleanHost}${portPart}${path}`;
  }

  public connect(config: WifiConfig): void {
    this.disconnect(true);
    this.currentConfig = config;
    this.running = true;
    this.wasConnected = false;
    this.consecutiveErrors = 0;

    if (!config.ipAddress.trim()) {
      const msg = 'ESP32 IP address or hostname is required.';
      this.callbacks.onLog('ERROR', msg);
      this.callbacks.onStateChange('ERROR', msg);
      this.running = false;
      return;
    }

    if (config.protocol === 'WEBSOCKET') {
      this.connectWebSocket(config);
    } else {
      this.startHttpPolling(config);
    }
  }

  private scheduleReconnect(reason: string): void {
    if (!this.running || !this.currentConfig) return;
    const cfg = this.currentConfig;

    if (!cfg.autoReconnect) {
      this.running = false;
      this.callbacks.onStateChange('ERROR', reason);
      return;
    }

    this.callbacks.onStateChange(
      'RECONNECTING',
      `${reason} Retrying in ${Math.round(cfg.reconnectIntervalMs / 1000)}s...`
    );
    this.callbacks.onLog(
      'WARN',
      `Wi-Fi reconnect scheduled in ${cfg.reconnectIntervalMs}ms (${reason}).`
    );

    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = window.setTimeout(() => {
      if (!this.running || !this.currentConfig) return;
      if (this.currentConfig.protocol === 'WEBSOCKET') {
        this.connectWebSocket(this.currentConfig);
      } else {
        this.startHttpPolling(this.currentConfig);
      }
    }, cfg.reconnectIntervalMs);
  }

  private startHttpPolling(config: WifiConfig): void {
    const url = WifiService.buildHttpUrl(config);
    this.callbacks.onStateChange(this.wasConnected ? 'RECONNECTING' : 'CONNECTING');
    this.callbacks.onLog('INFO', `Starting HTTP REST polling to ${url}.`);

    const executePoll = async () => {
      if (!this.running) return;
      const controller = new AbortController();
      this.activeAbort = controller;
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        Math.max(1000, config.requestTimeoutMs)
      );

      try {
        const res = await fetch(url, {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        window.clearTimeout(timeoutId);

        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ${res.statusText}`);
        }

        const text = await res.text();
        if (!this.running) return;

        if (!this.wasConnected) {
          this.wasConnected = true;
          this.callbacks.onLog('INFO', `Connected to ESP32 HTTP endpoint ${url}.`);
        }
        this.consecutiveErrors = 0;
        this.callbacks.onStateChange('CONNECTED');
        this.callbacks.onData(text);
      } catch (err) {
        window.clearTimeout(timeoutId);
        if (!this.running) return;

        this.consecutiveErrors += 1;
        const msg =
          err instanceof DOMException && err.name === 'AbortError'
            ? `HTTP request timed out after ${config.requestTimeoutMs}ms (${url}).`
            : `HTTP communication error: ${err instanceof Error ? err.message : 'Network unreachable'}`;

        this.callbacks.onLog('ERROR', msg);

        if (this.wasConnected && this.consecutiveErrors >= 2) {
          this.wasConnected = false;
          this.stopTimers();
          this.scheduleReconnect(`DEVICE DISCONNECTED — ${msg}`);
          return;
        }

        if (!this.wasConnected) {
          this.stopTimers();
          this.scheduleReconnect(msg);
          return;
        }

        this.callbacks.onStateChange('RECONNECTING', msg);
      } finally {
        this.activeAbort = null;
      }
    };

    void executePoll();
    this.pollTimer = window.setInterval(
      () => void executePoll(),
      Math.max(500, config.pollIntervalMs)
    );
  }

  private connectWebSocket(config: WifiConfig): void {
    const url = WifiService.buildWsUrl(config);
    this.callbacks.onStateChange(this.wasConnected ? 'RECONNECTING' : 'CONNECTING');
    this.callbacks.onLog('INFO', `Opening WebSocket connection to ${url}.`);

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      const connectTimeout = window.setTimeout(() => {
        if (ws.readyState === WebSocket.CONNECTING) {
          ws.close();
          this.callbacks.onLog('ERROR', `WebSocket connection timed out (${url}).`);
        }
      }, Math.max(2000, config.requestTimeoutMs));

      ws.onopen = () => {
        window.clearTimeout(connectTimeout);
        if (!this.running) {
          ws.close();
          return;
        }
        this.wasConnected = true;
        this.consecutiveErrors = 0;
        this.callbacks.onLog('INFO', `WebSocket connected to ${url}.`);
        this.callbacks.onStateChange('CONNECTED');
      };

      ws.onmessage = (event) => {
        if (!this.running) return;
        if (typeof event.data === 'string') {
          this.callbacks.onData(event.data);
        }
      };

      ws.onerror = () => {
        this.callbacks.onLog('ERROR', `WebSocket error on ${url}. Verify ESP32 IP, port, and CORS/WS server.`);
      };

      ws.onclose = (event) => {
        window.clearTimeout(connectTimeout);
        this.ws = null;
        if (!this.running) return;

        const reason = this.wasConnected
          ? `DEVICE DISCONNECTED — WebSocket closed (code ${event.code}).`
          : `Unable to establish WebSocket connection to ${url} (code ${event.code}).`;
        this.wasConnected = false;
        this.callbacks.onLog('ERROR', reason);
        this.scheduleReconnect(reason);
      };
    } catch (err) {
      const msg = `WebSocket init failed: ${err instanceof Error ? err.message : 'Invalid URL or blocked mixed content'}`;
      this.callbacks.onLog('ERROR', msg);
      this.scheduleReconnect(msg);
    }
  }

  private stopTimers(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
  }

  public disconnect(silent = false): void {
    this.running = false;
    this.stopTimers();
    if (this.ws) {
      const oldWs = this.ws;
      this.ws = null;
      oldWs.onopen = null;
      oldWs.onmessage = null;
      oldWs.onerror = null;
      oldWs.onclose = null;
      try {
        oldWs.close();
      } catch {
        // ignore
      }
    }
    this.wasConnected = false;
    if (!silent) {
      this.callbacks.onLog('INFO', 'Wi-Fi connection closed by user.');
      this.callbacks.onStateChange('DISCONNECTED');
    }
  }
}
