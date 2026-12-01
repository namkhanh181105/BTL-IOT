CREATE DATABASE IF NOT EXISTS smart_poultry CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smart_poultry;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  role ENUM('admin', 'operator', 'viewer') NOT NULL DEFAULT 'viewer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sensor_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  temperature FLOAT,
  humidity FLOAT,
  light_lux FLOAT,
  water_pct INT,
  air_raw INT,
  motion TINYINT(1) DEFAULT 0,
  mode VARCHAR(16) DEFAULT 'AUTO',
  fan_state TINYINT(1) DEFAULT 0,
  heater_state TINYINT(1) DEFAULT 0,
  pump_state TINYINT(1) DEFAULT 0,
  light_state TINYINT(1) DEFAULT 0,
  servo_open TINYINT(1) DEFAULT 0,
  alarm_active TINYINT(1) DEFAULT 0,
  rssi INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_created_at (created_at)
);

CREATE TABLE IF NOT EXISTS thresholds (
  id INT PRIMARY KEY DEFAULT 1,
  temp_high FLOAT NOT NULL DEFAULT 35.0,
  temp_low FLOAT NOT NULL DEFAULT 12.0,
  hum_high FLOAT NOT NULL DEFAULT 90.0,
  air_high INT NOT NULL DEFAULT 3500,
  water_low INT NOT NULL DEFAULT 20,
  fan_on_c FLOAT NOT NULL DEFAULT 30.0,
  heater_on_c FLOAT NOT NULL DEFAULT 18.0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO thresholds (id) VALUES (1);

-- Tài khoản admin mặc định (mật khẩu: admin123)
INSERT IGNORE INTO users (username, email, password_hash, full_name, role)
VALUES ('admin', 'admin@smartpoultry.local', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Quản trị viên', 'admin');

CREATE TABLE IF NOT EXISTS alerts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  alert_type VARCHAR(50) NOT NULL,
  severity ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'warning',
  message TEXT NOT NULL,
  email_sent TINYINT(1) DEFAULT 0,
  acknowledged TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  username VARCHAR(50) NULL,
  action VARCHAR(100) NOT NULL,
  details TEXT,
  ip_address VARCHAR(45),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
