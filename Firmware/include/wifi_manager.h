#pragma once

#include <Arduino.h>

void initWiFiManager();
void handleWiFiManagerLoop();
bool isAPModeActive();
bool isWiFiConnected();
void connectWiFiSTA();
