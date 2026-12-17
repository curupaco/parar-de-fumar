const {
  getPublicOrigin,
  getQstashConfig,
  getWebhookSecret,
  isPushServerConfigured,
  parseJsonBody,
} = require('../_pushAuth');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (!isPushServerConfigured()) {
    return res.status(503).json({ ok: false, error: 'Web Push server not configured' });
  }

  const qstash = getQstashConfig();
  const payload = parseJsonBody(req);
  const {
    subscription,
    deliverAt,
    title,
    body,
    tag,
    url,
    cancelMessageId,
    cancelOnly,
  } = payload;

  if (typeof cancelMessageId === 'string' && /^[a-zA-Z0-9_-]{4,128}$/.test(cancelMessageId)) {
    try {
      await fetch(`${qstash.baseUrl}/v2/messages/${encodeURIComponent(cancelMessageId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${qstash.token}`,
        },
      });
    } catch {
      // Ignore already-delivered or missing message errors
    }
  }

  if (cancelOnly || !deliverAt) {
    return res.status(200).json({ ok: true, cancelled: true });
  }

  if (
    !subscription ||
    typeof subscription.endpoint !== 'string' ||
    !subscription.keys ||
    typeof subscription.keys.p256dh !== 'string' ||
    typeof subscription.keys.auth !== 'string'
  ) {
    return res.status(400).json({ ok: false, error: 'Invalid push subscription' });
  }

  try {
    const parsed = new URL(subscription.endpoint);
    if (parsed.protocol !== 'https:') {
      return res.status(400).json({ ok: false, error: 'Invalid subscription endpoint protocol' });
    }
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid subscription endpoint URL' });
  }

  if (typeof title !== 'string' || title.trim().length === 0 || title.length > 120) {
    return res.status(400).json({ ok: false, error: 'Invalid notification title' });
  }

  if (typeof body !== 'string' || body.trim().length === 0 || body.length > 300) {
    return res.status(400).json({ ok: false, error: 'Invalid notification body' });
  }

  if (
    typeof deliverAt !== 'number' ||
    !Number.isFinite(deliverAt) ||
    deliverAt > Date.now() + 7 * 86_400_000
  ) {
    return res.status(400).json({ ok: false, error: 'Invalid deliverAt timestamp' });
  }

  const targetUrl = `${getPublicOrigin(req)}/api/push/send`;
  const notBeforeSec = Math.max(Math.floor(Date.now() / 1000), Math.ceil(deliverAt / 1000));

  try {
    const qstashRes = await fetch(`${qstash.baseUrl}/v2/publish/${targetUrl}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${qstash.token}`,
        'Content-Type': 'application/json',
        'Upstash-Not-Before': String(notBeforeSec),
        'Upstash-Retries': '2',
        'Upstash-Forward-x-push-secret': getWebhookSecret(),
      },
      body: JSON.stringify({
        subscription,
        title: title.trim(),
        body: body.trim(),
        tag: typeof tag === 'string' ? tag.slice(0, 64) : undefined,
        url: typeof url === 'string' && url.startsWith('/') ? url : '/',
      }),
    });

    if (!qstashRes.ok) {
      return res.status(502).json({ ok: false, error: 'Failed to schedule push' });
    }

    const qstashJson = await qstashRes.json();
    return res.status(200).json({ ok: true, messageId: qstashJson.messageId });
  } catch {
    return res.status(502).json({ ok: false, error: 'Failed to schedule push' });
  }
};
