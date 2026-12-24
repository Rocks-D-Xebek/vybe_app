// Cloudflare Pages: receives the "Tell me when it's ready" form and saves the email in the VYBE database.
// Everything else is served as a normal page. The key is the public app key (same as app.json).
const DB = 'https://zjuqqifvonuansobsjjp.supabase.co/rest/v1/rpc/join_waitlist';
const KEY = 'sb_publishable_If4aEqT6ee84fqMYbcw5fg_EDrejnvk';
const say = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/notify') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return say(405, { error: 'Use the form on govybe.fit.' });
    // Only our own page may send the form
    if (request.headers.get('Origin') !== url.origin) return say(403, { error: 'Use the form on govybe.fit.' });
    const text = await request.text();
    let form = null;
    try { form = text.length < 2000 ? JSON.parse(text) : null; } catch {}
    if (!form || typeof form.email !== 'string') return say(400, { error: 'Check your email address.' });
    if (form.website) return say(200, { ok: true });   // hidden field that only bots fill in
    try {
      const r = await fetch(DB, {
        method: 'POST',
        headers: { apikey: KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_email: form.email, p_tester: form.tester === true }),
      });
      if (r.ok) return say(200, { ok: true });
      const e = await r.json().catch(() => ({}));
      if (e.code === 'P0001') return say(400, { error: e.message });   // our own words from the database
    } catch {}
    return say(503, { error: "That didn't work. Please try again in a minute." });
  },
};
