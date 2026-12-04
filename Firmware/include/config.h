#pragma once

#include <Arduino.h>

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
constexpr uint8_t PIN_HX711_DT = 19;      // HX711 Data
constexpr uint8_t PIN_HX711_SCK = 23;     // HX711 Clock

// =========================================================================================
// CHU KỲ & HẰNG SỐ HỆ THỐNG
// =========================================================================================
constexpr uint32_t SENSOR_MS = 2500;
constexpr uint32_t TELEMETRY_MS = 1000;
constexpr uint32_t RECONNECT_MS = 5000;
constexpr uint32_t PUMP_TIMEOUT_MS = 120000;
constexpr int SERVO_CLOSED_DEG = 0;
constexpr int SERVO_OPEN_DEG = 90;

enum class Mode { AUTO, MANUAL };

struct Thresholds {
  float heaterOnC = 18.0f;
  float heaterOffC = 20.0f;
  float fanOnC = 30.0f;
  float fanOffC = 28.0f;
  float humVentOn = 80.0f;
  float humVentOff = 75.0f;
  int airVentOn = 3000;
  int airVentOff = 2600;
  float luxOn = 150.0f;
  float luxOff = 300.0f;
  int waterRequirePct = 20;
  int waterFullPct = 75;
  int waterHardStop = 90;
  int dayStartH = 6;
  int dayEndH = 18;
  float feedMinG = 300.0f;
  float feedFullG = 200.0f;
  int feedHour1 = 7;
  int feedHour2 = 12;
  int feedHour3 = 17;
  int feedDurationSec = 10;
};

struct SystemState {
  Mode mode = Mode::AUTO;
  bool fanState = false;
  bool heaterState = false;
  bool pumpState = false;
  bool lightState = false;
  bool servoOpen = false;
  bool securityAlarm = false;
  bool pumpFault = false;
  uint32_t pumpStartMs = 0;

  float temperature = 0.0f;
  float humidity = 0.0f;
  bool dhtOk = false;
  float lightLux = 0.0f;
  int waterPct = 0;
  int airRaw = 0;
  bool motionDetected = false;
  float feedWeightG = 0.0f;
  uint32_t seqCounter = 0;
};

extern Thresholds thresholds;
extern SystemState sysState;
