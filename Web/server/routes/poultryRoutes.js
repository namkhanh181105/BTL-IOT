const express = require('express');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { publishCommand, getLatestTelemetry } = require('../services/mqttService');

const router = express.Router();
router.use(authenticate);

// Lấy dữ liệu cảm biến gần nhất & lịch sử
router.get('/telemetry', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 500);
  try {
    const [rows] = await pool.query(
      'SELECT * FROM sensor_logs ORDER BY id DESC LIMIT ?',
      [limit]
    );
    res.json({
      latest: getLatestTelemetry() || rows[0] || null,
      history: rows.reverse(),
    });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi truy xuất dữ liệu cảm biến' });
  }
});

// Gửi lệnh điều khiển thiết bị (chỉ admin & operator)
router.post('/command', authorize('admin', 'operator'), async (req, res) => {
  const cmd = req.body;
  const ok = publishCommand(cmd);
  await pool.query(
    'INSERT INTO activity_logs (user_id, username, action, details, ip_address) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, req.user.username, 'DEVICE_COMMAND', JSON.stringify(cmd), req.ip]
  );
  if (!ok) {
    return res.status(503).json({ message: 'MQTT chưa kết nối tới HiveMQ Cloud' });
  }
  res.json({ message: 'Đã gửi lệnh điều khiển', command: cmd });
});

// Lấy ngưỡng cảnh báo
router.get('/thresholds', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM thresholds WHERE id = 1');
    res.json(rows[0] || {});
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy ngưỡng cảnh báo' });
  }
});

// Cập nhật ngưỡng cảnh báo & đồng bộ xuống ESP32
router.put('/thresholds', authorize('admin', 'operator'), async (req, res) => {
  const { temp_high, temp_low, hum_high, air_high, water_low, fan_on_c, heater_on_c } = req.body;
  try {
    await pool.query(
      `UPDATE thresholds SET temp_high=?, temp_low=?, hum_high=?, air_high=?, water_low=?, fan_on_c=?, heater_on_c=? WHERE id = 1`,
      [temp_high, temp_low, hum_high, air_high, water_low, fan_on_c, heater_on_c]
    );
    publishCommand({
      fan_on_c: Number(fan_on_c),
      heater_on_c: Number(heater_on_c),
      air_vent_on: Number(air_high),
      water_min_pct: Number(water_low),
    });
    await pool.query(
      'INSERT INTO activity_logs (user_id, username, action, details, ip_address) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, req.user.username, 'THRESHOLD_UPDATE', JSON.stringify(req.body), req.ip]
    );
    res.json({ message: 'Đã cập nhật ngưỡng cảnh báo' });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi cập nhật ngưỡng' });
  }
});

// Lấy danh sách cảnh báo
router.get('/alerts', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM alerts ORDER BY id DESC LIMIT 100');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách cảnh báo' });
  }
});

router.put('/alerts/:id/ack', authorize('admin', 'operator'), async (req, res) => {
  try {
    await pool.query('UPDATE alerts SET acknowledged = 1 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Đã xác nhận cảnh báo' });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi xác nhận cảnh báo' });
  }
});

// Lấy lịch sử hoạt động (Audit log)
router.get('/activity-logs', authorize('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 100');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy nhật ký hoạt động' });
  }
});

module.exports = router;
