async function sendTelegramAlert(messageText) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    return false;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `[Smart Poultry] ${messageText}`,
      }),
    });
    const data = await response.json();
    if (!data.ok) {
      console.error('[Telegram] API error:', data.description || data);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[Telegram] Failed to send message:', err.message);
    return false;
  }
}

module.exports = { sendTelegramAlert };
