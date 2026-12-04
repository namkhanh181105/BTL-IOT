import React, { useState } from 'react';
import api from '../services/api';
import { ShieldCheck, Lock, User, Mail } from 'lucide-react';

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [otpSent, setOtpSent] = useState(false);
  const [form, setForm] = useState({ username: '', email: '', password: '', full_name: '', otp: '', new_password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (mode === 'register') {
        const res = await api.post('/auth/register', form);
        setSuccess(`Đăng ký thành công (${res.data.role}). Hãy đăng nhập!`);
        setMode('login');
      } else if (mode === 'forgot') {
        if (!otpSent) {
          const res = await api.post('/auth/forgot-password', { email: form.email });
          setSuccess(res.data.message);
          setOtpSent(true);
        } else {
          const res = await api.post('/auth/reset-password', {
            email: form.email,
            otp: form.otp,
            new_password: form.new_password,
          });
          setSuccess(res.data.message);
          setOtpSent(false);
          setMode('login');
        }
      } else {
        const res = await api.post('/auth/login', {
          username: form.username,
          password: form.password,
        });
        localStorage.setItem('sp_token', res.data.token);
        localStorage.setItem('sp_user', JSON.stringify(res.data.user));
        onLogin(res.data.user);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Có lỗi xảy ra');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-lg">
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-sky-100 flex items-center justify-center text-sky-600 mb-3">
            <ShieldCheck size={32} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Smart Poultry Farm</h1>
          <p className="text-sm text-slate-500 mt-1">
            {mode === 'register'
              ? 'Tạo tài khoản quản trị trang trại'
              : mode === 'forgot'
              ? 'Khôi phục mật khẩu qua Email OTP'
              : 'Đăng nhập hệ thống giám sát & điều khiển'}
          </p>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>}
        {success && <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">{success}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Họ và tên</label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Nguyễn Văn A"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Email</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-3 text-slate-500" />
                  <input
                    type="email"
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="email@gmail.com"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'forgot' ? (
            <>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Email đã đăng ký</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-3 text-slate-500" />
                  <input
                    type="email"
                    required
                    disabled={otpSent}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="email@gmail.com"
                  />
                </div>
              </div>
              {otpSent && (
                <>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Mã OTP (6 số)</label>
                    <input
                      type="text"
                      required
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                      value={form.otp}
                      onChange={(e) => setForm({ ...form, otp: e.target.value })}
                      placeholder="123456"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Mật khẩu mới</label>
                    <input
                      type="password"
                      required
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                      value={form.new_password}
                      onChange={(e) => setForm({ ...form, new_password: e.target.value })}
                      placeholder="••••••••"
                    />
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Tên đăng nhập</label>
                <div className="relative">
                  <User size={16} className="absolute left-3 top-3 text-slate-500" />
                  <input
                    type="text"
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="admin"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Mật khẩu</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-3 text-slate-500" />
                  <input
                    type="password"
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>
                {mode === 'register' && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Tối thiểu 10 ký tự, gồm chữ hoa, chữ thường, số, ký tự đặc biệt và không có dấu cách.
                  </p>
                )}
              </div>
            </>
          )}

          <button
            type="submit"
            className="w-full bg-sky-600 hover:bg-sky-500 text-white font-semibold py-2.5 rounded-lg transition"
          >
            {mode === 'register'
              ? 'Đăng ký'
              : mode === 'forgot'
              ? otpSent
                ? 'Đặt lại mật khẩu'
                : 'Gửi mã OTP'
              : 'Đăng nhập'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500 space-y-2">
          {mode === 'login' && (
            <div>
              <button
                onClick={() => {
                  setMode('forgot');
                  setOtpSent(false);
                  setError('');
                  setSuccess('');
                }}
                className="text-sky-600 hover:underline font-medium"
              >
                Quên mật khẩu?
              </button>
            </div>
          )}
          <div>
            {mode === 'register' ? 'Đã có tài khoản?' : mode === 'forgot' ? 'Nhớ lại mật khẩu?' : 'Chưa có tài khoản?'}{' '}
            <button
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setOtpSent(false);
                setError('');
                setSuccess('');
              }}
              className="text-sky-600 hover:underline font-medium"
            >
              {mode === 'login' ? 'Đăng ký' : 'Đăng nhập ngay'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
