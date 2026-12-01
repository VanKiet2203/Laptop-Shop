const test = require('node:test');
const assert = require('node:assert/strict');
const de = require('./deliveryEstimate');
const rateLimit = require('./rateLimit');

const realFetch = global.fetch;
const oldKey = process.env.GEMINI_API_KEY;
const oldFlag = process.env.DELIVERY_AI_ENABLED;
function reset() {
  global.fetch = realFetch;
  if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
  if (oldFlag === undefined) delete process.env.DELIVERY_AI_ENABLED; else process.env.DELIVERY_AI_ENABLED = oldFlag;
  de._clear();
  if (rateLimit._clear) rateLimit._clear();
}
const aiReply = (text) => async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });

test('areaOf drops the street/house number and keeps ward, district, province', () => {
  assert.equal(de.areaOf('273 An Dương Vương, Phường 3, Quận 5, TP. Hồ Chí Minh'), 'Phường 3, Quận 5, TP. Hồ Chí Minh');
  assert.equal(de.areaOf('Phường 3, TP. Hồ Chí Minh'), 'Phường 3, TP. Hồ Chí Minh');
  assert.equal(de.areaOf(''), '');
});

test('policy fallback: HCM/Hà Nội 1 day, other provinces 2-4 days', () => {
  assert.deepEqual(de.policyEstimate('Phường 3, Quận 5, TP. Hồ Chí Minh'), { minDays: 1, maxDays: 1, source: 'policy' });
  assert.deepEqual(de.policyEstimate('Phường X, Hà Nội'), { minDays: 1, maxDays: 1, source: 'policy' });
  assert.deepEqual(de.policyEstimate('Xã A, Cao Bằng'), { minDays: 2, maxDays: 4, source: 'policy' });
});

test('parseAnswer accepts sane JSON and rejects nonsense', () => {
  assert.deepEqual(de.parseAnswer('{"minDays": 2, "maxDays": 3}'), { minDays: 2, maxDays: 3, source: 'ai' });
  assert.deepEqual(de.parseAnswer('Kết quả: {"minDays":1,"maxDays":1}'), { minDays: 1, maxDays: 1, source: 'ai' });
  assert.equal(de.parseAnswer('{"minDays": 5, "maxDays": 2}'), null);
  assert.equal(de.parseAnswer('{"minDays": 0, "maxDays": 2}'), null);
  assert.equal(de.parseAnswer('{"minDays": 2, "maxDays": 99}'), null);
  assert.equal(de.parseAnswer('khoảng 3 ngày'), null);
});

test('label formats single day and ranges', () => {
  assert.equal(de.label({ minDays: 1, maxDays: 1 }), '1 ngày làm việc');
  assert.equal(de.label({ minDays: 2, maxDays: 3 }), '2–3 ngày làm việc');
});

test('estimate: no API key -> policy fallback and no network call', async () => {
  reset();
  delete process.env.GEMINI_API_KEY;
  let called = 0; global.fetch = async () => { called += 1; };
  const r = await de.estimate('1 Đường A, Xã B, Cao Bằng');
  assert.equal(r.source, 'policy');
  assert.equal(called, 0);
  reset();
});

test('estimate: uses Gemini, sends ONLY the area (no street/name/phone), and caches per area', async () => {
  reset();
  process.env.GEMINI_API_KEY = 'test-key';
  delete process.env.DELIVERY_AI_ENABLED;
  const bodies = [];
  global.fetch = async (url, init) => { bodies.push(init.body); return aiReply('{"minDays": 2, "maxDays": 3}')(); };
  const a = await de.estimate('99 Đường Bí Mật, Phường 3, Quận 5, TP. Hồ Chí Minh');
  const b = await de.estimate('12 Phố Khác, Phường 3, Quận 5, TP. Hồ Chí Minh');
  assert.deepEqual(a, { minDays: 2, maxDays: 3, source: 'ai' });
  assert.deepEqual(b, a);
  assert.equal(bodies.length, 1, 'same area is served from cache');
  assert.ok(!/Bí Mật|Phố Khác|99 /.test(bodies[0]), 'street/house number must not be sent');
  assert.match(bodies[0], /Phường 3, Quận 5/);
  reset();
});

test('estimate: AI error or nonsense answer falls back to policy (never throws)', async () => {
  reset();
  process.env.GEMINI_API_KEY = 'test-key';
  global.fetch = async () => ({ ok: false, status: 500 });
  assert.equal((await de.estimate('X, Xã B, Cao Bằng')).source, 'policy');
  de._clear();
  global.fetch = aiReply('không biết');
  assert.deepEqual(await de.estimate('X, Xã B, Cao Bằng'), { minDays: 2, maxDays: 4, source: 'policy' });
  reset();
});

test('DELIVERY_AI_ENABLED=false skips the AI', async () => {
  reset();
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.DELIVERY_AI_ENABLED = 'false';
  let called = 0; global.fetch = async () => { called += 1; };
  assert.equal((await de.estimate('X, Xã B, Cao Bằng')).source, 'policy');
  assert.equal(called, 0);
  reset();
});

test('forOrder: none for cancelled/completed orders, text for active ones', async () => {
  reset();
  delete process.env.GEMINI_API_KEY;
  assert.equal(await de.forOrder({ Status: 'Cancelled', ShippingAddress: 'a, b, Hà Nội' }), null);
  assert.equal(await de.forOrder({ Status: 'Completed', ShippingAddress: 'a, b, Hà Nội' }), null);
  const r = await de.forOrder({ Status: 'Pending', ShippingAddress: 'a, Phường 1, Hà Nội' });
  assert.equal(r.text, '1 ngày làm việc');
  reset();
});
