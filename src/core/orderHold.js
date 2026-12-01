// Thời gian giữ hàng cho đơn chuyển khoản / Stripe CHƯA thanh toán (phút). Hết hạn thì hệ thống tự huỷ đơn và nhả hàng giữ chỗ.
// Đặt UNPAID_HOLD_MINUTES trong .env để đổi; 0 = tắt. Đơn COD không bị giới hạn này (thanh toán khi nhận hàng).
const DEFAULT_MINUTES = 15;

exports.unpaidHoldMinutes = () => {
  const raw = process.env.UNPAID_HOLD_MINUTES;
  const n = raw !== undefined && raw !== '' ? Number(raw) : DEFAULT_MINUTES;
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 0;
};
