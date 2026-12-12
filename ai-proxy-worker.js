// Cloudflare Worker — proxy sécurisé GreenFlow AI
// 1. dash.cloudflare.com → Workers → Créer → collez ce code
// 2. Paramètres → Variables → Secret : ANTHROPIC_API_KEY = votre clé
// 3. Remplacez ALLOWED_ORIGIN par l'adresse de votre site
const ALLOWED_ORIGIN = 'https://votre-site.exemple';
const MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'];
export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': ALLOWED_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || req.headers.get('Origin') !== ALLOWED_ORIGIN) return new Response('Interdit', { status: 403, headers: cors });
    const { model, system, messages, schema } = await req.json();
    const m = MODELS.includes(model) ? model : MODELS[0];
    const body = { model: m, max_tokens: 8000, system: String(system).slice(0, 60000), messages: (messages || []).slice(-24), output_config: { effort: 'low' } };
    const headers = { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2026-10-21' };
    if (schema) body.output_config.format = { type: 'json_schema', schema };
    if (m !== 'claude-haiku-5-5') { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; body.fallbacks = 'default'; }
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) return new Response(JSON.stringify(j), { status: r.status, headers: { ...cors, 'content-type': 'application/json' } });
    const reply = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return new Response(JSON.stringify({ reply, stop_reason: j.stop_reason, model: j.model }), { headers: { ...cors, 'content-type': 'application/json' } });
  }
};
