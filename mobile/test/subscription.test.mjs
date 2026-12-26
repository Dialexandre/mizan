import test from 'node:test';
import assert from 'node:assert/strict';
import { subscriptionHtml, PRO } from '../../docs/mobile/subscription.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('mostra o preço que a Google Play devolve e o mês grátis', () => {
  const html = subscriptionHtml('pt', { esc }, { available: true, price: 'R$ 9,99', trial: true, active: false }, { unlimited: false, available: 3 });
  assert.match(text(html), /R\$ 9,99 \/ mês/);
  assert.match(text(html), /Começar 1 mês grátis/);
  assert.match(text(html), /restam 3 hoje/);
  assert.match(html, /data-billing="buy"/);
});

test('sem mês grátis (quem já usou) mostra assinatura normal', () => {
  const html = subscriptionHtml('pt', { esc }, { available: true, price: 'R$ 9,99', trial: false }, null);
  assert.match(text(html), /Assinar o Mizan Pro/);
  assert.doesNotMatch(text(html), /1 mês grátis/);
});

test('assinante ativo vê gerenciar e não vê botão de compra', () => {
  const html = subscriptionHtml('pt', { esc }, { available: true, price: 'R$ 9,99', active: true }, { plan: 'pro', unlimited: true });
  assert.match(html, /data-billing="manage"/);
  assert.doesNotMatch(html, /data-billing="buy"/);
});

test('fora da Google Play não inventa preço nem botão de compra', () => {
  const html = subscriptionHtml('pt', { esc }, null, { unlimited: false, available: 0 });
  assert.doesNotMatch(html, /R\$/);
  assert.doesNotMatch(html, /data-billing="buy"/);
  assert.match(text(html), /instalado pela Google Play/);
});

test('preço vindo da loja é escapado', () => {
  const html = subscriptionHtml('en', { esc }, { available: true, price: '<b>x</b>', trial: true }, null);
  assert.doesNotMatch(html, /<b>x<\/b>/);
});

test('limites do plano grátis batem com o app nativo', () => {
  assert.equal(PRO.freeDaily, 5); assert.equal(PRO.freeWatches, 3); assert.equal(PRO.proWatches, 30);
});
