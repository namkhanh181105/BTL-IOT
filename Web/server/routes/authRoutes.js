const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sendAlertEmail } = require('../services/mailService');
const { sendTelegramAlert } = require('../services/telegramService');

const router = express.Router();
const resetOtpStore = new Map(); // email -> { otp, expiresAt }
const failedLoginMap = new Map(); // ip -> count
const blockedIps = new Set();

function validatePassword(pw) {
  if (!pw || pw.length < 10) return 'Mật khẩu phải có tối thiểu 10 ký tự';
  if (/\s/.test(pw)) return 'Mật khẩu không được chứa dấu cách';
  if (!/[A-Z]/.test(pw)) return 'Mật khẩu phải có ít nhất 1 chữ in hoa';
  if (!/[a-z]/.test(pw)) return 'Mật khẩu phải có ít nhất 1 chữ in thường';
  if (!/[0-9]/.test(pw)) return 'Mật khẩu phải có ít nhất 1 chữ số';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Mật khẩu phải có ít nhất 1 ký tự đặc biệt';
  return null;
}

async function logActivity(userId, username, action, details, ip) {
  try {
    await pool.query(
      'INSERT INTO activity_logs (user_id, username, action, details, ip_address) VALUES (?, ?, ?, ?, ?)',
      [userId, username, action, details, ip]
    );
  } catch (err) {
    console.error('[ActivityLog] Error:', err.message);
  }
}

router.post('/register', async (req, res) => {
  const { username, email, password, full_name } = req.body;
  if (!username || !email || !password || !full_name) {
    return res.status(400).json({ message: 'Vui lòng điền đầy đủ thông tin' });
  }
  const pwErr = validatePassword(password);
  if (pwErr) return res.status(400).json({ message: pwErr });
  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Tên đăng nhập hoặc email đã tồn tại' });
    }
    const hash = await bcrypt.hash(password, 10);
    // First registered user becomes admin, subsequent default to viewer
    const [countRows] = await pool.query('SELECT COUNT(*) as total FROM users');
    const role = countRows[0].total === 0 ? 'admin' : 'viewer';

    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)',
      [username, email, hash, full_name, role]
    );
    await logActivity(result.insertId, username, 'REGISTER', `Registered with role ${role}`, req.ip);
    res.status(201).json({ message: 'Đăng ký thành công', role });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi server', error: err.message });
  }
});

router.post('/login', async (req, res) => {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  if (blockedIps.has(ip)) {
    return res.status(403).json({ message: 'Thiết bị của bạn đã bị chặn do nhập sai mật khẩu quá 5 lần!' });
  }
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Thiếu tên đăng nhập hoặc mật khẩu' });
  }
  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Sai tên đăng nhập hoặc mật khẩu' });
    }
    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ message: 'Tài khoản đã bị khóa' });
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      const fails = (failedLoginMap.get(ip) || 0) + 1;
      failedLoginMap.set(ip, fails);
      await logActivity(user.id, user.username, 'LOGIN_FAILED', `Wrong password (${fails}/5)`, ip);

      if (fails >= 5) {
        blockedIps.add(ip);
        const alertMsg = `Cảnh báo bảo mật: Phát hiện nhập sai mật khẩu 5 lần liên tiếp cho tài khoản "${username}" từ IP ${ip}. Thiết bị đã bị chặn!`;
        const [aRes] = await pool.query(
          'INSERT INTO alerts (alert_type, severity, message, email_sent) VALUES (?, ?, ?, ?)',
          ['LOGIN_BRUTE_FORCE', 'critical', alertMsg, 1]
        );
        const io = req.app.get('io');
        if (io) {
          io.emit('alert', {
            id: aRes.insertId,
            alert_type: 'LOGIN_BRUTE_FORCE',
            severity: 'critical',
            message: alertMsg,
            created_at: new Date(),
          });
        }
        await sendTelegramAlert(alertMsg);
        return res.status(403).json({ message: 'Bạn đã nhập sai quá 5 lần! Thiết bị đã bị chặn và cảnh báo đã được gửi.' });
      }

      return res.status(401).json({ message: `Sai tên đăng nhập hoặc mật khẩu (còn ${5 - fails} lần thử)` });
    }

    failedLoginMap.delete(ip);

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, full_name: user.full_name },
      process.env.JWT_SECRET || 'dev_secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    await logActivity(user.id, user.username, 'LOGIN_SUCCESS', 'User logged in', req.ip);
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi server', error: err.message });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, full_name, role, is_active, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi server' });
  }
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: 'Vui lòng nhập email' });
  try {
    const [rows] = await pool.query('SELECT id, username FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Email không tồn tại trong hệ thống' });
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    resetOtpStore.set(email, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });
    await sendAlertEmail(
      'Mã OTP đặt lại mật khẩu',
      `Xin chào ${rows[0].username},\nMã OTP đặt lại mật khẩu của bạn là: ${otp} (hiệu lực 10 phút).`
    );
    res.json({ message: 'Đã gửi mã OTP tới email của bạn' });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi gửi OTP', error: err.message });
  }
});

router.post('/reset-password', async (req, res) => {
  const { email, otp, new_password } = req.body;
  if (!email || !otp || !new_password) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ email, OTP và mật khẩu mới' });
  }
  const pwErr = validatePassword(new_password);
  if (pwErr) return res.status(400).json({ message: pwErr });
  const record = resetOtpStore.get(email);
  if (!record || record.otp !== String(otp).trim() || Date.now() > record.expiresAt) {
    return res.status(400).json({ message: 'Mã OTP không hợp lệ hoặc đã hết hạn' });
  }
  try {
    const hash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE email = ?', [hash, email]);
    resetOtpStore.delete(email);
    await logActivity(null, email, 'PASSWORD_RESET', 'User reset password via OTP', req.ip);
    res.json({ message: 'Đặt lại mật khẩu thành công! Hãy đăng nhập lại.' });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi đặt lại mật khẩu', error: err.message });
  }
});

router.post('/google', async (req, res) => {
  const { credential } = req.body;
  if (!credential) {
    return res.status(400).json({ message: 'Thiếu Google credential token' });
  }
  try {
    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    const payload = await verifyRes.json();
    if (!verifyRes.ok || !payload.email) {
      return res.status(401).json({ message: 'Google token không hợp lệ' });
    }
    if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      return res.status(401).json({ message: 'Google Client ID không khớp' });
    }

    const email = payload.email;
    const fullName = payload.name || email.split('@')[0];

    let [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    let user;
    if (rows.length === 0) {
      const baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '') + '_' + Math.floor(100 + Math.random() * 900);
      const randomHash = await bcrypt.hash(Math.random().toString(36), 10);
      const [countRows] = await pool.query('SELECT COUNT(*) as total FROM users');
      const role = countRows[0].total === 0 ? 'admin' : 'viewer';
      const [result] = await pool.query(
        'INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)',
        [baseUsername, email, randomHash, fullName, role]
      );
      user = { id: result.insertId, username: baseUsername, email, full_name: fullName, role, is_active: 1 };
    } else {
      user = rows[0];
      if (!user.is_active) {
        return res.status(403).json({ message: 'Tài khoản đã bị khóa' });
      }
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, full_name: user.full_name },
      process.env.JWT_SECRET || 'dev_secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
    await logActivity(user.id, user.username, 'GOOGLE_LOGIN', 'User logged in with Google', req.ip);
    res.json({
      token,
      user: { id: user.id, username: user.username, email: user.email, full_name: user.full_name, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi đăng nhập Google', error: err.message });
  }
});

module.exports = router;
