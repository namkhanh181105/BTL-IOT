#include "wifi_manager.h"
#include "config.h"
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>

#if __has_include("secrets.h")
  #include "secrets.h"
#else
  #include "secrets.example.h"
#endif

static Preferences prefs;
static WebServer apServer(80);
static bool apModeActive = false;
static uint32_t btnPressStartMs = 0;
static String wifiSsid = "";
static String wifiPass = "";

static const char* AP_SSID = "SmartPoultry-Setup";
static const char* AP_PASS = "12345678";

static String buildAPHtml() {
  int n = WiFi.scanNetworks();
  String options = "";
  if (n <= 0) {
    options = "<option value=''>Không tìm thấy mạng WiFi nào</option>";
  } else {
    for (int i = 0; i < n; i++) {
      String ssid = WiFi.SSID(i);
      int rssi = WiFi.RSSI(i);
      options += "<option value='" + ssid + "'>" + ssid + " (" + String(rssi) + " dBm)</option>";
    }
  }

  String html = R"rawliteral(
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Smart Poultry - Cấu hình WiFi</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f8fafc; color: #0f172a; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }
    .card { background: #ffffff; padding: 24px; border-radius: 12px; width: 90%; max-width: 380px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
    h2 { margin-top: 0; color: #0284c7; text-align: center; }
    label { display: block; margin-top: 12px; font-size: 14px; color: #475569; font-weight: bold; }
    select, input { width: 100%; padding: 10px; margin-top: 6px; border-radius: 6px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; box-sizing: border-box; }
    button { width: 100%; padding: 12px; margin-top: 16px; border: none; border-radius: 6px; background: #0284c7; color: #fff; font-weight: bold; cursor: pointer; font-size: 15px; }
    button:hover { background: #0369a1; }
    .btn-scan { background: #64748b; margin-top: 10px; }
    .btn-scan:hover { background: #475569; }
    .note { font-size: 12px; color: #64748b; margin-top: 14px; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Smart Poultry WiFi</h2>
    <form action="/save" method="POST">
      <label>Chọn mạng WiFi (Đã quét)</label>
      <select name="ssid" required>)rawliteral";

  html += options;

  html += R"rawliteral(</select>
      <label>Mật khẩu WiFi</label>
      <input type="password" name="pass" placeholder="Nhập mật khẩu WiFi...">
      <button type="submit">Lưu & Kết nối lại</button>
    </form>
    <form action="/" method="GET">
      <button type="submit" class="btn-scan">Quét lại WiFi</button>
    </form>
    <p class="note">Thiết bị sẽ tự khởi động lại sau khi lưu cấu hình.</p>
  </div>
</body>
</html>
)rawliteral";

  return html;
}

static void startAPMode() {
  apModeActive = true;
  WiFi.disconnect(true);
  WiFi.mode(WIFI_AP_STA); // WIFI_AP_STA để vừa phát AP vừa scan được WiFi
  WiFi.softAP(AP_SSID, AP_PASS);
  IPAddress ip = WiFi.softAPIP();

  Serial.println("=========================================");
  Serial.println("[AP MODE] Đã kích hoạt chế độ cấu hình WiFi!");
  Serial.print("[AP MODE] SSID:     ");
  Serial.println(AP_SSID);
  Serial.print("[AP MODE] Password: ");
  Serial.println(AP_PASS);
  Serial.print("[AP MODE] IP:       ");
  Serial.println(ip);
  Serial.println("=========================================");

  apServer.on("/", HTTP_GET, []() {
    apServer.send(200, "text/html", buildAPHtml());
  });

  apServer.on("/save", HTTP_POST, []() {
    String newSsid = apServer.arg("ssid");
    String newPass = apServer.arg("pass");
    if (newSsid.length() > 0) {
      prefs.begin("poultry", false);
      prefs.putString("ssid", newSsid);
      prefs.putString("pass", newPass);
      prefs.end();
      apServer.send(200, "text/html", "<h3>Đã lưu WiFi! Đang khởi động lại ESP32...</h3>");
      delay(1500);
      ESP.restart();
    } else {
      apServer.send(400, "text/plain", "SSID không hợp lệ");
    }
  });

  apServer.begin();
}

void initWiFiManager() {
  pinMode(PIN_WIFI_RESET_BTN, INPUT_PULLUP);
  prefs.begin("poultry", true);
  wifiSsid = prefs.getString("ssid", DEFAULT_WIFI_SSID);
  wifiPass = prefs.getString("pass", DEFAULT_WIFI_PASS);
  prefs.end();
  connectWiFiSTA();
}

void connectWiFiSTA() {
  if (apModeActive) return;
  if (WiFi.status() == WL_CONNECTED) return;

  if (wifiSsid == "YOUR_WIFI_SSID" || wifiSsid.length() == 0) {
    startAPMode();
    return;
  }

  WiFi.mode(WIFI_STA);
  WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
  Serial.print("[WiFi] Connecting to ");
  Serial.println(wifiSsid);
}

void handleWiFiManagerLoop() {
  if (digitalRead(PIN_WIFI_RESET_BTN) == LOW) {
    if (btnPressStartMs == 0) btnPressStartMs = millis();
    else if (!apModeActive && (millis() - btnPressStartMs > 2000)) {
      startAPMode();
    }
  } else {
    btnPressStartMs = 0;
  }

  if (apModeActive) {
    apServer.handleClient();
  }
}

bool isAPModeActive() {
  return apModeActive;
}

bool isWiFiConnected() {
  return WiFi.status() == WL_CONNECTED;
}
