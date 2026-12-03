#include "sensors_actuators.h"
#include "config.h"
#include <DHTesp.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <BH1750.h>
#include <HX711.h>
#include <time.h>

static DHTesp dht;
static Servo servo;
static BH1750 lightMeter;
static HX711 scale;
static bool lightSensorReady = false;
static bool scaleReady = false;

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

  scale.begin(PIN_HX711_DT, PIN_HX711_SCK);
  scale.set_scale(420.0f); // Hệ số hiệu chuẩn mặc định (có thể chỉnh theo loadcell thực tế)
  if (scale.wait_ready_timeout(500)) {
    scale.tare();
    scaleReady = true;
  }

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

  if (scaleReady && scale.is_ready()) {
    float w = scale.get_units(3);
    sysState.feedWeightG = (w > 0.0f) ? w : 0.0f;
  }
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

  // Tự động đóng/mở phễu thức ăn (Servo) theo lịch giờ hoặc cân HX711
  bool scheduledFeed = false;
  if (getLocalTime(&timeinfo, 10)) {
    if ((timeinfo.tm_hour == thresholds.feedHour1 ||
         timeinfo.tm_hour == thresholds.feedHour2 ||
         timeinfo.tm_hour == thresholds.feedHour3) &&
        timeinfo.tm_min == 0 &&
        timeinfo.tm_sec < thresholds.feedDurationSec) {
      scheduledFeed = true;
    }
  }

  if (scheduledFeed) {
    sysState.servoOpen = true;
  } else if (scaleReady) {
    if (sysState.feedWeightG >= thresholds.feedMinG) {
      sysState.servoOpen = true;
    } else {
      sysState.servoOpen = false;
    }
  }
}
