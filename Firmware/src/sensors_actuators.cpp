#include "sensors_actuators.h"
#include "config.h"
#include <DHTesp.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <BH1750.h>
#include <time.h>

static DHTesp dht;
static Servo servo;
static BH1750 lightMeter;
static bool lightSensorReady = false;

void initSensorsAndActuators() {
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
}

void applyOutputs() {
  digitalWrite(PIN_FAN, sysState.fanState ? HIGH : LOW);
  digitalWrite(PIN_HEATER, sysState.heaterState ? HIGH : LOW);
  digitalWrite(PIN_PUMP, (sysState.pumpState && !sysState.pumpFault) ? HIGH : LOW);
  digitalWrite(PIN_LIGHT_OUT, sysState.lightState ? HIGH : LOW);
  digitalWrite(PIN_ALARM_LED, (sysState.securityAlarm || sysState.pumpFault) ? HIGH : LOW);
  servo.write(sysState.servoOpen ? SERVO_OPEN_DEG : SERVO_CLOSED_DEG);
}

void readSensors() {
  TempAndHumidity th = dht.getTempAndHumidity();
  if (!isnan(th.temperature) && !isnan(th.humidity)) {
    sysState.temperature = th.temperature;
    sysState.humidity = th.humidity;
    sysState.dhtOk = true;
  } else {
    sysState.dhtOk = false;
  }

  if (lightSensorReady) {
    float lux = lightMeter.readLightLevel();
    if (lux >= 0) sysState.lightLux = lux;
  }

  int rawWater = analogRead(PIN_WATER);
  sysState.waterPct = constrain(map(rawWater, 0, 4095, 0, 100), 0, 100);
  sysState.airRaw = analogRead(PIN_AIR);
  sysState.motionDetected = (digitalRead(PIN_PIR) == HIGH);
}

void runAutoLogic() {
  if (sysState.mode != Mode::AUTO) return;

  if (sysState.dhtOk) {
    if (sysState.temperature >= thresholds.fanOnC ||
        sysState.humidity >= thresholds.humVentOn ||
        sysState.airRaw >= thresholds.airVentOn) {
      sysState.fanState = true;
    } else if (sysState.temperature <= thresholds.fanOffC &&
               sysState.humidity <= thresholds.humVentOff &&
               sysState.airRaw <= thresholds.airVentOff) {
      sysState.fanState = false;
    }

    if (sysState.temperature <= thresholds.heaterOnC) sysState.heaterState = true;
    else if (sysState.temperature >= thresholds.heaterOffC) sysState.heaterState = false;
  }

  if (sysState.waterPct >= thresholds.waterHardStop) {
    sysState.pumpState = false;
  } else if (sysState.waterPct <= thresholds.waterRequirePct && !sysState.pumpFault) {
    if (!sysState.pumpState) sysState.pumpStartMs = millis();
    sysState.pumpState = true;
  } else if (sysState.waterPct >= thresholds.waterFullPct) {
    sysState.pumpState = false;
  }

  if (sysState.pumpState && (millis() - sysState.pumpStartMs > PUMP_TIMEOUT_MS)) {
    sysState.pumpState = false;
    sysState.pumpFault = true;
  }

  struct tm timeinfo;
  bool isDay = true;
  if (getLocalTime(&timeinfo, 10)) {
    isDay = (timeinfo.tm_hour >= thresholds.dayStartH && timeinfo.tm_hour < thresholds.dayEndH);
  }
  if (isDay) {
    if (sysState.lightLux <= thresholds.luxOn) sysState.lightState = true;
    else if (sysState.lightLux >= thresholds.luxOff) sysState.lightState = false;
  } else {
    sysState.lightState = false;
  }
}
