import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { API_BASE_URL } from './services/api';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AlertsPage from './pages/AlertsPage';
import UsersPage from './pages/UsersPage';
import { LayoutDashboard, Bell, Users, LogOut, Wifi, AlertTriangle, X, Menu } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('sp_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [rssi, setRssi] = useState(0);
  const [alerts, setAlerts] = useState([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!user) return;
    api.get('/poultry/alerts').then((res) => setAlerts((res.data || []).slice(0, 10))).catch(() => {});

    let prevTelemetry = null;
    const socket = io(API_BASE_URL);
    socket.on('telemetry', (data) => {
      if (data.rssi !== undefined) setRssi(data.rssi);
      if (prevTelemetry) {
        const changes = [];
        if (prevTelemetry.mode !== data.mode) changes.push(`Chế độ: ${data.mode === 'AUTO' ? 'TỰ ĐỘNG' : 'THỦ CÔNG'}`);
        if (prevTelemetry.fan !== data.fan) changes.push(`Quạt: ${data.fan ? 'BẬT' : 'TẮT'}`);
        if (prevTelemetry.heat !== data.heat) changes.push(`Sưởi: ${data.heat ? 'BẬT' : 'TẮT'}`);
        if (prevTelemetry.pump !== data.pump) changes.push(`Bơm: ${data.pump ? 'BẬT' : 'TẮT'}`);
        if (prevTelemetry.light !== data.light) changes.push(`Đèn: ${data.light ? 'BẬT' : 'TẮT'}`);
        if (prevTelemetry.servo !== data.servo) changes.push(`Phễu thức ăn: ${data.servo ? 'MỞ' : 'ĐÓNG'}`);
        if (changes.length > 0) {
          const ev = {
            id: Date.now(),
            alert_type: 'STATE_CHANGE',
            message: changes.join(' | '),
            acknowledged: false,
            created_at: new Date().toISOString(),
          };
          setAlerts((prev) => [ev, ...prev.slice(0, 9)]);
          setToast(ev);
          setTimeout(() => setToast(null), 4000);
        }
      }
      prevTelemetry = data;
    });
    socket.on('alert', (newAlert) => {
      setAlerts((prev) => [newAlert, ...prev.slice(0, 9)]);
      setToast(newAlert);
      setTimeout(() => setToast(null), 5000);
    });

    return () => socket.disconnect();
  }, [user]);

  const handleLogout = () => {
    localStorage.removeItem('sp_token');
    localStorage.removeItem('sp_user');
    setUser(null);
  };

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  const unreadCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <HashRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        {/* Toast Popup */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-white border-l-4 border-red-500 rounded-xl shadow-xl p-4 flex items-start gap-3">
            <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={18} />
            <div className="flex-1 text-xs">
              <div className="font-bold text-slate-900">{toast.alert_type}</div>
              <p className="text-slate-600 mt-0.5">{toast.message}</p>
            </div>
            <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-600">
              <X size={14} />
            </button>
          </div>
        )}

        <header className="bg-white border-b border-slate-200 px-4 md:px-6 py-3 shadow-sm sticky top-0 z-40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 md:gap-6">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                aria-label="Menu"
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <span className="font-bold text-base md:text-lg text-sky-600">Smart Poultry</span>
              <nav className="hidden md:flex items-center gap-4 text-sm">
                <Link to="/" className="flex items-center gap-1.5 text-slate-600 hover:text-sky-600 font-medium">
                  <LayoutDashboard size={16} /> Dashboard
                </Link>
                <Link to="/alerts" className="flex items-center gap-1.5 text-slate-600 hover:text-sky-600 font-medium">
                  <Bell size={16} /> Cảnh báo & Ngưỡng
                </Link>
                {user.role === 'admin' && (
                  <Link to="/users" className="flex items-center gap-1.5 text-slate-600 hover:text-sky-600 font-medium">
                    <Users size={16} /> Tài khoản & Nhật ký
                  </Link>
                )}
              </nav>
            </div>

            <div className="flex items-center gap-2 md:gap-4 text-sm">
              {/* WiFi Signal */}
              <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                <Wifi size={14} />
                <span>{rssi ? `${rssi} dBm` : 'Online'}</span>
              </div>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => setBellOpen(!bellOpen)}
                  className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600"
                  title="Thông báo sự kiện"
                >
                  <Bell size={18} />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-3">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                      <span className="font-semibold text-xs text-slate-900">Thông báo sự kiện</span>
                      <Link to="/alerts" onClick={() => setBellOpen(false)} className="text-xs text-sky-600 hover:underline">
                        Xem tất cả
                      </Link>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {alerts.length === 0 && <p className="text-xs text-slate-400 text-center py-3">Không có sự kiện mới</p>}
                      {alerts.map((a, idx) => (
                        <div key={a.id || idx} className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                          <div className="font-semibold text-red-600">{a.alert_type}</div>
                          <p className="text-slate-600 mt-0.5">{a.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <span className="text-slate-600 hidden md:inline">
                {user.full_name} (<span className="text-sky-600 font-semibold uppercase">{user.role}</span>)
              </span>
              <button onClick={handleLogout} className="hidden sm:flex items-center gap-1 text-red-600 hover:text-red-500 font-medium">
                <LogOut size={16} /> <span className="hidden md:inline">Đăng xuất</span>
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen && (
            <nav className="md:hidden mt-3 pt-3 border-t border-slate-100 flex flex-col gap-2 text-sm">
              <Link to="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-700 hover:bg-slate-50 font-medium">
                <LayoutDashboard size={16} /> Dashboard
              </Link>
              <Link to="/alerts" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-700 hover:bg-slate-50 font-medium">
                <Bell size={16} /> Cảnh báo & Ngưỡng
              </Link>
              {user.role === 'admin' && (
                <Link to="/users" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-700 hover:bg-slate-50 font-medium">
                  <Users size={16} /> Tài khoản & Nhật ký
                </Link>
              )}
              <div className="flex items-center justify-between px-2 pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {user.full_name} (<strong className="text-sky-600 uppercase">{user.role}</strong>)
                </span>
                <button onClick={handleLogout} className="flex items-center gap-1 text-red-600 text-xs font-semibold">
                  <LogOut size={14} /> Đăng xuất
                </button>
              </div>
            </nav>
          )}
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6">
          <Routes>
            <Route path="/" element={<DashboardPage user={user} />} />
            <Route path="/alerts" element={<AlertsPage user={user} />} />
            <Route path="/users" element={user.role === 'admin' ? <UsersPage /> : <Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
