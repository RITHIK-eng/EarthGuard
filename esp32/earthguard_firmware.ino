/*
 * EARTHGUARD — ESP32 Prototype Firmware (Reference Sketch)
 * ---------------------------------------------------------
 * Reads 3 potentiometers on ADC1 pins (simulated inputs ONLY):
 *   - GPIO34: Earth Continuity (simulated)
 *   - GPIO35: Earth Resistance (simulated)
 *   - GPIO32: Leakage Current  (simulated)
 *
 * Exposes:
 *   1. BLE GATT Notify Characteristic (JSON payload)
 *   2. Wi-Fi Access Point ("EARTHGUARD_AP") + HTTP REST GET /api/data
 *      with Access-Control-Allow-Origin: *
 *
 * NOTE: Prototype simulation only. Potentiometers do NOT measure actual
 * earth resistance, continuity, or leakage current.
 */

#include <WiFi.h>
#include <WebServer.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// Pins (ADC1 — safe alongside Wi-Fi)
const int PIN_CONTINUITY = 34;
const int PIN_RESISTANCE = 35;
const int PIN_LEAKAGE    = 32;

// BLE UUIDs (must match EARTHGUARD Device Connectivity settings)
#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"

// Wi-Fi SoftAP defaults (ESP32 IP will be 192.168.4.1)
const char* AP_SSID = "EARTHGUARD_AP";
const char* AP_PASS = "earthguard123";

WebServer server(80);
BLECharacteristic* pCharacteristic = nullptr;
bool bleClientConnected = false;
unsigned long lastNotifyMs = 0;

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer*) override {
    bleClientConnected = true;
  }
  void onDisconnect(BLEServer* pServer) override {
    bleClientConnected = false;
    pServer->getAdvertising()->start();
  }
};

String buildJsonPayload() {
  int contRaw = analogRead(PIN_CONTINUITY);
  int resRaw  = analogRead(PIN_RESISTANCE);
  int leakRaw = analogRead(PIN_LEAKAGE);
  unsigned long uptimeSec = millis() / 1000UL;

  String json = "{";
  json += "\"device_id\":\"EARTHGUARD_ESP32\",";
  json += "\"timestamp\":" + String(millis()) + ",";
  json += "\"uptime_sec\":" + String(uptimeSec) + ",";
  json += "\"continuity_raw\":" + String(contRaw) + ",";
  json += "\"resistance_raw\":" + String(resRaw) + ",";
  json += "\"leakage_raw\":" + String(leakRaw) + ",";
  json += "\"sensors\":{\"continuity\":true,\"resistance\":true,\"leakage\":true},";
  json += "\"firmware_version\":\"1.0.0-proto\"";
  json += "}";
  return json;
}

void handleApiData() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", buildJsonPayload());
}

void handleOptions() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
  server.send(204);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);

  // Start Wi-Fi SoftAP + HTTP server
  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Wi-Fi AP IP: ");
  Serial.println(WiFi.softAPIP());

  server.on("/api/data", HTTP_GET, handleApiData);
  server.on("/api/data", HTTP_OPTIONS, handleOptions);
  server.begin();

  // Start BLE GATT server
  BLEDevice::init("EARTHGUARD_ESP32");
  BLEDevice::setMTU(256);
  BLEServer* pServer = BLEDevice::createServer();
  pServer->setCallbacks(new ServerCallbacks());

  BLEService* pService = pServer->createService(SERVICE_UUID);
  pCharacteristic = pService->createCharacteristic(
    CHARACTERISTIC_UUID,
    BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY
  );
  pCharacteristic->addDescriptor(new BLE2902());
  pService->start();

  BLEAdvertising* pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(true);
  BLEDevice::startAdvertising();

  Serial.println("EARTHGUARD ESP32 ready (BLE + HTTP /api/data).");
}

void loop() {
  server.handleClient();

  unsigned long now = millis();
  if (now - lastNotifyMs >= 1000UL) {
    lastNotifyMs = now;
    if (bleClientConnected && pCharacteristic != nullptr) {
      String payload = buildJsonPayload() + "\n";
      pCharacteristic->setValue(payload.c_str());
      pCharacteristic->notify();
    }
  }
}
