const assert = require('node:assert/strict');
const test = require('node:test');
const Issue = require('../../models/goodsIssue.model');
const Supplier = require('../../models/supplier.model');
const audit = require('../../models/audit.model');
const controller = require('./issue.controller');

const issueKeys = ['productsByIds', 'findSerials', 'productOptions', 'availableSerials', 'create', 'post', 'cancelDraft'];
const savedIssue = {};
let savedSupplier;
let savedAudit;
let created;

const products = {
  1: { ProductId: 1, Sku: 'LAP-1', ProductName: 'Laptop', IsSerialTracked: true, QtyOnHand: 5, QtyReserved: 1, Available: 4 },
  2: { ProductId: 2, Sku: 'MOUSE-1', ProductName: 'Chuot', IsSerialTracked: false, QtyOnHand: 10, QtyReserved: 0, Available: 10 },
};
const serials = [
  { SerialId: 11, SerialNumber: 'SN-001', ProductId: 1, Status: 'InStock' },
  { SerialId: 12, SerialNumber: 'SN-002', ProductId: 1, Status: 'InStock' },
  { SerialId: 13, SerialNumber: 'SN-SOLD', ProductId: 1, Status: 'Sold' },
  { SerialId: 21, SerialNumber: 'OTHER-001', ProductId: 2, Status: 'InStock' },
];

test.beforeEach(() => {
  created = [];
  for (const k of issueKeys) savedIssue[k] = Issue[k];
  savedSupplier = { findById: Supplier.findById, options: Supplier.options };
  savedAudit = audit.logInTransaction;
  Issue.productsByIds = async (ids) => ids.map((id) => products[id]).filter(Boolean);
  Issue.findSerials = async (list) => serials.filter((s) => list.some((x) => x.toUpperCase() === s.SerialNumber.toUpperCase()));
  Issue.productOptions = async () => Object.values(products);
  Issue.create = async (value) => { created.push(value); return { issueId: 7, issueNo: 'PX2611-00007' }; };
  Supplier.findById = async (id) => (id === 3 ? { SupplierId: 3, IsActive: true } : null);
  Supplier.options = async () => [{ SupplierId: 3, SupplierName: 'NCC' }];
  audit.logInTransaction = async () => {};
});
test.afterEach(() => {
  for (const k of issueKeys) Issue[k] = savedIssue[k];
  Supplier.findById = savedSupplier.findById;
  Supplier.options = savedSupplier.options;
  audit.logInTransaction = savedAudit;
});

function call(fn, { body = {}, params = {}, query = {} } = {}) {
  const flashes = [];
  const req = { body, params, query, session: { user: { employeeId: 4, accountId: 9 } }, flash: (t, m) => flashes.push([t, m]) };
  const res = {
    statusCode: 200, status(c) { this.statusCode = c; return this; },
    render(v, d) { this.rendered = { v, d }; return this; }, redirect(l) { this.redirected = l; return this; }, json(d) { this.body = d; return this; },
  };
  return fn(req, res).then(() => ({ req, res, flashes }));
}
const form = (over = {}, items = [{ productId: 2, qty: 3 }]) => ({ reason: 'Damaged', itemsJson: JSON.stringify(items), ...over });

test('a valid damaged-goods issue is saved as a draft and redirects to its page', async () => {
  const { res, flashes } = await call(controller.create, { body: form({ note: '  man hinh vo  ' }, [{ productId: 2, qty: 3 }, { productId: 1, qty: 2, serials: 'sn-001\nSN-002' }]) });
  assert.equal(res.redirected, '/warehouse/issues/7');
  assert.equal(created.length, 1);
  assert.deepEqual(created[0], {
    reason: 'Damaged', supplierId: null, note: 'man hinh vo',
    items: [{ productId: 2, qty: 3, serials: [] }, { productId: 1, qty: 2, serials: ['SN-001', 'SN-002'] }],
  });
  assert.match(flashes[0][1], /PX2611-00007/);
});

test('returning goods to a supplier requires an existing supplier', async () => {
  for (const supplierId of ['', '999', 'abc']) {
    const { res } = await call(controller.create, { body: form({ reason: 'ReturnVendor', supplierId }) });
    assert.equal(res.statusCode, 400);
    assert.ok(res.rendered.d.errors.some((e) => /nhà cung cấp/i.test(e)), `supplierId=${supplierId}`);
  }
  assert.equal(created.length, 0);
  const ok = await call(controller.create, { body: form({ reason: 'ReturnVendor', supplierId: '3' }) });
  assert.equal(ok.res.redirected, '/warehouse/issues/7');
  assert.equal(created[0].supplierId, 3);
});

test('a damaged-goods issue never carries a supplier even if one is posted', async () => {
  await call(controller.create, { body: form({ reason: 'Damaged', supplierId: '3' }) });
  assert.equal(created[0].supplierId, null);
});

