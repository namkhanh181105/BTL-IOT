#pragma once

void initMQTT();
void handleMQTTLoop();
bool isMQTTConnected();
void connectMQTT();
void publishTelemetry();
void publishAck(const char* status, const char* msg);
