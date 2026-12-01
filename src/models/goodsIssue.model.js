// Kho: phiếu xuất kho (xuất không qua bán hàng: hàng hỏng/huỷ hoặc trả lại nhà cung cấp). Model = nơi DUY NHẤT chứa SQL của nhóm này.
// Bảng / thủ tục liên quan: GoodsIssues, GoodsIssueDetails, GoodsIssueSerials, ProductSerials, sp_PostGoodsIssue, sq_IssueNo
// Phiếu xuất BÁN HÀNG (Reason = Sale) do sp_ApproveOrder tự tạo khi duyệt đơn; model này chỉ đọc chúng (list/xem/in).
// Luồng: create() lưu phiếu Nháp (+ Serial đã chọn) trong 1 transaction -> post() gọi sp_PostGoodsIssue (trừ tồn, chuyển Serial
// khỏi kho) | cancelDraft() chỉ cho phiếu Nháp. Phiếu Sale không lập tay: không đi qua create/post.
const db = require('../config/db');
const { paginate } = require('../core/helpers');

const PAGE_SIZE = 15;
const REASONS = ['Damaged', 'ReturnVendor'];            // lý do lập tay (Sale do sp_ApproveOrder tự tạo)
const FILTER_REASONS = ['Sale', ...REASONS];

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

exports.normalizeFilters = (q = {}) => ({
  q: str(q.q, 30),
  month: /^\d{4}-(0[1-9]|1[0-2])$/.test(q.month || '') ? q.month : '',
  reason: FILTER_REASONS.includes(q.reason) ? q.reason : '',
  status: ['Draft', 'Posted', 'Cancelled'].includes(q.status) ? q.status : '',
});

exports.search = async (filters, page) => {
  const f = exports.normalizeFilters(filters);
  const params = { ...f, monthStart: f.month ? `${f.month}-01` : '' };
  const join = `FROM dbo.GoodsIssues g
    JOIN dbo.Employees e ON e.EmployeeId = g.EmployeeId
    LEFT JOIN dbo.Suppliers s ON s.SupplierId = g.SupplierId
    LEFT JOIN dbo.Orders o ON o.OrderId = g.OrderId`;
  const where = `WHERE (@q = '' OR g.IssueNo LIKE '%' + @q + '%' OR s.SupplierName LIKE '%' + @q + '%' OR o.OrderNo LIKE '%' + @q + '%')
      AND (@monthStart = '' OR (g.IssueDate >= @monthStart AND g.IssueDate < DATEADD(MONTH, 1, CAST(@monthStart AS DATE))))
      AND (@reason = '' OR g.Reason = @reason)
      AND (@status = '' OR g.Status = @status)`;
  const agg = await db.queryOne(`SELECT COUNT(*) AS n ${join} ${where}`, params);
  const pg = paginate(page, PAGE_SIZE, agg.n);
  const rows = await db.query(
    `SELECT g.IssueId, g.IssueNo, g.IssueDate, g.Status, g.Reason, g.OrderId, o.OrderNo, s.SupplierName, e.FullName AS EmployeeName,
            (SELECT COUNT(*) FROM dbo.GoodsIssueDetails d WHERE d.IssueId = g.IssueId) AS LineCount,
            (SELECT ISNULL(SUM(d.Quantity), 0) FROM dbo.GoodsIssueDetails d WHERE d.IssueId = g.IssueId) AS TotalQty,
            (SELECT ISNULL(SUM(d.LineTotal), 0) FROM dbo.GoodsIssueDetails d WHERE d.IssueId = g.IssueId) AS TotalValue
     ${join} ${where}
     ORDER BY g.IssueId DESC
     OFFSET @offset ROWS FETCH NEXT @size ROWS ONLY`,
    { ...params, offset: pg.offset, size: pg.pageSize });
  return { rows, pg, filters: f };
};

exports.counts = async () => {
  const rows = await db.query('SELECT Status, COUNT(*) AS n FROM dbo.GoodsIssues GROUP BY Status');
  const out = { Draft: 0, Posted: 0, Cancelled: 0 };
  rows.forEach((r) => { out[r.Status] = r.n; });
  return out;
};

