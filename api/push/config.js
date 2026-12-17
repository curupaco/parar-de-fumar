const { getVapidConfig, isPushServerConfigured } = require('../_pushAuth');

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isPushServerConfigured()) {
    return res.status(200).json({ enabled: false, publicKey: null });
  }

  const { publicKey } = getVapidConfig();
  return res.status(200).json({ enabled: true, publicKey });
};
