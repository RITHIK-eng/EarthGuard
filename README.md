# EARTHGUARD — Smart Earthing System Health Monitoring Platform

A modern, responsive IoT web platform for monitoring earthing prototype telemetry received directly from an **ESP32 microcontroller**.

> **Prototype Simulation Notice:** Measurement values are derived from ESP32 potentiometer ADC inputs (`0–4095`) and do **not** establish actual electrical safety. EARTHGUARD is a hackathon prototype, not an industrial-certified electrical testing instrument.

## Features

- **Real ESP32 Telemetry Only:** No demo mode, mock readings, or automatic fallback data. When disconnected, the UI displays **`DEVICE DISCONNECTED`**. When a reading or channel is missing, it displays **`SENSOR DATA UNAVAILABLE`**.
- **Strict Industrial Palette:** Uses only **Pearl White (`#F8F6F0`)**, **Tomato (`#E45B45`)**, and **Light Grey (`#E5E5E5`)** backgrounds with dark neutral typography and clean status icons.
- **Dashboard (`Overview`):** Overall Earthing Health (`GOOD`, `WARNING`, `CRITICAL`, `UNKNOWN`), individual monitoring cards for **Earth Continuity**, **Earth Resistance**, and **Leakage Current** with sparklines, raw ADC readout, live indicator, device info, and recent alerts.
- **Live Monitoring:** Real-time ESP32 telemetry, raw 12-bit ADC bar gauges, multi-channel streaming charts, packet counter, and live JSON packet inspector.
- **Real Web Bluetooth (BLE) Integration:** Configurable Service UUID and Notify Characteristic UUID, real browser device picker (`navigator.bluetooth`), GATT notification subscription, disconnect detection, and error reporting.
- **Real Wi-Fi Integration:** Supports **HTTP REST polling** (`GET /api/data`) and **WebSocket** (`ws://<IP>:<PORT>/ws`) with configurable IP, port, path, timeout, auto-reconnect, and disconnect detection. Never silently switches between BLE and Wi-Fi.
- **Fault Detection & Deduplication:** Configurable simulated scaling ranges and warning/critical thresholds with cooldown-based deduplication.
- **Alerts & History:** Persistent alert history (`localStorage`) distinguishing `SIMULATED_FAULT`, `COMMUNICATION_FAILURE`, and `SENSOR_DISCONNECTION`, with acknowledgement controls and filtering.
- **Analytics:** Historical trends for continuity, resistance, and leakage with threshold reference lines, fault occurrence statistics chart, time/link filtering, readings table, and CSV export.
- **ESP32 Documentation & Reference Sketch:** See [docs/ESP32_INTEGRATION.md](./docs/ESP32_INTEGRATION.md) and [esp32/earthguard_firmware.ino](./esp32/earthguard_firmware.ino).

## Getting Started

```bash
npm install
npm run dev
```

On Windows PowerShell if script execution policy blocks `npm`:

```bash
npm.cmd install
npm.cmd run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Project Structure

- `src/types/` — Domain TypeScript interfaces and Web Bluetooth declarations
- `src/services/` — Storage, ESP32 JSON parser, fault engine, real BLE & Wi-Fi clients
- `src/context/` — Central `EarthGuardContext` orchestrator
- `src/components/` — Reusable UI components, layout shell, and Recharts visualizations
- `src/pages/` — Overview, Live Monitoring, Device Connectivity, Alerts & History, Analytics, Settings
- `docs/ESP32_INTEGRATION.md` — ESP32 JSON schema, BLE UUIDs, HTTP/WS endpoints, and wiring guide
- `esp32/earthguard_firmware.ino` — Reference Arduino/ESP32 firmware sketch
