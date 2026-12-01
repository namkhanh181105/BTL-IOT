#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <time.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHTesp.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <BH1750.h>

#include "root_ca.h"
#if __has_include("secrets.h")
  #include "secrets.h"
#else
  #include "secrets.example.h"
#endif

// =========================================================================================
// SƠ ĐỒ NỐI DÂY ESP32 (Khớp với phần cứng Smart Poultry)
// =========================================================================================
constexpr uint8_t PIN_WIFI_RESET_BTN = 0; // Nút BOOT trên ESP32: giữ 2s để bật AP Mode cấu hình WiFi
constexpr uint8_t PIN_DHT = 15;           // DHT22 Data
constexpr uint8_t PIN_PIR = 13;           // PIR Motion
constexpr uint8_t PIN_WATER = 34;         // ADC Mực nước
constexpr uint8_t PIN_AIR = 35;           // ADC Khí chuồng nuôi (MQ135)
constexpr uint8_t PIN_SERVO = 18;         // PWM Servo (cửa/máng ăn)
constexpr uint8_t PIN_FAN = 16;           // Relay/Driver Quạt thông gió
constexpr uint8_t PIN_PUMP = 17;          // Relay/Driver Bơm nước
constexpr uint8_t PIN_ALARM_LED = 2;      // Đèn/Còi cảnh báo
constexpr uint8_t PIN_LIGHT_OUT = 25;     // Relay/Driver Đèn chiếu sáng
constexpr uint8_t PIN_HEATER = 26;        // Relay/Driver Máy sưởi
constexpr uint8_t PIN_I2C_SDA = 21;       // I2C SDA (BH1750)
constexpr uint8_t PIN_I2C_SCL = 22;       // I2C SCL (BH1750)

// =========================================================================================
// NGƯỠNG TỰ ĐỘNG HÓA (Có thể cập nhật từ xa qua MQTT)
// =========================================================================================
float HEATER_ON_C = 18.0f;
float HEATER_OFF_C = 20.0f;
float FAN_ON_C = 30.0f;
float FAN_OFF_C = 28.0f;
float HUM_VENT_ON = 80.0f;
float HUM_VENT_OFF = 75.0f;
int AIR_VENT_ON = 3000;
int AIR_VENT_OFF = 2600;
float LUX_ON = 150.0f;
float LUX_OFF = 300.0f;
int WATER_REQUIRE_PCT = 20;
int WATER_FULL_PCT = 75;
int WATER_HARD_STOP = 90;
int DAY_START_H = 6;
int DAY_END_H = 18;

constexpr uint32_t SENSOR_MS = 2500;
constexpr uint32_t TELEMETRY_MS = 5000;
constexpr uint32_t RECONNECT_MS = 5000;
constexpr uint32_t PUMP_TIMEOUT_MS = 120000;
constexpr int SERVO_CLOSED_DEG = 0;
constexpr int SERVO_OPEN_DEG = 90;

// =========================================================================================
// ĐỐI TƯỢNG HỆ THỐNG
// =========================================================================================
Preferences prefs;
WebServer apServer(80);
WiFiClientSecure netClient;
PubSubClient mqtt(netClient);
DHTesp dht;
Servo servo;
BH1750 lightMeter;
bool lightSensorReady = false;

enum class Mode { AUTO, MANUAL };
Mode mode = Mode::AUTO;

bool apModeActive = false;
uint32_t btnPressStartMs = 0;

// Trạng thái thiết bị
bool fanState = false;
bool heaterState = false;
bool pumpState = false;
bool lightState = false;
bool servoOpen = false;
bool securityAlarm = false;
bool pumpFault = false;
uint32_t pumpStartMs = 0;

// Dữ liệu cảm biến
float temperature = 0.0f;
float humidity = 0.0f;
bool dhtOk = false;
float lightLux = 0.0f;
int waterPct = 0;
int airRaw = 0;
bool motionDetected = false;
uint32_t seqCounter = 0;

String wifiSsid = "";
String wifiPass = "";

uint32_t lastSensorMs = 0;
uint32_t lastTelemetryMs = 0;
uint32_t lastReconnectMs = 0;

