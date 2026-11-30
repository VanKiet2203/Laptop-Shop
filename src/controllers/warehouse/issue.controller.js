// KHO: phiếu xuất kho không qua bán hàng (hàng hỏng/huỷ, trả nhà cung cấp): lập phiếu nháp -> chốt phiếu -> trừ tồn; huỷ khi còn Nháp.
// Xuất bán theo đơn hàng do nhân viên bán hàng duyệt đơn (sp_ApproveOrder), không nằm ở đây.
const Issue = require('../../models/goodsIssue.model');
const Supplier = require('../../models/supplier.model');
const audit = require('../../models/audit.model');
const { parseId, isBusinessError } = require('../../core/helpers');

const NOT_FOUND = { layout: 'layouts/warehouse', title: 'Không tìm thấy' };
const MAX_LINES = 50;
const MAX_QTY = 10000;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Serial nhập dạng nhiều dòng/ngăn cách bằng dấu phẩy -> mảng đã làm sạch (giữ nguyên chữ hoa/thường như người nhập) */
const splitSerials = (v) => (Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map((s) => String(s).trim()).filter(Boolean);

/** Kiểm tra dữ liệu form phiếu xuất; trả về { value, errors, draft } - draft dùng để điền lại form khi lỗi */
async function parseForm(body) {
  const errors = [];
  const reason = Issue.REASONS.includes(body.reason) ? body.reason : '';
  const supplierId = parseId(body.supplierId);
  const note = text(body.note, 255);
  let raw = [];
  try { raw = JSON.parse(typeof body.itemsJson === 'string' ? body.itemsJson : '[]'); } catch (e) { raw = null; }
  if (!Array.isArray(raw)) { raw = []; errors.push('Dữ liệu các dòng sản phẩm không hợp lệ.'); }

  const draft = {
    reason, supplierId: supplierId || '', note,
    items: raw.slice(0, MAX_LINES).map((i) => ({ productId: i && i.productId, qty: i && i.qty, serials: splitSerials(i && i.serials).join('\n') })),
  };

  if (!reason) errors.push('Vui lòng chọn lý do xuất kho.');
  let finalSupplier = null;
  if (reason === 'ReturnVendor') {
    if (!supplierId) errors.push('Trả hàng nhà cung cấp cần chọn nhà cung cấp nhận hàng.');
    else {
      const sup = await Supplier.findById(supplierId);
      if (!sup) errors.push('Nhà cung cấp không tồn tại.');
      else finalSupplier = supplierId;
    }
  }
  if (!raw.length) errors.push('Phiếu xuất cần ít nhất một dòng sản phẩm.');
  if (raw.length > MAX_LINES) errors.push(`Mỗi phiếu tối đa ${MAX_LINES} dòng sản phẩm.`);

  const items = [];
  const seen = new Set();
  const lines = raw.slice(0, MAX_LINES);
  const ids = lines.map((i) => parseId(i && i.productId)).filter(Boolean);
  const products = new Map((await Issue.productsByIds([...new Set(ids)])).map((p) => [p.ProductId, p]));

  // Tra một lần tất cả Serial người nhập để báo lỗi rõ ràng (không tồn tại / không đúng sản phẩm / không còn trong kho)
  const wanted = [];
  lines.forEach((i) => { const p = products.get(parseId(i && i.productId)); if (p && p.IsSerialTracked) wanted.push(...splitSerials(i.serials)); });
  const serialRows = new Map((await Issue.findSerials([...new Set(wanted)])).map((r) => [String(r.SerialNumber).toUpperCase(), r]));

  lines.forEach((i, idx) => {
    const label = `Dòng ${idx + 1}`;
    const productId = parseId(i && i.productId);
    const product = productId ? products.get(productId) : null;
    if (!product) { errors.push(`${label}: chưa chọn sản phẩm hợp lệ.`); return; }
    if (seen.has(productId)) { errors.push(`${label}: sản phẩm ${product.Sku} bị lặp, hãy gộp vào một dòng.`); return; }
    seen.add(productId);
    const qty = Number(i.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) { errors.push(`${label} (${product.Sku}): số lượng từ 1 đến ${MAX_QTY}.`); return; }
    if (qty > product.Available) { errors.push(`${label} (${product.Sku}): chỉ còn ${product.Available} sản phẩm khả dụng (tồn ${product.QtyOnHand}, đang giữ chỗ ${product.QtyReserved}).`); return; }
    let serials = [];
    if (product.IsSerialTracked) {
      serials = splitSerials(i.serials);
      if (serials.length !== qty) { errors.push(`${label} (${product.Sku}): sản phẩm quản lý theo Serial cần chọn đúng ${qty} số Serial, hiện có ${serials.length}.`); return; }
      if (new Set(serials.map((s) => s.toUpperCase())).size !== serials.length) { errors.push(`${label} (${product.Sku}): có Serial bị trùng nhau trong danh sách.`); return; }
      const bad = serials.find((s) => {
        const r = serialRows.get(s.toUpperCase());
        return !r || r.ProductId !== productId || r.Status !== 'InStock';
      });
      if (bad) { errors.push(`${label} (${product.Sku}): Serial "${bad}" không có trong kho cho sản phẩm này (không tồn tại, thuộc sản phẩm khác hoặc đã bán/đã xuất).`); return; }
      serials = serials.map((s) => serialRows.get(s.toUpperCase()).SerialNumber);
    }
    items.push({ productId, qty, serials });
  });

  return { value: { reason, supplierId: finalSupplier, note, items }, errors, draft };
}

async function renderForm(res, { status = 200, errors = [], draft = null } = {}) {
  const [suppliers, products] = await Promise.all([Supplier.options(true), Issue.productOptions()]);
  // Dữ liệu nhúng vào trang dạng JSON: thay "<" để không thể đóng thẻ <script> sớm
  const safe = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
  return res.status(status).render('warehouse/issues/new', {
    title: 'Lập phiếu xuất kho', suppliers, errors, productsJson: safe(products), draftJson: safe(draft),
    draft: draft || { reason: 'Damaged', supplierId: '', note: '', items: [] },
  });
}

// GET /warehouse/issues
exports.index = async (req, res) => {
  const [result, counts, month] = await Promise.all([Issue.search(req.query, req.query.page), Issue.counts(), Issue.monthSummary()]);
  res.render('warehouse/issues/index', { title: 'Phiếu xuất kho', issues: result.rows, pg: result.pg, filters: result.filters, counts, month });
};

// GET /warehouse/issues/new
exports.showCreate = (req, res) => renderForm(res);

// GET /warehouse/issues/serials?productId=  - gợi ý Serial đang trong kho (JSON cho form lập phiếu)
exports.serialOptions = async (req, res) => {
  const productId = parseId(req.query.productId);
  if (!productId) return res.status(400).json({ serials: [] });
  const rows = await Issue.availableSerials(productId, 200);
  return res.json({ serials: rows.map((r) => r.SerialNumber) });
};

// POST /warehouse/issues
exports.create = async (req, res) => {
  const { value, errors, draft } = await parseForm(req.body || {});
  if (errors.length) return renderForm(res, { status: 400, errors, draft });
  try {
    const created = await Issue.create(value, req.session.user.employeeId, (tx, issueId, issueNo) =>
      audit.logInTransaction(tx, req, 'CREATE', 'GoodsIssue', issueId, `Lập phiếu xuất nháp ${issueNo}`));
    req.flash('success', `Đã lưu phiếu xuất nháp ${created.issueNo}. Kiểm tra lại rồi bấm "Chốt phiếu" để trừ tồn kho.`);
    return res.redirect(`/warehouse/issues/${created.issueId}`);
  } catch (e) {
    if (e.code === 'SERIAL_UNAVAILABLE') return renderForm(res, { status: 400, errors: [`Serial "${e.serial}" vừa được bán hoặc xuất, vui lòng chọn Serial khác.`], draft });
    throw e;
  }
};

// GET /warehouse/issues/:id
exports.show = async (req, res) => {
  const id = parseId(req.params.id);
  const issue = id ? await Issue.findById(id) : null;
  if (!issue) return res.status(404).render('errors/404', NOT_FOUND);
  res.render('warehouse/issues/show', { title: `Phiếu xuất ${issue.IssueNo}`, issue });
};

// POST /warehouse/issues/:id/post - lỗi nghiệp vụ 50080-50085 hiện thành thông báo
exports.post = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) { req.flash('danger', 'Mã phiếu xuất không hợp lệ.'); return res.redirect('/warehouse/issues'); }
  try {
    await Issue.post(id, req.session.user.accountId);
    req.flash('success', 'Đã chốt phiếu xuất: tồn kho đã giảm và Serial đã được chuyển khỏi kho.');
  } catch (e) {
    if (!isBusinessError(e)) throw e;
    req.flash('danger', e.message);
  }
  return res.redirect(`/warehouse/issues/${id}`);
};

