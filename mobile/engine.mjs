// Parse the existing Mizan SSE protocol without losing chunks or UTF-8 boundaries.
export async function readEvents(body, onEvent) {
  const decoder = new TextDecoder(); let pending = '';
  const consume = () => {
    pending = pending.replace(/\r\n/g, '\n'); let end;
    while ((end = pending.indexOf('\n\n')) >= 0) {
      const block = pending.slice(0, end); pending = pending.slice(end + 2);
      const event = block.match(/^event:\s*(.*)$/m)?.[1];
      const data = block.split('\n').filter((s) => s.startsWith('data:')).map((s) => s.slice(5).trimStart()).join('\n');
      if (event && data) onEvent(event, JSON.parse(data));
    }
  };
  for await (const chunk of body) { pending += decoder.decode(chunk, { stream: true }); consume(); }
  pending += decoder.decode(); consume();
}
export async function collect(base, query, signal, fetcher = fetch) {
  const r = await fetcher(`${base}/api/buscar?q=${encodeURIComponent(query)}`, { signal });
  if (!r.ok) throw new Error('engine_unavailable');
  const results = []; let done = false;
  await readEvents(r.body, (event, data) => { if (event === 'loja') results.push(data); if (event === 'fim') done = true; });
  if (!done) throw new Error('engine_interrupted');
  return results;
}
