# EARTHGUARD — ESP32 Firmware Integration Guide

> **Prototype Disclaimer:** Potentiometer ADC readings simulate earthing conditions for hackathon demonstration only. They do **not** measure actual earth resistance, continuity, or leakage current and do **not** establish electrical safety.

## 1. JSON Communication Format

Both **Bluetooth Low Energy (BLE)** and **Wi-Fi (HTTP REST / WebSocket)** use the same JSON payload schema:

```json
{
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
}
```

### Field Reference

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `device_id` | `string` | Yes | Unique ESP32 node identifier |
| `timestamp` | `number` | No | Unix ms or firmware `millis()` |
| `uptime_sec` | `number` | No | ESP32 uptime in seconds (`millis() / 1000`) |
| `continuity_raw` | `number` | Yes | 12-bit ADC value (`0–4095`) simulating earth continuity |
| `resistance_raw` | `number` | Yes | 12-bit ADC value (`0–4095`) simulating earth resistance |
| `leakage_raw` | `number` | Yes | 12-bit ADC value (`0–4095`) simulating leakage current |
| `continuity_status` | `string` | No | Optional firmware status: `NORMAL`, `WARNING`, or `CRITICAL` |
| `resistance_status` | `string` | No | Optional firmware status: `NORMAL`, `WARNING`, or `CRITICAL` |
| `leakage_status` | `string` | No | Optional firmware status: `NORMAL`, `WARNING`, or `CRITICAL` |
| `sensors` | `object` | No | Booleans (`continuity`, `resistance`, `leakage`) indicating sensor availability |
| `firmware_version` | `string` | No | Optional firmware build string |

> Raw ADC values (`0–4095`) are kept distinct from the frontend's configurable simulated engineering units (`% (sim)`, `Ω (sim)`, `mA (sim)`).

---

## 2. Potentiometer Wiring (ADC1 Recommended)

Use **ADC1 pins** so Wi-Fi does not conflict with ADC readings:

| Simulated Parameter | ESP32 Pin | Range |
| :--- | :--- | :--- |
| Earth Continuity potentiometer wiper | `GPIO34` (ADC1_CH6) | `0–3.3V` (`0–4095`) |
| Earth Resistance potentiometer wiper | `GPIO35` (ADC1_CH7) | `0–3.3V` (`0–4095`) |
| Leakage Current potentiometer wiper | `GPIO32` (ADC1_CH4) | `0–3.3V` (`0–4095`) |

Connect each potentiometer's outer legs to `3.3V` and `GND`. Never feed 5V into ESP32 ADC pins.

---

## 3. Bluetooth Low Energy (Web Bluetooth)

- **Default Device Name:** `EARTHGUARD_ESP32`
- **Default Service UUID:** `4fafc201-1fb5-459e-8fcc-c5c9c331914b`
- **Default Notify Characteristic UUID:** `beb5483e-36e1-4688-b7f5-ea07361b26a8`
- **Characteristic Properties:** `READ | NOTIFY`
- **MTU Note:** Increase BLE MTU (e.g., `BLEDevice::setMTU(256)`) or terminate chunked notifications with `\n`.
- **Browser Requirement:** Chrome, Edge, or Opera over `https://` or `http://localhost`.

Both UUIDs can be changed directly on the **Device Connectivity** page without modifying frontend code.

---

## 4. Wi-Fi Communication

### Option A: HTTP REST Polling
- **Endpoint:** `GET http://<ESP32_IP>:<PORT>/api/data` (default `http://192.168.4.1/api/data`)
- **Required Header:**
  ```http
  Access-Control-Allow-Origin: *
  Content-Type: application/json
  ```
- Handle `OPTIONS` preflight requests with HTTP `204` if custom headers are used.

### Option B: WebSocket Streaming
- **Endpoint:** `ws://<ESP32_IP>:<PORT>/ws`
- Broadcast the JSON string every `1000–2000 ms`.
- The frontend handles connection errors, timeouts, disconnect detection, and configurable auto-reconnect.

---

## 5. Future Production Migration Path

To move beyond potentiometer simulation, replace `analogRead()` inside the firmware with isolated front-end drivers for certified measurement hardware while preserving this JSON interface (or extending it with calibrated units and accuracy flags).
