// One observation per HTTP request to the provider. Store only counters.
function tokenCount(usage) {
  if (!usage) return null;
  if (Number.isSafeInteger(usage.total_tokens) && usage.total_tokens >= 0) return usage.total_tokens;
  const input = usage.input_tokens ?? usage.prompt_tokens;
  const output = usage.output_tokens ?? usage.completion_tokens;
  return [input, output].every(n => Number.isSafeInteger(n) && n >= 0) ? input + output : null;
}

export async function readUsage(response) {
  const type = response.headers.get('content-type') || '';
  const stream = type.includes('text/event-stream');
  if (!stream && !type.includes('json')) return null;
  const reader = response.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let buffer = '';
  let scanned = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, {stream: true});
      scanned += value?.byteLength || 0;
      if (buffer.length > 4 * 1024 * 1024 || scanned > 32 * 1024 * 1024) return null;
      if (stream) {
        const lines = buffer.split('\n');
        buffer = done ? '' : lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data:') || !line.includes('"usage"')) continue;
          try {
            const event = JSON.parse(line.slice(5));
            const count = tokenCount(event.response?.usage || event.usage);
            if (count !== null) return count;
          } catch { /* Other event types can contain partial text. */ }
        }
      }
      if (done) return stream ? null : tokenCount(JSON.parse(buffer).usage);
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

function observe(area, started, ok, response) {
  try {
    const env = globalThis.Deno?.env;
    const url = env?.get('SUPABASE_URL');
    const key = env?.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return;
    let copy;
    try { copy = response?.clone(); } catch { /* Count calls even without a readable response. */ }
    const write = async () => {
      let tokens = null;
      try { if (copy) tokens = await readUsage(copy); } catch { /* Token data can be absent. */ }
      const result = await fetch(url + '/rest/v1/rpc/registrar_chamada_ia', {
        method: 'POST',
        headers: {apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json'},
        body: JSON.stringify({p_area: area, p_inicio: started, p_sucesso: ok, p_tokens: tokens}),
        signal: AbortSignal.timeout(8000)
      });
      if (!result.ok) throw new Error('registro indisponível');
    };
    const pending = write().catch(() => console.warn('Medição de uso de IA indisponível.'));
    globalThis.EdgeRuntime?.waitUntil?.(pending);
  } catch { /* Metering must never interrupt the original request. */ }
}

export async function meterOpenAI(area, send, url, options) {
  const started = new Date().toISOString();
  let response;
  try {
    response = await send(url, options);
    return response;
  } finally {
    observe(area, started, Boolean(response?.ok), response);
  }
}
