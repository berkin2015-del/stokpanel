/* ============================================================
   UI / Render katmanı
   ============================================================ */

const els = {};
function $id(id) { return document.getElementById(id); }
function q(sel) { return document.querySelector(sel); }
function qa(sel) { return document.querySelectorAll(sel); }

function cacheEls() {
  // Nav
  els.navDashboard = $id('nav-dashboard');
  els.navSales = $id('nav-sales');
  els.navStock = $id('nav-stock');
  els.navProducts = $id('nav-products');
  els.navDelivery = $id('nav-delivery');
  els.navSettings = $id('nav-settings');

  // Sections
  els.sectionDashboard = $id('section-dashboard');
  els.sectionSales = $id('section-sales');
  els.sectionStock = $id('section-stock');
  els.sectionProducts = $id('section-products');
  els.sectionDelivery = $id('section-delivery');
  els.sectionSettings = $id('section-settings');

  // KPI
  els.kpiRevenue = $id('kpi-revenue');
  els.kpiSales = $id('kpi-sales');
  els.kpiProducts = $id('kpi-products');
  els.kpiLowStock = $id('kpi-low-stock');

  // Dashboard lists
  els.soldList = $id('sold-list');
  els.recentSalesList = $id('recent-sales-list');

  // Sales
  els.saleProductSelect = $id('sale-product-select');
  els.saleQty = $id('sale-qty');
  els.saleBtn = $id('sale-btn');
  els.saleCart = $id('sale-cart');
  els.saleTotal = $id('sale-total');

  // Stock
  els.stockProductSelect = $id('stock-product-select');
  els.stockAmount = $id('stock-amount');
  els.stockBtn = $id('stock-btn');
  els.stockTable = $id('stock-table');

  // Products
  els.productName = $id('product-name');
  els.productPrice = $id('product-price');
  els.productStock = $id('product-stock');
  els.productAddBtn = $id('product-add-btn');
  els.productTable = $id('product-table');

  // Delivery
  els.deliveryGrid = $id('delivery-grid');
  els.webhookBtn = $id('webhook-btn');
  els.webhookPayload = $id('webhook-payload');
  els.webhookResult = $id('webhook-result');

  // Settings
  els.settingsPin = $id('settings-pin');
  els.settingsPinConfirm = $id('settings-pin-confirm');
  els.settingsSavePin = $id('settings-save-pin');
  els.settingsExport = $id('settings-export');
  els.settingsImportFile = $id('settings-import-file');
  els.settingsClearData = $id('settings-clear-data');

  // Modals
  els.modalOverlay = $id('modal-overlay');
  els.modalTitle = $id('modal-title');
  els.modalBody = $id('modal-body');
  els.modalActions = $id('modal-actions');
  els.btnCloseModal = $id('btn-close-modal');
  els.pinModal = $id('pin-modal');
  els.pinInput = $id('pin-input');
  els.pinSubmit = $id('pin-submit');
  els.pinCancel = $id('pin-cancel');

  // Toast
  els.toast = $id('toast');
}

let pendingPinAction = null;

function showToast(msg, type = 'success') {
  const t = els.toast;
  t.textContent = msg;
  t.className = 'toast ' + type + ' show';
  setTimeout(() => { t.classList.remove('show'); }, 3000);
}

function setActiveSection(sectionId) {
  qa('section').forEach(s => s.classList.add('hidden'));
  qa('.nav .btn').forEach(b => b.classList.remove('active'));
  const section = $id(sectionId);
  if (section) section.classList.remove('hidden');
  // map section id to nav button id
  const navMap = {
    'section-dashboard': 'nav-dashboard',
    'section-sales': 'nav-sales',
    'section-stock': 'nav-stock',
    'section-products': 'nav-products',
    'section-delivery': 'nav-delivery',
    'section-settings': 'nav-settings'
  };
  const navId = navMap[sectionId];
  if (navId) {
    const nb = $id(navId);
    if (nb) nb.classList.add('active');
  }
}

function renderDashboard() {
  els.kpiRevenue.textContent = trMoney(todaysRevenue());
  els.kpiSales.textContent = salesToday();
  els.kpiProducts.textContent = state.products.length;
  const low = state.products.filter(p => p.stock <= 5 && p.stock > 0).length;
  const out = state.products.filter(p => p.stock === 0).length;
  els.kpiLowStock.textContent = (low + out) > 0 ? (low + out) : 0;
  els.kpiLowStock.className = 'value ' + ((low + out) > 0 ? 'red' : 'green');

  // Sold products summary
  const summary = soldProductsSummary();
  if (summary.length === 0) {
    els.soldList.innerHTML = '<div class="empty">Bugün henüz satış yok.</div>';
  } else {
    els.soldList.innerHTML = summary.map(item => `
      <div class="product-card">
        <div class="product-name">${escapeHtml(item.name)}</div>
        <div class="product-stock">Adet: <strong>${item.qty}</strong></div>
        <div class="product-price">Ciro: ${trMoney(item.revenue)}</div>
      </div>
    `).join('');
  }

  // Recent sales
  const recent = recentSales(10);
  if (recent.length === 0) {
    els.recentSalesList.innerHTML = '<div class="empty">Son satış yok.</div>';
  } else {
    els.recentSalesList.innerHTML = `
      <table>
        <thead><tr><th>Zaman</th><th>Ürün</th><th>Adet</th><th>Tutar</th><th>Kaynak</th></tr></thead>
        <tbody>
          ${recent.map(s => `
            <tr>
              <td>${trDate(s.createdAt)}</td>
              <td>${escapeHtml(s.productName)}</td>
              <td>${s.qty}</td>
              <td>${trMoney(s.total)}</td>
              <td><span class="badge ${s.source === 'platform' ? 'badge-info' : 'badge-ok'}">${escapeHtml(s.source)} ${s.platform ? '('+escapeHtml(s.platform)+')' : ''}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }
}

