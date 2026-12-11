import { readFile } from 'node:fs/promises';
import { createSign } from 'node:crypto';

// Optional FCM HTTP v1. No Firebase key is packaged in the app or committed.
export function createPush(credentialsPath, fetcher = fetch) {
  let access = null, expires = 0;
  return async (deviceToken, alert, lang = 'pt') => {
    if (!credentialsPath) return { configured: false };
    const key = JSON.parse(await readFile(credentialsPath, 'utf8'));
    if (!access || Date.now() >= expires) {
      const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
      const now = Math.floor(Date.now() / 1000);
      const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
      const signed = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
      const r = await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signed}` }), signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error('push_auth_failed');
      const data = await r.json(); access = data.access_token; expires = Date.now() + (data.expires_in - 60) * 1000;
    }
    const title = ({ pt: 'Seu preço chegou ⚖', en: 'Your price is here ⚖', es: 'Tu precio llegó ⚖' })[lang] || 'Mizan ⚖';
    const price = new Intl.NumberFormat(lang === 'en' ? 'en-US' : lang === 'es' ? 'es' : 'pt-BR', { style: 'currency', currency: 'BRL' }).format(alert.price);
    const r = await fetcher(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(key.project_id)}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token: deviceToken, data: { id: alert.id, title, body: `${alert.query} · ${price} · ${alert.store}` }, android: { priority: 'HIGH', ttl: '3600s' } } }), signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error(`push_delivery_${r.status}`);
    return { configured: true, delivered: true };
  };
}
