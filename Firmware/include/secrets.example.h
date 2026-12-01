#pragma once

// Default WiFi credentials (overridden by AP Mode WebServer saved in NVS)
#define DEFAULT_WIFI_SSID "YOUR_WIFI_SSID"
#define DEFAULT_WIFI_PASS "YOUR_WIFI_PASSWORD"

// HiveMQ Cloud MQTT Broker (TLS Port 8883)
#define MQTT_BROKER "your-cluster.s1.eu.hivemq.cloud"
#define MQTT_PORT 8883
#define MQTT_USER "smartpoultry_device"
#define MQTT_PASS "YourStrongPassword123!"
#define MQTT_CLIENT_ID "esp32-smart-poultry-01"

// Shared secret for command integrity verification
#define DEVICE_AUTH_TOKEN "sp_device_secret_2026"
