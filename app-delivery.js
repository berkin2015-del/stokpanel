/* ============================================================
   Entegrasyon: Trendyol Yemek, Migros Yemek, Getir Yemek, Uber Eats
   Not: Gerçek API anahtarları yöneticiden girilir; işlemler
   yerel webhook simülasyonu üzerinden sipariş oluşturur.
   ============================================================ */

const PLATFORMS = [
  { key: 'trendyol', name: 'Trendyol Yemek', endpoint: '/webhook/trendyol' },
  { key: 'migros', name: 'Migros Yemek', endpoint: '/webhook/migros' },
  { key: 'getir', name: 'Getir Yemek', endpoint: '/webhook/getir' },
  { key: 'ubereats', name: 'Uber Eats', endpoint: '/webhook/ubereats' }
];

function initDelivery() {
  if (!state.settings.deliveryPlatforms) {
    state.settings.deliveryPlatforms = {};
    PLATFORMS.forEach(p => { state.settings.deliveryPlatforms[p.key] = { active: false, apiKey: '' }; });
  }
  renderDelivery();

  // Webhook simülasyon butonu
  els.webhookBtn.addEventListener('click', () => {
    const payload = els.webhookPayload.value.trim();
    if (!payload) { showToast('Webhook JSON gerekli', 'error'); return; }
    try {
      const parsed = JSON.parse(payload);
      handleWebhook(parsed);
      showToast('Webhook işlendi');
      els.webhookPayload.value = '';
      renderAll();
    } catch (e) { showToast(e.message, 'error'); }
  });
}

function handleWebhook(payload) {
  // Beklenen format: { platform: 'trendyol'|...|'ubereats', orderId, items: [{productId, qty}], customer, total }
  if (!payload || !payload.platform) throw new Error('platform alanı gerekli');
  if (!PLATFORMS.some(p => p.key === payload.platform)) throw new Error('Bilinmeyen platform');
  if (!payload.items || !Array.isArray(payload.items) || payload.items.length === 0) throw new Error('items gerekli');

  const platformConf = state.settings.deliveryPlatforms[payload.platform];
  if (!platformConf || !platformConf.active) {
    throw new Error(escapeHtml(payload.platform) + ' entegrasyonu aktif değil.');
  }

  let total = 0;
  const sales = [];
  for (const item of payload.items) {
    if (!item.productId || !isValidPositiveInt(item.qty)) throw new Error('Geçersiz ürün/adet');
    const product = getProduct(item.productId);
    if (!product) throw new Error('Ürün bulunamadı: ' + item.productId);
    if (product.stock < item.qty) throw new Error(product.name + ' için yetersiz stok');
    const sale = addSale(item.productId, item.qty, 'platform', payload.platform);
    total += sale.total;
    sales.push(sale);
  }
  return { orderId: payload.orderId, total, sales };
}

function togglePlatform(key) {
  requireAdmin('entegrasyon', () => {
    if (!state.settings.deliveryPlatforms) state.settings.deliveryPlatforms = {};
    if (!state.settings.deliveryPlatforms[key]) state.settings.deliveryPlatforms[key] = { active: false, apiKey: '' };
    state.settings.deliveryPlatforms[key].active = !state.settings.deliveryPlatforms[key].active;
    saveState();
    renderDelivery();
    showToast(state.settings.deliveryPlatforms[key].active ? 'Etkinleştirildi' : 'Devre dışı bırakıldı');
  });
}

window.togglePlatform = togglePlatform;
