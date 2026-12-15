module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST to submit a request.' });
  }

  const { APPS_SCRIPT_URL, INQUIRY_SHARED_TOKEN } = process.env;
  if (!APPS_SCRIPT_URL || !INQUIRY_SHARED_TOKEN) {
    return res.status(503).json({ ok: false, error: 'Visit requests are temporarily unavailable.' });
  }

  let data;
  try {
    data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid inquiry details.' });
  }

  try {
    const url = new URL(APPS_SCRIPT_URL.trim());
    if (url.origin !== 'https://script.google.com' || !/^\/macros\/s\/[^/]+\/exec$/.test(url.pathname)) throw new Error();
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, token: INQUIRY_SHARED_TOKEN }),
      signal: AbortSignal.timeout(20000)
    });
    if (!upstream.ok) throw new Error();
    const result = await upstream.json();
    if (typeof result?.ok !== 'boolean' || result.error === 'Unauthorized request.') throw new Error();
    return res.status(result.ok ? 200 : 400).json(result);
  } catch {
    return res.status(502).json({ ok: false, error: 'We couldn’t verify your submission. Please try again in a moment.' });
  }
};
