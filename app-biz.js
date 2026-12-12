/* ============================================================
   İş mantığı (sales, stock, product)
   ============================================================ */

// Global bridge for onclick handlers in HTML
window.appSetStock = function(id) {
  const p = getProduct(id);
  if (!p) return;
  const amount = prompt(p.name + '\nMevcut stok: ' + p.stock + '\nYeni stok miktarını girin:', p.stock);
  if (amount === null) return;
  const n = parseInt(amount, 10);
  if (!isFinite(n) || n < 0) { showToast('Geçersiz miktar', 'error'); return; }
  requireAdmin('stok', () => {
    try {
      setStock(id, n);
      showToast('Stok güncellendi: ' + p.name + ' → ' + n);
      renderAll();
    } catch (e) { showToast(e.message, 'error'); }
  });
};

window.appEditProduct = function(id) {
  const p = getProduct(id);
  if (!p) return;
  const name = prompt('Ürün adı:', p.name);
  if (name === null) return;
  const price = prompt('Fiyat (TRY):', p.price);
  if (price === null) return;
  requireAdmin('ürün', () => {
    try {
      updateProduct(id, { name, price });
      showToast('Ürün güncellendi');
      renderAll();
    } catch (e) { showToast(e.message, 'error'); }
  });
};

window.appDeleteProduct = function(id) {
  if (!confirm('Ürünü silmek istediğinize emin misiniz?')) return;
  requireAdmin('silme', () => {
    try {
      deleteProduct(id);
      showToast('Ürün silindi');
      renderAll();
    } catch (e) { showToast(e.message, 'error'); }
  });
};

function initSales() {
  renderProductSelect(els.saleProductSelect);
  els.saleQty.value = '1';

  els.saleBtn.addEventListener('click', () => {
    const pid = els.saleProductSelect.value;
    const qty = els.saleQty.value;
    if (!pid) { showToast('Ürün seçin', 'error'); return; }
    try {
      const sale = addSale(pid, qty, 'manual', null);
      showToast('Satış tamamlandı: ' + sale.productName + ' × ' + sale.qty);
      els.saleQty.value = '1';
      renderProductSelect(els.saleProductSelect);
      renderDashboard();
      renderStockTable();
    } catch (e) { showToast(e.message, 'error'); }
  });
}

function initStock() {
  renderProductSelect(els.stockProductSelect, true);
  els.stockBtn.addEventListener('click', () => {
    const pid = els.stockProductSelect.value;
    const amount = els.stockAmount.value;
    if (!pid) { showToast('Ürün seçin', 'error'); return; }
    const n = parseInt(amount, 10);
    if (!isFinite(n) || n < 0) { showToast('Geçersiz miktar', 'error'); return; }
    requireAdmin('stok', () => {
      try {
        setStock(pid, n);
        showToast('Stok girildi: +' + n);
        els.stockAmount.value = '';
        renderProductSelect(els.stockProductSelect, true);
        renderStockTable();
        renderDashboard();
      } catch (e) { showToast(e.message, 'error'); }
    });
  });
}

function initProducts() {
  els.productAddBtn.addEventListener('click', () => {
    const name = els.productName.value;
    const price = els.productPrice.value;
    const stock = els.productStock.value;
    requireAdmin('ürün ekleme', () => {
      try {
        addProduct(name, price, stock);
        showToast('Ürün eklendi: ' + sanitizeName(name));
        els.productName.value = '';
        els.productPrice.value = '';
        els.productStock.value = '0';
        renderProductSelect(els.saleProductSelect);
        renderProductSelect(els.stockProductSelect, true);
        renderProductTable();
        renderStockTable();
        renderDashboard();
      } catch (e) { showToast(e.message, 'error'); }
    });
  });
}

function renderAll() {
  renderDashboard();
  renderProductSelect(els.saleProductSelect);
  renderProductSelect(els.stockProductSelect, true);
  renderStockTable();
  renderProductTable();
  renderDelivery();
}