// POST /warehouse/issues/:id/cancel - chỉ huỷ được phiếu Nháp
exports.cancel = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) { req.flash('danger', 'Mã phiếu xuất không hợp lệ.'); return res.redirect('/warehouse/issues'); }
  const result = await Issue.cancelDraft(id, (tx) => audit.logInTransaction(tx, req, 'CANCEL', 'GoodsIssue', id, 'Huỷ phiếu xuất nháp'));
  if (result === 'ok') req.flash('success', 'Đã huỷ phiếu xuất nháp.');
  else if (result === 'notDraft') req.flash('danger', 'Chỉ huỷ được phiếu ở trạng thái Nháp. Phiếu đã chốt không thể huỷ.');
  else req.flash('danger', 'Phiếu xuất không tồn tại.');
  return res.redirect(`/warehouse/issues/${id}`);
};

// GET /warehouse/issues/:id/print - bản in (không layout) để in / lưu PDF từ trình duyệt
exports.print = async (req, res) => {
  const id = parseId(req.params.id);
  const issue = id ? await Issue.findById(id) : null;
  if (!issue) return res.status(404).render('errors/404', NOT_FOUND);
  res.render('warehouse/issues/print', { layout: false, title: `Phiếu xuất ${issue.IssueNo}`, issue });
};
