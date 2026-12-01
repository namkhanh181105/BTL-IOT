# Smart Poultry Farm - Hệ Thống Chăn Nuôi Gia Cầm Thông Minh (IoT)

Hệ thống IoT tự động chăm sóc vật nuôi, giám sát môi trường chuồng trại theo thời gian thực và bảo mật truy cập, lệnh điều khiển từ xa.

## Tính năng chính

- **Giám sát môi trường realtime**: Nhiệt độ, độ ẩm (DHT22), cường độ ánh sáng (BH1750), mực nước máng uống, nồng độ khí chuồng nuôi (MQ135), phát hiện chuyển động (PIR).
- **Điều khiển 2 chế độ (AUTO / MANUAL)**:
  - `AUTO`: Tự động bật/tắt quạt thông gió, máy sưởi, máy bơm nước (có bảo vệ chống tràn & timeout), đèn chiếu sáng theo ngưỡng và thời gian trong ngày; hoạt động độc lập ngay cả khi mất mạng.
  - `MANUAL`: Điều khiển trực tiếp từng thiết bị và góc đóng/mở Servo từ giao diện Web.
- **Cấu hình WiFi qua AP Mode**: Nhấn giữ nút `BOOT` (`GPIO 0`) 2 giây trên ESP32 để phát WiFi `SmartPoultry-Setup` (`192.168.4.1`) và đổi kết nối WiFi qua giao diện WebServer mà không cần nạp lại code.
- **Bảo mật truy cập & lệnh điều khiển**:
  - Xác thực người dùng bằng JWT, phân quyền 3 cấp (`admin`, `operator`, `viewer`), CRUD tài khoản.
  - Kiểm tra `DEVICE_AUTH_TOKEN` trên từng lệnh MQTT để phát hiện can thiệp trái phép (`SECURITY_TAMPER`) và kích hoạt còi/đèn báo động.
  - Lưu trữ toàn bộ dữ liệu cảm biến, cảnh báo và nhật ký tương tác người dùng (`activity_logs`) vào MySQL.
- **Cảnh báo đa kênh**: Hiển thị cảnh báo tức thời trên Web (Socket.IO) và gửi email tự động qua Gmail (Nodemailer) khi vượt ngưỡng.
- **Tối ưu băng thông thấp**: Payload MQTT dạng JSON rút gọn qua HiveMQ Cloud TLS (`8883`).

## Công nghệ sử dụng

- **Firmware**: ESP32 DevKit V4, PlatformIO (Arduino Framework), WiFiClientSecure, PubSubClient, ArduinoJson, WebServer (AP Mode).
- **Backend**: Node.js, Express, Socket.IO, MySQL (`mysql2`), MQTT (`mqtt`), JWT, Bcrypt, Nodemailer, Helmet, Express Rate Limit.
- **Frontend**: Vite, ReactJS, TailwindCSS, Recharts, Lucide Icons, Axios, Socket.IO-client (hỗ trợ deploy GitHub Pages).

## Sơ đồ nối dây phần cứng (ESP32)

| Thành phần | Chân ESP32 (GPIO) | Ghi chú |
| :--- | :--- | :--- |
| Nút cấu hình WiFi (BOOT) | `GPIO 0` | Nhấn giữ 2s để vào AP Mode |
| Cảm biến DHT22 | `GPIO 15` | Nhiệt độ & Độ ẩm |
| Cảm biến ánh sáng BH1750 | `GPIO 21` (SDA), `GPIO 22` (SCL) | Giao tiếp I2C |
| Cảm biến chuyển động PIR | `GPIO 13` | Digital IN |
| Cảm biến mực nước | `GPIO 34` | Analog ADC |
| Cảm biến khí MQ135 | `GPIO 35` | Analog ADC |
| Động cơ Servo | `GPIO 18` | PWM |
| Quạt thông gió | `GPIO 16` | Relay / Driver |
| Máy bơm nước | `GPIO 17` | Relay / Driver |
| Đèn chiếu sáng | `GPIO 25` | Relay / Driver |
| Máy sưởi ấm | `GPIO 26` | Relay / Driver |
| Đèn / Còi cảnh báo | `GPIO 2` | Digital OUT |

## Cấu trúc thư mục

```text
Smart_Poultry/
├── Firmware/                  # Mã nguồn PlatformIO cho ESP32
│   ├── include/
│   │   ├── root_ca.h          # Chứng chỉ TLS HiveMQ Cloud
│   │   └── secrets.example.h  # Mẫu cấu hình WiFi/MQTT/Token
│   ├── src/
│   │   └── main.cpp           # Logic cảm biến, điều khiển, MQTT & AP Mode
│   └── platformio.ini
└── Web/
    ├── server/                # Backend NodeJS + MySQL + MQTT
    │   ├── config/db.js
    │   ├── middleware/auth.js
    │   ├── routes/
    │   ├── services/
    │   ├── schema.sql         # Cấu trúc bảng MySQL
    │   ├── .env.example
    │   └── server.js
    └── client/                # Frontend Vite + ReactJS
        ├── src/pages/
        ├── src/services/
        ├── vite.config.js
        └── package.json
```

## Hướng dẫn cài đặt & chạy

### 1. Cơ sở dữ liệu (MySQL)
Import file `Web/server/schema.sql` vào MySQL để tạo database `smart_poultry` và các bảng dữ liệu.

### 2. Backend (`Web/server`)
```bash
cd Web/server
cp .env.example .env
# Cập nhật thông tin MySQL, HiveMQ Cloud MQTT và Gmail App Password trong .env
npm install
npm run dev
```

### 3. Frontend (`Web/client`)
```bash
cd Web/client
npm install
npm run dev
# Hoặc build để deploy lên GitHub Pages:
npm run build
```

### 4. Firmware (`Firmware`)
1. Copy `Firmware/include/secrets.example.h` thành `Firmware/include/secrets.h` và điền thông tin HiveMQ Cloud.
2. Mở thư mục `Firmware/` bằng PlatformIO và nạp code lên ESP32.
