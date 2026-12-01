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

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">Quản lý Tài khoản & Nhật ký Hoạt động</h2>

      <form onSubmit={createUser} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h3 className="font-semibold text-white flex items-center gap-2"><Plus size={18} /> Thêm tài khoản mới</h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input required placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white" />
          <input required placeholder="Họ tên" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white" />
          <input required type="password" placeholder="Mật khẩu" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white">
            <option value="admin">Admin</option>
            <option value="operator">Operator</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>
        <button type="submit" className="bg-sky-600 hover:bg-sky-500 text-white px-4 py-2 rounded-lg text-sm font-semibold">
          Tạo tài khoản
        </button>
      </form>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="font-semibold text-white mb-4 flex items-center gap-2"><Users size={18} /> Danh sách người dùng</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2">Username</th>
                <th className="py-2">Họ tên</th>
                <th className="py-2">Email</th>
                <th className="py-2">Quyền</th>
                <th className="py-2 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 text-white font-medium">{u.username}</td>
                  <td className="py-2.5 text-slate-300">{u.full_name}</td>
                  <td className="py-2.5 text-slate-400">{u.email}</td>
                  <td className="py-2.5">
                    <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-400 text-xs uppercase">{u.role}</span>
                  </td>
                  <td className="py-2.5 text-right">
                    <button onClick={() => deleteUser(u.id)} className="text-red-400 hover:text-red-300 p-1">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="font-semibold text-white mb-4 flex items-center gap-2"><History size={18} /> Nhật ký tương tác hệ thống</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="text-xs p-2.5 rounded bg-slate-950 border border-slate-800 flex justify-between">
              <span><strong className="text-sky-400">{l.username || 'system'}</strong> — {l.action}: <span className="text-slate-400">{l.details}</span></span>
              <span className="text-slate-500">{new Date(l.created_at).toLocaleString('vi-VN')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