function renderProductSelect(selectEl, includeOutOfStock = false) {
  selectEl.innerHTML = '<option value="">Ürün seçin</option>';
  state.products.forEach(p => {
    if (p.stock === 0 && !includeOutOfStock) return;
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name + ' (' + trMoney(p.price) + ') - Stok: ' + p.stock;
    opt.disabled = p.stock === 0;
    selectEl.appendChild(opt);
  });
}

function renderStockTable() {
  const tbody = $id('stock-table-body');
  const sorted = [...state.products].sort((a, b) => b.stock - a.stock);
  if (sorted.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty">Ürün yok.</td></tr>';
    return;
  }
  tbody.innerHTML = sorted.map(p => {
    const cls = p.stock === 0 ? 'out' : (p.stock <= 5 ? 'low' : '');
    return `
      <tr>
        <td>${escapeHtml(p.name)}</td>
        <td>${trMoney(p.price)}</td>
        <td class="product-stock ${cls}">${p.stock}</td>
        <td>
          <button class="btn btn-sm btn-ghost" onclick="appSetStock('${escapeHtml(p.id)}')">Stok Ayarla</button>
        </td>
        <td>
          <button class="btn btn-sm btn-danger" onclick="appDeleteProduct('${escapeHtml(p.id)}')" title="Sil">Sil</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderProductTable() {
  const tbody = $id('product-table-body');
  if (state.products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty">Ürün yok.</td></tr>';
    return;
  }
  tbody.innerHTML = state.products.map(p => {
    const cls = p.stock === 0 ? 'out' : (p.stock <= 5 ? 'low' : '');
    return `
      <tr>
        <td>${escapeHtml(p.name)}</td>
        <td>${trMoney(p.price)}</td>
        <td class="product-stock ${cls}">${p.stock}</td>
        <td>
          <button class="btn btn-sm btn-ghost" onclick="appEditProduct('${escapeHtml(p.id)}')">Düzenle</button>
          <button class="btn btn-sm btn-danger" onclick="appDeleteProduct('${escapeHtml(p.id)}')">Sil</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderDelivery() {
  const platforms = [
    { key: 'trendyol', name: 'Trendyol Yemek' },
    { key: 'migros', name: 'Migros Yemek' },
    { key: 'getir', name: 'Getir Yemek' },
    { key: 'ubereats', name: 'Uber Eats' }
  ];
  els.deliveryGrid.innerHTML = platforms.map(p => {
    const st = state.settings.deliveryPlatforms && state.settings.deliveryPlatforms[p.key];
    const online = st && st.active;
    return `
      <div class="integration-item">
        <div class="dot ${online ? 'online' : 'offline'}"></div>
        <span><strong>${escapeHtml(p.name)}</strong> ${online ? '<span class="platform-badge">AKTİF</span>' : ''}</span>
      </div>
    `;
  }).join('');
}

function openModal(title, bodyHtml, actionsHtml, onSubmit) {
  els.modalTitle.textContent = title;
  els.modalBody.innerHTML = bodyHtml;
  els.modalActions.innerHTML = actionsHtml;
  els.modalOverlay.classList.add('open');
  // wire submit
  els.modalActions.onclick = (e) => {
    if (e.target && e.target.dataset.action === 'submit') {
      e.preventDefault();
      const result = onSubmit ? onSubmit() : false;
      if (result !== false) closeModal();
    }
    if (e.target && e.target.dataset.action === 'close') closeModal();
  };
}

function closeModal() {
  els.modalOverlay.classList.remove('open');
  els.modalActions.onclick = null;
}

function openPinModal(onSuccess) {
  pendingPinAction = onSuccess;
  els.pinInput.value = '';
  $id('pin-modal').classList.add('open');
}

function closePinModal() {
  $id('pin-modal').classList.remove('open');
  pendingPinAction = null;
}

function requireAdmin(actionLabel, onSuccess) {
  if (!state.adminPinSet) {
    onSuccess();
    return;
  }
  openPinModal(() => {
    const pin = els.pinInput.value;
    if (!checkAdminPin(pin)) {
      showToast('Geçersiz PIN', 'error');
      return;
    }
    closePinModal();
    onSuccess();
  });
}
