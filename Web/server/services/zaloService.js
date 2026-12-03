async function sendZaloAlert(messageText) {
  const accessToken = process.env.ZALO_OA_ACCESS_TOKEN;
  const userId = process.env.ZALO_RECIPIENT_USER_ID;

  if (!accessToken || !userId) {
    return false;
  }

  try {
    const response = await fetch('https://openapi.zalo.me/v3.0/oa/message/cs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        access_token: accessToken,
      },
      body: JSON.stringify({
        recipient: { user_id: userId },
        message: { text: `[Smart Poultry] ${messageText}` },
      }),
    });

    const data = await response.json();
    if (data.error !== 0) {
      console.error('[Zalo] API error:', data.message || data);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[Zalo] Failed to send message:', err.message);
    return false;
  }
}

module.exports = { sendZaloAlert };
