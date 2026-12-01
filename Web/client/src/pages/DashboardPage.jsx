import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import api, { API_BASE_URL } from '../services/api';
import {
  Thermometer, Droplets, Sun, Waves, Wind, Activity,
  Fan, Flame, Lightbulb, DoorOpen, AlertTriangle, Wifi
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';

export default function DashboardPage({ user }) {
  const [telemetry, setTelemetry] = useState({
    t: 0, h: 0, lux: 0, w: 0, air: 0, pir: 0,
    mode: 'AUTO', fan: 0, heat: 0, pump: 0, light: 0, servo: 0, alarm: 0, rssi: 0
  });
  const [history, setHistory] = useState([]);
  const [securityBanner, setSecurityBanner] = useState('');

  const canControl = user?.role === 'admin' || user?.role === 'operator';

  useEffect(() => {
    api.get('/poultry/telemetry?limit=30').then((res) => {
      if (res.data.latest) {
        const l = res.data.latest;
        setTelemetry({
          t: l.t ?? l.temperature ?? 0,
          h: l.h ?? l.humidity ?? 0,
          lux: l.lux ?? l.light_lux ?? 0,
          w: l.w ?? l.water_pct ?? 0,
          air: l.air ?? l.air_raw ?? 0,
          pir: l.pir ?? l.motion ?? 0,
          mode: l.mode || 'AUTO',
          fan: l.fan ?? l.fan_state ?? 0,
          heat: l.heat ?? l.heater_state ?? 0,
          pump: l.pump ?? l.pump_state ?? 0,
          light: l.light ?? l.light_state ?? 0,
          servo: l.servo ?? l.servo_open ?? 0,
          alarm: l.alarm ?? l.alarm_active ?? 0,
          rssi: l.rssi ?? 0,
        });
      }
      if (res.data.history) {
        setHistory(
          res.data.history.map((item) => ({
            time: new Date(item.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            temp: item.temperature,
            hum: item.humidity,
          }))
        );
      }
    }).catch(() => {});

    const socket = io(API_BASE_URL);
    socket.on('telemetry', (data) => {
      setTelemetry(data);
      setHistory((prev) => [
        ...prev.slice(-29),
        {
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          temp: data.t,
          hum: data.h,
        },
      ]);
    });

    socket.on('alert', (alert) => {
      if (alert.alert_type === 'SECURITY_TAMPER') {
        setSecurityBanner(alert.message);
      }
    });

    return () => socket.disconnect();
  }, []);

  const sendCommand = async (cmd) => {
    if (!canControl) return;
    try {
      await api.post('/poultry/command', cmd);
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể gửi lệnh');
    }
  };

  const toggleMode = () => {
    const nextMode = telemetry.mode === 'AUTO' ? 'MANUAL' : 'AUTO';
    sendCommand({ mode: nextMode });
  };

  const sensorCards = [
    { label: 'Nhiệt độ', value: `${telemetry.t}°C`, icon: Thermometer, color: 'text-rose-400', bg: 'bg-rose-500/10' },
    { label: 'Độ ẩm', value: `${telemetry.h}%`, icon: Droplets, color: 'text-sky-400', bg: 'bg-sky-500/10' },
    { label: 'Ánh sáng', value: `${telemetry.lux} lux`, icon: Sun, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { label: 'Mực nước', value: `${telemetry.w}%`, icon: Waves, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { label: 'Khí chuồng (ADC)', value: telemetry.air, icon: Wind, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Chuyển động (PIR)', value: telemetry.pir ? 'Có' : 'Không', icon: Activity, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  ];

  const actuators = [
    { key: 'fan', label: 'Quạt thông gió', state: telemetry.fan, icon: Fan },
    { key: 'heater', label: 'Máy sưởi ấm', state: telemetry.heat, icon: Flame },
    { key: 'pump', label: 'Bơm nước máng', state: telemetry.pump, icon: Waves },
    { key: 'light', label: 'Đèn chiếu sáng', state: telemetry.light, icon: Lightbulb },
    { key: 'servo', label: 'Cửa / Máng ăn (Servo)', state: telemetry.servo, icon: DoorOpen, allowInAuto: true },
  ];

  return (
    <div className="space-y-6">
      {(securityBanner || telemetry.alarm === 1) && (
        <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/40 flex items-center gap-3 text-red-300">
          <AlertTriangle className="shrink-0 text-red-400" />
          <div className="text-sm font-medium">
            {securityBanner || 'Cảnh báo: Hệ thống đang kích hoạt trạng thái báo động hoặc phát hiện sự cố thiết bị!'}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Giám sát & Điều khiển Chuồng Gà</h2>
          <p className="text-sm text-slate-400 flex items-center gap-2 mt-1">
            <Wifi size={14} className="text-emerald-400" /> Tín hiệu WiFi: {telemetry.rssi} dBm
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">Chế độ:</span>
          <button
            disabled={!canControl}
            onClick={toggleMode}
            className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${
              telemetry.mode === 'AUTO'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-amber-600 hover:bg-amber-500 text-white'
            } ${!canControl && 'opacity-50 cursor-not-allowed'}`}
          >
            {telemetry.mode === 'AUTO' ? 'TỰ ĐỘNG (AUTO)' : 'THỦ CÔNG (MANUAL)'}
          </button>
        </div>
      </div>

      {/* Sensor Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {sensorCards.map((c) => (
          <div key={c.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">{c.label}</span>
              <div className={`p-2 rounded-lg ${c.bg} ${c.color}`}>
                <c.icon size={16} />
              </div>
            </div>
            <div className="text-xl font-bold text-white">{c.value}</div>
          </div>
        ))}
      </div>

      {/* Actuators & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-white">Cơ cấu chấp hành</h3>
          <div className="space-y-3">
            {actuators.map((act) => {
              const disabled = !canControl || (telemetry.mode === 'AUTO' && !act.allowInAuto);
              return (
                <div key={act.key} className="flex items-center justify-between p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="flex items-center gap-3">
                    <act.icon size={18} className={act.state ? 'text-sky-400' : 'text-slate-500'} />
                    <span className="text-sm text-slate-200">{act.label}</span>
                  </div>
                  <button
                    disabled={disabled}
                    onClick={() => sendCommand({ [act.key]: !act.state })}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                      act.state ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90'}`}
                  >
                    {act.state ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                  </button>
                </div>
              );
            })}
          </div>
          {telemetry.mode === 'AUTO' && (
            <p className="text-xs text-slate-500">
              * Chuyển sang chế độ THỦ CÔNG (MANUAL) để điều khiển trực tiếp Quạt, Sưởi, Bơm, Đèn.
            </p>
          )}
        </div>

        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="font-semibold text-white mb-4">Biểu đồ Nhiệt độ & Độ ẩm Realtime</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                <Line type="monotone" dataKey="temp" name="Nhiệt độ (°C)" stroke="#fb7185" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="hum" name="Độ ẩm (%)" stroke="#38bdf8" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