/** Tổng số lượng và giá trị đã xuất (phiếu đã chốt) trong tháng hiện tại */
exports.monthSummary = () => db.queryOne(
  `SELECT COUNT(DISTINCT g.IssueId) AS issues, ISNULL(SUM(d.Quantity), 0) AS qty, ISNULL(SUM(d.LineTotal), 0) AS value
   FROM dbo.GoodsIssues g LEFT JOIN dbo.GoodsIssueDetails d ON d.IssueId = g.IssueId
   WHERE g.Status = 'Posted' AND g.IssueDate >= DATEADD(DAY, 1 - DAY(CAST(SYSDATETIME() AS DATE)), CAST(SYSDATETIME() AS DATE))`);

/** Sản phẩm còn tồn khả dụng (tồn thực - giữ chỗ) cho form lập phiếu; sản phẩm đã ngừng bán vẫn xuất được để xử lý hàng tồn cũ */
exports.productOptions = () => db.query(
  `SELECT ProductId, Sku, ProductName, IsSerialTracked, CostPrice, QtyOnHand, QtyReserved, QtyOnHand - QtyReserved AS Available
   FROM dbo.Products WHERE QtyOnHand - QtyReserved > 0 ORDER BY ProductName`);

exports.productsByIds = (ids) => (ids.length
  ? db.query(
    `SELECT ProductId, Sku, ProductName, IsSerialTracked, QtyOnHand, QtyReserved, QtyOnHand - QtyReserved AS Available
     FROM dbo.Products WHERE ProductId IN (${ids.map((_, i) => `@p${i}`).join(',')})`,
    Object.fromEntries(ids.map((id, i) => [`p${i}`, id])))
  : Promise.resolve([]));

/** Serial đang "Trong kho" của một sản phẩm (gợi ý chọn khi lập phiếu), tối đa `limit` số */
exports.availableSerials = (productId, limit = 200) => db.query(
  `SELECT TOP (@limit) SerialNumber FROM dbo.ProductSerials WHERE ProductId = @productId AND Status = 'InStock' ORDER BY SerialId`,
  { productId, limit });

/** Tra các số Serial người dùng nhập: trả về bản ghi tương ứng (kể cả Serial không còn trong kho để báo lỗi rõ ràng) */
exports.findSerials = (serials) => (serials.length
  ? db.query(
    `SELECT SerialId, SerialNumber, ProductId, Status FROM dbo.ProductSerials
     WHERE SerialNumber IN (${serials.map((_, i) => `@s${i}`).join(',')})`,
    Object.fromEntries(serials.map((s, i) => [`s${i}`, s])))
  : Promise.resolve([]));

exports.findById = async (issueId) => {
  const issue = await db.queryOne(
    `SELECT g.IssueId, g.IssueNo, g.Reason, g.SupplierId, g.OrderId, g.IssueDate, g.Status, g.Note,
            o.OrderNo, o.ReceiverName, o.ReceiverPhone, o.ShippingAddress,
            s.SupplierName, s.TaxCode, s.Phone AS SupplierPhone, s.Address AS SupplierAddress,
            e.FullName AS EmployeeName, e.EmployeeCode
     FROM dbo.GoodsIssues g
     JOIN dbo.Employees e ON e.EmployeeId = g.EmployeeId
     LEFT JOIN dbo.Suppliers s ON s.SupplierId = g.SupplierId
     LEFT JOIN dbo.Orders o ON o.OrderId = g.OrderId
     WHERE g.IssueId = @issueId`, { issueId });
  if (!issue) return null;
  issue.lines = await db.query(
    `SELECT d.IssueDetailId, d.ProductId, d.Quantity, d.UnitCost, d.LineTotal, p.Sku, p.ProductName, p.IsSerialTracked
     FROM dbo.GoodsIssueDetails d JOIN dbo.Products p ON p.ProductId = d.ProductId
     WHERE d.IssueId = @issueId ORDER BY d.IssueDetailId`, { issueId });
  const serials = await db.query(
    `SELECT gs.IssueDetailId, ps.SerialNumber, ps.Status
     FROM dbo.GoodsIssueSerials gs
     JOIN dbo.GoodsIssueDetails d ON d.IssueDetailId = gs.IssueDetailId
     JOIN dbo.ProductSerials ps ON ps.SerialId = gs.SerialId
     WHERE d.IssueId = @issueId ORDER BY ps.SerialId`, { issueId });
  issue.lines.forEach((l) => { l.serials = serials.filter((s) => s.IssueDetailId === l.IssueDetailId); });
  issue.totalQty = issue.lines.reduce((sum, l) => sum + l.Quantity, 0);
  issue.totalValue = issue.lines.reduce((sum, l) => sum + Number(l.LineTotal), 0);
  return issue;
};

