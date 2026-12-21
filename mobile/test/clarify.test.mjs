import test from 'node:test';
import assert from 'node:assert/strict';
import { clarifyOptions, clarifyHtml, applyChoice, choiceQuery, didYouMean, intentAlternatives, intentHtml } from '../../docs/mobile/clarify.mjs';
import { priceAlerts, priceAlertHtml } from '../../docs/mobile/safety.mjs';
import { offerKey } from '../../docs/mobile/comparison.mjs';

const offer = (nome, preco, extra = {}) => ({ nome, preco, url: `https://loja.example/p/${encodeURIComponent(nome)}-${preco}`, imagem: `https://img.example/${preco}.jpg`, ...extra });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => `R$ ${n}`;

const tune = [offer('Fone de Ouvido JBL Tune 520BT Preto', 249), offer('Fone JBL Tune 520BT Azul', 259), offer('Headphone JBL Tune 770NC Preto', 499), offer('Fone JBL Tune 770NC Branco', 489), offer('Fone JBL Tune 720BT', 349), offer('Fone JBL Tune 720BT Azul', 359), offer('JBL Tune Beam Fone', 499)];
const golden = [offer('Ração Golden Formula Cães Adultos Frango 15kg', 189), offer('Ração Golden Special Cães Adultos 20kg', 169), offer('Ração Golden Cães Filhotes 15kg', 199), offer('Ração Golden Gatos Castrados Salmão 10,1kg', 179), offer('Ração Golden Gatos Adultos Carne 3kg', 69), offer('Ração Golden Gatos Filhotes 1kg', 35)];

test('a line search asks which model, with counts and real price ranges', () => {
  const r = clarifyOptions(tune, 'jbl tune', 'pt');
  assert.equal(r.dim, 'model');
  assert.deepEqual(r.options.map((o) => o.label), ['JBL Tune 520BT', 'JBL Tune 770NC', 'JBL Tune 720BT']);
  assert.deepEqual([r.options[1].min, r.options[1].max], [489, 499]);
  assert.equal(r.unclassified, 1);
  const html = clarifyHtml(r, null, 'pt', { esc, money });
  assert.ok(html.includes('Qual modelo?') && html.includes('data-choice-key="520bt"') && html.includes('2 ofertas'));
});

test('pet food asks dog or cat before brand or size', () => {
  const r = clarifyOptions(golden, 'ração golden', 'pt');
  assert.equal(r.dim, 'audience');
  assert.deepEqual(r.options.map((o) => o.label), ['Para cães', 'Para gatos']);
  assert.equal(applyChoice(golden, { dim: 'audience', key: 'cat' }, 'ração golden').length, 3);
  assert.equal(choiceQuery('ração golden', { dim: 'audience', key: 'cat', label: 'Para gatos' }), 'ração golden gato');
});

test('no question when the search is already specific or too few offers arrived', () => {
  const only520 = tune.filter((o) => /520/.test(o.nome)).concat([offer('Fone JBL Tune 520BT Branco', 255), offer('Fone JBL Tune 520BT Rosa', 265), offer('Fone JBL Tune 520BT Roxo', 262), offer('JBL Tune 520BT', 240)]);
  assert.equal(clarifyOptions(only520, 'jbl tune 520bt', 'pt'), null);
  assert.equal(clarifyOptions(tune.slice(0, 4), 'jbl tune', 'pt'), null);
});

test('a chosen option shows as a removable chip with a narrower store search', () => {
  const html = clarifyHtml(null, { dim: 'model', key: '770nc', label: 'jbl tune 770NC' }, 'pt', { esc, money, query: 'jbl tune' });
  assert.ok(html.includes('Mostrando: <b>jbl tune 770NC</b>') && html.includes('data-choice-clear') && html.includes('data-choice-search="jbl tune 770NC"'));
});

test('a bare line name read as a phone offers the other devices of that line', () => {
  assert.deepEqual(intentAlternatives('galaxy 256gb', 'pt').options.map((o) => o.query), ['galaxy watch', 'galaxy tab', 'galaxy buds', 'galaxy book']);
  assert.equal(intentAlternatives('galaxy s24', 'pt'), null);
  assert.equal(intentAlternatives('celular galaxy', 'pt'), null);
  assert.ok(intentHtml(intentAlternatives('galaxy', 'pt'), 'pt', { esc }).includes('Entendi: Celular'));
});

test('did-you-mean fixes one typo per word from known terms and leaves correct searches alone', () => {
  const vocabulary = ['protetor solar', 'cafeteira', 'furadeira', 'notebook', 'geladeira'];
  assert.equal(didYouMean('protetor solr', vocabulary), 'protetor solar');
  assert.equal(didYouMean('furadera bosch', vocabulary), 'furadeira bosch');
  assert.equal(didYouMean('geladeira', vocabulary), null);
  assert.equal(didYouMean('s24', vocabulary), null);
});

test('a new offer far below the same item gets a safety note; used offers and small groups do not', () => {
  // Desde a 0.21 o alerta só compara ofertas com condição "novo" confirmada e de pelo menos 3 vendedores.
  const novo = (vendedor) => ({ condition: { type: 'new' }, vendedor });
  const items = [offer('Fone JBL Tune 520BT', 249, novo('A')), offer('Fone JBL Tune 520BT Azul', 259, novo('B')), offer('Fone JBL Tune 520BT Preto', 239, novo('C')), offer('Fone JBL Tune 520BT Branco', 255, novo('D')), offer('Fone JBL Tune 520BT', 89, novo('E'))];
  const alerts = priceAlerts(items, 'jbl tune');
  assert.equal(alerts.size, 1);
  const alert = alerts.get(offerKey(items[4]));
  assert.equal(alert.median, 249);
  assert.ok(priceAlertHtml(alert, 'pt', { esc, money }).includes('64% abaixo'));
  assert.equal(priceAlerts([...items.slice(0, 4), offer('Fone JBL Tune 520BT usado', 89, { usado: true })], 'jbl tune').size, 0);
  assert.equal(priceAlerts(items.slice(2), 'jbl tune').size, 0);
});

test('different models are never compared for the safety note', () => {
  const items = [offer('Fone JBL Tune 770NC', 499), offer('Fone JBL Tune 770NC Azul', 489), offer('Fone JBL Tune 770NC Branco', 495), offer('Fone JBL Tune 770NC Preto', 505), offer('Fone JBL Tune 520BT', 199)];
  assert.equal(priceAlerts(items, 'jbl tune').size, 0);
});
