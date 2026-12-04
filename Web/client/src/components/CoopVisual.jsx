import React, { useEffect, useState } from 'react';

export default function CoopVisual({ telemetry }) {
  const [countdownText, setCountdownText] = useState('');

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const hours = [
        telemetry.fh1 ?? 7,
        telemetry.fh2 ?? 12,
        telemetry.fh3 ?? 17,
      ]
        .map((h) => Number(h))
        .filter((h) => !Number.isNaN(h) && h >= 0 && h <= 23)
        .sort((a, b) => a - b);
      let nextTarget = null;
      for (const h of hours) {
        const candidate = new Date(now);
        candidate.setHours(h, 0, 0, 0);
        if (candidate > now) {
          nextTarget = candidate;
          break;
        }
      }
      if (!nextTarget && hours.length > 0) {
        nextTarget = new Date(now);
        nextTarget.setDate(nextTarget.getDate() + 1);
        nextTarget.setHours(hours[0], 0, 0, 0);
      }
      if (!nextTarget) return;
      const diffSec = Math.max(0, Math.floor((nextTarget - now) / 1000));
      const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const ss = String(diffSec % 60).padStart(2, '0');
      setCountdownText(`${hh}:${mm}:${ss} (${nextTarget.getHours()}:00)`);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [telemetry.fh1, telemetry.fh2, telemetry.fh3]);
  const {
    w = 0,
    pir = 0,
    fan = 0,
    heat = 0,
    pump = 0,
    light = 0,
    servo = 0,
    mode = 'AUTO',
    alarm = 0,
  } = telemetry;

  const waterClamped = Math.min(100, Math.max(0, Number(w) || 0));
  const waterHeight = (waterClamped * 166) / 100;
  const waterY = 133 + (166 - waterHeight);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="font-semibold text-sm text-slate-900">Mô phỏng Trực quan Chuồng Gà</h3>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            Cho ăn sau: {countdownText}
          </span>
          {alarm === 1 && (
            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-semibold animate-pulse">
              CẢNH BÁO SỰ CỐ / CAN THIỆP
            </span>
          )}
        </div>
      </div>

      <div className="max-w-2xl mx-auto">
        <svg className="w-full h-auto rounded-xl" viewBox="0 0 900 490" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="spf-yard" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#fffbeb" />
            <stop offset="1" stopColor="#fed7aa" />
          </linearGradient>
          <linearGradient id="spf-coop-floor" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#ffffff" />
            <stop offset="1" stopColor="#fef3c7" />
          </linearGradient>
          <linearGradient id="spf-water" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#38bdf8" />
            <stop offset="1" stopColor="#0284c7" />
          </linearGradient>
          <clipPath id="spf-tankclip">
            <rect x="66" y="133" width="118" height="166" rx="11" />
          </clipPath>
          <filter id="spf-shadow" x="-20%" y="-30%" width="150%" height="180%">
            <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#7c2d12" floodOpacity="0.12" />
          </filter>
          <pattern id="spf-tiles" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0 H0 V32" fill="none" stroke="#f1f5f9" strokeWidth="1" />
          </pattern>
        </defs>

        <rect x="8" y="8" width="884" height="474" rx="25" fill="url(#spf-yard)" />

        {/* Chuồng nuôi gỗ cam ấm */}
        <rect x="225" y="73" width="464" height="337" rx="22" fill="url(#spf-coop-floor)" stroke="#c2410c" strokeWidth="6" filter="url(#spf-shadow)" />
        <rect x="243" y="90" width="430" height="302" rx="14" fill="url(#spf-tiles)" />
        <text x="258" y="113" fill="#9a3412" fontSize="12" fontWeight="800">KHU CHĂN NUÔI GÀ / COOP 01</text>

        {/* CẢM BIẾN CHUYỂN ĐỘNG PIR (BÊN NGOÀI CỬA CHUỒNG - PHÁT HIỆN NGƯỜI RA VÀO) */}
        <g aria-label="Trạng thái cảm biến chuyển động PIR">
          <rect x="735" y="255" width="56" height="34" rx="9" fill="#f1f5f9" stroke={pir ? '#7c3aed' : '#64748b'} strokeWidth="2" />
          <circle cx="763" cy="271" r="8" fill={pir ? '#8b5cf6' : '#94a3b8'} />
          <path d="M748 293 Q763 303 778 293 M742 299 Q763 315 784 299" fill="none" stroke={pir ? '#8b5cf6' : '#64748b'} strokeWidth="2.5" strokeLinecap="round" />
          <text x="763" y="324" textAnchor="middle" fill={pir ? '#6d28d9' : '#64748b'} fontSize="10" fontWeight="900">
            PIR NGOÀI • {pir ? 'CÓ NGƯỜI' : 'KHÔNG'}
          </text>
        </g>

        {/* BỒN NƯỚC & MÁY BƠM */}
        <g>
          <rect x="58" y="120" width="134" height="189" rx="16" fill="#ffffff" stroke="#0284c7" strokeWidth="4" filter="url(#spf-shadow)" />
          <g clipPath="url(#spf-tankclip)">
            <rect x="66" y={waterY} width="118" height={waterHeight} fill="url(#spf-water)" />
          </g>
          <rect x="82" y="119" width="86" height="26" rx="10" fill="#0369a1" />
          <text x="125" y="137" fill="white" fontSize="12" fontWeight="800" textAnchor="middle">BỒN NƯỚC</text>
          <rect x="70" y="321" width="114" height="46" rx="12" fill={pump ? '#e0f2fe' : '#f0f9ff'} stroke="#0284c7" strokeWidth="3" />
          <circle cx="92" cy="344" r="13" fill={pump ? '#0284c7' : '#94a3b8'} />
          <path d="M88 338 L98 344 L88 350 Z" fill="white" />
          <text x="114" y="348" fill="#0369a1" fontSize="12" fontWeight="800">MÁY BƠM</text>
          <text x="125" y="249" textAnchor="middle" fontSize="26" fontWeight="900" fill="#0369a1">{waterClamped}%</text>

          {/* Ống dẫn nước nối sang máng */}
          <path d="M184 344 H202 V341 H245" stroke="#38bdf8" strokeWidth="10" fill="none" strokeLinecap="round" />
          {pump === 1 && (
            <path d="M185 344 H202 V341 H245" stroke="#ffffff" strokeWidth="4" fill="none" strokeDasharray="6 14" />
          )}
        </g>

        {/* QUẠT THÔNG GIÓ */}
        <g>
          <circle cx="296" cy="166" r="44" fill="#f8fafc" stroke="#0284c7" strokeWidth="7" />
          <g transform="translate(296 166)">
            <g className={fan ? 'animate-spin' : ''} style={{ transformOrigin: '0px 0px' }}>
              <path d="M0 -6 C-14 -50 35 -42 12 -5Z M4 3 C45 -11 42 35 5 13Z M-5 4 C-26 43 -52 9 -14 -3Z" fill={fan ? '#0284c7' : '#94a3b8'} stroke="#0369a1" strokeWidth="2" />
            </g>
            <circle r="9" fill="#0f172a" />
          </g>
          <rect x="265" y="215" width="65" height="24" rx="10" fill="#e0f2fe" />
          <text x="297" y="231" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0369a1">QUẠT</text>
        </g>

        {/* MÁY SƯỞI ẤM */}
        <g>
          <rect x="471" y="75" width="70" height="40" rx="12" fill={heat ? '#ffedd5' : '#fff7ed'} stroke="#ea580c" strokeWidth="2" />
          <text x="506" y="90" fontSize="9" fontWeight="800" textAnchor="middle" fill="#c2410c">SƯỞI</text>
          <path d="M486 104 Q479 96 486 89 M504 104 Q497 96 504 89 M523 104 Q516 96 523 89" fill="none" stroke={heat ? '#ea580c' : '#cbd5e1'} strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* ĐÈN CHIẾU SÁNG */}
        <g>
          <circle cx="587" cy="150" r="62" fill="#fef08a" opacity={light ? 0.55 : 0} />
          <path d="M587 84 V119" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
          <path d="M567 145 Q564 126 586 125 Q610 125 606 147 L596 164 H578Z" fill={light ? '#fde047' : '#e2e8f0'} stroke={light ? '#ca8a04' : '#94a3b8'} strokeWidth="3.5" />
          <rect x="578" y="165" width="18" height="7" rx="3" fill="#a16207" />
          <text x="587" y="200" fontSize="12" textAnchor="middle" fill="#854d0e" fontWeight="800">CHIẾU SÁNG</text>
        </g>

        {/* PHỄU THỨC ĂN BÊN NGOÀI + ỐNG DẪN VÀO MÁNG ĂN TRONG CHUỒNG */}
        <g>
          {/* Phễu bên ngoài */}
          <g transform="translate(740, 120)">
            <polygon points="10,0 82,0 60,48 32,48" fill="#fed7aa" stroke="#c2410c" strokeWidth="3" />
            {/* Thức ăn dạng hạt bên trong phễu */}
            <circle cx="28" cy="12" r="4" fill="#d97706" />
            <circle cx="40" cy="10" r="4.5" fill="#f59e0b" />
            <circle cx="52" cy="13" r="4" fill="#b45309" />
            <circle cx="64" cy="11" r="4" fill="#d97706" />
            <circle cx="34" cy="23" r="4" fill="#f59e0b" />
            <circle cx="46" cy="22" r="4.5" fill="#b45309" />
            <circle cx="58" cy="24" r="4" fill="#d97706" />
            <circle cx="40" cy="34" r="3.8" fill="#d97706" />
            <circle cx="51" cy="35" r="3.8" fill="#f59e0b" />
            <circle cx="46" cy="43" r="3.2" fill="#b45309" />
            <rect x="30" y="48" width="32" height="10" rx="2" fill={servo ? '#16a34a' : '#dc2626'} />
            <text x="46" y="-8" textAnchor="middle" fill="#9a3412" fontSize="11" fontWeight="900">
              PHỄU ({servo ? 'CẤP' : 'ĐÓNG'})
            </text>
          </g>

          {/* Ống dẫn thức ăn từ phễu ngoài vào giữa máng ăn (gần con gà nhỏ) */}
          <path d="M786 178 V210 H605 V267" stroke="#d97706" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {servo === 1 && (
            <path d="M786 178 V210 H605 V267" stroke="#fef08a" strokeWidth="3.5" fill="none" strokeDasharray="6 10" />
          )}

          {/* Máng ăn bên trong chuồng (dịch lên gần con gà nhỏ) */}
          <g transform="translate(555, 255)">
            <polygon points="0,42 10,12 90,12 100,42" fill="#fef3c7" stroke="#d97706" strokeWidth="3.5" />
            <rect x="12" y="16" width="76" height={servo ? 18 : 8} rx="3" fill={servo ? '#f59e0b' : '#fde68a'} />
            <text x="50" y="60" fontSize="12" fill="#b45309" fontWeight="800" textAnchor="middle">MÁNG ĂN</text>
          </g>
        </g>

        {/* MÁNG NƯỚC UỐNG CHO GÀ */}
        <g>
          <rect x="250" y="329" width="128" height="42" rx="12" fill="#bae6fd" stroke="#0284c7" strokeWidth="4" />
          <rect x="260" y="337" width="107" height="19" rx="7" fill="#38bdf8" />
          <path d="M270 342 Q298 334 327 343 T364 343" stroke="#e0f2fe" strokeWidth="3" fill="none" />
          <text x="314" y="389" fontSize="12" fill="#0369a1" fontWeight="800" textAnchor="middle">MÁNG NƯỚC</text>
        </g>

        {/* 3 CHÚ GÀ */}
        <g transform="translate(422, 185) scale(1.1)">
          <ellipse cx="0" cy="22" rx="36" ry="10" fill="#94a3b8" opacity=".25" />
          <path d="M -26 0 C -42 -20, -32 -38, -12 -28 C -22 -15, -20 -5, -15 3 Z" fill="#b45309" />
          <ellipse cx="0" cy="5" rx="34" ry="24" fill="#f59e0b" stroke="#d97706" strokeWidth="3" />
          <path d="M -10 3 Q 10 18 18 3 Q 2 -12 -10 3 Z" fill="#ea580c" stroke="#c2410c" strokeWidth="2" />
          <circle cx="28" cy="-12" r="15" fill="#f59e0b" stroke="#d97706" strokeWidth="3" />
          <path d="M 23 -26 C 21 -34, 28 -34, 30 -26 C 33 -34, 40 -32, 38 -24 Z" fill="#dc2626" />
          <polygon points="41,-14 53,-9 41,-5" fill="#fde047" />
          <ellipse cx="38" cy="-4" rx="4" ry="6" fill="#dc2626" />
          <circle cx="34" cy="-15" r="2.5" fill="#0f172a" />
          <path d="M -6 27 V 37 M 10 27 V 37" stroke="#c2410c" strokeWidth="4" strokeLinecap="round" />
        </g>

        <g transform="translate(415, 275) scale(0.9)">
          <ellipse cx="0" cy="22" rx="36" ry="10" fill="#94a3b8" opacity=".25" />
          <path d="M -26 0 C -42 -20, -32 -38, -12 -28 C -22 -15, -20 -5, -15 3 Z" fill="#9a3412" />
          <ellipse cx="0" cy="5" rx="34" ry="24" fill="#ea580c" stroke="#c2410c" strokeWidth="3" />
          <path d="M -10 3 Q 10 18 18 3 Q 2 -12 -10 3 Z" fill="#d97706" stroke="#b45309" strokeWidth="2" />
          <circle cx="28" cy="-12" r="15" fill="#ea580c" stroke="#c2410c" strokeWidth="3" />
          <path d="M 23 -26 C 21 -34, 28 -34, 30 -26 C 33 -34, 40 -32, 38 -24 Z" fill="#dc2626" />
          <polygon points="41,-14 53,-9 41,-5" fill="#fde047" />
          <circle cx="34" cy="-15" r="2.5" fill="#0f172a" />
          <path d="M -6 27 V 37 M 10 27 V 37" stroke="#c2410c" strokeWidth="4" strokeLinecap="round" />
        </g>

        <g transform="translate(525, 245) scale(0.72) rotate(10)">
          <ellipse cx="0" cy="22" rx="36" ry="10" fill="#94a3b8" opacity=".25" />
          <path d="M -26 0 C -42 -20, -32 -38, -12 -28 C -22 -15, -20 -5, -15 3 Z" fill="#78350f" />
          <ellipse cx="0" cy="5" rx="34" ry="24" fill="#f59e0b" stroke="#d97706" strokeWidth="3" />
          <path d="M -10 3 Q 10 18 18 3 Q 2 -12 -10 3 Z" fill="#ea580c" stroke="#c2410c" strokeWidth="2" />
          <circle cx="28" cy="-12" r="15" fill="#f59e0b" stroke="#d97706" strokeWidth="3" />
          <path d="M 23 -26 C 21 -34, 28 -34, 30 -26 C 33 -34, 40 -32, 38 -24 Z" fill="#dc2626" />
          <polygon points="41,-14 53,-9 41,-5" fill="#fde047" />
          <circle cx="34" cy="-15" r="2.5" fill="#0f172a" />
          <path d="M -6 27 V 37 M 10 27 V 37" stroke="#c2410c" strokeWidth="4" strokeLinecap="round" />
        </g>

        {/* CỬA CHUỒNG GÀ (TƯỢNG TRƯNG - SÁT VÁCH NGOÀI) */}
        <g>
          <rect x="670" y="295" width="34" height="75" rx="4" fill="#fef3c7" stroke="#9a3412" strokeWidth="3" />
          <rect x="673" y="298" width="28" height="69" rx="2" fill="#c2410c" />
          <circle cx="695" cy="332" r="2.5" fill="#fde047" />
          <text x="652" y="336" textAnchor="middle" fill="#9a3412" fontSize="10" fontWeight="800">
            CỬA
          </text>
        </g>

        {/* HỘP HIỂN THỊ CHẾ ĐỘ HỆ THỐNG GÓC PHẢI */}
        <rect x="725" y="342" width="146" height="65" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
        <text x="798" y="366" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="800">CHẾ ĐỘ HỆ THỐNG</text>
        <text x="798" y="389" textAnchor="middle" fill="#c2410c" fontSize="18" fontWeight="900">
          {mode === 'AUTO' ? 'TỰ ĐỘNG' : 'THỦ CÔNG'}
        </text>
      </svg>
      </div>
    </div>
  );
}
