import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import api, { API_BASE_URL } from '../services/api';
import {
  Thermometer, Droplets, Sun, Waves, Wind, Activity,
  Fan, Flame, Lightbulb, DoorOpen, AlertTriangle
} from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, Tooltip } from 'recharts';
import CoopVisual from '../components/CoopVisual';

export default function DashboardPage({ user }) {
  const [telemetry, setTelemetry] = useState({
    t: 0, h: 0, lux: 0, w: 0, air: 0, pir: 0, feed: 0,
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
          feed: l.feed ?? 0,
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
            lux: item.light_lux,
            water: item.water_pct,
            air: item.air_raw,
            feed: item.feed_g ?? 0,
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
          lux: data.lux,
          water: data.w,
          air: data.air,
          feed: data.feed ?? 0,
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
    setTelemetry((prev) => ({
      ...prev,
      ...(cmd.mode !== undefined ? { mode: cmd.mode } : {}),
      ...(cmd.fan !== undefined ? { fan: cmd.fan ? 1 : 0 } : {}),
      ...(cmd.heater !== undefined ? { heat: cmd.heater ? 1 : 0 } : {}),
      ...(cmd.pump !== undefined ? { pump: cmd.pump ? 1 : 0 } : {}),
      ...(cmd.light !== undefined ? { light: cmd.light ? 1 : 0 } : {}),
      ...(cmd.servo !== undefined ? { servo: cmd.servo ? 1 : 0 } : {}),
    }));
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
    { label: 'Nhiệt độ', value: `${Number(telemetry.t || 0).toFixed(1)}°C`, icon: Thermometer, color: 'text-rose-500', bg: 'bg-rose-50', dataKey: 'temp', stroke: '#e11d48' },
    { label: 'Độ ẩm', value: `${Number(telemetry.h || 0).toFixed(1)}%`, icon: Droplets, color: 'text-sky-500', bg: 'bg-sky-50', dataKey: 'hum', stroke: '#0284c7' },
    { label: 'Ánh sáng', value: `${Number(telemetry.lux || 0).toFixed(1)} lx`, icon: Sun, color: 'text-amber-500', bg: 'bg-amber-50', dataKey: 'lux', stroke: '#d97706' },
    { label: 'Mực nước', value: `${telemetry.w ?? 0}%`, icon: Waves, color: 'text-cyan-500', bg: 'bg-cyan-50', dataKey: 'water', stroke: '#0891b2' },
    { label: 'Khí chuồng', value: `${telemetry.air ?? 0}`, icon: Wind, color: 'text-emerald-500', bg: 'bg-emerald-50', dataKey: 'air', stroke: '#059669' },
    { label: 'Cân thức ăn', value: `${Number(telemetry.feed || 0).toFixed(1)} g`, icon: Sun, color: 'text-orange-500', bg: 'bg-orange-50', dataKey: 'feed', stroke: '#ea580c' },
    { label: 'Chuyển động', value: telemetry.pir ? 'Có' : 'Không', icon: Activity, color: 'text-purple-500', bg: 'bg-purple-50', dataKey: null },
  ];

  const actuators = [
    { key: 'fan', label: 'Quạt thông gió', state: telemetry.fan, icon: Fan },
    { key: 'heater', label: 'Máy sưởi ấm', state: telemetry.heat, icon: Flame },
    { key: 'pump', label: 'Bơm nước máng', state: telemetry.pump, icon: Waves },
    { key: 'light', label: 'Đèn chiếu sáng', state: telemetry.light, icon: Lightbulb },
    { key: 'servo', label: 'Phễu thức ăn', state: telemetry.servo, icon: DoorOpen, allowInAuto: true },
  ];

  return (
    <div className="space-y-5">
      {(securityBanner || telemetry.alarm === 1) && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-700">
          <AlertTriangle className="shrink-0 text-red-500" size={18} />
          <div className="text-sm font-medium">
            {securityBanner || 'Cảnh báo: Hệ thống đang kích hoạt trạng thái báo động hoặc phát hiện sự cố thiết bị!'}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
        {/* Left Column: Compact Gauges + Mini Charts + Visual Coop */}
        <div className="lg:col-span-3 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-3">
            {sensorCards.map((c) => (
              <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-col justify-between h-[126px]">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] text-slate-500 font-medium truncate">{c.label}</span>
                    <div className={`p-1.5 rounded-lg shrink-0 ${c.bg} ${c.color}`}>
                      <c.icon size={14} />
                    </div>
                  </div>
                  <div className="text-base font-bold text-slate-900 whitespace-nowrap truncate">{c.value}</div>
                </div>

                {c.dataKey && (
                  <div className="h-12 mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={history}>
                        <Tooltip
                          contentStyle={{ fontSize: '10px', padding: '2px 6px', borderRadius: '6px' }}
                          labelFormatter={() => ''}
                        />
                        <Line type="monotone" dataKey={c.dataKey} stroke={c.stroke} strokeWidth={1.8} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            ))}
          </div>

          <CoopVisual telemetry={telemetry} />
        </div>

        {/* Right Column: Sticky Actuator Control Panel */}
        <div className="lg:col-span-1 bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900 text-sm">Cơ cấu chấp hành</h3>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                {telemetry.mode === 'AUTO' ? 'TỰ ĐỘNG' : 'THỦ CÔNG'}
              </span>
              <button
                disabled={!canControl}
                onClick={toggleMode}
                title="Chuyển chế độ Tự động / Thủ công"
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  telemetry.mode === 'AUTO' ? 'bg-emerald-500' : 'bg-amber-500'
                } ${!canControl && 'opacity-50 cursor-not-allowed'}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    telemetry.mode === 'AUTO' ? 'translate-x-1' : 'translate-x-6'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {actuators.map((act) => {
              const disabled = !canControl;
              return (
                <div key={act.key} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <act.icon size={16} className={act.state ? 'text-sky-600' : 'text-slate-400'} />
                    <span className="text-xs text-slate-700 font-medium">{act.label}</span>
                  </div>
                  <button
                    disabled={disabled}
                    onClick={() =>
                      sendCommand({
                        ...(telemetry.mode === 'AUTO' ? { mode: 'MANUAL' } : {}),
                        [act.key]: !act.state,
                      })
                    }
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                      act.state ? 'bg-sky-600 text-white' : 'bg-slate-200 text-slate-600'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90'}`}
                  >
                    {act.state ? 'BẬT' : 'TẮT'}
                  </button>
                </div>
              );
            })}
          </div>

          {telemetry.mode === 'AUTO' && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              * Đang ở chế độ <strong>Tự động</strong>. Khi bấm BẬT/TẮT thiết bị, hệ thống sẽ tự chuyển sang <strong>Thủ công</strong>.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
