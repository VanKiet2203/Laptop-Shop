// Ước tính số ngày giao hàng từ cửa hàng đến người nhận bằng Gemini (GEMINI_API_KEY trong .env, chỉ dùng phía server).
//  - CHỈ gửi cho Gemini khu vực (phường/xã, quận/huyện, tỉnh/thành) của người nhận và khu vực cửa hàng.
//    KHÔNG gửi tên, SĐT, email, số nhà/đường hay mã đơn.
//  - Kết quả được cache theo khu vực (kết quả chỉ phụ thuộc tuyến giao, không phụ thuộc đơn) để khỏi gọi AI lặp lại.
//  - Chưa có key / hết hạn mức / AI lỗi hoặc trả lời vô lý: dùng quy tắc trong chính sách giao hàng của shop.
const site = require('./siteInfo');
const rateLimit = require('./rateLimit');
const chatAi = require('./chatAi');

const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CACHE = 500;
const TIMEOUT_MS = 6000;
const cache = new Map(); // khu vực -> { at, result }

const strip = (s) => String(s || '').normalize('NFC').trim();
const norm = (s) => strip(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

/** "Số nhà, Phường, Quận, Tỉnh" -> "Phường, Quận, Tỉnh" (bỏ phần đầu là số nhà/đường). */
function areaOf(address) {
  const parts = strip(address).split(',').map(strip).filter(Boolean);
  return (parts.length >= 3 ? parts.slice(1) : parts).join(', ').slice(0, 200);
}
exports.areaOf = areaOf;

const isMajorCity = (area) => /(^|,\s*)(tp\.?\s*)?(ho chi minh|ha noi|hcm|hn)\s*$/.test(norm(area));

/** Quy tắc dự phòng theo chính sách giao hàng của shop: nội thành HCM/Hà Nội 1 ngày, tỉnh khác 2–4 ngày. */
function policyEstimate(area) {
  return isMajorCity(area) ? { minDays: 1, maxDays: 1, source: 'policy' } : { minDays: 2, maxDays: 4, source: 'policy' };
}
exports.policyEstimate = policyEstimate;

function parseAnswer(text) {
  const m = /\{[\s\S]*\}/.exec(String(text || ''));
  if (!m) return null;
  let j;
  try { j = JSON.parse(m[0]); } catch (e) { return null; }
  const min = Math.round(Number(j.minDays));
  const max = Math.round(Number(j.maxDays));
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 1 || max < min || max > 10) return null;
  return { minDays: min, maxDays: max, source: 'ai' };
}
exports.parseAnswer = parseAnswer;

async function callModel(model, prompt) {
  const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const res = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 400, responseMimeType: 'application/json' },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) { const e = new Error(`Gemini HTTP ${res.status}`); e.status = res.status; throw e; }
  const data = await res.json();
  const cand = data.candidates && data.candidates[0];
  return cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts.map((p) => p.text || '').join('') : '';
}

async function askAi(area) {
  const shopArea = areaOf(site.headOffice);
  const prompt = `Cửa hàng ở: ${shopArea}.
Người nhận ở: ${area}.
Hãy ước tính số NGÀY LÀM VIỆC để một đơn laptop/linh kiện được giao từ cửa hàng đến người nhận bằng dịch vụ giao hàng nhanh thông thường tại Việt Nam, tính từ lúc cửa hàng bàn giao cho đơn vị vận chuyển.
Chỉ trả về JSON đúng dạng {"minDays": số nguyên, "maxDays": số nguyên} với 1 <= minDays <= maxDays <= 10. Không giải thích.`;
  const { model, fallbackModel } = chatAi.config();
  const models = [model, ...(fallbackModel && fallbackModel !== model ? [fallbackModel] : [])];
  let lastErr;
  for (const m of models) {
    try { return parseAnswer(await callModel(m, prompt)); } catch (e) {
      lastErr = e;
      if ([429, 400, 401, 403].includes(e.status)) break; // thử model khác cũng vô ích
    }
  }
  if (lastErr) console.error('[giao-hang-ai] Gọi Gemini lỗi:', lastErr.status ? `HTTP ${lastErr.status}` : lastErr.message);
  return null;
}

/**
 * Ước tính cho một địa chỉ giao: { minDays, maxDays, source: 'ai' | 'policy' }. Không bao giờ ném lỗi.
 * Có thể tắt AI bằng DELIVERY_AI_ENABLED=false (khi đó luôn dùng quy tắc chính sách).
 */
async function estimate(address) {
  const area = areaOf(address);
  if (!area) return policyEstimate('');
  const key = norm(area);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.result;

  const c = chatAi.config();
  const canCall = Boolean(process.env.GEMINI_API_KEY) && process.env.DELIVERY_AI_ENABLED !== 'false'
    && rateLimit.hit('gemini:minute', c.maxPerMinute, 60 * 1000).allowed
    && rateLimit.hit('gemini:day', c.maxPerDay, 24 * 60 * 60 * 1000).allowed;
  if (!canCall) return policyEstimate(area); // không cache: có key/hạn mức trở lại thì lần sau dùng AI

  let result = null;
  try { result = await askAi(area); } catch (e) { result = null; }
  if (!result) return policyEstimate(area);
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), result });
  return result;
}
exports.estimate = estimate;
exports._clear = () => cache.clear();

/** Câu hiển thị cho khách: "1 ngày làm việc" / "2–3 ngày làm việc". */
exports.label = (e) => (e.minDays === e.maxDays ? `${e.minDays} ngày làm việc` : `${e.minDays}–${e.maxDays} ngày làm việc`);

/** Dành cho trang đơn hàng: ước tính cho đơn chưa huỷ / chưa giao xong, ngược lại trả null (không hiển thị). */
exports.forOrder = async (ord) => {
  if (!ord || ord.Status === 'Cancelled' || ord.Status === 'Completed') return null;
  const e = await estimate(ord.ShippingAddress);
  return { ...e, text: exports.label(e) };
};