test('invalid headers and lines are refused without touching the database', async () => {
  const cases = [
    ['missing reason', form({ reason: '' }), /lý do/i],
    ['unknown reason', form({ reason: 'Sold' }), /lý do/i],
    ['no lines', form({}, []), /ít nhất một dòng/],
    ['broken json', { reason: 'Damaged', itemsJson: '{not json' }, /không hợp lệ/],
    ['unknown product', form({}, [{ productId: 99, qty: 1 }]), /sản phẩm hợp lệ/],
    ['zero qty', form({}, [{ productId: 2, qty: 0 }]), /số lượng/],
    ['fractional qty', form({}, [{ productId: 2, qty: 1.5 }]), /số lượng/],
    ['more than available (reserved stock cannot be issued)', form({}, [{ productId: 1, qty: 5, serials: 'a,b,c,d,e' }]), /khả dụng/],
    ['duplicate product', form({}, [{ productId: 2, qty: 1 }, { productId: 2, qty: 1 }]), /bị lặp/],
  ];
  for (const [name, body, re] of cases) {
    const { res } = await call(controller.create, { body });
    assert.equal(res.statusCode, 400, name);
    assert.equal(res.rendered.v, 'warehouse/issues/new', name);
    assert.ok(res.rendered.d.errors.some((e) => re.test(e)), `${name}: ${res.rendered.d.errors.join(' | ')}`);
  }
  assert.equal(created.length, 0);
});

test('serial-tracked lines need exactly the right, in-stock serials of that product', async () => {
  const cases = [
    ['too few serials', [{ productId: 1, qty: 2, serials: 'SN-001' }], /đúng 2 số Serial/],
    ['duplicated serial', [{ productId: 1, qty: 2, serials: 'SN-001, sn-001' }], /trùng/],
    ['serial already sold', [{ productId: 1, qty: 1, serials: 'SN-SOLD' }], /"SN-SOLD" không có trong kho/],
    ['serial of another product', [{ productId: 1, qty: 1, serials: 'OTHER-001' }], /"OTHER-001" không có trong kho/],
    ['unknown serial', [{ productId: 1, qty: 1, serials: 'NOPE' }], /"NOPE" không có trong kho/],
  ];
  for (const [name, items, re] of cases) {
    const { res } = await call(controller.create, { body: form({}, items) });
    assert.equal(res.statusCode, 400, name);
    assert.ok(res.rendered.d.errors.some((e) => re.test(e)), `${name}: ${res.rendered.d.errors.join(' | ')}`);
  }
  assert.equal(created.length, 0);
});

test('a serial sold between validation and saving is reported instead of crashing', async () => {
  Issue.create = async () => { throw Object.assign(new Error('x'), { code: 'SERIAL_UNAVAILABLE', serial: 'SN-001' }); };
  const { res } = await call(controller.create, { body: form({}, [{ productId: 1, qty: 1, serials: 'SN-001' }]) });
  assert.equal(res.statusCode, 400);
  assert.match(res.rendered.d.errors[0], /SN-001/);
});

test('posting shows business errors as a message and rethrows unexpected failures', async () => {
  Issue.post = async () => { throw Object.assign(new Error('Không đủ tồn khả dụng'), { number: 50083 }); };
  const bad = await call(controller.post, { params: { id: '5' } });
  assert.deepEqual(bad.flashes, [['danger', 'Không đủ tồn khả dụng']]);
  assert.equal(bad.res.redirected, '/warehouse/issues/5');

  Issue.post = async () => { throw Object.assign(new Error('connection lost'), { number: 233 }); };
  await assert.rejects(call(controller.post, { params: { id: '5' } }), /connection lost/);

  Issue.post = async (id, accountId) => { assert.deepEqual([id, accountId], [5, 9]); };
  const ok = await call(controller.post, { params: { id: '5' } });
  assert.equal(ok.flashes[0][0], 'success');

  const invalid = await call(controller.post, { params: { id: '5abc' } });
  assert.equal(invalid.res.redirected, '/warehouse/issues');
});

test('only draft issues can be cancelled', async () => {
  for (const [result, kind, re] of [['ok', 'success', /Đã huỷ/], ['notDraft', 'danger', /Nháp/], ['notFound', 'danger', /không tồn tại/]]) {
    Issue.cancelDraft = async () => result;
    const { flashes } = await call(controller.cancel, { params: { id: '5' } });
    assert.equal(flashes[0][0], kind);
    assert.match(flashes[0][1], re);
  }
});

test('the serial suggestion endpoint validates the product id', async () => {
  Issue.availableSerials = async () => [{ SerialNumber: 'SN-001' }];
  const bad = await call(controller.serialOptions, { query: { productId: 'x' } });
  assert.equal(bad.res.statusCode, 400);
  const ok = await call(controller.serialOptions, { query: { productId: '1' } });
  assert.deepEqual(ok.res.body, { serials: ['SN-001'] });
});
