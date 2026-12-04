import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Users, Trash2, Plus, History } from 'lucide-react';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [form, setForm] = useState({ username: '', email: '', password: '', full_name: '', role: 'operator' });

  const loadData = async () => {
    try {
      const [uRes, lRes] = await Promise.all([
        api.get('/users'),
        api.get('/poultry/activity-logs'),
      ]);
      setUsers(uRes.data || []);
      setLogs(lRes.data || []);
    } catch (err) {}
  };

  useEffect(() => {
    loadData();
  }, []);

  const createUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', form);
      setForm({ username: '', email: '', password: '', full_name: '', role: 'operator' });
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi tạo tài khoản');
    }
  };

  const deleteUser = async (id) => {
    if (!confirm('Xóa tài khoản này?')) return;
    await api.delete(`/users/${id}`);
    loadData();
  };

  const changeRole = async (u, newRole) => {
    try {
      await api.put(`/users/${u.id}`, {
        full_name: u.full_name,
        email: u.email,
        role: newRole,
        is_active: u.is_active ?? 1,
      });
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi đổi quyền tài khoản');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-slate-900">Quản lý Tài khoản & Nhật ký Hoạt động</h2>

      <form onSubmit={createUser} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
        <h3 className="font-semibold text-slate-900 flex items-center gap-2"><Plus size={18} /> Thêm tài khoản mới</h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input required placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900" />
          <input required placeholder="Họ tên" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900" />
          <input required type="password" placeholder="Mật khẩu" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900">
            <option value="admin">Admin</option>
            <option value="operator">Operator</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>
        <button type="submit" className="bg-sky-600 hover:bg-sky-500 text-white px-4 py-2 rounded-lg text-sm font-semibold">
          Tạo tài khoản
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2"><Users size={18} /> Danh sách người dùng</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2">Username</th>
                <th className="py-2">Họ tên</th>
                <th className="py-2">Email</th>
                <th className="py-2">Quyền</th>
                <th className="py-2 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 text-slate-900 font-medium">{u.username}</td>
                  <td className="py-2.5 text-slate-700">{u.full_name}</td>
                  <td className="py-2.5 text-slate-500">{u.email}</td>
                  <td className="py-2.5">
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u, e.target.value)}
                      className="px-2 py-1 rounded bg-sky-50 border border-sky-200 text-sky-700 text-xs font-semibold uppercase"
                    >
                      <option value="admin">ADMIN</option>
                      <option value="operator">OPERATOR</option>
                      <option value="viewer">VIEWER</option>
                    </select>
                  </td>
                  <td className="py-2.5 text-right">
                    <button onClick={() => deleteUser(u.id)} className="text-red-500 hover:text-red-600 p-1">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2"><History size={18} /> Nhật ký tương tác hệ thống</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="text-xs p-2.5 rounded bg-slate-50 border border-slate-200 flex justify-between">
              <span><strong className="text-sky-600">{l.username || 'system'}</strong> — {l.action}: <span className="text-slate-600">{l.details}</span></span>
              <span className="text-slate-500">{new Date(l.created_at).toLocaleString('vi-VN')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
