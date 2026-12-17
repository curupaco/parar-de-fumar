const crypto = require('crypto');

function cleanEnv(val) {
  return String(val || '')
    .trim()
    .replace(/^["']+|["']+$/g, '');
}

function getVapidConfig() {
  return {
    publicKey: cleanEnv(process.env.VAPID_PUBLIC_KEY),
    privateKey: cleanEnv(process.env.VAPID_PRIVATE_KEY),
    subject: cleanEnv(process.env.VAPID_SUBJECT || 'mailto:noreply@parardefumar.app'),
  };
}

function getQstashConfig() {
  return {
    token: cleanEnv(process.env.QSTASH_TOKEN),
    baseUrl: cleanEnv(process.env.QSTASH_URL || 'https://qstash.upstash.io').replace(/\/+$/, ''),
  };
}

function isPushServerConfigured() {
  const vapid = getVapidConfig();
  const qstash = getQstashConfig();
  return Boolean(vapid.publicKey && vapid.privateKey && qstash.token);
}

function getWebhookSecret() {
  const { privateKey } = getVapidConfig();
  return crypto
    .createHmac('sha256', privateKey)
    .update('parar-de-fumar-qstash-v1')
    .digest('hex');
}

function verifyWebhookSecret(received) {
  if (typeof received !== 'string' || !received) return false;
  const expected = getWebhookSecret();
  const a = Buffer.from(received, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getPublicOrigin(req) {
  if (process.env.APP_PUBLIC_URL) {
    return process.env.APP_PUBLIC_URL.trim().replace(/\/+$/, '');
  }
  const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (forwardedHost) {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
  }
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '';
  return `https://${vercelHost}`.replace(/\/+$/, '');
}

function parseJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

module.exports = {
  getVapidConfig,
  getQstashConfig,
  isPushServerConfigured,
  getWebhookSecret,
  verifyWebhookSecret,
  getPublicOrigin,
  parseJsonBody,
};
