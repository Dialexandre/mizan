import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { trend } from '../docs/mobile/trend.mjs';
export { trend };
import { PLANS, COMMERCE, TRIAL, REWARDED } from '../docs/mobile/plans.mjs';

export const CATALOG = Object.freeze({
  free: { dailySearches: 5, watches: 3, intervalHours: 6, countries: ['BR'], ads: true },
  pro: { monthlySearches: 300, watches: 30, intervalHours: 1, countries: ['BR'], ads: false },
  proposals: { plans: PLANS, quotasProvisional: COMMERCE.quotasProvisional },
  revenueModel: COMMERCE.model,
  trial: TRIAL,
  rewarded: REWARDED,
  commerceEnabled: false,
  markets: [{ code: 'BR', status: 'live', currency: 'BRL' }, { code: 'MX', status: 'planned', currency: 'MXN' }, { code: 'AR', status: 'planned', currency: 'ARS' }, { code: 'CL', status: 'planned', currency: 'CLP' }, { code: 'CO', status: 'planned', currency: 'COP' }],
});
export const hash = (s) => createHash('sha256').update(s).digest('hex');
const day = (now) => new Date(now).toISOString().slice(0, 10);
export function problem(code, status = 400) { return Object.assign(new Error(code), { status }); }
export function validQuery(q) {
  if (typeof q !== 'string' || !q.trim() || q.length > 160) throw problem('invalid_query');
  return q.trim().replace(/\s+/g, ' ');
}
export function searchCost(q) { return validQuery(q).split(/[+,]/).filter((p) => p.trim()).length; }
export function productKey(item) {
  // Exact listing title + units + currency: never merge a 127V/220V or 128GB/256GB series.
  return hash(`BRL|${String(item.nome).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()}`);
}

