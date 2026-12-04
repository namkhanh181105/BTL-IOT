const mqtt = require('mqtt');
const pool = require('../config/db');
const { sendTelegramAlert } = require('./telegramService');

let mqttClient = null;
let latestTelemetry = null;
let lastAlertTime = {};
let prevServoState = 0;

const ALERT_COOLDOWN_MS = 60000; // Tránh spam email liên tục (1 phút/loại cảnh báo)

async function createAlert(io, alertType, severity, message) {
  const now = Date.now();
  if (lastAlertTime[alertType] && now - lastAlertTime[alertType] < ALERT_COOLDOWN_MS) {
    return;
  }
  lastAlertTime[alertType] = now;

  if (severity === 'critical' || severity === 'warning' || alertType === 'FEEDING_ACTIVE') {
    await sendTelegramAlert(`${alertType}: ${message}`);
  }

  try {
    const [res] = await pool.query(
      'INSERT INTO alerts (alert_type, severity, message, email_sent) VALUES (?, ?, ?, ?)',
      [alertType, severity, message, 0]
    );
    io.emit('alert', {
      id: res.insertId,
      alert_type: alertType,
      severity,
      message,
      email_sent: false,
      created_at: new Date(),
    });
  } catch (err) {
    console.error('[DB] Failed to insert alert:', err.message);
  }
}

function initMQTT(io) {
  const mqttUrl = process.env.MQTT_URL;
  if (!mqttUrl) {
    console.warn('[MQTT] MQTT_URL not configured in .env');
    return;
  }

  mqttClient = mqtt.connect(mqttUrl, {
    username: process.env.MQTT_USER,
    password: process.env.MQTT_PASS,
    reconnectPeriod: 5000,
    rejectUnauthorized: true,
  });

  mqttClient.on('connect', () => {
    console.log('[MQTT] Connected to HiveMQ Cloud');
    mqttClient.subscribe(['smartpoultry/telemetry', 'smartpoultry/ack'], (err) => {
      if (err) console.error('[MQTT] Subscribe error:', err.message);
    });
  });

  mqttClient.on('message', async (topic, payload) => {
    try {
      const data = JSON.parse(payload.toString());

      if (topic === 'smartpoultry/ack') {
        io.emit('device_ack', data);
        if (data.status === 'unauthorized' || data.security_alarm) {
          await createAlert(
            io,
            'SECURITY_TAMPER',
            'critical',
            `Phát hiện can thiệp trái phép vào thiết bị chấp hành: ${data.msg || 'Invalid token'}`
          );
        }
        return;
      }

      if (topic === 'smartpoultry/telemetry') {
        latestTelemetry = { ...data, received_at: new Date().toISOString() };
        io.emit('telemetry', latestTelemetry);

        await pool.query(
          `INSERT INTO sensor_logs 
           (temperature, humidity, light_lux, water_pct, air_raw, motion, mode, fan_state, heater_state, pump_state, light_state, servo_open, alarm_active, rssi)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            data.t ?? null,
            data.h ?? null,
            data.lux ?? null,
            data.w ?? null,
            data.air ?? null,
            data.pir ?? 0,
            data.mode || 'AUTO',
            data.fan ?? 0,
            data.heat ?? 0,
            data.pump ?? 0,
            data.light ?? 0,
            data.servo ?? 0,
            data.alarm ?? 0,
            data.rssi ?? 0,
          ]
        );

        const [rows] = await pool.query('SELECT * FROM thresholds WHERE id = 1');
        if (rows.length > 0) {
          const th = rows[0];
          if (data.t >= th.temp_high) {
            await createAlert(io, 'HIGH_TEMP', 'critical', `Nhiệt độ chuồng cao nguy hiểm: ${data.t}°C (Ngưỡng: ${th.temp_high}°C)`);
          } else if (data.t <= th.temp_low) {
            await createAlert(io, 'LOW_TEMP', 'critical', `Nhiệt độ chuồng quá thấp: ${data.t}°C (Ngưỡng: ${th.temp_low}°C)`);
          }
          if (data.h >= th.hum_high) {
            await createAlert(io, 'HIGH_HUMIDITY', 'warning', `Độ ẩm chuồng quá cao: ${data.h}% (Ngưỡng: ${th.hum_high}%)`);
          }
          if (data.air >= th.air_high) {
            await createAlert(io, 'TOXIC_GAS', 'critical', `Nồng độ khí độc chuồng nuôi cao: ${data.air} (Ngưỡng: ${th.air_high})`);
          }
          if (data.w <= th.water_low) {
            await createAlert(io, 'LOW_WATER', 'warning', `Mực nước máng uống thấp: ${data.w}% (Ngưỡng: ${th.water_low}%)`);
          }
          if (data.pir === 1) {
            await createAlert(io, 'MOTION_DETECTED', 'warning', 'Phát hiện chuyển động (PIR) bên ngoài chuồng gà!');
          }
          if (data.servo === 1 && prevServoState === 0) {
            if ((data.feed ?? 0) <= 0) {
              await createAlert(io, 'FEEDER_EMPTY', 'warning', 'Phễu đang hết thức ăn!');
            } else {
              await createAlert(io, 'FEEDING_ACTIVE', 'info', 'Hệ thống đang mở phễu cho gà ăn!');
            }
          }
          prevServoState = data.servo ? 1 : 0;
        }
      }
    } catch (err) {
      console.error('[MQTT] Message parse/process error:', err.message);
    }
  });

  mqttClient.on('error', (err) => {
    console.error('[MQTT] Error:', err.message);
  });
}

function publishCommand(commandObj) {
  if (!mqttClient || !mqttClient.connected) {
    return false;
  }
  const payload = JSON.stringify({
    ...commandObj,
    cmd_id: Date.now(),
    token: process.env.DEVICE_AUTH_TOKEN || 'sp_device_secret_2026',
  });
  mqttClient.publish('smartpoultry/command', payload, { qos: 1 });
  return true;
}

function getLatestTelemetry() {
  return latestTelemetry;
}

module.exports = { initMQTT, publishCommand, getLatestTelemetry };
