# Smart Poultry Farm - Hệ Thống Chăn Nuôi Gia Cầm Thông Minh (IoT)

Hệ thống IoT tự động chăm sóc vật nuôi, giám sát môi trường chuồng trại theo thời gian thực và bảo mật truy cập, lệnh điều khiển từ xa.

## Tính năng chính

- **Giám sát môi trường realtime**: Nhiệt độ, độ ẩm (DHT22), cường độ ánh sáng (BH1750), mực nước máng uống, nồng độ khí chuồng nuôi (MQ135), phát hiện chuyển động (PIR ngoài), cân trọng lượng thức ăn (HX711).
- **Điều khiển 2 chế độ (AUTO / MANUAL)**:
  - `AUTO`: Tự động bật/tắt quạt thông gió, máy sưởi, máy bơm nước (có bảo vệ chống tràn & timeout), đèn chiếu sáng theo ngưỡng và thời gian trong ngày; tự động đóng/mở phễu thức ăn (Servo) theo lịch giờ (đồng bộ Web ↔ ESP32 Flash NVS) và cân HX711; hoạt động độc lập ngay cả khi mất mạng.
  - `MANUAL`: Điều khiển trực tiếp từng thiết bị và phễu thức ăn từ giao diện Web (tự động chuyển từ `AUTO` sang `MANUAL` khi thao tác).
- **Cấu hình WiFi qua AP Mode**: Nhấn giữ nút `BOOT` (`GPIO 0`) 2 giây trên ESP32 để phát AP `SmartPoultry-Setup` (`192.168.4.1`), tự động quét danh sách WiFi (SSID) và nhập mật khẩu qua WebServer mà không cần nạp lại code.
- **Bảo mật truy cập & lệnh điều khiển**:
  - Xác thực người dùng bằng JWT, phân quyền 3 cấp (`admin`, `operator`, `viewer`), CRUD tài khoản, quên mật khẩu (OTP qua Email), quy tắc mật khẩu mạnh (≥ 10 ký tự, hoa/thường/số/ký tự đặc biệt, không dấu cách) và khóa thiết bị khi nhập sai quá 5 lần.
  - Kiểm tra `DEVICE_AUTH_TOKEN` và `cmd_id` (chống tấn công phát lại Anti-Replay) trên từng lệnh MQTT để phát hiện can thiệp trái phép (`SECURITY_TAMPER`) và kích hoạt còi/đèn báo động.
  - Lưu trữ toàn bộ dữ liệu cảm biến, cảnh báo và nhật ký tương tác người dùng (`activity_logs`) vào MySQL.
- **Cảnh báo đa kênh**: Hiển thị popup & hộp chuông thông báo trên Web (Socket.IO) và gửi tin nhắn tức thời qua **Telegram Bot API** khi vượt ngưỡng, phát hiện chuyển động PIR, nhập sai mật khẩu quá 5 lần hoặc can thiệp trái phép.
- **Tối ưu băng thông thấp**: Payload MQTT dạng JSON rút gọn qua HiveMQ Cloud TLS (`8883`).

## Công nghệ sử dụng

- **Firmware**: ESP32 DevKit V4, PlatformIO (Arduino Framework), WiFiClientSecure, PubSubClient, ArduinoJson, WebServer (AP Mode).
- **Backend**: Node.js, Express, Socket.IO, MySQL (`mysql2`), MQTT (`mqtt`), JWT, Bcrypt, Nodemailer, Helmet, Express Rate Limit.
- **Frontend**: Vite, ReactJS, TailwindCSS, Recharts, Lucide Icons, Axios, Socket.IO-client (đã cấu hình CI/CD deploy GitHub Pages & Render Backend).

## Sơ đồ nối dây phần cứng (ESP32)

![Sơ đồ nối dây ESP32](docs/wiring_diagram.jpg)

| Thành phần | Chân ESP32 (GPIO) | Ghi chú |
| :--- | :--- | :--- |
| Nút cấu hình WiFi (BOOT) | `GPIO 0` | Nhấn giữ 2s để vào AP Mode |
| Cảm biến DHT22 | `GPIO 15` | Nhiệt độ & Độ ẩm |
| Cảm biến ánh sáng BH1750 | `GPIO 21` (SDA), `GPIO 22` (SCL) | Giao tiếp I2C |
| Cảm biến chuyển động PIR | `GPIO 13` | Digital IN |
| Cảm biến mực nước | `GPIO 34` | Analog ADC |
| Cảm biến khí MQ135 | `GPIO 35` | Analog ADC |
| Cân thức ăn HX711 | `GPIO 19` (DT), `GPIO 23` (SCK) | Cân trọng lượng thức ăn |
| Động cơ Servo (Phễu thức ăn) | `GPIO 18` | PWM |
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
│   │   ├── config.h           # Định nghĩa GPIO, ngưỡng & trạng thái
│   │   ├── mqtt_handler.h     # Khai báo MQTT TLS
│   │   ├── root_ca.h          # Chứng chỉ TLS HiveMQ Cloud
│   │   ├── secrets.example.h  # Mẫu cấu hình WiFi/MQTT/Token
│   │   ├── sensors_actuators.h
│   │   └── wifi_manager.h
│   ├── src/
│   │   ├── main.cpp           # Điều phối setup() & loop()
│   │   ├── mqtt_handler.cpp   # Kết nối HiveMQ Cloud & xử lý lệnh
│   │   ├── sensors_actuators.cpp # Đọc cảm biến (DHT22, BH1750, HX711...) & AUTO
│   │   └── wifi_manager.cpp   # WiFi STA/AP Mode & scan SSID
│   └── platformio.ini
└── Web/
    ├── server/                # Backend NodeJS + MySQL + MQTT
    │   ├── config/db.js
    │   ├── middleware/auth.js
    │   ├── routes/
    │   ├── services/          # mailService.js, mqttService.js, zaloService.js
    │   ├── schema.sql         # Cấu trúc bảng MySQL
    │   ├── .env.example
    │   └── server.js
    └── client/                # Frontend Vite + ReactJS (Light Theme)
        ├── src/components/    # CoopVisual.jsx (mô phỏng chuồng gà)
        ├── src/pages/
        ├── src/services/
        ├── vite.config.js
        └── package.json
```

## Hướng dẫn cài đặt & chạy

### 1. Cơ sở dữ liệu (MySQL Local hoặc Aiven MySQL Cloud)
- Import file `Web/server/schema.sql` vào MySQL (hoặc Aiven `defaultdb` kèm chứng chỉ `Web/server/config/aiven-ca.pem` và đặt `DB_SSL=true` trong `.env`).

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
