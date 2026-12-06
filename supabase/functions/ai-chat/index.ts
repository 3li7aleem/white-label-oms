import { createClient } from 'npm:@supabase/supabase-js@2';

// Staff-only proxy to NVIDIA hosted models (OpenAI-compatible). The key lives only in the
// NVIDIA_API_KEY function secret; the model is chosen server-side (fast: Nemotron Nano Omni, heavy: Kimi, each falls back to the other).
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Cache-Control': 'no-store',
};
const reply = (status: number, data: object) => Response.json(data, { status, headers });
const FAST = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
const HEAVY = 'moonshotai/kimi-k3.1-pro';
const ALLOWED = [FAST, HEAVY];
const MAX_IMAGE_CHARS = 8_000_000;
const MAX_CHARS = 120000;

const VOICES = ['Kore', 'Aoede', 'Zephyr', 'Puck', 'Charon', 'Fenrir', 'Leda', 'Orus', 'Algieba', 'Alnilam'];
const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];
function wav(pcm: Uint8Array, rate = 24000): Uint8Array {
  const h = new ArrayBuffer(44); const v = new DataView(h);
  const w = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h), 0); out.set(pcm, 44); return out;
}
// Staff-only Arabic speech through Gemini TTS. Returns WAV (client may re-encode). Key only in GEMINI_API_KEY.
async function handleGemini(body: any): Promise<Response> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return reply(503, { error: 'not_configured' });
  if (body?.action === 'models') {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    const j = await r.json().catch(() => ({}));
    return reply(200, { status: r.status, tts: (j.models || []).map((m: any) => m.name).filter((n: string) => /tts/i.test(n)), error: j.error?.message });
  }
  const text = String(body?.text || '').trim().slice(0, 600);
  if (!text) return reply(400, { error: 'bad_request' });
  const voice = VOICES.includes(body?.voice) ? body.voice : 'Kore';
  const only = TTS_MODELS.includes(body?.ttsModel) ? [body.ttsModel] : TTS_MODELS;
  const prompt = `Say in a calm, warm, natural Arabic voice at a steady pace: ${text}`;
  const tried: any[] = [];
  for (const model of only) {
    const t0 = Date.now();
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }),
      signal: AbortSignal.timeout(40000),
    }).catch(() => null);
    if (!r) { tried.push({ model, status: 0 }); continue; }
    const j = await r.json().catch(() => ({}));
    const data = j?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
    tried.push({ model, status: r.status, ms: Date.now() - t0, msg: String(j?.error?.message || '').slice(0, 140) });
    if (r.ok && data) return new Response(wav(Uint8Array.from(atob(data), c => c.charCodeAt(0))), { headers: { ...headers, 'Content-Type': 'audio/wav', 'X-Model': model, 'X-Ms': String(Date.now() - t0) } });
    if (r.status === 429 || r.status === 400 || r.status === 403) break;
  }
  return reply(502, { error: 'upstream', tried });
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  try {
    const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: req.headers.get('authorization') || '' } },
    });
    const { data: identity, error: identityError } = await caller.rpc('current_staff_identity').maybeSingle();
    if (identityError || !identity) return reply(401, { error: 'unauthorized' });

    const body = await req.json();
    if (body?.action === 'tts' || body?.action === 'models') return await handleGemini(body);
    const nvidiaKey = Deno.env.get('NVIDIA_API_KEY');
    if (!nvidiaKey) return reply(503, { error: 'not_configured' });
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const clean = messages
      .filter((m: any) => m && ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string')
      .map((m: any) => ({ role: m.role, content: m.content }));
    if (!clean.length || clean.reduce((n: number, m: any) => n + m.content.length, 0) > MAX_CHARS) {
      return reply(400, { error: 'bad_request' });
    }
    const images = (Array.isArray(body?.images) ? body.images : [])
      .filter((i: any) => i && /^image\/(png|jpe?g|webp|gif)$/.test(String(i.mimeType)) && typeof i.base64Data === 'string')
      .slice(0, 4);
    if (images.reduce((n: number, i: any) => n + i.base64Data.length, 0) > MAX_IMAGE_CHARS) return reply(413, { error: 'too_large' });
    if (images.length) {
      const last = clean[clean.length - 1];
      last.content = [
        { type: 'text', text: last.content },
        ...images.map((i: any) => ({ type: 'image_url', image_url: { url: `data:${i.mimeType};base64,${i.base64Data}` } })),
      ];
    }
    const temperature = Math.min(1, Math.max(0, Number(body?.temperature ?? 0.2)));
    const maxTokens = Math.min(4096, Math.max(64, Number(body?.maxTokens ?? 2048)));

    // The client picks a tier or one of the two allowed models; nothing else is accepted.
    const pick = String(body?.model || body?.tier || 'fast');
    const first = ALLOWED.includes(pick) ? pick : pick === 'heavy' ? HEAVY : FAST;
    const models = [first, ...[first === HEAVY ? FAST : HEAVY].filter(m => m !== first)];
    if (body?.noFallback === true) models.length = 1;
    const call = (model: string, ms: number) => fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + nvidiaKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        model, messages: clean, temperature, max_tokens: maxTokens, stream: false,
        ...(model === HEAVY ? { reasoning_effort: 'low' } : {}),
      }),
      signal: AbortSignal.timeout(ms),
    });
    // Free hosted models are sometimes busy (503) or answer empty: try the other model.
    let upstream: Response | null = null;
    let text: unknown = null;
    for (const model of models) {
      try {
        let res = await call(model, 55000);
        if (res.status === 400 && model === HEAVY) res = await call(model, 55000);
        upstream = res;
        if (res.status === 429) break;
        if (!res.ok) continue;
        text = (await res.json())?.choices?.[0]?.message?.content;
        if (typeof text === 'string' && text.trim()) break;
      } catch { upstream = null; }
    }
    if (!upstream) return reply(504, { error: 'timeout' });
    if (upstream.status === 429) return reply(429, { error: 'rate_limited' });
    if (!upstream.ok) return reply(502, { error: 'upstream', status: upstream.status });
    if (typeof text !== 'string' || !text.trim()) return reply(502, { error: 'empty' });
    return reply(200, { text });
  } catch { return reply(503, { error: 'unavailable' }); }
});
