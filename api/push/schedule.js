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
    delaySeconds,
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

  if (cancelOnly || (!deliverAt && !delaySeconds)) {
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

  const hasValidDelay =
    typeof delaySeconds === 'number' &&
    Number.isFinite(delaySeconds) &&
    delaySeconds >= 1 &&
    delaySeconds <= 7 * 86_400;

  const hasValidDeliverAt =
    typeof deliverAt === 'number' &&
    Number.isFinite(deliverAt) &&
    deliverAt <= Date.now() + 7 * 86_400_000;

  if (!hasValidDelay && !hasValidDeliverAt) {
    return res.status(400).json({ ok: false, error: 'Invalid schedule time' });
  }

  const targetUrl = `${getPublicOrigin(req)}/api/push/send`;
  const timingHeader = hasValidDelay
    ? { 'Upstash-Delay': `${Math.round(delaySeconds)}s` }
    : {
        'Upstash-Not-Before': String(
          Math.max(Math.floor(Date.now() / 1000), Math.ceil(deliverAt / 1000))
        ),
      };

  try {
    const qstashRes = await fetch(`${qstash.baseUrl}/v2/publish/${targetUrl}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${qstash.token}`,
        'Content-Type': 'application/json',
        ...timingHeader,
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
      const errText = await qstashRes.text().catch(() => '');
      return res.status(502).json({
        ok: false,
        error: `QStash HTTP ${qstashRes.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`,
        qstashUrl: qstash.baseUrl,
      });
    }

    const qstashJson = await qstashRes.json();
    return res.status(200).json({ ok: true, messageId: qstashJson.messageId });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'QStash network error',
    });
  }
};
