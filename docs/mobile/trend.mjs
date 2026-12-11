const day = (at) => new Date(at).toISOString().slice(0, 10);
export function trend(points, now = Date.now()) {
  const daily = new Map();
  for (const p of points) if (Number.isFinite(p.price) && p.price > 0 && p.currency === 'BRL' && Number.isFinite(p.at) && p.at <= now && now - p.at <= 90 * 864e5) daily.set(day(p.at), p);
  const series = [...daily.values()].sort((a, b) => a.at - b.at);
  const base = { series, currency: 'BRL', method: 'daily-linear-trend-v1', horizonDays: 7, calibrated: false };
  if (series.length < 7 || series.at(-1).at - series[0].at < 14 * 864e5) return { ...base, status: 'insufficient_history', forecast: [] };
  if (now - series.at(-1).at > 3 * 864e5) return { ...base, status: 'stale_history', forecast: [] };
  const origin = series[0].at, xs = series.map((p) => (p.at - origin) / 864e5), ys = series.map((p) => p.price);
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const mx = mean(xs), my = mean(ys), denom = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / denom;
  const residual = Math.sqrt(ys.reduce((s, y, i) => s + (y - (my + slope * (xs[i] - mx))) ** 2, 0) / (ys.length - 2));
  const last = ys.at(-1), delta = slope * 7 / last;
  if (Math.abs(delta) > .2 || residual / my > .15) return { ...base, status: 'unstable_history', forecast: [] };
  const forecast = Array.from({ length: 7 }, (_, i) => {
    const at = series.at(-1).at + (i + 1) * 864e5, x = (at - origin) / 864e5;
    const price = my + slope * (x - mx), width = Math.max(last * .03, 2 * residual * Math.sqrt(1 + 1 / xs.length + (x - mx) ** 2 / denom));
    return { at, estimate: Math.round(price * 100) / 100, low: Math.max(0, Math.round((price - width) * 100) / 100), high: Math.round((price + width) * 100) / 100 };
  });
  return { ...base, status: 'indicative', direction: delta < -.02 ? 'down' : delta > .02 ? 'up' : 'stable', forecast };
}
