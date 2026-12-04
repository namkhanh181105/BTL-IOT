import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Bell, Save, CheckCircle } from 'lucide-react';

export default function AlertsPage({ user }) {
  const [thresholds, setThresholds] = useState({
    temp_high: 35, temp_low: 12, hum_high: 90, air_high: 3500, water_low: 20, fan_on_c: 30, heater_on_c: 18
  });
  const [feedSchedule, setFeedSchedule] = useState({
    feed_h1: 7, feed_h2: 12, feed_h3: 17, feed_dur: 10
  });
  const [countdownText, setCountdownText] = useState('');

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const hours = [feedSchedule.feed_h1, feedSchedule.feed_h2, feedSchedule.feed_h3]
        .map((h) => Number(h))
        .filter((h) => !Number.isNaN(h) && h >= 0 && h <= 23)
        .sort((a, b) => a - b);

      if (hours.length === 0) {
        setCountdownText('Chưa có lịch hợp lệ');
        return;
      }

      let nextTarget = null;
      for (const h of hours) {
        const candidate = new Date(now);
        candidate.setHours(h, 0, 0, 0);
        if (candidate > now) {
          nextTarget = candidate;
          break;
        }
      }
      if (!nextTarget) {
        nextTarget = new Date(now);
        nextTarget.setDate(nextTarget.getDate() + 1);
        nextTarget.setHours(hours[0], 0, 0, 0);
      }

      const diffSec = Math.max(0, Math.floor((nextTarget - now) / 1000));
      const hh = Math.floor(diffSec / 3600);
      const mm = Math.floor((diffSec % 3600) / 60);
      const ss = diffSec % 60;
      setCountdownText(
        `Còn ${hh} giờ ${mm} phút ${ss} giây (lúc ${nextTarget.getHours()}:00)`
      );
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [feedSchedule]);
  const [alerts, setAlerts] = useState([]);
  const [savedMsg, setSavedMsg] = useState('');
  const canEdit = user?.role === 'admin' || user?.role === 'operator';

  const loadData = async () => {
    try {
      const [thRes, alRes, telRes] = await Promise.all([
        api.get('/poultry/thresholds'),
        api.get('/poultry/alerts'),
        api.get('/poultry/telemetry?limit=1'),
      ]);
      if (thRes.data) setThresholds(thRes.data);
      setAlerts(alRes.data || []);
      const latest = telRes.data?.latest;
      if (latest && latest.fh1 !== undefined) {
        setFeedSchedule({
          feed_h1: latest.fh1,
          feed_h2: latest.fh2,
          feed_h3: latest.fh3,
          feed_dur: latest.fdur ?? 10,
        });
      }
    } catch (err) {}
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveThresholds = async (e) => {
    e.preventDefault();
    try {
      await api.put('/poultry/thresholds', thresholds);
      setSavedMsg('Đã lưu ngưỡng cảnh báo & đồng bộ xuống ESP32!');
      setTimeout(() => setSavedMsg(''), 3000);
    } catch (err) {
      alert('Lỗi cập nhật ngưỡng');
    }
  };

  const handleSaveFeedSchedule = async (e) => {
    e.preventDefault();
    try {
      await api.post('/poultry/command', feedSchedule);
      setSavedMsg('Đã đồng bộ lịch cho ăn tự động xuống ESP32!');
      setTimeout(() => setSavedMsg(''), 3000);
    } catch (err) {
      alert('Lỗi đồng bộ lịch cho ăn');
    }
  };

  const ackAlert = async (id) => {
    await api.put(`/poultry/alerts/${id}/ack`);
    loadData();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-slate-900">Quản lý Ngưỡng & Cảnh báo</h2>

      <form onSubmit={handleSaveThresholds} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
        <h3 className="font-semibold text-slate-900">Cấu hình ngưỡng tự động & cảnh báo</h3>
        {savedMsg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{savedMsg}</div>}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { key: 'temp_high', label: 'Nhiệt độ cao (°C)' },
            { key: 'temp_low', label: 'Nhiệt độ thấp (°C)' },
            { key: 'hum_high', label: 'Độ ẩm cao (%)' },
            { key: 'air_high', label: 'Khí độc cao (ADC)' },
            { key: 'water_low', label: 'Mực nước thấp (%)' },
            { key: 'fan_on_c', label: 'Bật quạt khi (°C)' },
            { key: 'heater_on_c', label: 'Bật sưởi khi (°C)' },
          ].map((f) => (
            <div key={f.key}>
              <label className="text-xs text-slate-600 block mb-1">{f.label}</label>
              <input
                type="number"
                step="0.1"
                disabled={!canEdit}
                value={thresholds[f.key] ?? ''}
                onChange={(e) => setThresholds({ ...thresholds, [f.key]: Number(e.target.value) })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
              />
            </div>
          ))}
        </div>
        {canEdit && (
          <button type="submit" className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-500 text-white px-4 py-2 rounded-lg text-sm font-semibold">
            <Save size={16} /> Lưu cấu hình
          </button>
        )}
      </form>

      <form onSubmit={handleSaveFeedSchedule} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-slate-900">Lịch cho ăn tự động (Phễu thức ăn)</h3>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
            {countdownText}
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { key: 'feed_h1', label: 'Giờ cho ăn 1 (0-23h)' },
            { key: 'feed_h2', label: 'Giờ cho ăn 2 (0-23h)' },
            { key: 'feed_h3', label: 'Giờ cho ăn 3 (0-23h)' },
            { key: 'feed_dur', label: 'Thời gian mở phễu (giây)' },
          ].map((f) => (
            <div key={f.key}>
              <label className="text-xs text-slate-600 block mb-1">{f.label}</label>
              <input
                type="number"
                min="0"
                max={f.key === 'feed_dur' ? 60 : 23}
                disabled={!canEdit}
                value={feedSchedule[f.key]}
                onChange={(e) => setFeedSchedule({ ...feedSchedule, [f.key]: Number(e.target.value) })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
              />
            </div>
          ))}
        </div>
        {canEdit && (
          <button type="submit" className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-semibold">
            <Save size={16} /> Lưu lịch cho ăn
          </button>
        )}
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Bell size={18} className="text-amber-500" /> Lịch sử cảnh báo (Web & Gmail)
        </h3>
        <div className="space-y-2">
          {alerts.length === 0 && <p className="text-sm text-slate-500">Chưa có cảnh báo nào.</p>}
          {alerts.map((a) => (
            <div key={a.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded font-semibold ${
                    a.severity === 'critical' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {a.alert_type}
                  </span>
                  <span className="text-xs text-slate-500">{new Date(a.created_at).toLocaleString('vi-VN')}</span>
                  {a.email_sent ? <span className="text-xs text-sky-600">• Đã gửi Gmail</span> : null}
                </div>
                <p className="text-sm text-slate-800 mt-1">{a.message}</p>
              </div>
              {!a.acknowledged && canEdit ? (
                <button
                  onClick={() => ackAlert(a.id)}
                  className="text-xs bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 px-3 py-1.5 rounded-md flex items-center gap-1"
                >
                  <CheckCircle size={14} /> Xác nhận
                </button>
              ) : (
                <span className="text-xs text-emerald-600 font-medium">Đã xử lý</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