/**
 * Lưu phiếu xuất NHÁP + dòng chi tiết + Serial đã chọn trong cùng 1 transaction.
 * data = { reason, supplierId, note, items: [{ productId, qty, serials: [] }] } (đã được controller kiểm tra).
 * Trả về { issueId, issueNo }; ném lỗi có code 'SERIAL_UNAVAILABLE' nếu một Serial không còn trong kho lúc lưu.
 */
exports.create = (data, employeeId, onCreated) => db.transaction(async (tx) => {
  const noRow = await tx.query(
    `DECLARE @s INT = NEXT VALUE FOR dbo.sq_IssueNo, @str VARCHAR(10);
     SET @str = CAST(@s AS VARCHAR(10));
     SELECT 'PX' + FORMAT(SYSDATETIME(), 'yyMM') + '-' + RIGHT(REPLICATE('0', 5) + @str, CASE WHEN LEN(@str) > 5 THEN LEN(@str) ELSE 5 END) AS IssueNo`);
  const issueNo = noRow[0].IssueNo;
  const head = await tx.query(
    `INSERT INTO dbo.GoodsIssues (IssueNo, Reason, SupplierId, EmployeeId, Status, Note)
     VALUES (@issueNo, @reason, @supplierId, @employeeId, 'Draft', @note);
     SELECT CAST(SCOPE_IDENTITY() AS INT) AS IssueId`,
    { issueNo, reason: data.reason, supplierId: data.supplierId || null, employeeId, note: data.note || null });
  const issueId = head[0].IssueId;
  for (const item of data.items) {
    const line = await tx.query(
      `INSERT INTO dbo.GoodsIssueDetails (IssueId, ProductId, Quantity, UnitCost)
       SELECT @issueId, ProductId, @qty, CostPrice FROM dbo.Products WHERE ProductId = @productId;
       SELECT CAST(SCOPE_IDENTITY() AS INT) AS IssueDetailId`,
      { issueId, productId: item.productId, qty: item.qty });
    for (const serial of item.serials) {
      const r = await tx.query(
        `INSERT INTO dbo.GoodsIssueSerials (IssueDetailId, SerialId)
         SELECT @detailId, SerialId FROM dbo.ProductSerials WHERE ProductId = @productId AND SerialNumber = @serial AND Status = 'InStock';
         SELECT @@ROWCOUNT AS n`,
        { detailId: line[0].IssueDetailId, productId: item.productId, serial });
      if (!r[0] || r[0].n !== 1) throw Object.assign(new Error(`Serial ${serial} không còn trong kho.`), { code: 'SERIAL_UNAVAILABLE', serial });
    }
  }
  if (onCreated) await onCreated(tx, issueId, issueNo);
  return { issueId, issueNo };
});

/** Chốt phiếu: trừ tồn, chuyển Serial khỏi kho - toàn bộ nằm trong sp_PostGoodsIssue */
exports.post = (issueId, accountId) => db.exec('sp_PostGoodsIssue', { IssueId: issueId, AccountId: accountId });

/** Huỷ phiếu NHÁP: bỏ liên kết Serial đã chọn, đổi trạng thái Cancelled. Trả 'ok' | 'notFound' | 'notDraft'. */
exports.cancelDraft = (issueId, onCancelled) => db.transaction(async (tx) => {
  const rows = await tx.query('SELECT Status FROM dbo.GoodsIssues WITH (UPDLOCK, ROWLOCK) WHERE IssueId = @issueId', { issueId });
  if (!rows[0]) return 'notFound';
  if (rows[0].Status !== 'Draft') return 'notDraft';
  await tx.query(
    `DELETE gs FROM dbo.GoodsIssueSerials gs JOIN dbo.GoodsIssueDetails d ON d.IssueDetailId = gs.IssueDetailId WHERE d.IssueId = @issueId`,
    { issueId });
  await tx.query("UPDATE dbo.GoodsIssues SET Status = 'Cancelled' WHERE IssueId = @issueId", { issueId });
  if (onCancelled) await onCancelled(tx);
  return 'ok';
});

exports.PAGE_SIZE = PAGE_SIZE;
exports.REASONS = REASONS;
