/* ============================================================
   Başlatma ve olay bağlayıcıları
   ============================================================ */

function init() {
  cacheEls();
  loadState();

  // Nav click
  els.navDashboard.addEventListener('click', () => setActiveSection('section-dashboard'));
  els.navSales.addEventListener('click', () => setActiveSection('section-sales'));
  els.navStock.addEventListener('click', () => setActiveSection('section-stock'));
  els.navProducts.addEventListener('click', () => setActiveSection('section-products'));
  els.navDelivery.addEventListener('click', () => setActiveSection('section-delivery'));
  els.navSettings.addEventListener('click', () => setActiveSection('section-settings'));

  // Modules
  initSales();
  initStock();
  initProducts();
  initDelivery();
  initSettings();

  // Modals
  els.btnCloseModal.addEventListener('click', closeModal);
  els.modalOverlay.addEventListener('click', (e) => { if (e.target === els.modalOverlay) closeModal(); });

  // PIN modal
  els.pinSubmit.addEventListener('click', () => {
    if (!pendingPinAction) { closePinModal(); return; }
    const pin = els.pinInput.value;
    if (!checkAdminPin(pin)) { showToast('Geçersiz PIN', 'error'); return; }
    const onSuccess = pendingPinAction;
    pendingPinAction = null;
    closePinModal();
    onSuccess();
  });
  els.pinCancel.addEventListener('click', closePinModal);

  // Boot
  renderAll();
  setActiveSection('section-dashboard');
  showToast('Gel-Al POS hazır', 'success');
}

function initSettings() {
  // PIN
  if (state.adminPinSet) {
    els.settingsPin.disabled = false;
    els.settingsPinConfirm.disabled = false;
  }
  els.settingsSavePin.addEventListener('click', () => {
    const pin = els.settingsPin.value;
    const confirm = els.settingsPinConfirm.value;
    if (pin !== confirm) { showToast('PINler eşleşmiyor', 'error'); return; }
    if (pin.length < 4) { showToast('PIN en az 4 haneli olmalı', 'error'); return; }
    setAdminPin(pin);
    showToast('PIN kaydedildi');
    els.settingsPin.value = '';
    els.settingsPinConfirm.value = '';
  });

  // Export / Import
  els.settingsExport.addEventListener('click', () => exportJson());

  els.settingsImportFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    requireAdmin('veri içeri aktarma', () => {
      importJson(file).then(() => {
        showToast('Veri içeri aktarıldı');
        renderAll();
      }).catch(err => showToast(err.message, 'error'));
    });
    e.target.value = '';
  });

  els.settingsClearData.addEventListener('click', () => {
    if (!confirm('Tüm verileri silmek istediğinize emin misiniz? Bu işlem geri alınamaz.')) return;
    requireAdmin('veri temizleme', () => {
      state.products = [];
      state.sales = [];
      saveState();
      showToast('Tüm veriler silindi');
      renderAll();
    });
  });
}

// Start
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