// =========================================================================================
// GIAO DIỆN WEBSERVER AP MODE CẤU HÌNH WIFI
// =========================================================================================
const char AP_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Smart Poultry - Cấu hình WiFi</title>
  <style>
    body { font-family: Arial, sans-serif; background: #0f172a; color: #f8fafc; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }
    .card { background: #1e293b; padding: 24px; border-radius: 12px; width: 90%; max-width: 380px; box-shadow: 0 10px 25px rgba(0,0,0,0.4); }
    h2 { margin-top: 0; color: #38bdf8; text-align: center; }
    label { display: block; margin-top: 12px; font-size: 14px; color: #cbd5e1; }
    input { width: 100%; padding: 10px; margin-top: 6px; border-radius: 6px; border: 1px solid #334155; background: #0f172a; color: #fff; box-sizing: border-box; }
    button { width: 100%; padding: 12px; margin-top: 20px; border: none; border-radius: 6px; background: #0284c7; color: #fff; font-weight: bold; cursor: pointer; font-size: 15px; }
    button:hover { background: #0369a1; }
    .note { font-size: 12px; color: #94a3b8; margin-top: 14px; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Smart Poultry WiFi</h2>
    <form action="/save" method="POST">
      <label>Tên WiFi (SSID)</label>
      <input type="text" name="ssid" required placeholder="Nhập tên WiFi...">
      <label>Mật khẩu WiFi</label>
      <input type="password" name="pass" placeholder="Nhập mật khẩu...">
      <button type="submit">Lưu & Kết nối lại</button>
    </form>
    <p class="note">Thiết bị sẽ tự khởi động lại sau khi lưu cấu hình.</p>
  </div>
</body>
</html>
)rawliteral";

void startAPMode() {
  apModeActive = true;
  WiFi.disconnect(true);
  WiFi.mode(WIFI_AP);
  WiFi.softAP("SmartPoultry-Setup", "12345678");
  IPAddress ip = WiFi.softAPIP();
  Serial.print("[AP MODE] Started. Connect to SmartPoultry-Setup, IP: ");
  Serial.println(ip);

  apServer.on("/", HTTP_GET, []() {
    apServer.send_P(200, "text/html", AP_HTML);
  });

  apServer.on("/save", HTTP_POST, []() {
    String newSsid = apServer.arg("ssid");
    String newPass = apServer.arg("pass");
    if (newSsid.length() > 0) {
      prefs.begin("poultry", false);
      prefs.putString("ssid", newSsid);
      prefs.putString("pass", newPass);
      prefs.end();
      apServer.send(200, "text/html", "<h3>Đã lưu WiFi! Đang khởi động lại ESP32...</h3>");
      delay(1500);
      ESP.restart();
    } else {
      apServer.send(400, "text/plain", "SSID không hợp lệ");
    }
  });

  apServer.begin();
}

void loadWiFiConfig() {
  prefs.begin("poultry", true);
  wifiSsid = prefs.getString("ssid", DEFAULT_WIFI_SSID);
  wifiPass = prefs.getString("pass", DEFAULT_WIFI_PASS);
  prefs.end();
}

// =========================================================================================
// ĐIỀU KHIỂN PHẦN CỨNG
// =========================================================================================
void applyOutputs() {
  digitalWrite(PIN_FAN, fanState ? HIGH : LOW);
  digitalWrite(PIN_HEATER, heaterState ? HIGH : LOW);
  digitalWrite(PIN_PUMP, (pumpState && !pumpFault) ? HIGH : LOW);
  digitalWrite(PIN_LIGHT_OUT, lightState ? HIGH : LOW);
  digitalWrite(PIN_ALARM_LED, (securityAlarm || pumpFault) ? HIGH : LOW);
  servo.write(servoOpen ? SERVO_OPEN_DEG : SERVO_CLOSED_DEG);
}

void readSensors() {
  TempAndHumidity th = dht.getTempAndHumidity();
  if (!isnan(th.temperature) && !isnan(th.humidity)) {
    temperature = th.temperature;
    humidity = th.humidity;
    dhtOk = true;
  } else {
    dhtOk = false;
  }

  if (lightSensorReady) {
    float lux = lightMeter.readLightLevel();
    if (lux >= 0) lightLux = lux;
  }

  int rawWater = analogRead(PIN_WATER);
  waterPct = constrain(map(rawWater, 0, 4095, 0, 100), 0, 100);
  airRaw = analogRead(PIN_AIR);
  motionDetected = (digitalRead(PIN_PIR) == HIGH);
}

void runAutoLogic() {
  if (mode != Mode::AUTO) return;

  // Quạt thông gió (Nhiệt độ cao, Độ ẩm cao, hoặc Khí độc cao)
  if (dhtOk) {
    if (temperature >= FAN_ON_C || humidity >= HUM_VENT_ON || airRaw >= AIR_VENT_ON) {
      fanState = true;
    } else if (temperature <= FAN_OFF_C && humidity <= HUM_VENT_OFF && airRaw <= AIR_VENT_OFF) {
      fanState = false;
    }

    // Máy sưởi
    if (temperature <= HEATER_ON_C) heaterState = true;
    else if (temperature >= HEATER_OFF_C) heaterState = false;
  }

  // Bơm nước tự động
  if (waterPct >= WATER_HARD_STOP) {
    pumpState = false;
  } else if (waterPct <= WATER_REQUIRE_PCT && !pumpFault) {
    if (!pumpState) pumpStartMs = millis();
    pumpState = true;
  } else if (waterPct >= WATER_FULL_PCT) {
    pumpState = false;
  }

  // Bảo vệ bơm chạy quá thời gian
  if (pumpState && (millis() - pumpStartMs > PUMP_TIMEOUT_MS)) {
    pumpState = false;
    pumpFault = true;
  }

  // Đèn chiếu sáng ban ngày
  struct tm timeinfo;
  bool isDay = true;
  if (getLocalTime(&timeinfo, 10)) {
    isDay = (timeinfo.tm_hour >= DAY_START_H && timeinfo.tm_hour < DAY_END_H);
  }
  if (isDay) {
    if (lightLux <= LUX_ON) lightState = true;
    else if (lightLux >= LUX_OFF) lightState = false;
  } else {
    lightState = false;
  }
}

// =========================================================================================
// MQTT CALLBACK & TELEMETRY (TỐI ƯU BĂNG THÔNG THẤP + BẢO MẬT)
// =========================================================================================
void publishAck(const char* status, const char* msg) {
  if (!mqtt.connected()) return;
  StaticJsonDocument<256> doc;
  doc["device"] = MQTT_CLIENT_ID;
  doc["status"] = status;
  doc["msg"] = msg;
  doc["security_alarm"] = securityAlarm;
  char buf[256];
  size_t n = serializeJson(doc, buf);
  mqtt.publish("smartpoultry/ack", buf, n);
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    publishAck("error", "Invalid JSON");
    return;
  }

  // Kiểm tra token bảo mật chống can thiệp trái phép
  const char* token = doc["token"] | "";
  if (strcmp(token, DEVICE_AUTH_TOKEN) != 0) {
    securityAlarm = true;
    applyOutputs();
    publishAck("unauthorized", "Invalid device auth token! Tampering detected.");
    return;
  }

  securityAlarm = false;

  if (doc.containsKey("mode")) {
    String m = doc["mode"].as<String>();
    mode = (m == "MANUAL") ? Mode::MANUAL : Mode::AUTO;
  }

  if (mode == Mode::MANUAL) {
    if (doc.containsKey("fan")) fanState = doc["fan"];
    if (doc.containsKey("heater")) heaterState = doc["heater"];
    if (doc.containsKey("pump")) {
      pumpState = doc["pump"];
      if (pumpState) { pumpFault = false; pumpStartMs = millis(); }
    }
    if (doc.containsKey("light")) lightState = doc["light"];
    if (doc.containsKey("servo")) servoOpen = doc["servo"];
  } else {
    // Trong chế độ AUTO vẫn cho phép điều khiển Servo đóng/mở cửa hoặc máng ăn
    if (doc.containsKey("servo")) servoOpen = doc["servo"];
  }

  // Cập nhật ngưỡng từ xa nếu có
  if (doc.containsKey("fan_on_c")) FAN_ON_C = doc["fan_on_c"];
  if (doc.containsKey("heater_on_c")) HEATER_ON_C = doc["heater_on_c"];
  if (doc.containsKey("air_vent_on")) AIR_VENT_ON = doc["air_vent_on"];
  if (doc.containsKey("water_min_pct")) WATER_REQUIRE_PCT = doc["water_min_pct"];

  applyOutputs();
  publishAck("ok", "Command applied");
}

void publishTelemetry() {
  if (!mqtt.connected()) return;
  StaticJsonDocument<384> doc;
  doc["seq"] = ++seqCounter;
  doc["t"] = roundf(temperature * 10) / 10.0f;
  doc["h"] = roundf(humidity * 10) / 10.0f;
  doc["lux"] = roundf(lightLux * 10) / 10.0f;
  doc["w"] = waterPct;
  doc["air"] = airRaw;
  doc["pir"] = motionDetected ? 1 : 0;
  doc["mode"] = (mode == Mode::AUTO) ? "AUTO" : "MANUAL";
  doc["fan"] = fanState ? 1 : 0;
  doc["heat"] = heaterState ? 1 : 0;
  doc["pump"] = pumpState ? 1 : 0;
  doc["light"] = lightState ? 1 : 0;
  doc["servo"] = servoOpen ? 1 : 0;
  doc["alarm"] = (securityAlarm || pumpFault) ? 1 : 0;
  doc["rssi"] = WiFi.RSSI();

  char buf[384];
  size_t n = serializeJson(doc, buf);
  mqtt.publish("smartpoultry/telemetry", buf, n);
}

void connectWiFiAndMQTT() {
  if (apModeActive) return;

  if (WiFi.status() != WL_CONNECTED) {
    if (wifiSsid == "YOUR_WIFI_SSID" || wifiSsid.length() == 0) {
      startAPMode();
      return;
    }
    WiFi.mode(WIFI_STA);
    WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
    Serial.print("[WiFi] Connecting to ");
    Serial.println(wifiSsid);
    return;
  }

  if (!mqtt.connected()) {
    netClient.setCACert(ROOT_CA);
    mqtt.setServer(MQTT_BROKER, MQTT_PORT);
    mqtt.setCallback(mqttCallback);
    Serial.print("[MQTT] Connecting to HiveMQ Cloud...");
    if (mqtt.connect(MQTT_CLIENT_ID, MQTT_USER, MQTT_PASS)) {
      Serial.println("Connected!");
      mqtt.subscribe("smartpoultry/command");
      publishAck("online", "ESP32 connected");
    } else {
      Serial.print("Failed rc=");
      Serial.println(mqtt.state());
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_WIFI_RESET_BTN, INPUT_PULLUP);
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_FAN, OUTPUT);
  pinMode(PIN_PUMP, OUTPUT);
  pinMode(PIN_ALARM_LED, OUTPUT);
  pinMode(PIN_LIGHT_OUT, OUTPUT);
  pinMode(PIN_HEATER, OUTPUT);

  dht.setup(PIN_DHT, DHTesp::DHT22);
  servo.attach(PIN_SERVO);
  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);
  lightSensorReady = lightMeter.begin(BH1750::CONTINUOUS_HIGH_RES_MODE);

  applyOutputs();
  loadWiFiConfig();
  configTime(7 * 3600, 0, "pool.ntp.org", "time.nist.gov");
  connectWiFiAndMQTT();
}

void loop() {
  // Kiểm tra nút BOOT (GPIO 0) giữ 2 giây để vào AP Mode cấu hình lại WiFi
  if (digitalRead(PIN_WIFI_RESET_BTN) == LOW) {
    if (btnPressStartMs == 0) btnPressStartMs = millis();
    else if (!apModeActive && (millis() - btnPressStartMs > 2000)) {
      startAPMode();
    }
  } else {
    btnPressStartMs = 0;
  }

  if (apModeActive) {
    apServer.handleClient();
    return;
  }

  uint32_t now = millis();
  if (now - lastReconnectMs >= RECONNECT_MS) {
    lastReconnectMs = now;
    if (WiFi.status() != WL_CONNECTED || !mqtt.connected()) {
      connectWiFiAndMQTT();
    }
  }

  if (mqtt.connected()) {
    mqtt.loop();
  }

  if (now - lastSensorMs >= SENSOR_MS) {
    lastSensorMs = now;
    readSensors();
    runAutoLogic();
    applyOutputs();
  }

  if (now - lastTelemetryMs >= TELEMETRY_MS) {
    lastTelemetryMs = now;
    publishTelemetry();
  }
}
