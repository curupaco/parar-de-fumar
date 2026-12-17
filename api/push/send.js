const {
  getVapidConfig,
  isPushServerConfigured,
  parseJsonBody,
  verifyWebhookSecret,
} = require('../_pushAuth');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (!isPushServerConfigured()) {
    return res.status(503).json({ ok: false, error: 'Web Push server not configured' });
  }

  const secretHeader = req.headers['x-push-secret'];
  const receivedSecret = Array.isArray(secretHeader) ? secretHeader[0] : secretHeader;
  if (!verifyWebhookSecret(receivedSecret)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  const { subscription, title, body, tag, url } = parseJsonBody(req);
  if (!subscription || typeof subscription.endpoint !== 'string') {
    return res.status(400).json({ ok: false, error: 'Invalid subscription' });
  }

  try {
    const wpModule = await import('web-push');
    const webPush = wpModule.default || wpModule;

    const vapid = getVapidConfig();
    webPush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

    await webPush.sendNotification(
      subscription,
      JSON.stringify({
        title: title || 'PARAR DE FUMAR',
        body: body || '',
        tag: tag || 'parar-de-fumar',
        url: url || '/',
      }),
      {
        TTL: 3600,
        urgency: 'high',
        vapidDetails: vapid,
      }
    );
    return res.status(200).json({ ok: true });
  } catch (err) {
    const statusCode = err && typeof err === 'object' ? err.statusCode : undefined;
    if (statusCode === 404 || statusCode === 410) {
      return res.status(200).json({ ok: false, expired: true, statusCode });
    }
    const rawDetail = err && typeof err === 'object' ? err.body || err.message : '';
    return res.status(500).json({
      ok: false,
      error: 'Failed to send push notification',
      statusCode,
      detail: String(rawDetail || '').slice(0, 200),
    });
  }
};
