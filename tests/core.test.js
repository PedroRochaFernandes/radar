import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clockLabel, createClock, dur, fixedClock, hm, hms, SIM_START } from '../src/core/time.js';
import { esc, fold, kmLabel, money, plural, seededRandom } from '../src/core/format.js';

test('hm formata minutos desde a meia-noite de sexta, inclusive madrugada', () => {
  assert.equal(hm(1320), '22h');
  assert.equal(hm(1410), '23h30');
  assert.equal(hm(1500), '1h');
  assert.equal(hm(1439), '23h59');
});

test('dur e hms', () => {
  assert.equal(dur(20), '20 min');
  assert.equal(dur(60), '1h');
  assert.equal(dur(95), '1h35');
  assert.equal(hms(4799), '1:19:59');
  assert.equal(hms(65), '1:05');
  assert.equal(hms(-10), '0:00');
});

test('relógio simulado começa sexta 21h40 e anda com o tempo real', () => {
  let now = 1_000_000;
  const clock = createClock({ now: () => now });
  assert.equal(clock.label(), '21:40');
  assert.equal(clock.minutes(), 1300);
  now += 25 * 60 * 1000;
  assert.equal(clock.label(), '22:05');
  assert.equal(fixedClock(SIM_START).minutes(), 1300);
  assert.equal(clockLabel(86400 + 60), '00:01');
});

test('money mostra Grátis, inteiro ou centavos', () => {
  assert.equal(money(0), 'Grátis');
  assert.equal(money(40), 'R$ 40');
  assert.match(money(86.4), /R\$\s86,40/);
});

test('esc neutraliza HTML', () => {
  assert.equal(esc('<b onclick="x">Tom & Jerry\'s</b>'), '&lt;b onclick=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/b&gt;');
  assert.equal(esc(null), '');
});

test('fold ignora acento e caixa; outros utilitários', () => {
  assert.equal(fold('Eletrônica FORRÓ'), 'eletronica forro');
  assert.equal(kmLabel(2.94), '2,9');
  assert.equal(plural(1, 'pessoa', 'pessoas'), '1 pessoa');
  assert.equal(plural(3, 'pessoa', 'pessoas'), '3 pessoas');
});

test('seededRandom é determinístico e fica entre 0 e 1', () => {
  const a = seededRandom('e2'), b = seededRandom('e2');
  const xs = Array.from({ length: 50 }, a);
  assert.deepEqual(xs, Array.from({ length: 50 }, b));
  assert.ok(xs.every((x) => x > 0 && x < 1));
});
