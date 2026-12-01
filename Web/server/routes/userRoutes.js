const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, full_name, role, is_active, created_at FROM users ORDER BY id DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách người dùng' });
  }
});

router.post('/', async (req, res) => {
  const { username, email, password, full_name, role } = req.body;
  if (!username || !email || !password || !full_name) {
    return res.status(400).json({ message: 'Thiếu thông tin bắt buộc' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)',
      [username, email, hash, full_name, role || 'viewer']
    );
    await pool.query(
      'INSERT INTO activity_logs (user_id, username, action, details, ip_address) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, req.user.username, 'USER_CREATE', `Created user ${username} (${role || 'viewer'})`, req.ip]
    );
    res.status(201).json({ id: result.insertId, username, email, full_name, role: role || 'viewer' });
  } catch (err) {
    res.status(500).json({ message: 'Không thể tạo người dùng', error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  const { full_name, email, role, is_active, password } = req.body;
  try {
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await pool.query(
        'UPDATE users SET full_name = ?, email = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
        [full_name, email, role, is_active ? 1 : 0, hash, req.params.id]
      );
    } else {
      await pool.query(
        'UPDATE users SET full_name = ?, email = ?, role = ?, is_active = ? WHERE id = ?',
        [full_name, email, role, is_active ? 1 : 0, req.params.id]
      );
    }
    await pool.query(
      'INSERT INTO activity_logs (user_id, username, action, details, ip_address) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, req.user.username, 'USER_UPDATE', `Updated user ID ${req.params.id}`, req.ip]
    );
    res.json({ message: 'Cập nhật thành công' });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi cập nhật người dùng' });
  }
});

router.delete('/:id', async (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ message: 'Không thể tự xóa tài khoản đang đăng nhập' });
  }
  try {
    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    await pool.query(
      'INSERT INTO activity_logs (user_id, username, action, details, ip_address) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, req.user.username, 'USER_DELETE', `Deleted user ID ${req.params.id}`, req.ip]
    );
    res.json({ message: 'Đã xóa người dùng' });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi xóa người dùng' });
  }
});

module.exports = router;
