'use strict';

const { analyzeClaimText } = require('../lib/analyze');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const data = req.body;

  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  if (typeof data.text !== 'string' || data.text.trim() === '') {
    return res.status(400).json({ error: 'Missing claim text' });
  }

  try {
    return res.status(200).json(analyzeClaimText(data));
  } catch (err) {
    return res.status(500).json({ error: 'Analysis failed' });
  }
};
