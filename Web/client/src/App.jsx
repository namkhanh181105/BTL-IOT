import React, { useState } from 'react';
import { HashRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AlertsPage from './pages/AlertsPage';
import UsersPage from './pages/UsersPage';
import { LayoutDashboard, Bell, Users, LogOut } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('sp_user');
    return saved ? JSON.parse(saved) : null;
  });

  const handleLogout = () => {
    localStorage.removeItem('sp_token');
    localStorage.removeItem('sp_user');
    setUser(null);
  };

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  return (
    <HashRouter>
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <header className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <span className="font-bold text-lg text-sky-400">Smart Poultry</span>
            <nav className="flex items-center gap-4 text-sm">
              <Link to="/" className="flex items-center gap-1.5 text-slate-300 hover:text-white">
                <LayoutDashboard size={16} /> Dashboard
              </Link>
              <Link to="/alerts" className="flex items-center gap-1.5 text-slate-300 hover:text-white">
                <Bell size={16} /> Cảnh báo & Ngưỡng
              </Link>
              {user.role === 'admin' && (
                <Link to="/users" className="flex items-center gap-1.5 text-slate-300 hover:text-white">
                  <Users size={16} /> Tài khoản & Nhật ký
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-400">
              {user.full_name} (<span className="text-sky-400 uppercase">{user.role}</span>)
            </span>
            <button onClick={handleLogout} className="flex items-center gap-1 text-red-400 hover:text-red-300">
              <LogOut size={16} /> Đăng xuất
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto p-6">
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
