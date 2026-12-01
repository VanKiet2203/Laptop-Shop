require('dotenv').config();
const app = require('./app');
const db = require('./config/db');
const chatAi = require('./core/chatAi');
const sepaySync = require('./core/sepaySync');
const { unpaidHoldMinutes } = require('./core/orderHold');

const PORT = process.env.PORT || 3000;

// Đơn chuyển khoản / Stripe chưa thanh toán quá UNPAID_HOLD_MINUTES phút (mặc định 15, 0 = tắt) thì tự huỷ để nhả hàng giữ chỗ.
// Đơn COD không bị huỷ theo thời gian (khách trả tiền khi nhận hàng).
async function expireUnpaidOrders() {
  const minutes = unpaidHoldMinutes();
  if (!minutes) return;
  try {
    const r = await db.exec('sp_ExpirePendingOrders', { Minutes: minutes }, { Cancelled: db.sql.Int });
    if (r.output.Cancelled) console.log(`[đơn hàng] Đã tự huỷ ${r.output.Cancelled} đơn chưa thanh toán quá ${minutes} phút và nhả hàng giữ chỗ.`);
  } catch (e) {
    console.error('[đơn hàng] Tự huỷ đơn quá hạn lỗi:', e.message);
  }
}

app.listen(PORT, async () => {
  console.log(`Server chạy tại http://localhost:${PORT}`);
  try {
    await db.getPool();
    console.log('Kết nối SQL Server: OK');
    expireUnpaidOrders();
    setInterval(expireUnpaidOrders, 60 * 1000).unref();
    chatAi.start();
    sepaySync.startPolling();
  } catch (e) {
    console.error('Kết nối SQL Server THẤT BẠI:', e.message);
    console.error('-> Kiểm tra file .env và đã chạy 3 file SQL trong thư mục database/ chưa.');
  }
});
