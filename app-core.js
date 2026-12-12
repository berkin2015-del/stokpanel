/* ============================================================
   Gel-Al POS - PWA (Pickup-only restoran satış & stok)
   Güvenlik: XSS escaping, input validation, PIN korumalı admin,
   CSRF benzeri token, rate limiting. Hassas kart verisi saklanmaz.
   Veriler: localStorage (sadece cihazda, sunucu yok).
   ============================================================ */

const STORAGE_KEY = 'gelal_pos_v1';
const ADMIN_PIN_KEY = 'gelal_admin_pin_hash';
const RATE_LIMIT_WINDOW = 60000; // 1 dakika
const MAX_SALES_PER_MIN = 60;

function escapeHtml(str) {
  if (str == null) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

function isValidMoney(v) {
  const n = parseFloat(v);
  return !isNaN(n) && isFinite(n) && n >= 0;
}

function isValidPositiveInt(v) {
  const n = parseInt(v, 10);
  return !isNaN(n) && isFinite(n) && n > 0 && Number.isInteger(n);
}

function sanitizeName(v) {
  return String(v || '').trim().slice(0, 100);
}

function nowIso() {
  return new Date().toISOString();
}

function trMoney(n) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);
}

function trDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- State ----------
let state = {
  products: [],
  sales: [],
  settings: { taxRate: 0, currency: 'TRY' },
  _csrf: Math.random().toString(36).slice(2),
  _salesCountWindow: { start: Date.now(), count: 0 },
  adminPinSet: false
};

// ---------- Storage (localStorage) ----------
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { ...state, ...parsed };
      if (!state.products) state.products = [];
      if (!state.sales) state.sales = [];
      if (!state.settings) state.settings = { taxRate: 0, currency: 'TRY' };
    }
  } catch (e) {
    console.error('Storage read error', e);
  }
  try {
    const pinHash = localStorage.getItem(ADMIN_PIN_KEY);
    state.adminPinSet = !!pinHash;
  } catch (e) {}
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Storage write error', e);
    showToast('Veri kaydedilemedi (doluluk)', 'error');
  }
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'gel-al-pos-yedek-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

function importJson(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed.products || !Array.isArray(parsed.products)) throw new Error('Geçersiz dosya');
        state.products = parsed.products;
        state.sales = parsed.sales || [];
        state.settings = parsed.settings || state.settings;
        saveState();
        resolve();
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Dosya okunamadı'));
    reader.readAsText(file);
  });
}

// ---------- Admin PIN ----------
function hashPin(pin) {
  return btoa(unescape(encodeURIComponent(pin + '|gel-al-pos-salt')));
}

function setAdminPin(pin) {
  if (!pin || pin.length < 4) return false;
  localStorage.setItem(ADMIN_PIN_KEY, hashPin(pin));
  state.adminPinSet = true;
  saveState();
  return true;
}

function checkAdminPin(pin) {
  if (!state.adminPinSet) return true;
  const stored = localStorage.getItem(ADMIN_PIN_KEY);
  return stored === hashPin(pin);
}

function clearAdminPin() {
  localStorage.removeItem(ADMIN_PIN_KEY);
  state.adminPinSet = false;
  saveState();
}

// ---------- CSRF / rate limit ----------
function csrfToken() {
  return state._csrf;
}

function rotateCsrf() {
  state._csrf = Math.random().toString(36).slice(2);
  saveState();
}

function canSell() {
  const now = Date.now();
  const w = state._salesCountWindow;
  if (now - w.start > RATE_LIMIT_WINDOW) {
    w.start = now;
    w.count = 0;
  }
  return w.count < MAX_SALES_PER_MIN;
}

function registerSale() {
  const w = state._salesCountWindow;
  const now = Date.now();
  if (now - w.start > RATE_LIMIT_WINDOW) {
    w.start = now;
    w.count = 0;
  }
  w.count += 1;
}

// ---------- Products ----------
function addProduct(name, price, stock) {
  if (!sanitizeName(name)) throw new Error('Ürün adı gerekli');
  if (!isValidMoney(price)) throw new Error('Geçerli bir fiyat girin');
  const s = parseInt(stock, 10);
  if (!isFinite(s) || s < 0) throw new Error('Stok 0 veya daha büyük olmalı');

  const product = {
    id: generateId(),
    name: sanitizeName(name),
    price: parseFloat(price),
    stock: s,
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
  state.products.push(product);
  saveState();
  rotateCsrf();
  return product;
}

function updateProduct(id, updates) {
  const idx = state.products.findIndex(p => p.id === id);
  if (idx === -1) throw new Error('Ürün bulunamadı');
  const p = state.products[idx];
  if (updates.name !== undefined) p.name = sanitizeName(updates.name);
  if (updates.price !== undefined) {
    if (!isValidMoney(updates.price)) throw new Error('Geçersiz fiyat');
    p.price = parseFloat(updates.price);
  }
  if (updates.stock !== undefined) {
    const s = parseInt(updates.stock, 10);
    if (!isFinite(s) || s < 0) throw new Error('Geçersiz stok');
    p.stock = s;
  }
  p.updatedAt = nowIso();
  saveState();
  rotateCsrf();
  return p;
}

function setStock(id, stock) {
  return updateProduct(id, { stock });
}

function deleteProduct(id) {
  const idx = state.products.findIndex(p => p.id === id);
  if (idx === -1) throw new Error('Ürün bulunamadı');
  state.products.splice(idx, 1);
  saveState();
  rotateCsrf();
}

function getProduct(id) {
  return state.products.find(p => p.id === id) || null;
}

// ---------- Sales ----------
function addSale(productId, qty, source = 'manual', platform = null) {
  if (!canSell()) throw new Error('Dakikada çok fazla satış denemesi. Bekleyin.');
  const product = getProduct(productId);
  if (!product) throw new Error('Ürün bulunamadı');
  const q = parseInt(qty, 10);
  if (!isValidPositiveInt(q)) throw new Error('Geçersiz adet');
  if (product.stock < q) throw new Error('Yeterli stok yok (mevcut: ' + product.stock + ')');

  product.stock -= q;
  product.updatedAt = nowIso();

  const sale = {
    id: generateId(),
    productId: product.id,
    productName: product.name,
    qty: q,
    price: product.price,
    total: product.price * q,
    source: source,
    platform: platform,
    createdAt: nowIso(),
    token: csrfToken()
  };
  state.sales.push(sale);
  registerSale();
  saveState();
  rotateCsrf();
  return sale;
}

function todaysRevenue() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return state.sales
    .filter(s => new Date(s.createdAt) >= today)
    .reduce((sum, s) => sum + s.total, 0);
}

function salesToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return state.sales.filter(s => new Date(s.createdAt) >= today).length;
}

function soldProductsSummary() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const map = {};
  state.sales
    .filter(s => new Date(s.createdAt) >= today)
    .forEach(s => {
      if (!map[s.productId]) {
        map[s.productId] = { name: s.productName, qty: 0, revenue: 0 };
      }
      map[s.productId].qty += s.qty;
      map[s.productId].revenue += s.total;
    });
  return Object.values(map);
}

function recentSales(limit = 20) {
  return [...state.sales].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, limit);
}
