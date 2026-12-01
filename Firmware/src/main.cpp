#include <Arduino.h>
#include <time.h>
#include "config.h"
#include "wifi_manager.h"
#include "sensors_actuators.h"
#include "mqtt_handler.h"

Thresholds thresholds;
SystemState sysState;

static uint32_t lastSensorMs = 0;
static uint32_t lastTelemetryMs = 0;
static uint32_t lastReconnectMs = 0;

void setup() {
  Serial.begin(115200);
  initSensorsAndActuators();
  initWiFiManager();
  configTime(7 * 3600, 0, "pool.ntp.org", "time.nist.gov");
  initMQTT();
  connectMQTT();
}

void loop() {
  handleWiFiManagerLoop();
  if (isAPModeActive()) return;

  uint32_t now = millis();
  if (now - lastReconnectMs >= RECONNECT_MS) {
    lastReconnectMs = now;
    if (!isWiFiConnected()) {
      connectWiFiSTA();
    } else if (!isMQTTConnected()) {
      connectMQTT();
    }
  }

  handleMQTTLoop();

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
