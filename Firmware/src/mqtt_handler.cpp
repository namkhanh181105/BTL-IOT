#include "mqtt_handler.h"
#include "config.h"
#include "sensors_actuators.h"
#include "root_ca.h"
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Preferences.h>

#if __has_include("secrets.h")
  #include "secrets.h"
#else
  #include "secrets.example.h"
#endif

static WiFiClientSecure netClient;
static PubSubClient mqtt(netClient);
static uint64_t lastCmdId = 0;

void publishAck(const char* status, const char* msg) {
  if (!mqtt.connected()) return;
  StaticJsonDocument<256> doc;
  doc["device"] = MQTT_CLIENT_ID;
  doc["status"] = status;
  doc["msg"] = msg;
  doc["security_alarm"] = sysState.securityAlarm;
  char buf[256];
  size_t n = serializeJson(doc, buf);
  mqtt.publish("smartpoultry/ack", buf, n);
}

static void mqttCallback(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    publishAck("error", "Invalid JSON");
    return;
  }

  const char* token = doc["token"] | "";
  if (strcmp(token, DEVICE_AUTH_TOKEN) != 0) {
    sysState.securityAlarm = true;
    applyOutputs();
    publishAck("unauthorized", "Invalid device auth token! Tampering detected.");
    return;
  }

  // Chống tấn công phát lại (Anti-replay) nếu bản tin có cmd_id
  if (doc.containsKey("cmd_id")) {
    uint64_t cmdId = doc["cmd_id"].as<uint64_t>();
    if (cmdId <= lastCmdId) {
      sysState.securityAlarm = true;
      applyOutputs();
      publishAck("unauthorized", "Replay attack detected (stale cmd_id)!");
      return;
    }
    lastCmdId = cmdId;
  }

  sysState.securityAlarm = false;

  if (doc.containsKey("mode")) {
    String m = doc["mode"].as<String>();
    sysState.mode = (m == "MANUAL") ? Mode::MANUAL : Mode::AUTO;
  }

  if (sysState.mode == Mode::MANUAL) {
    if (doc.containsKey("fan")) sysState.fanState = doc["fan"];
    if (doc.containsKey("heater")) sysState.heaterState = doc["heater"];
    if (doc.containsKey("pump")) {
      sysState.pumpState = doc["pump"];
      if (sysState.pumpState) {
        sysState.pumpFault = false;
        sysState.pumpStartMs = millis();
      }
    }
    if (doc.containsKey("light")) sysState.lightState = doc["light"];
    if (doc.containsKey("servo")) sysState.servoOpen = doc["servo"];
  } else {
    if (doc.containsKey("servo")) sysState.servoOpen = doc["servo"];
  }

  if (doc.containsKey("fan_on_c")) thresholds.fanOnC = doc["fan_on_c"];
  if (doc.containsKey("heater_on_c")) thresholds.heaterOnC = doc["heater_on_c"];
  if (doc.containsKey("air_vent_on")) thresholds.airVentOn = doc["air_vent_on"];
  if (doc.containsKey("water_min_pct")) thresholds.waterRequirePct = doc["water_min_pct"];
  if (doc.containsKey("feed_h1")) thresholds.feedHour1 = doc["feed_h1"];
  if (doc.containsKey("feed_h2")) thresholds.feedHour2 = doc["feed_h2"];
  if (doc.containsKey("feed_h3")) thresholds.feedHour3 = doc["feed_h3"];
  if (doc.containsKey("feed_dur")) thresholds.feedDurationSec = doc["feed_dur"];

  if (doc.containsKey("feed_h1") || doc.containsKey("feed_h2") || doc.containsKey("feed_h3") || doc.containsKey("feed_dur")) {
    Preferences p;
    p.begin("poultry", false);
    p.putInt("fh1", thresholds.feedHour1);
    p.putInt("fh2", thresholds.feedHour2);
    p.putInt("fh3", thresholds.feedHour3);
    p.putInt("fdur", thresholds.feedDurationSec);
    p.end();
  }

  applyOutputs();
  publishAck("ok", "Command applied");
  publishTelemetry();
}

void initMQTT() {
  Preferences p;
  p.begin("poultry", true);
  thresholds.feedHour1 = p.getInt("fh1", thresholds.feedHour1);
  thresholds.feedHour2 = p.getInt("fh2", thresholds.feedHour2);
  thresholds.feedHour3 = p.getInt("fh3", thresholds.feedHour3);
  thresholds.feedDurationSec = p.getInt("fdur", thresholds.feedDurationSec);
  p.end();

  netClient.setInsecure();
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setCallback(mqttCallback);
}

void connectMQTT() {
  if (WiFi.status() != WL_CONNECTED || mqtt.connected()) return;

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

void handleMQTTLoop() {
  if (mqtt.connected()) {
    mqtt.loop();
  }
}

bool isMQTTConnected() {
  return mqtt.connected();
}

void publishTelemetry() {
  if (!mqtt.connected()) return;
  StaticJsonDocument<384> doc;
  doc["seq"] = ++sysState.seqCounter;
  doc["t"] = roundf(sysState.temperature * 10) / 10.0f;
  doc["h"] = roundf(sysState.humidity * 10) / 10.0f;
  doc["lux"] = roundf(sysState.lightLux * 10) / 10.0f;
  doc["w"] = sysState.waterPct;
  doc["air"] = sysState.airRaw;
  doc["pir"] = sysState.motionDetected ? 1 : 0;
  doc["feed"] = roundf(sysState.feedWeightG * 10) / 10.0f;
  doc["fh1"] = thresholds.feedHour1;
  doc["fh2"] = thresholds.feedHour2;
  doc["fh3"] = thresholds.feedHour3;
  doc["fdur"] = thresholds.feedDurationSec;
  doc["mode"] = (sysState.mode == Mode::AUTO) ? "AUTO" : "MANUAL";
  doc["fan"] = sysState.fanState ? 1 : 0;
  doc["heat"] = sysState.heaterState ? 1 : 0;
  doc["pump"] = sysState.pumpState ? 1 : 0;
  doc["light"] = sysState.lightState ? 1 : 0;
  doc["servo"] = sysState.servoOpen ? 1 : 0;
  doc["alarm"] = (sysState.securityAlarm || sysState.pumpFault) ? 1 : 0;
  doc["rssi"] = WiFi.RSSI();

  char buf[384];
  size_t n = serializeJson(doc, buf);
  mqtt.publish("smartpoultry/telemetry", buf, n);
}
