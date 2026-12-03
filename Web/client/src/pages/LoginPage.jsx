import React, { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { ShieldCheck, Lock, User, Mail } from 'lucide-react';

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [otpSent, setOtpSent] = useState(false);
  const [form, setForm] = useState({ username: '', email: '', password: '', full_name: '', otp: '', new_password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const googleBtnRef = useRef(null);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (mode !== 'login' || !clientId || !window.google || !googleBtnRef.current) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async (response) => {
        try {
          const res = await api.post('/auth/google', { credential: response.credential });
          localStorage.setItem('sp_token', res.data.token);
          localStorage.setItem('sp_user', JSON.stringify(res.data.user));
          onLogin(res.data.user);
        } catch (err) {
          setError(err.response?.data?.message || 'Đăng nhập Google thất bại');
        }
      },
    });
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: '100%',
      text: 'signin_with',
    });
  }, [mode, onLogin]);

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

          {mode === 'login' && (
            <div className="pt-2">
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink mx-3 text-xs text-slate-400">Hoặc</span>
                <div className="flex-grow border-t border-slate-200"></div>
              </div>
              {import.meta.env.VITE_GOOGLE_CLIENT_ID ? (
                <div ref={googleBtnRef} className="flex justify-center" />
              ) : (
                <button
                  type="button"
                  onClick={() => setError('Chưa cấu hình VITE_GOOGLE_CLIENT_ID trong Web/client/.env')}
                  className="w-full flex items-center justify-center gap-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-medium py-2.5 rounded-lg transition text-sm"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  Đăng nhập bằng Google
                </button>
              )}
            </div>
          )}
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