export class Store {
  constructor(path = ':memory:', clock = Date.now) {
    this.clock = clock; this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, token_hash TEXT UNIQUE, lang TEXT DEFAULT 'pt', consent INTEGER DEFAULT 0, created INTEGER);
      CREATE TABLE IF NOT EXISTS usage (profile TEXT, day TEXT, used INTEGER DEFAULT 0, PRIMARY KEY(profile,day));
      CREATE TABLE IF NOT EXISTS requests (profile TEXT, id TEXT, query TEXT, cost INTEGER, state TEXT, created INTEGER, PRIMARY KEY(profile,id));
      CREATE TABLE IF NOT EXISTS watches (id TEXT PRIMARY KEY, profile TEXT, query TEXT, target REAL, hours INTEGER, enabled INTEGER DEFAULT 1, checked INTEGER DEFAULT 0, product_key TEXT, last REAL, UNIQUE(profile,query));
      CREATE TABLE IF NOT EXISTS observations (watch TEXT, product_key TEXT, price REAL, currency TEXT, store TEXT, url TEXT, at INTEGER, PRIMARY KEY(watch,at));
      CREATE TABLE IF NOT EXISTS alerts (id TEXT PRIMARY KEY, profile TEXT, watch TEXT, query TEXT, price REAL, previous REAL, store TEXT, url TEXT, created INTEGER, read INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS devices (profile TEXT, token TEXT UNIQUE, PRIMARY KEY(profile,token));
      CREATE TABLE IF NOT EXISTS history (profile TEXT, query TEXT, payload TEXT, created INTEGER, PRIMARY KEY(profile,query));`);
  }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  createProfile(lang = 'pt') {
    const id = randomUUID(), token = randomBytes(32).toString('base64url');
    this.db.prepare('INSERT INTO profiles (id, token_hash, lang, created) VALUES (?,?,?,?)').run(id, hash(token), ['pt', 'en', 'es'].includes(lang) ? lang : 'pt', this.clock());
    return { id, token };
  }
  auth(token) { return typeof token === 'string' && token.length <= 128 ? this.db.prepare('SELECT id,lang,consent FROM profiles WHERE token_hash=?').get(hash(token)) : null; }
  wallet(profile) {
    const used = this.db.prepare('SELECT used FROM usage WHERE profile=? AND day=?').get(profile, day(this.clock()))?.used || 0;
    return { plan: 'free', used, available: Math.max(0, CATALOG.free.dailySearches - used), daily: CATALOG.free.dailySearches, resetsAt: new Date(Date.parse(day(this.clock())) + 864e5).toISOString(), catalog: CATALOG };
  }
  reserve(profile, id, query) {
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(id || '')) throw problem('invalid_request_id');
    const cost = searchCost(query); if (cost > 6) throw problem('too_many_products');
    return this.transaction(() => {
      const old = this.db.prepare('SELECT * FROM requests WHERE profile=? AND id=?').get(profile, id);
      if (old) { if (old.query !== query) throw problem('request_conflict', 409); throw problem('request_already_used', 409); }
      if (this.wallet(profile).available < cost) throw problem('insufficient_credits', 402);
      const today = day(this.clock());
      this.db.prepare('INSERT INTO usage VALUES (?,?,?) ON CONFLICT(profile,day) DO UPDATE SET used=used+excluded.used').run(profile, today, cost);
      this.db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run(profile, id, query, cost, 'reserved', this.clock());
      return cost;
    });
  }
  settle(profile, id, success) {
    this.transaction(() => {
      const r = this.db.prepare('SELECT * FROM requests WHERE profile=? AND id=?').get(profile, id);
      if (!r || r.state !== 'reserved') return;
      if (!success) this.db.prepare('UPDATE usage SET used=MAX(0,used-?) WHERE profile=? AND day=?').run(r.cost, profile, day(r.created));
      this.db.prepare('UPDATE requests SET state=? WHERE profile=? AND id=?').run(success ? 'complete' : 'refunded', profile, id);
    });
  }
  recoverReservations() {
    for (const r of this.db.prepare("SELECT profile,id FROM requests WHERE state='reserved'").all()) this.settle(r.profile, r.id, false);
  }
  watches(profile) { return this.db.prepare('SELECT * FROM watches WHERE profile=? ORDER BY rowid DESC').all(profile); }
  addWatch(profile, input) {
    const query = validQuery(input.query); if (/[+,]/.test(query)) throw problem('monitor_one_product');
    const target = input.target == null || input.target === '' ? null : Number(input.target);
    if (target !== null && (!Number.isFinite(target) || target <= 0 || target > 1e8)) throw problem('invalid_target');
    const hours = Number(input.hours ?? 6);
    if (![6, 12, 24].includes(hours)) throw problem('invalid_schedule');
    return this.transaction(() => {
      const list = this.watches(profile);
      if (list.some((w) => w.query.toLowerCase() === query.toLowerCase())) throw problem('watch_exists', 409);
      if (list.length >= CATALOG.free.watches) throw problem('watch_limit', 402);
      const id = randomUUID();
      this.db.prepare('INSERT INTO watches (id,profile,query,target,hours) VALUES (?,?,?,?,?)').run(id, profile, query, target, hours);
      return this.watches(profile).find((w) => w.id === id);
    });
  }
  removeWatch(profile, id) {
    this.transaction(() => {
      if (!this.db.prepare('SELECT id FROM watches WHERE id=? AND profile=?').get(id, profile)) throw problem('not_found', 404);
      this.db.prepare('DELETE FROM observations WHERE watch=?').run(id);
      this.db.prepare('DELETE FROM alerts WHERE watch=? AND profile=?').run(id, profile);
      this.db.prepare('DELETE FROM watches WHERE id=? AND profile=?').run(id, profile);
    });
  }
  observe(watch, offer) {
    if (!offer || !Number.isFinite(offer.preco) || offer.preco <= 0 || !/^https:\/\//.test(offer.url || '') || !offer.nome) return null;
    return this.transaction(() => {
      const w = this.db.prepare('SELECT * FROM watches WHERE id=?').get(watch.id); if (!w) return null;
      const now = this.clock(), key = productKey(offer), same = w.product_key === key;
      this.db.prepare('INSERT OR IGNORE INTO observations VALUES (?,?,?,?,?,?,?)').run(w.id, key, offer.preco, 'BRL', offer.loja || '', offer.url, now);
      this.db.prepare('UPDATE watches SET checked=?, product_key=?, last=? WHERE id=?').run(now, key, offer.preco, w.id);
      // First observation can satisfy a target. Drop alerts compare the same exact product only.
      const below = w.target !== null && offer.preco <= w.target;
      const crossed = below && (!same || w.last === null || w.last > w.target);
      const drop = same && w.last !== null && offer.preco <= w.last * .97 && w.last - offer.preco >= 2;
      if (!crossed && !drop) return null;
      const lastAlert = this.db.prepare('SELECT created FROM alerts WHERE watch=? ORDER BY created DESC LIMIT 1').get(w.id);
      if (lastAlert && now - lastAlert.created < 6 * 3600e3) return null;
      const alert = { id: randomUUID(), profile: w.profile, watch: w.id, query: w.query, price: offer.preco, previous: same ? w.last : null, store: offer.loja || '', url: offer.url, created: now };
      this.db.prepare('INSERT INTO alerts (id,profile,watch,query,price,previous,store,url,created) VALUES (?,?,?,?,?,?,?,?,?)').run(...Object.values(alert));
      return alert;
    });
  }
  alerts(profile) { return this.db.prepare('SELECT * FROM alerts WHERE profile=? ORDER BY created DESC LIMIT 100').all(profile); }
  trend(profile, id) {
    const w = this.db.prepare('SELECT * FROM watches WHERE id=? AND profile=?').get(id, profile);
    if (!w) throw problem('not_found', 404);
    return trend(this.db.prepare('SELECT price,at,currency FROM observations WHERE watch=? AND product_key=? ORDER BY at').all(id, w.product_key), this.clock());
  }
  purge(profile) {
    this.transaction(() => {
      this.db.prepare('DELETE FROM observations WHERE watch IN (SELECT id FROM watches WHERE profile=?)').run(profile);
      for (const table of ['watches', 'alerts', 'devices', 'history', 'requests', 'usage']) this.db.prepare(`DELETE FROM ${table} WHERE profile=?`).run(profile);
      this.db.prepare('DELETE FROM profiles WHERE id=?').run(profile);
    });
  }
}

