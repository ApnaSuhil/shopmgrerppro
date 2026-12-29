/* ShopManager v6.8 — Marg ERP Classic UI/UX, Shortcuts & Missing Features Add-on
 * Seamless plug-in for ShopManager v6.7 & v6.8 (index.html + Code-v6.8-MargERP.js)
 */
(function () {
  'use strict';

  // Auto-detects Code-v6.8-MargERP.js (APP.meta.margSchemeReady === true).
  // Set to true manually only if you patched Code-v6.7.js without adding margSchemeReady.
  const FORCE_SCHEME_COLS = false;

  const THEME_KEY = 'apnasuhil_marg_ui_theme';
  const DOCK_KEY = 'apnasuhil_marg_dock_open';

  const MARG_STATE = {
    themeOn: true,
    dockOpen: true,
    searchIdx: -1,
    activeCartIdx: -1,
    calcExpr: '0',
    lastSaleBillObj: null,
    poRows: [],
    dayBookRows: []
  };

  function isSchemeActive() {
    if (FORCE_SCHEME_COLS) return true;
    return Boolean(typeof APP !== 'undefined' && APP.meta && APP.meta.margSchemeReady);
  }
  function safeLsGet(k, def) {
    try { const v = localStorage.getItem(k); return v === null ? def : v; } catch (e) { return def; }
  }
  function safeLsSet(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }
  function gEl(id) { return document.getElementById(id); }
  function mEsc(s) {
    return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function mRound2(n) {
    return typeof round2 === 'function' ? round2(n) : (Math.round((Number(n) || 0) * 100) / 100);
  }
  function mToday() {
    return typeof localTodayStr === 'function' ? localTodayStr() : new Date().toISOString().slice(0, 10);
  }
  function mToast(msg, t) {
    if (typeof toast === 'function') toast(msg, t || 'success');
    else alert(msg);
  }
  function mCan(mod) {
    return typeof isModAllowed_ === 'function' ? isModAllowed_(mod) : true;
  }
  function isLoggedMain() {
    return typeof APP !== 'undefined' && APP.loggedIn && APP.role !== 'CLIENT';
  }
  function anyModalOpen() {
    return !!document.querySelector('.modal.show');
  }

  function getFyLabel() {
    const d = new Date();
    const y = d.getFullYear();
    const s = d.getMonth() >= 3 ? y : y - 1;
    return 'FY ' + String(s).slice(-2) + '-' + String(s + 1).slice(-2);
  }

  function syncMenuBarTop() {
    const topbar = document.querySelector('#mainApp .topbar');
    const bar = gEl('margMenuBar');
    const dock = gEl('margRightDock');
    if (topbar && bar) {
      const h = topbar.offsetHeight || 48;
      bar.style.top = h + 'px';
      if (dock) dock.style.top = (h + (bar.offsetHeight || 30)) + 'px';
    }
  }

  /* ---------- THEME & DOCK ---------- */
  function getThemeMode() {
    const v = safeLsGet(THEME_KEY, 'marg');
    return (v === 'tally' || v === 'modern') ? v : 'marg';
  }
  function applyMargTheme() {
    const mode = getThemeMode();
    MARG_STATE.themeMode = mode;
    MARG_STATE.themeOn = (mode !== 'modern');
    document.body.classList.toggle('marg-theme', mode === 'marg');
    document.body.classList.toggle('tally-theme', mode === 'tally');
    document.body.classList.toggle('marg-dock-open', mode !== 'modern' && MARG_STATE.dockOpen);
    const btn = gEl('margThemeToggleBtn');
    if (btn) {
      btn.textContent = mode === 'marg' ? '🖥 Marg UI' : (mode === 'tally' ? '📒 Tally UI' : '🎨 Modern');
      btn.title = 'Click or Alt+T: Marg / Tally / Modern switch';
    }
    const gwT = gEl('erpGwTitleLbl');
    if (gwT) gwT.textContent = mode === 'tally' ? 'GATEWAY OF TALLY (TallyPrime Style)' : 'GATEWAY OF MARG ERP CLASSIC';
    setTimeout(syncMenuBarTop, 40);
  }
  window.toggleMargTheme = function () {
    const cur = getThemeMode();
    const nxt = cur === 'marg' ? 'tally' : (cur === 'tally' ? 'modern' : 'marg');
    safeLsSet(THEME_KEY, nxt);
    applyMargTheme();
    mToast(nxt === 'marg' ? 'Marg ERP Classic ON' : (nxt === 'tally' ? 'Tally ERP 9 / TallyPrime Classic ON' : 'Modern UI ON'), 'success');
  };
  window.toggleMargDock = function () {
    MARG_STATE.dockOpen = !MARG_STATE.dockOpen;
    safeLsSet(DOCK_KEY, MARG_STATE.dockOpen ? '1' : '0');
    applyMargTheme();
  };

  /* ---------- MENU, DOCK & FUNCTION BAR ---------- */
  const MARG_MENUS = [
    {
      label: '<u>M</u>asters',
      items: [
        { label: 'New Item / Master', key: 'F3', mod: 'in', fn: function () { switchTab('in'); switchStockSub('create'); } },
        { label: 'Inventory / Stock List', key: 'Alt+I', mod: 'stock', fn: function () { switchTab('stock'); switchStockListSub('inv'); } },
        { label: 'Customer Directory', key: '', mod: 'ledger', fn: function () { switchTab('ledger'); switchLedgerSub('dir'); } },
        { label: 'Supplier Payable', key: '', owner: true, fn: function () { switchTab('ledger'); switchLedgerSub('sup'); } },
        { label: 'Repair Vendors', key: '', owner: true, fn: function () { switchTab('ledger'); switchLedgerSub('vnd'); } },
        { sep: true },
        { label: 'Barcode / QR Labels', key: 'Alt+B', mod: 'labels', fn: function () { switchTab('labels'); } },
        { label: 'Shop Categories', key: '', owner: true, fn: function () { switchTab('admin'); switchAdminSub('cats'); } },
        { label: 'CSC Categories', key: '', owner: true, fn: function () { switchTab('admin'); switchAdminSub('cscCats'); } }
      ]
    },
    {
      label: '<u>T</u>ransactions',
      items: [
        { label: 'Sale Bill (GST/Retail)', key: 'Alt+N / F2', mod: 'sale', fn: function () { goSaleFocus(); } },
        { label: 'Purchase / Stock IN', key: 'Alt+P', mod: 'in', fn: function () { switchTab('in'); switchStockSub('in'); setTimeout(function () { const el = gEl('inBarcode'); if (el) el.focus(); }, 100); } },
        { label: 'Modify / History Bills', key: 'Alt+M / F5', mod: 'history', fn: function () { switchTab('history'); switchHistSub('bills'); } },
        { label: 'Held / Draft Bills', key: 'Alt+R', mod: 'sale', fn: function () { openHeldBillsModal(); } },
        { label: 'Saved Quotations', key: 'Alt+Q', mod: 'sale', fn: function () { openSavedQuotesModal(); } },
        { sep: true },
        { label: 'Sale Return / Credit Note', key: '', mod: 'history', fn: function () { switchTab('history'); switchHistSub('ret'); } },
        { label: 'Purchase Return / Debit Note', key: '', owner: true, fn: function () { openPurchaseReturnModal(); } },
        { label: 'Finance / EMI Tracker', key: '', mod: 'ledger', fn: function () { switchTab('ledger'); switchLedgerSub('fin'); } }
      ]
    },
    {
      label: '<u>A</u>ccounts',
      items: [
        { label: 'Customer Udhaar Ledger', key: 'F6 / Alt+L', mod: 'ledger', fn: function () { switchTab('ledger'); switchLedgerSub('cust'); } },
        { label: 'Receive Payment / UPI QR', key: 'F4', mod: 'payments', fn: function () { openUpiCollectModal({ sourceType: 'DIRECT_PAY', amount: '' }); } },
        { label: 'Online Payments Log', key: 'Shift+F4', mod: 'payments', fn: function () { switchTab('payments'); } },
        { label: 'Daily Kharcha (Expenses)', key: 'Alt+E', mod: 'kharcha', fn: function () { switchTab('kharcha'); switchKharchaSub('exp'); } },
        { label: 'Day-Close / Galla Tally', key: 'F10', mod: 'kharcha', fn: function () { switchTab('kharcha'); switchKharchaSub('close'); } },
        { sep: true },
        { label: 'Bank & Drawings Ledger', key: '', owner: true, fn: function () { switchTab('kharcha'); switchKharchaSub('bank'); } },
        { label: 'Profit & Loss (P&L)', key: '', owner: true, fn: function () { switchTab('kharcha'); switchKharchaSub('pnl'); } }
      ]
    },
    {
      label: '<u>C</u>SC / Repair',
      items: [
        { label: 'CSC / Sahaj / Online Form', key: 'F7 / Alt+C', mod: 'csc', fn: function () { switchTab('csc'); switchCscSub('works'); } },
        { label: 'CSC Wallets & AEPS', key: '', mod: 'csc', fn: function () { switchTab('csc'); switchCscSub('wallets'); } },
        { label: 'Client Booking Requests', key: '', mod: 'csc', fn: function () { switchTab('csc'); switchCscSub('reqs'); } },
        { label: 'Documents Vault', key: '', mod: 'csc', fn: function () { switchTab('csc'); switchCscSub('docs'); } },
        { sep: true },
        { label: 'Service / Repair Jobs', key: 'F8', mod: 'service', fn: function () { switchTab('service'); } },
        { label: 'Attendance & GPS Punch', key: 'Alt+A', mod: 'att', fn: function () { switchTab('att'); } }
      ]
    },
    {
      label: '<u>R</u>eports / GST',
      items: [
        { label: 'Day Book (All Transactions)', key: '', fn: function () { openMargDayBookModal(); } },
        { label: 'Low-Stock Shortage PO Order', key: '', fn: function () { openMargPoModal(); } },
        { label: 'Stock Aging (0-90+ Days)', key: '', mod: 'stock', fn: function () { switchTab('stock'); switchStockListSub('aging'); } },
        { label: 'Multi-Finder Search', key: 'Alt+S', mod: 'finder', fn: function () { switchTab('finder'); setTimeout(function () { const el = gEl('finderInput'); if (el) el.focus(); }, 100); } },
        { sep: true },
        { label: 'GST / GSTR-1 / 3B / HSN', key: 'Alt+G', mgr: true, fn: function () { switchTab('history'); switchHistSub('gst'); } },
        { label: 'Staff Sale Summary', key: '', mod: 'history', fn: function () { switchTab('history'); switchHistSub('staff'); } },
        { label: 'Reprint Last Bill', key: 'Ctrl+Shift+P', mod: 'sale', fn: function () { reprintLastSaleBill(); } }
      ]
    },
    {
      label: '<u>L</u>icense',
      items: [
        { label: 'License / Free Trial / Buy Key', key: 'Alt+K', mgr: true, fn: function () { openMargLicenseModal(false); } },
        { label: 'Open License & Plan Tab', key: '', mgr: true, fn: function () { switchTab('admin'); switchAdminSub('license'); } },
        { label: 'Developer License Controls', key: '', devOnly: true, fn: function () { switchTab('admin'); switchAdminSub('dev'); } },
        { label: 'Printable Shortcuts Sheet', key: 'A4', fn: function () { window.open('./Shortcuts-Guide-MargERP.html', '_blank'); } }
      ]
    },
    {
      label: '<u>U</u>tilities',
      items: [
        { label: 'Pop-up Calculator', key: 'F9', fn: function () { openMargCalcModal(); } },
        { label: 'Quick Go-To Palette', key: 'F12', fn: function () { openMargCmdModal(); } },
        { label: 'Keyboard Shortcuts Guide', key: 'F1', fn: function () { openMargShortcutsModal(); } },
        { label: 'Printable Shortcuts Sheet', key: '', fn: function () { window.open('./Shortcuts-Guide-MargERP.html', '_blank'); } },
        { label: 'Software License / Key', key: 'Alt+K / Shift+F12', fn: function () { openMargLicenseModal(false); } },
        { label: 'Toggle Marg / Modern Theme', key: 'Alt+T', fn: function () { window.toggleMargTheme(); } },
        { label: 'Toggle Right Shortcut Dock', key: '', fn: function () { window.toggleMargDock(); } },
        { sep: true },
        { label: 'Help Desk / Tickets', key: '', mod: 'helpdesk', fn: function () { switchTab('helpdesk'); } },
        { label: 'Admin Control Center', key: 'Shift+F11', owner: true, fn: function () { switchTab('admin'); } },
        { label: 'Logout', key: 'Alt+X', fn: function () { if (confirm('Logout karna chahte hain?')) doLogout(); } }
      ]
    }
  ];

  const DOCK_ACTIONS = [
    { key: 'ALT+N', lbl: 'Sale Bill', mod: 'sale', fn: function () { goSaleFocus(); } },
    { key: 'ALT+P', lbl: 'Pur / Stock IN', mod: 'in', fn: function () { switchTab('in'); switchStockSub('in'); } },
    { key: 'ALT+I', lbl: 'Stock List', mod: 'stock', fn: function () { switchTab('stock'); } },
    { key: 'ALT+M', lbl: 'Modify Bills', mod: 'history', fn: function () { switchTab('history'); switchHistSub('bills'); } },
    { key: 'F3', lbl: 'New Item', mod: 'in', fn: function () { switchTab('in'); switchStockSub('create'); } },
    { key: 'F4', lbl: 'QR / Receive', mod: 'payments', fn: function () { openUpiCollectModal({ sourceType: 'DIRECT_PAY', amount: '' }); } },
    { key: 'F6', lbl: 'Udhaar / Acct', mod: 'ledger', fn: function () { switchTab('ledger'); switchLedgerSub('cust'); } },
    { key: 'F7', lbl: 'CSC / Form', mod: 'csc', fn: function () { switchTab('csc'); } },
    { key: 'F8', lbl: 'Repair Jobs', mod: 'service', fn: function () { switchTab('service'); } },
    { key: 'F9', lbl: 'Calculator', fn: function () { openMargCalcModal(); } },
    { key: 'ALT+R', lbl: 'Held Bills', mod: 'sale', fn: function () { openHeldBillsModal(); } },
    { key: 'ALT+Q', lbl: 'Quotations', mod: 'sale', fn: function () { openSavedQuotesModal(); } },
    { key: 'ALT+G', lbl: 'GST Suite', mgr: true, fn: function () { switchTab('history'); switchHistSub('gst'); } },
    { key: 'DAY', lbl: 'Day Book', fn: function () { openMargDayBookModal(); } },
    { key: 'PO', lbl: 'Shortage PO', fn: function () { openMargPoModal(); } },
    { key: 'F10', lbl: 'Day Close', mod: 'kharcha', fn: function () { switchTab('kharcha'); switchKharchaSub('close'); } },
    { key: 'F12', lbl: 'Quick Jump', fn: function () { openMargCmdModal(); } },
    { key: 'ALT+K', lbl: 'License / Key', mgr: true, fn: function () { openMargLicenseModal(false); } },
    { key: 'F1', lbl: 'Shortcuts', fn: function () { openMargShortcutsModal(); } }
  ];

  const FN_BAR_ITEMS = [
    { fk: 'F1', lbl: 'Help', fn: function () { openMargShortcutsModal(); } },
    { fk: 'F2', lbl: 'Sale/Item', fn: function () { goSaleFocus(); } },
    { fk: 'F3', lbl: 'New Item', fn: function () { switchTab('in'); switchStockSub('create'); } },
    { fk: 'F4', lbl: 'QR Pay', fn: function () { if (APP.activeTab === 'sale') openQrForSaleBill(); else openUpiCollectModal({ sourceType: 'DIRECT_PAY', amount: '' }); } },
    { fk: 'F5', lbl: 'History', fn: function () { switchTab('history'); } },
    { fk: 'F6', lbl: 'Ledger', fn: function () { switchTab('ledger'); } },
    { fk: 'F7', lbl: 'CSC', fn: function () { switchTab('csc'); } },
    { fk: 'F8', lbl: 'Repair', fn: function () { switchTab('service'); } },
    { fk: 'F9', lbl: 'Calc', fn: function () { openMargCalcModal(); } },
    { fk: 'F10', lbl: 'Save/Close', fn: function () { if (APP.activeTab === 'sale') submitSaleBill(); else { switchTab('kharcha'); switchKharchaSub('close'); } } },
    { fk: 'Alt+N', lbl: 'New Sale', fn: function () { goSaleFocus(); } },
    { fk: 'Alt+P', lbl: 'Pur IN', fn: function () { switchTab('in'); switchStockSub('in'); } },
    { fk: 'Alt+I', lbl: 'Stock', fn: function () { switchTab('stock'); } },
    { fk: 'Alt+S', lbl: 'Finder', fn: function () { switchTab('finder'); setTimeout(function () { const el = gEl('finderInput'); if (el) el.focus(); }, 100); } },
    { fk: 'Alt+R', lbl: 'Held', fn: function () { openHeldBillsModal(); } },
    { fk: 'F12', lbl: 'GoTo', fn: function () { openMargCmdModal(); } },
    { fk: 'Alt+K', lbl: 'License', fn: function () { openMargLicenseModal(false); } },
    { fk: 'Esc', lbl: 'Back', fn: function () { switchTab('dash'); } }
  ];

  function buildMargChrome() {
    const mainApp = gEl('mainApp');
    if (!mainApp || gEl('margMenuBar')) return;

    // Theme Toggle button in Topbar
    const topBtnGrp = mainApp.querySelector('.topbar > div:last-child');
    if (topBtnGrp && !gEl('margThemeToggleBtn')) {
      const tb = document.createElement('button');
      tb.id = 'margThemeToggleBtn';
      tb.type = 'button';
      tb.className = 'btn btn-warning top-btn text-dark';
      tb.onclick = window.toggleMargTheme;
      topBtnGrp.insertBefore(tb, topBtnGrp.firstChild);
    }

    // 1. Top Menu Bar
    const bar = document.createElement('div');
    bar.id = 'margMenuBar';
    bar.className = 'marg-menubar';
    MARG_MENUS.forEach(function (m) {
      const wrap = document.createElement('div');
      wrap.className = 'marg-menu-item';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'marg-menu-btn';
      btn.innerHTML = m.label;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const wasOpen = wrap.classList.contains('open');
        closeAllMargMenus();
        if (!wasOpen) wrap.classList.add('open');
      });
      const dd = document.createElement('div');
      dd.className = 'marg-dropdown';
      m.items.forEach(function (it) {
        if (it.sep) {
          const sep = document.createElement('div');
          sep.className = 'marg-dd-sep';
          dd.appendChild(sep);
          return;
        }
        const di = document.createElement('button');
        di.type = 'button';
        di.className = 'marg-dd-item';
        di.innerHTML = '<span>' + mEsc(it.label) + '</span>' + (it.key ? '<span class="marg-dd-key">' + mEsc(it.key) + '</span>' : '');
        di.addEventListener('click', function () {
          closeAllMargMenus();
          if (it.devOnly && APP.role !== 'OWNER') { mToast('Sirf Developer / Admin ke liye.', 'warning'); return; }
          if ((it.owner || it.mgr) && APP.role !== 'OWNER' && APP.role !== 'SHOPKEEPER') { mToast('Sirf Shopkeeper/Admin khol sakta hai.', 'warning'); return; }
          if (it.mod && !mCan(it.mod)) { mToast('Ye module disabled hai.', 'warning'); return; }
          it.fn();
        });
        dd.appendChild(di);
      });
      wrap.appendChild(btn);
      wrap.appendChild(dd);
      bar.appendChild(wrap);
    });
    const fy = document.createElement('div');
    fy.className = 'marg-fy-pill';
    fy.id = 'margClockFy';
    fy.textContent = getFyLabel() + ' | ' + mToday();
    bar.appendChild(fy);

    const topbar = mainApp.querySelector('.topbar');
    if (topbar && topbar.nextSibling) mainApp.insertBefore(bar, topbar.nextSibling);
    else mainApp.appendChild(bar);

    // 2. Right Quick Dock
    const dock = document.createElement('div');
    dock.id = 'margRightDock';
    dock.className = 'marg-right-dock';
    dock.innerHTML = '<div class="marg-dock-hdr">Shortcuts</div>';
    DOCK_ACTIONS.forEach(function (act) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'marg-dock-btn';
      b.innerHTML = '<span class="dk">' + mEsc(act.key) + '</span>' + mEsc(act.lbl);
      b.onclick = function () {
        if ((act.owner || act.mgr) && APP.role !== 'OWNER' && APP.role !== 'SHOPKEEPER') { mToast('Sirf Shopkeeper/Admin ke liye.', 'warning'); return; }
        if (act.mod && !mCan(act.mod)) { mToast('Module disabled hai.', 'warning'); return; }
        act.fn();
      };
      dock.appendChild(b);
    });
    mainApp.appendChild(dock);

    // 3. Bottom Function Key Bar
    const fnBar = document.createElement('div');
    fnBar.id = 'margFnBar';
    fnBar.className = 'marg-fn-bar';
    FN_BAR_ITEMS.forEach(function (f) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'marg-fn-key';
      b.innerHTML = '<span class="fk">' + mEsc(f.fk) + '</span><span>' + mEsc(f.lbl) + '</span>';
      b.onclick = f.fn;
      fnBar.appendChild(b);
    });
    mainApp.appendChild(fnBar);

    // 4. Sale Bill Banner + Live Marg Bottom Info Bar
    const saleCard = document.querySelector('#tab-sale .panel-card');
    if (saleCard && !gEl('margSaleBanner')) {
      const sb = document.createElement('div');
      sb.id = 'margSaleBanner';
      sb.className = 'marg-sale-banner';
      sb.innerHTML =
        '<span>GST SALE ENTRY &nbsp;|&nbsp; <small style="color:#fff">F2:Item &nbsp; F4:QR &nbsp; F9:Calc &nbsp; F10/Ctrl+S:Save &nbsp; Shift+Del:Row &nbsp; Insert:+Item &nbsp; End:Pay</small></span>' +
        '<span id="margSaleQuickCustInfo"></span>';
      saleCard.insertBefore(sb, saleCard.firstChild);

      const cartTblWrap = saleCard.querySelector('.table-responsive');
      if (cartTblWrap) {
        const info = document.createElement('div');
        info.id = 'margItemInfoStrip';
        info.className = 'marg-info-strip';
        info.innerHTML = '<span><span class="mi-k">ITEM INFO:</span> Koi item select/add karein — yahan Stock, Pur Rate (Owner), Margin %, HSN, GST% &amp; Supplier live dikhega.</span>';
        cartTblWrap.insertAdjacentElement('afterend', info);
      }
    }

    // Dashboard Day Book + Shortage PO quick buttons
    const dashQuick = document.querySelector('#tab-dash .d-flex.flex-wrap.gap-2.mb-3');
    if (dashQuick && !gEl('margDashPoBtn')) {
      const b1 = document.createElement('button');
      b1.id = 'margDashDayBtn'; b1.type = 'button'; b1.className = 'btn btn-dark btn-sm fw-semibold';
      b1.textContent = '📒 Day Book'; b1.onclick = openMargDayBookModal;
      const b2 = document.createElement('button');
      b2.id = 'margDashPoBtn'; b2.type = 'button'; b2.className = 'btn btn-outline-danger btn-sm fw-semibold';
      b2.textContent = '📋 Shortage PO'; b2.onclick = openMargPoModal;
      dashQuick.appendChild(b1);
      dashQuick.appendChild(b2);
    }

    document.addEventListener('click', function (e) {
      if (!e.target.closest('#margMenuBar')) closeAllMargMenus();
    });
    window.addEventListener('resize', syncMenuBarTop);
    setTimeout(syncMenuBarTop, 100);

    setInterval(function () {
      const el = gEl('margClockFy');
      if (el) {
        el.textContent = getFyLabel() + ' | ' + new Date().toLocaleDateString('en-IN') + ' ' + new Date().toLocaleTimeString('en-IN', { hour12: true });
      }
    }, 1000);
  }


  /* ---------- v7.1 GATEWAY OF MARG / TALLY HOME SCREEN ---------- */
  function buildErpGatewayPanel() {
    const dash = gEl('tab-dash');
    if (!dash || gEl('erpGatewayWrap')) return;
    const gw = document.createElement('div');
    gw.id = 'erpGatewayWrap';
    gw.className = 'erp-gateway-wrap';
    gw.innerHTML =
      '<div class="erp-gw-panel">' +
        '<div class="erp-gw-hdr"><span>CURRENT STATUS &amp; LEDGER</span><span id="erpGwFyBadge">FY 26-27</span></div>' +
        '<table class="erp-gw-table">' +
          '<tr><td class="lbl">Active Shop / Co.</td><td class="val" id="gwShopName">—</td></tr>' +
          '<tr><td class="lbl">Logged-in Role</td><td class="val" id="gwRoleLbl">—</td></tr>' +
          '<tr><td class="lbl">Current Date</td><td class="val" id="gwCurrDate">—</td></tr>' +
          '<tr class="erp-gw-lic-row"><td class="lbl">🔑 Software License</td><td class="val" id="gwLicStatus"><button type="button" class="btn btn-xs btn-warning text-dark" onclick="openMargLicenseModal(false)">Check / Activate</button></td></tr>' +
          '<tr><td class="lbl">Aaj ki Net Sale</td><td class="val text-success" id="gwTodaySales">₹0 (0 bills)</td></tr>' +
          '<tr><td class="lbl">Aaj CSC / Online Form</td><td class="val" id="gwTodayCsc">₹0</td></tr>' +
          '<tr><td class="lbl">Online Received (UPI)</td><td class="val text-success" id="gwTodayOnline">₹0</td></tr>' +
          '<tr><td class="lbl">Aaj Daily Kharcha</td><td class="val text-danger" id="gwTodayExp">₹0</td></tr>' +
          '<tr><td class="lbl">Customer Udhaar Due</td><td class="val text-danger" id="gwUdhaar">₹0</td></tr>' +
          '<tr><td class="lbl">Stock SKUs / Units / Low</td><td class="val" id="gwStock">0 / 0 / 0</td></tr>' +
          '<tr><td class="lbl">Open Repairs / Ready</td><td class="val" id="gwRepairs">0 / 0</td></tr>' +
          '<tr><td class="lbl">Profit / Stock Value</td><td class="val text-primary" id="gwProfitVal">—</td></tr>' +
        '</table>' +
      '</div>' +

      '<div class="erp-gw-panel">' +
        '<div class="erp-gw-hdr"><span id="erpGwTitleLbl">GATEWAY OF MARG ERP CLASSIC</span><span>v8.0</span></div>' +
        '<div class="erp-gw-menu-sec">Transactions / Vouchers</div>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'sale\')"><span><b class="hk">S</b>ale Bill (GST / Retail)</span><span class="gk">F2 / Alt+N</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'in\');switchStockSub(\'in\')"><span><b class="hk">P</b>urchase / Stock IN</span><span class="gk">Alt+P</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="openUpiCollectModal({sourceType:\'DIRECT_PAY\',amount:\'\'})"><span><b class="hk">R</b>eceive Payment / UPI QR</span><span class="gk">F4</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'csc\')"><span><b class="hk">C</b>SC / Sahaj / Online Form</span><span class="gk">F7</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'service\')"><span>Service / Repair <b class="hk">J</b>obs</span><span class="gk">F8</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'kharcha\');switchKharchaSub(\'exp\')"><span>Daily <b class="hk">K</b>harcha &amp; Day-Close</span><span class="gk">F10</span></button>' +
        '<div class="erp-gw-menu-sec">Masters &amp; Ledgers</div>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'in\');switchStockSub(\'create\')"><span>Create <b class="hk">N</b>ew Item Master</span><span class="gk">F3</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'stock\')"><span><b class="hk">I</b>nventory / Stock List</span><span class="gk">Alt+I</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'ledger\');switchLedgerSub(\'cust\')"><span>Customer <b class="hk">U</b>dhaar &amp; Accounts</span><span class="gk">F6</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="switchTab(\'history\')"><span><b class="hk">M</b>odify / History Bills</span><span class="gk">F5</span></button>' +
        '<div class="erp-gw-menu-sec">Reports, GST &amp; Utilities</div>' +
        '<button type="button" class="erp-gw-item" onclick="openMargDayBookModal()"><span><b class="hk">D</b>ay Book (All Entries)</span><span class="gk">DAY</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="if(APP.role===\'OWNER\'||APP.role===\'SHOPKEEPER\'){switchTab(\'history\');switchHistSub(\'gst\');}else{toast(\'Sirf Shopkeeper/Admin\',\'warning\');}"><span><b class="hk">G</b>ST Suite (GSTR-1/3B/HSN)</span><span class="gk">Alt+G</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="openMargPoModal()"><span>Shortage <b class="hk">O</b>rder (PO)</span><span class="gk">PO</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="openMargCalcModal()"><span>Pop-up Ca<b class="hk">l</b>culator</span><span class="gk">F9</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="openMargLicenseModal(false)"><span>🔑 Software <b class="hk">L</b>icense / Key</span><span class="gk">Alt+K</span></button>' +
        '<button type="button" class="erp-gw-item" onclick="openMargShortcutsModal()"><span>⌨ Shortcut Key Guide</span><span class="gk">F1</span></button>' +
      '</div>';

    dash.insertBefore(gw, dash.firstChild);
    setInterval(syncGatewayValues, 1500);
    setTimeout(syncGatewayValues, 300);
  }

  function syncGatewayValues() {
    if (!gEl('erpGatewayWrap')) return;
    if (gEl('gwShopName')) gEl('gwShopName').textContent = (APP.meta && APP.meta.shopName) || 'Shop Manager';
    if (gEl('gwRoleLbl')) gEl('gwRoleLbl').textContent = APP.role === 'OWNER' ? 'ADMIN / DEVELOPER' : (APP.role === 'SHOPKEEPER' ? 'SHOPKEEPER (Full Shop)' : 'USER / STAFF');
    if (gEl('gwCurrDate')) gEl('gwCurrDate').textContent = new Date().toLocaleDateString('en-IN');
    if (gEl('erpGwFyBadge')) gEl('erpGwFyBadge').textContent = getFyLabel();
    const s = (id) => (gEl(id) ? gEl(id).textContent : '');
    if (gEl('gwTodaySales')) gEl('gwTodaySales').textContent = s('statTodaySales') + ' (' + s('statTodayBills') + ' bills)';
    if (gEl('gwTodayCsc')) gEl('gwTodayCsc').textContent = s('statTodayCsc') + ' (' + s('statCscPending') + ' open)';
    if (gEl('gwTodayOnline')) gEl('gwTodayOnline').textContent = s('statTodayOnline');
    if (gEl('gwTodayExp')) gEl('gwTodayExp').textContent = s('statTodayExp');
    if (gEl('gwUdhaar')) gEl('gwUdhaar').textContent = s('statUdhaar');
    if (gEl('gwStock')) gEl('gwStock').textContent = s('statSkus') + ' / ' + s('statUnits') + ' / ' + s('statLow') + ' low';
    if (gEl('gwRepairs')) gEl('gwRepairs').textContent = s('statSrvPending') + ' / ' + s('statSrvReady');
    if (gEl('gwProfitVal')) gEl('gwProfitVal').textContent = (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') ? (s('statProfitWrap') + ' | Stk: ' + s('statValue')) : 'Staff View';
    if (gEl('gwLicStatus')) {
      const rowEl = gEl('gwLicStatus').closest('tr'); if (rowEl) rowEl.classList.toggle('d-none', APP.role === 'STAFF' || APP.role === 'CLIENT'); if (typeof window._margGetLicSummaryHtml === 'function') gEl('gwLicStatus').innerHTML = window._margGetLicSummaryHtml();
    }
  }

  function closeAllMargMenus() {
    document.querySelectorAll('.marg-menu-item.open').forEach(function (el) { el.classList.remove('open'); });
  }

  function goSaleFocus() {
    if (!mCan('sale')) { mToast('Sale module disabled hai.', 'warning'); return; }
    if (APP.activeTab !== 'sale') switchTab('sale');
    setTimeout(function () {
      const bc = gEl('saleBarcode');
      const sr = gEl('saleSearch');
      if (APP.activeTab === 'sale' && document.activeElement === bc && sr) sr.focus();
      else if (bc) bc.focus();
      else if (sr) sr.focus();
    }, 90);
  }

  /* ---------- HELPER: CUSTOMER PREVIOUS BALANCE ---------- */
  let _custBalTimer = null;
  function checkSaleCustomerPrevBalance() {
    const infoEl = gEl('margSaleQuickCustInfo');
    if (!infoEl) return;
    const phEl = gEl('saleCustPhone');
    const ph = (phEl ? phEl.value : '').replace(/\D/g, '');
    if (ph.length < 10 || !isLoggedMain() || !mCan('ledger')) { infoEl.innerHTML = ''; return; }
    clearTimeout(_custBalTimer);
    _custBalTimer = setTimeout(function () {
      invokeBackend_('getCustomerLedger', [ph, APP.auth], function (res) {
        if (!res || !res.ok) return;
        const hit = (res.customers || []).find(function (c) {
          return String(c.phone || '').replace(/\D/g, '') === ph;
        });
        if (!hit) { infoEl.innerHTML = '<span class="marg-prev-bal ok">New / ₹0 Bal</span>'; return; }
        const due = mRound2(hit.balanceDue || 0);
        infoEl.innerHTML = due > 0
          ? '<span class="marg-prev-bal" title="Click to open Ledger" onclick="switchTab(\'ledger\');switchLedgerSub(\'cust\');document.getElementById(\'custLedgerSearch\').value=\'' + ph + '\';loadCustomerLedger()">Prev Bal: ₹' + due.toFixed(2) + ' Dr</span>'
          : '<span class="marg-prev-bal ok">Prev Bal: ₹0.00</span>';
      }, function () {});
    }, 280);
  }

  /* ---------- HELPER: LIVE ITEM INFO & PROFIT / BELOW-COST BAR ---------- */
  function updateMargItemInfoStrip(idx) {
    const strip = gEl('margItemInfoStrip');
    if (!strip) return;
    const cart = (typeof APP !== 'undefined' && Array.isArray(APP.cart)) ? APP.cart : [];
    if (!cart.length) {
      strip.innerHTML = '<span><span class="mi-k">ITEM INFO:</span> Barcode scan karein ya <span class="mi-k">F2</span> dabayein — Stock, Cost/Margin (Owner), HSN, GST% &amp; Supplier yahan dikhega.</span>';
      return;
    }
    const i = (idx >= 0 && idx < cart.length)
      ? idx
      : (MARG_STATE.activeCartIdx >= 0 && MARG_STATE.activeCartIdx < cart.length ? MARG_STATE.activeCartIdx : cart.length - 1);
    MARG_STATE.activeCartIdx = i;
    const item = cart[i];
    const prod = (APP.products || []).find(function (p) {
      return String(p.barcode || '').toLowerCase() === String(item.barcode || '').toLowerCase();
    }) || {};
    const isOwner = (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER');
    const purRate = isOwner && prod.purchaseRate !== null && prod.purchaseRate !== undefined ? Number(prod.purchaseRate || 0) : null;
    const discPct = isSchemeActive() ? Math.max(0, Math.min(100, Number(item.itemDiscPct || 0))) : 0;
    const freeQty = isSchemeActive() ? Math.max(0, Number(item.freeQty || 0)) : 0;
    const effUnit = Number(item.saleRate || 0) * (1 - discPct / 100);
    const belowCost = isOwner && purRate > 0 && effUnit < purRate;

    let billProfitHtml = '';
    if (isOwner) {
      let totCost = 0, totNet = 0;
      cart.forEach(function (c) {
        const pr = (APP.products || []).find(function (p) {
          return String(p.barcode || '').toLowerCase() === String(c.barcode || '').toLowerCase();
        });
        const pCost = pr && pr.purchaseRate ? Number(pr.purchaseRate) : 0;
        const cQty = Number(c.qty || 0);
        const cFree = isSchemeActive() ? Number(c.freeQty || 0) : 0;
        const cDisc = isSchemeActive() ? Math.min(100, Math.max(0, Number(c.itemDiscPct || 0))) : 0;
        totCost += pCost * (cQty + cFree);
        totNet += cQty * Number(c.saleRate || 0) * (1 - cDisc / 100);
      });
      const billDiscVal = Number((gEl('saleDiscVal') || {}).value || 0);
      const billDiscType = (gEl('saleDiscType') || {}).value || 'AMT';
      const bDisc = billDiscType === 'PCT' ? (totNet * Math.min(100, billDiscVal) / 100) : Math.min(totNet, billDiscVal);
      const grossEst = mRound2(totNet - bDisc - totCost);
      const mPct = totCost > 0 ? mRound2((grossEst / totCost) * 100) : 0;
      billProfitHtml = '<span><span class="mi-k">EST.PROFIT:</span> <span class="' + (grossEst < 0 ? 'mi-bad' : 'mi-good') + '">₹' + grossEst.toFixed(2) + ' (' + mPct + '%)</span></span>';
    }

    strip.innerHTML =
      '<span><span class="mi-k">CODE:</span> ' + mEsc(item.barcode) + '</span>' +
      '<span><span class="mi-k">STOCK:</span> ' + mEsc((prod.stock !== undefined ? prod.stock : item.maxStock) + ' ' + (item.unit || 'PCS')) + '</span>' +
      '<span><span class="mi-k">HSN:</span> ' + mEsc(item.hsn || '-') + '</span>' +
      '<span><span class="mi-k">GST:</span> ' + mEsc(item.gstPercent || 0) + '%</span>' +
      '<span><span class="mi-k">CAT:</span> ' + mEsc(prod.category || '-') + '</span>' +
      '<span><span class="mi-k">SUP:</span> ' + mEsc(prod.supplier || '-') + '</span>' +
      (isOwner && purRate !== null ? '<span><span class="mi-k">PUR:</span> ₹' + purRate.toFixed(2) + '</span>' : '') +
      (freeQty > 0 ? '<span><span class="mi-k">FREE:</span> ' + freeQty + '</span>' : '') +
      (belowCost ? '<span class="mi-bad">⚠ BELOW COST!</span>' : '') +
      billProfitHtml;

    document.querySelectorAll('#cartBody tr').forEach(function (tr, ri) {
      tr.classList.toggle('marg-row-active', ri === i);
    });
  }

  /* ---------- FULL SCHEME-AWARE RENDER CART (matches Code-v6.8-MargERP.js math!) ---------- */
  function renderCartWithScheme() {
    const tb = gEl('cartBody');
    const theadRow = document.querySelector('#tab-sale table thead tr');
    if (theadRow && !theadRow.querySelector('.marg-th-extra')) {
      const wTh = theadRow.children[5];
      if (wTh) {
        const fTh = document.createElement('th'); fTh.className = 'marg-th-extra'; fTh.style.width = '58px'; fTh.textContent = 'Free';
        const dTh = document.createElement('th'); dTh.className = 'marg-th-extra'; dTh.style.width = '64px'; dTh.textContent = 'Dis%';
        theadRow.insertBefore(fTh, wTh);
        theadRow.insertBefore(dTh, wTh);
      }
    }
    const tm = gEl('saleTaxMode').value;
    const dt = gEl('saleDiscType').value;
    const dv = Math.max(0, mRound2(gEl('saleDiscVal').value));
    const rnd = gEl('saleRoundOff').checked;
    if (!APP.cart.length) {
      tb.innerHTML = '<tr><td colspan="10" class="text-center text-muted py-3">Item add karein (F2)</td></tr>';
      gEl('cartBreakdown').textContent = 'Sub: ₹0 | ItemDis: ₹0 | BillDis: ₹0 | Tax: ₹0';
      gEl('cartTotal').textContent = '₹0.00';
      if (typeof saveCartDraft_ === 'function') saveCartDraft_();
      return;
    }
    let rawGross = 0, totalItemDisc = 0, subAfterItem = 0;
    APP.cart.forEach(function (c) {
      const q = Number(c.qty || 0), r = Number(c.saleRate || 0);
      const dPct = Math.min(100, Math.max(0, Number(c.itemDiscPct || 0)));
      const rg = mRound2(q * r);
      const iDisc = mRound2(rg * dPct / 100);
      rawGross += rg;
      totalItemDisc += iDisc;
      subAfterItem += mRound2(Math.max(0, rg - iDisc));
    });
    const bDiscTot = dt === 'PCT' ? mRound2(subAfterItem * Math.min(dv, 100) / 100) : Math.min(subAfterItem, dv);
    let alloc = 0, taxS = 0, preG = 0;
    tb.innerHTML = APP.cart.map(function (c, i) {
      const q = Number(c.qty || 0), r = Number(c.saleRate || 0);
      const freeQ = Math.max(0, Number(c.freeQty || 0));
      const dPct = Math.min(100, Math.max(0, Number(c.itemDiscPct || 0)));
      const iDisc = mRound2(q * r * dPct / 100);
      const base = mRound2(Math.max(0, q * r - iDisc));
      const bLine = i === APP.cart.length - 1 ? mRound2(bDiscTot - alloc) : mRound2(subAfterItem > 0 ? (base / subAfterItem) * bDiscTot : 0);
      alloc = mRound2(alloc + bLine);
      const after = mRound2(Math.max(0, base - bLine));
      const g = Number(c.gstPercent || 0);
      let tax = 0, tot = after;
      if (tm === 'INCL' && g > 0) tax = mRound2(after - after / (1 + g / 100));
      else if (tm === 'EXCL' && g > 0) { tax = mRound2(after * g / 100); tot = mRound2(after + tax); }
      taxS += tax; preG += tot;
      const lk = !!c.sn && !!c.serialLocked;
      const maxFree = Math.max(0, mRound2(Number(c.maxStock || 0) - q));
      return '<tr>' +
        '<td class="small fw-semibold">' + mEsc(c.name) + '</td>' +
        '<td class="small">' + mEsc(c.hsn || '-') + '/' + (tm === 'NONE' ? 'Non-GST' : g + '%') + '</td>' +
        '<td>' + (lk ? '<span class="badge badge-sn">' + mEsc(c.sn) + '</span>' : '<input class="form-control form-control-sm" value="' + mEsc(c.sn) + '" onchange="APP.cart[' + i + '].sn=this.value.trim();saveCartDraft_()">') + '</td>' +
        '<td>' + (lk ? '1' : '<input type="number" step="any" min="0.01" class="form-control form-control-sm" value="' + q + '" onchange="APP.cart[' + i + '].qty=Math.min(' + Number(c.maxStock || 999999) + ',Math.max(0.01,Number(this.value)||1));renderCart()">') + '</td>' +
        '<td><input type="number" step="0.01" min="0" class="form-control form-control-sm" value="' + r + '" onchange="APP.cart[' + i + '].saleRate=Math.max(0,Number(this.value)||0);renderCart()"></td>' +
        '<td>' + (lk ? '-' : '<input type="number" step="any" min="0" max="' + maxFree + '" class="form-control form-control-sm" value="' + freeQ + '" onchange="APP.cart[' + i + '].freeQty=Math.min(' + maxFree + ',Math.max(0,Number(this.value)||0));renderCart()">') + '</td>' +
        '<td><input type="number" step="0.01" min="0" max="100" class="form-control form-control-sm" value="' + dPct + '" onchange="APP.cart[' + i + '].itemDiscPct=Math.min(100,Math.max(0,Number(this.value)||0));renderCart()"></td>' +
        '<td><input type="number" min="0" class="form-control form-control-sm" value="' + (c.warrantyMonths || 0) + '" onchange="APP.cart[' + i + '].warrantyMonths=Math.max(0,parseInt(this.value)||0);saveCartDraft_()"></td>' +
        '<td class="fw-bold">₹' + tot.toFixed(2) + '</td>' +
        '<td><button class="btn btn-xs btn-outline-danger" onclick="APP.cart.splice(' + i + ',1);renderCart()">×</button></td></tr>';
    }).join('');
    const crDr = Math.max(0, mRound2((gEl('saleCrDr') || {}).value || 0));
    const addC = Math.max(0, mRound2((gEl('saleAddChg') || {}).value || 0));
    const netPre = Math.max(0, mRound2(preG + addC - crDr));
    const fin = rnd ? Math.round(netPre) : netPre;
    gEl('cartBreakdown').textContent = 'Sub: ₹' + mRound2(rawGross).toFixed(2) +
      (totalItemDisc ? ' | ItemDis: -₹' + mRound2(totalItemDisc).toFixed(2) : '') +
      ' | BillDis: -₹' + bDiscTot.toFixed(2) +
      (tm === 'NONE' ? ' | Non-GST' : ' | Tax: ₹' + mRound2(taxS).toFixed(2)) +
      (addC ? ' | +Add: ₹' + addC.toFixed(2) : '') +
      (crDr ? ' | −CR/DR: ₹' + crDr.toFixed(2) : '') +
      ' | Round: ₹' + mRound2(fin - netPre).toFixed(2);
    gEl('cartTotal').textContent = '₹' + fin.toFixed(2);
    if (typeof updateDuePreview === 'function') updateDuePreview();
    if (typeof saveCartDraft_ === 'function') saveCartDraft_();
  }

  /* ---------- HOOK RENDER CART & RECEIPT ---------- */
  function patchSaleFunctions() {
    if (typeof window.renderCart === 'function' && !window.renderCart._margPatched) {
      const origRenderCart = window.renderCart;
      const wrapped = function () {
        if (isSchemeActive()) {
          renderCartWithScheme();
        } else {
          document.querySelectorAll('#tab-sale table thead .marg-th-extra').forEach(function (el) { el.remove(); });
          origRenderCart.apply(this, arguments);
        }
        document.querySelectorAll('#cartBody tr').forEach(function (tr, i) {
          tr.onclick = function () { updateMargItemInfoStrip(i); };
          tr.querySelectorAll('input').forEach(function (inp) {
            inp.addEventListener('focus', function () { updateMargItemInfoStrip(i); });
            inp.addEventListener('keydown', function (e) { handleCartCellKey(e, inp, i); });
          });
        });
        updateMargItemInfoStrip(MARG_STATE.activeCartIdx);
        checkSaleCustomerPrevBalance();
      };
      wrapped._margPatched = true;
      window.renderCart = wrapped;
    }

    if (typeof window.openReceiptObject === 'function' && !window.openReceiptObject._margPatched) {
      const origOpen = window.openReceiptObject;
      const wrappedOpen = function (rcp, hasLow, kind) {
        if (rcp && (!kind || kind === 'BILL')) MARG_STATE.lastSaleBillObj = rcp;
        return origOpen.apply(this, arguments);
      };
      wrappedOpen._margPatched = true;
      window.openReceiptObject = wrappedOpen;
    }

    const sSearch = gEl('saleSearch');
    if (sSearch && !sSearch._margSearchHooked) {
      sSearch._margSearchHooked = true;
      sSearch.addEventListener('input', function () { MARG_STATE.searchIdx = 0; highlightSearchDropdown(); });
      sSearch.addEventListener('keydown', function (e) {
        const box = gEl('saleSearchResults');
        const items = box && !box.classList.contains('d-none') ? box.querySelectorAll('.search-item') : [];
        if (e.key === 'ArrowDown' && items.length) {
          e.preventDefault();
          MARG_STATE.searchIdx = Math.min(items.length - 1, MARG_STATE.searchIdx + 1);
          highlightSearchDropdown();
        } else if (e.key === 'ArrowUp' && items.length) {
          e.preventDefault();
          MARG_STATE.searchIdx = Math.max(0, MARG_STATE.searchIdx - 1);
          highlightSearchDropdown();
        } else if (e.key === 'Enter' && items.length && (APP.searchMatches || []).length) {
          e.preventDefault();
          const idx = Math.max(0, Math.min(APP.searchMatches.length - 1, MARG_STATE.searchIdx));
          pickSearchProduct(idx);
          MARG_STATE.searchIdx = -1;
          setTimeout(function () {
            if (APP.cart.length) {
              const lastInp = document.querySelector('#cartBody tr:last-child input[type="number"]');
              if (lastInp) { lastInp.focus(); if (lastInp.select) lastInp.select(); }
            }
          }, 120);
        } else if (e.key === 'Escape' && box) {
          box.classList.add('d-none');
          MARG_STATE.searchIdx = -1;
        }
      });
    }

    const sPhone = gEl('saleCustPhone');
    if (sPhone && !sPhone._margBalHooked) {
      sPhone._margBalHooked = true;
      sPhone.addEventListener('blur', checkSaleCustomerPrevBalance);
      sPhone.addEventListener('input', function () {
        if ((sPhone.value || '').replace(/\D/g, '').length >= 10) checkSaleCustomerPrevBalance();
      });
    }
  }

  function highlightSearchDropdown() {
    const items = document.querySelectorAll('#saleSearchResults .search-item');
    items.forEach(function (el, i) {
      el.classList.toggle('marg-sel-active', i === MARG_STATE.searchIdx);
      if (i === MARG_STATE.searchIdx && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function handleCartCellKey(e, inp, rowIdx) {
    if (e.key === 'Enter') {
      e.preventDefault();
      // Capture position BEFORE change triggers full tbody re-render
      const oldInps = Array.from(document.querySelectorAll('#cartBody tr input:not([type="hidden"])'));
      const pos = oldInps.indexOf(inp);
      inp.dispatchEvent(new Event('change'));
      setTimeout(function () {
        const newInps = Array.from(document.querySelectorAll('#cartBody tr input:not([type="hidden"])'));
        if (pos >= 0 && pos < newInps.length - 1) {
          newInps[pos + 1].focus();
          if (newInps[pos + 1].select) newInps[pos + 1].select();
        } else {
          const bc = gEl('saleBarcode');
          if (bc) bc.focus();
        }
      }, 20);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = Math.min(APP.cart.length - 1, rowIdx + 1);
      updateMargItemInfoStrip(nextIdx);
      const nextInp = document.querySelector('#cartBody tr:nth-child(' + (nextIdx + 1) + ') input');
      if (nextInp) nextInp.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = Math.max(0, rowIdx - 1);
      updateMargItemInfoStrip(prevIdx);
      const prevInp = document.querySelector('#cartBody tr:nth-child(' + (prevIdx + 1) + ') input');
      if (prevInp) prevInp.focus();
    } else if (e.key === 'Delete' && e.shiftKey) {
      e.preventDefault();
      APP.cart.splice(rowIdx, 1);
      renderCart();
      mToast('Row hatayi gayi', 'warning');
    } else if (e.key === 'End') {
      e.preventDefault();
      const pm = gEl('salePayment');
      if (pm) pm.focus();
    } else if (e.key === 'Insert') {
      e.preventDefault();
      const bc = gEl('saleBarcode');
      if (bc) bc.focus();
    }
  }

  function reprintLastSaleBill() {
    const r = MARG_STATE.lastSaleBillObj || (APP.recentBills && APP.recentBills[0]);
    if (!r) { mToast('Koi recent bill nahi mila.', 'warning'); return; }
    openReceiptObject(r, false, 'BILL');
  }

  /* ---------- BUILT-IN MARG MODALS ---------- */
  let calcModal, shortModal, cmdModal, poModal, dayBookModal;

  function ensureMargModals() {
    if (gEl('margCalcModal')) return;
    const html = [
      '<div class="modal fade" id="margCalcModal" tabindex="-1">',
      '  <div class="modal-dialog modal-dialog-centered" style="max-width:310px;">',
      '    <div class="modal-content">',
      '      <div class="modal-header py-1 px-2"><h6 class="modal-title fw-bold mb-0 small">🧮 Marg Calculator (F9)</h6><button class="btn-close btn-sm" data-bs-dismiss="modal"></button></div>',
      '      <div class="modal-body p-2">',
      '        <div id="margCalcDisplay" class="marg-calc-display mb-2">0</div>',
      '        <div class="marg-calc-grid mb-2">',
      '          <button type="button" class="op" data-ck="C">C</button>',
      '          <button type="button" class="op" data-ck="BK">⌫</button>',
      '          <button type="button" class="op" data-ck="%">%</button>',
      '          <button type="button" class="op" data-ck="/">÷</button>',
      '          <button type="button" data-ck="7">7</button><button type="button" data-ck="8">8</button><button type="button" data-ck="9">9</button><button type="button" class="op" data-ck="*">×</button>',
      '          <button type="button" data-ck="4">4</button><button type="button" data-ck="5">5</button><button type="button" data-ck="6">6</button><button type="button" class="op" data-ck="-">−</button>',
      '          <button type="button" data-ck="1">1</button><button type="button" data-ck="2">2</button><button type="button" data-ck="3">3</button><button type="button" class="op" data-ck="+">+</button>',
      '          <button type="button" data-ck="0">0</button><button type="button" data-ck=".">.</button><button type="button" class="eq" data-ck="=">=</button>',
      '        </div>',
      '        <div class="d-flex gap-1">',
      '          <button type="button" class="btn btn-xs btn-primary flex-fill" id="margCalcCopy">Copy</button>',
      '          <button type="button" class="btn btn-xs btn-success flex-fill" id="margCalcToDisc">→ Bill Disc</button>',
      '          <button type="button" class="btn btn-xs btn-warning text-dark flex-fill" id="margCalcToPaid">→ Paid ₹</button>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',

      '<div class="modal fade" id="margShortModal" tabindex="-1">',
      '  <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">',
      '    <div class="modal-content">',
      '      <div class="modal-header py-2"><h6 class="modal-title fw-bold mb-0">⌨ Marg ERP Keyboard Shortcuts Guide (F1)</h6><button class="btn-close" data-bs-dismiss="modal"></button></div>',
      '      <div class="modal-body p-2">',
      '        <div class="row g-2 small">',
      '          <div class="col-md-6"><table class="table table-sm table-bordered mb-0"><thead><tr><th>Key</th><th>Kaam</th></tr></thead><tbody>',
      '            <tr><td><kbd>F1</kbd></td><td>Ye Shortcuts Guide</td></tr>',
      '            <tr><td><kbd>F2</kbd> / <kbd>Alt+N</kbd></td><td>New Sale Bill / Item Search focus</td></tr>',
      '            <tr><td><kbd>F3</kbd></td><td>Create New Item Master</td></tr>',
      '            <tr><td><kbd>F4</kbd></td><td>QR Pay / Receive Payment</td></tr>',
      '            <tr><td><kbd>Shift+F4</kbd></td><td>Online Payments Log</td></tr>',
      '            <tr><td><kbd>F5</kbd> / <kbd>Alt+M</kbd></td><td>Sale History / Modify Bill</td></tr>',
      '            <tr><td><kbd>F6</kbd> / <kbd>Alt+L</kbd></td><td>Customer Udhaar / Accounts</td></tr>',
      '            <tr><td><kbd>F7</kbd> / <kbd>Alt+C</kbd></td><td>CSC / Sahaj Jansewa Works</td></tr>',
      '            <tr><td><kbd>F8</kbd></td><td>Service / Repair Jobs</td></tr>',
      '            <tr><td><kbd>F9</kbd></td><td>Pop-up Calculator</td></tr>',
      '            <tr><td><kbd>F10</kbd> / <kbd>Ctrl+S</kbd></td><td>Save Bill (Sale me) / Day-Close</td></tr>',
      '            <tr><td><kbd>F12</kbd></td><td>Quick Go-To Command Palette</td></tr>',
      '          </tbody></table></div>',
      '          <div class="col-md-6"><table class="table table-sm table-bordered mb-0"><thead><tr><th>Key</th><th>Kaam</th></tr></thead><tbody>',
      '            <tr><td><kbd>Alt+P</kbd></td><td>Purchase / Stock IN</td></tr>',
      '            <tr><td><kbd>Alt+I</kbd></td><td>Inventory / Stock List</td></tr>',
      '            <tr><td><kbd>Alt+S</kbd></td><td>Multi-Finder (IMEI/Bill/CSC)</td></tr>',
      '            <tr><td><kbd>Alt+R</kbd> / <kbd>Ctrl+H</kbd></td><td>Held Bills Recall / Hold Current</td></tr>',
      '            <tr><td><kbd>Alt+Q</kbd> / <kbd>Ctrl+D</kbd></td><td>Saved Quotes / Preview Quote</td></tr>',
      '            <tr><td><kbd>Alt+G</kbd></td><td>GST Suite (GSTR-1/3B/HSN)</td></tr>',
      '            <tr><td><kbd>Alt+E</kbd></td><td>Daily Kharcha / Expenses</td></tr>',
      '            <tr><td><kbd>Alt+A</kbd></td><td>Attendance / GPS Punch</td></tr>',
      '            <tr><td><kbd>Alt+B</kbd></td><td>Barcode / QR Labels</td></tr>',
      '            <tr><td><kbd>Alt+T</kbd></td><td>Marg Classic ↔ Modern UI Toggle</td></tr>
            <tr><td><kbd>Alt+K</kbd> / <kbd>Shift+F12</kbd></td><td>Software License / Product Key</td></tr>',
      '            <tr><td><kbd>Ctrl+Shift+P</kbd></td><td>Reprint Last Sale Bill</td></tr>',
      '            <tr><td><kbd>↑ ↓ Enter Shift+Del</kbd></td><td>Item Picker &amp; Cart Grid nav</td></tr>',
      '            <tr><td><kbd>Insert</kbd> / <kbd>End</kbd></td><td>Barcode focus / Payment focus</td></tr>',
      '            <tr><td><kbd>Esc</kbd></td><td>Modal / Dropdown band ya Home</td></tr>',
      '          </tbody></table></div>',
      '        </div>',
      '        <div class="text-end mt-2"><button class="btn btn-sm btn-outline-primary" data-bs-dismiss="modal" onclick="switchTab(\'helpdesk\')">Open Help Desk Tickets →</button></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',

      '<div class="modal fade" id="margCmdModal" tabindex="-1">',
      '  <div class="modal-dialog modal-dialog-centered">',
      '    <div class="modal-content">',
      '      <div class="modal-header py-1 px-2"><h6 class="modal-title fw-bold mb-0 small">⚡ Quick Go-To Menu (F12)</h6><button class="btn-close btn-sm" data-bs-dismiss="modal"></button></div>',
      '      <div class="modal-body p-2">',
      '        <input type="text" id="margCmdInput" class="form-control mb-2" placeholder="Type karein: sale, gst, csc, repair, day book, po, calc, bank, p&l...">',
      '        <div id="margCmdList" class="list-group" style="max-height:280px;overflow-y:auto;"></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',

      '<div class="modal fade" id="margPoModal" tabindex="-1">',
      '  <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">',
      '    <div class="modal-content">',
      '      <div class="modal-header py-2"><h6 class="modal-title fw-bold mb-0">📋 Shortage / Low-Stock Purchase Order (PO)</h6><button class="btn-close" data-bs-dismiss="modal"></button></div>',
      '      <div class="modal-body p-2">',
      '        <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-2">',
      '          <input type="text" id="margPoSupFilter" class="form-control form-control-sm" style="max-width:260px;" placeholder="Supplier filter..." oninput="renderMargPo()">',
      '          <div class="d-flex gap-1 flex-wrap">',
      '            <button class="btn btn-sm btn-outline-dark" onclick="exportMargPoCsv()">⬇ PO CSV</button>',
      '            <button class="btn btn-sm btn-wa" onclick="sendMargPoWa()">📲 WhatsApp Order</button>',
      '          </div>',
      '        </div>',
      '        <div class="table-responsive"><table class="table table-sm table-bordered mb-0"><thead><tr><th>Code</th><th>Item</th><th>Supplier</th><th>Stock</th><th>Min/Max</th><th style="width:90px">Order Qty</th><th>Est. Cost ₹</th></tr></thead><tbody id="margPoBody"></tbody></table></div>',
      '        <div class="text-end fw-bold small mt-2" id="margPoTotal"></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',

      '<div class="modal fade" id="margDayBookModal" tabindex="-1">',
      '  <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">',
      '    <div class="modal-content">',
      '      <div class="modal-header py-2"><h6 class="modal-title fw-bold mb-0">📒 Unified Day Book (All Transactions)</h6><button class="btn-close" data-bs-dismiss="modal"></button></div>',
      '      <div class="modal-body p-2">',
      '        <div class="d-flex flex-wrap gap-2 align-items-center mb-2">',
      '          <input type="date" id="margDbDate" class="form-control form-control-sm" style="width:auto;">',
      '          <button class="btn btn-sm btn-primary" onclick="loadMargDayBook()">↻ Load</button>',
      '          <button class="btn btn-sm btn-outline-dark" onclick="printMargDayBook()">🖨 Print A4</button>',
      '          <div class="small fw-bold ms-auto" id="margDbSummary"></div>',
      '        </div>',
      '        <div class="table-responsive"><table class="table table-sm table-bordered mb-0"><thead><tr><th>Type</th><th>Ref</th><th>Party / Particulars</th><th>Mode</th><th class="text-end">In (+) ₹</th><th class="text-end">Out (−) ₹</th></tr></thead><tbody id="margDbBody"></tbody></table></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    document.body.appendChild(wrap);

    calcModal = new bootstrap.Modal(gEl('margCalcModal'));
    shortModal = new bootstrap.Modal(gEl('margShortModal'));
    cmdModal = new bootstrap.Modal(gEl('margCmdModal'));
    poModal = new bootstrap.Modal(gEl('margPoModal'));
    dayBookModal = new bootstrap.Modal(gEl('margDayBookModal'));

    gEl('margCalcModal').querySelectorAll('[data-ck]').forEach(function (btn) {
      btn.addEventListener('click', function () { calcKey(btn.dataset.ck); });
    });
    gEl('margCalcCopy').onclick = function () {
      const val = gEl('margCalcDisplay').textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(val).catch(function () {});
      mToast('Copied: ' + val, 'success');
    };
    gEl('margCalcToDisc').onclick = function () {
      const v = Number(gEl('margCalcDisplay').textContent) || 0;
      if (gEl('saleDiscType')) gEl('saleDiscType').value = 'AMT';
      if (gEl('saleDiscVal')) gEl('saleDiscVal').value = mRound2(v);
      if (typeof renderCart === 'function') renderCart();
      calcModal.hide(); switchTab('sale');
    };
    gEl('margCalcToPaid').onclick = function () {
      const v = Number(gEl('margCalcDisplay').textContent) || 0;
      if (gEl('salePayment')) gEl('salePayment').value = 'Partial';
      if (typeof onPaymentModeChange === 'function') onPaymentModeChange();
      if (gEl('salePaidNow')) { gEl('salePaidNow').value = mRound2(v); if (typeof updateDuePreview === 'function') updateDuePreview(); }
      calcModal.hide(); switchTab('sale');
    };

    gEl('margCalcModal').addEventListener('keydown', function (e) {
      if (/^[0-9+\-*/.%()]$/.test(e.key)) { e.preventDefault(); calcKey(e.key); }
      else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); calcKey('='); }
      else if (e.key === 'Backspace') { e.preventDefault(); calcKey('BK'); }
      else if (e.key.toLowerCase() === 'c') { e.preventDefault(); calcKey('C'); }
    });

    gEl('margCmdInput').addEventListener('input', renderMargCmdList);
    gEl('margCmdInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        const first = gEl('margCmdList').querySelector('button');
        if (first) { e.preventDefault(); first.click(); }
      }
    });
  }

  /* Safe Calculator Evaluator (No eval) */
  function safeEvalMath(expr) {
    const clean = String(expr || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/%/g, '/100');
    if (!/^[0-9+\-*/().\s]+$/.test(clean)) return NaN;
    const tokens = clean.match(/(\d+\.?\d*|\.\d+|[()+\-*/])/g);
    if (!tokens || !tokens.length) return NaN;
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2 };
    const out = [], ops = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (!isNaN(t)) out.push(Number(t));
      else if (t === '(') ops.push(t);
      else if (t === ')') {
        while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop());
        ops.pop();
      } else {
        if (t === '-' && (i === 0 || tokens[i - 1] === '(' || prec[tokens[i - 1]])) out.push(0);
        while (ops.length && prec[ops[ops.length - 1]] >= prec[t]) out.push(ops.pop());
        ops.push(t);
      }
    }
    while (ops.length) out.push(ops.pop());
    const st = [];
    out.forEach(function (tok) {
      if (typeof tok === 'number') st.push(tok);
      else {
        const b = st.pop(), a = st.pop();
        if (tok === '+') st.push(a + b);
        else if (tok === '-') st.push(a - b);
        else if (tok === '*') st.push(a * b);
        else if (tok === '/') st.push(b === 0 ? NaN : a / b);
      }
    });
    return st.length === 1 && isFinite(st[0]) ? mRound2(st[0]) : NaN;
  }

  function calcKey(k) {
    if (k === 'C') MARG_STATE.calcExpr = '0';
    else if (k === 'BK') MARG_STATE.calcExpr = MARG_STATE.calcExpr.length > 1 ? MARG_STATE.calcExpr.slice(0, -1) : '0';
    else if (k === '=') {
      const res = safeEvalMath(MARG_STATE.calcExpr);
      MARG_STATE.calcExpr = isNaN(res) ? 'Error' : String(res);
    } else {
      if (MARG_STATE.calcExpr === '0' || MARG_STATE.calcExpr === 'Error') MARG_STATE.calcExpr = (/[0-9.(]/.test(k) ? k : '0' + k);
      else MARG_STATE.calcExpr += k;
    }
    gEl('margCalcDisplay').textContent = MARG_STATE.calcExpr;
  }

  window.openMargCalcModal = function () { ensureMargModals(); gEl('margCalcDisplay').textContent = MARG_STATE.calcExpr; calcModal.show(); };
  window.openMargShortcutsModal = function () { ensureMargModals(); shortModal.show(); };

  window.openMargCmdModal = function () {
    ensureMargModals();
    gEl('margCmdInput').value = '';
    renderMargCmdList();
    cmdModal.show();
    setTimeout(function () { const inp = gEl('margCmdInput'); if (inp) inp.focus(); }, 180);
  };
  function renderMargCmdList() {
    const q = (gEl('margCmdInput').value || '').trim().toLowerCase();
    const cmds = [];
    MARG_MENUS.forEach(function (m) {
      m.items.forEach(function (it) {
        if (!it.sep && (!it.devOnly || APP.role === 'OWNER') && (!it.owner && !it.mgr || APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') && (!it.mod || mCan(it.mod))) cmds.push(it);
      });
    });
    const hits = cmds.filter(function (c) { return !q || (c.label + ' ' + (c.key || '')).toLowerCase().includes(q); });
    gEl('margCmdList').innerHTML = hits.map(function (c, idx) {
      return '<button type="button" class="list-group-item list-group-item-action py-1 px-2 d-flex justify-content-between small" data-cmdi="' + idx + '">' +
        '<span>' + mEsc(c.label) + '</span>' + (c.key ? '<kbd>' + mEsc(c.key) + '</kbd>' : '') + '</button>';
    }).join('') || '<div class="text-muted small p-2">Koi match nahi.</div>';
    gEl('margCmdList').querySelectorAll('button').forEach(function (b, idx) {
      b.onclick = function () { cmdModal.hide(); hits[idx].fn(); };
    });
  }

  /* ---------- SHORTAGE / LOW-STOCK PO GENERATOR ---------- */
  window.openMargPoModal = function () {
    ensureMargModals();
    const low = (APP.products || []).filter(function (p) { return Number(p.stock || 0) <= Number(p.minReorder || 0); });
    MARG_STATE.poRows = low.map(function (p) {
      return {
        barcode: p.barcode, name: p.name, supplier: p.supplier || 'Unassigned',
        stock: Number(p.stock || 0), min: Number(p.minReorder || 0),
        max: Number(p.maxStock || Math.max(p.minReorder * 3, p.minReorder + 2)),
        unit: p.unit || 'PCS',
        orderQty: Math.max(1, Math.ceil((Number(p.maxStock || (p.minReorder * 3)) - Math.max(0, Number(p.stock || 0))))),
        purRate: (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') ? Number(p.purchaseRate || 0) : 0
      };
    });
    renderMargPo();
    poModal.show();
  };
  window.renderMargPo = function () {
    const f = ((gEl('margPoSupFilter') || {}).value || '').trim().toLowerCase();
    const rows = MARG_STATE.poRows.filter(function (r) {
      return !f || r.supplier.toLowerCase().includes(f) || r.name.toLowerCase().includes(f);
    });
    let estTot = 0;
    gEl('margPoBody').innerHTML = !rows.length
      ? '<tr><td colspan="7" class="text-center text-muted py-2">Koi low-stock item nahi hai!</td></tr>'
      : rows.map(function (r) {
          const gi = MARG_STATE.poRows.indexOf(r);
          const cost = mRound2(r.orderQty * r.purRate);
          estTot += cost;
          return '<tr><td class="small font-monospace">' + mEsc(r.barcode) + '</td><td><strong>' + mEsc(r.name) + '</strong></td>' +
            '<td class="small">' + mEsc(r.supplier) + '</td><td class="text-danger fw-bold">' + r.stock + ' ' + mEsc(r.unit) + '</td>' +
            '<td class="small">' + r.min + ' / ' + r.max + '</td>' +
            '<td><input type="number" min="1" class="form-control form-control-sm" value="' + r.orderQty + '" onchange="window._margSetPoQty(' + gi + ',this.value)"></td>' +
            '<td class="text-end">' + ((APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') ? '₹' + cost.toFixed(2) : '-') + '</td></tr>';
        }).join('');
    gEl('margPoTotal').textContent = rows.length + ' items' + ((APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') ? ' | Est. PO Total: ₹' + mRound2(estTot).toFixed(2) : '');
  };
  window._margSetPoQty = function (i, v) { if (MARG_STATE.poRows[i]) { MARG_STATE.poRows[i].orderQty = Math.max(1, Number(v) || 1); renderMargPo(); } };
  window.exportMargPoCsv = function () {
    const f = ((gEl('margPoSupFilter') || {}).value || '').trim().toLowerCase();
    const rows = MARG_STATE.poRows.filter(function (r) { return !f || r.supplier.toLowerCase().includes(f); });
    if (typeof dlCsv === 'function') {
      dlCsv('Shortage_PO_' + mToday() + '.csv', ['Barcode', 'Item', 'Supplier', 'Stock', 'Min', 'Max', 'OrderQty', 'Unit', 'EstCost'],
        rows.map(function (r) { return [r.barcode, r.name, r.supplier, r.stock, r.min, r.max, r.orderQty, r.unit, mRound2(r.orderQty * r.purRate)]; }));
    }
  };
  window.sendMargPoWa = function () {
    const f = ((gEl('margPoSupFilter') || {}).value || '').trim().toLowerCase();
    const rows = MARG_STATE.poRows.filter(function (r) { return !f || r.supplier.toLowerCase().includes(f); });
    if (!rows.length) return;
    const msg = '*PURCHASE ORDER - ' + ((APP.meta && APP.meta.shopName) || 'Shop') + '*\nDate: ' + mToday() + '\n\n' +
      rows.map(function (r, i) { return (i + 1) + '. ' + r.name + ' — Qty: *' + r.orderQty + ' ' + r.unit + '* (' + r.supplier + ')'; }).join('\n');
    if (typeof openWhatsAppModal === 'function') openWhatsAppModal(msg);
  };

  /* ---------- UNIFIED DAY BOOK REPORT ---------- */
  window.openMargDayBookModal = function () {
    ensureMargModals();
    gEl('margDbDate').value = mToday();
    dayBookModal.show();
    loadMargDayBook();
  };
  window.loadMargDayBook = function () {
    const dt = gEl('margDbDate').value || mToday();
    gEl('margDbBody').innerHTML = '<tr><td colspan="6" class="text-center py-2">Loading Day Book...</td></tr>';
    const entries = [];
    let pending = 4;
    function done() {
      pending--;
      if (pending > 0) return;
      let tIn = 0, tOut = 0;
      MARG_STATE.dayBookRows = entries;
      entries.forEach(function (e) { tIn += e.amtIn; tOut += e.amtOut; });
      gEl('margDbBody').innerHTML = !entries.length
        ? '<tr><td colspan="6" class="text-center text-muted py-2">Is date par koi transaction nahi.</td></tr>'
        : entries.map(function (e) {
            return '<tr><td class="small fw-bold">' + mEsc(e.type) + '</td><td class="small font-monospace">' + mEsc(e.ref) + '</td>' +
              '<td class="small">' + mEsc(e.party) + '</td><td class="small">' + mEsc(e.mode) + '</td>' +
              '<td class="text-end text-success fw-bold">' + (e.amtIn ? '₹' + mRound2(e.amtIn).toFixed(2) : '-') + '</td>' +
              '<td class="text-end text-danger fw-bold">' + (e.amtOut ? '₹' + mRound2(e.amtOut).toFixed(2) : '-') + '</td></tr>';
          }).join('');
      gEl('margDbSummary').textContent = 'Total IN: ₹' + mRound2(tIn).toFixed(2) + ' | OUT: ₹' + mRound2(tOut).toFixed(2) + ' | Net: ₹' + mRound2(tIn - tOut).toFixed(2);
    }

    invokeBackend_('getHistoryData', [{ fromDate: dt, toDate: dt, staffName: 'ALL', search: '' }, APP.auth], function (res) {
      if (res && res.ok) {
        (res.bills || []).forEach(function (b) {
          if (b.billStatus === 'CANCELLED') return;
          entries.push({ type: 'SALE BILL', ref: b.billNo, party: b.customerName, mode: b.paymentMode, amtIn: Number(b.paidAmount || 0), amtOut: 0 });
        });
        (res.stockInList || []).forEach(function (s) {
          if (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') entries.push({ type: 'STOCK IN', ref: s.entryId, party: s.name + ' (' + (s.supplier || '-') + ')', mode: 'Purchase', amtIn: 0, amtOut: Number(s.paidAmount || 0) });
        });
        (res.returnsList || []).forEach(function (r) {
          entries.push({ type: 'RETURN', ref: r.returnNo, party: r.name, mode: r.refundMode, amtIn: 0, amtOut: r.refundMode === 'Adjust_Udhaar' ? 0 : Number(r.refundAmount || 0) });
        });
        (res.cscWorks || []).forEach(function (c) {
          if (c.status === 'Rejected') return;
          entries.push({ type: 'CSC/FORM', ref: c.workId, party: c.customerName + ' — ' + c.subWork, mode: c.paymentMode, amtIn: Number(c.paidAmount || 0), amtOut: 0 });
        });
      }
      done();
    }, done);

    invokeBackend_('getExpensesData', [{ fromDate: dt, toDate: dt, category: 'ALL', search: '' }, APP.auth], function (res) {
      if (res && res.ok) (res.expenses || []).forEach(function (x) { entries.push({ type: 'KHARCHA', ref: x.category, party: x.title + (x.paidTo ? ' (' + x.paidTo + ')' : ''), mode: x.paymentMode, amtIn: 0, amtOut: Number(x.amount || 0) }); });
      done();
    }, done);

    invokeBackend_('getServiceJobs', [{ status: 'ALL', location: 'ALL', search: '' }, APP.auth], function (res) {
      if (res && res.ok) (res.jobs || []).filter(function (j) { return j.receivedDate === dt || j.deliveredDate === dt; }).forEach(function (j) {
        if (Number(j.paidAmount || 0) > 0) entries.push({ type: 'SERVICE', ref: j.jobNo, party: j.customerName + ' — ' + j.deviceType, mode: j.paymentMode, amtIn: Number(j.paidAmount || 0), amtOut: 0 });
      });
      done();
    }, done);

    invokeBackend_('getCustomerLedger', ['', APP.auth], function (res) {
      if (res && res.ok) (res.txns || []).filter(function (t) { return t.date === dt && t.type === 'PAYMENT_RECEIVED'; }).forEach(function (t) {
        entries.push({ type: 'UDHAAR REC', ref: t.refNo || t.txnId, party: t.name, mode: t.mode, amtIn: Number(t.credit || 0), amtOut: 0 });
      });
      done();
    }, done);
  };
  window.printMargDayBook = function () {
    const dt = gEl('margDbDate').value || mToday();
    const trs = MARG_STATE.dayBookRows.map(function (e) {
      return '<tr><td>' + mEsc(e.type) + '</td><td>' + mEsc(e.ref) + '</td><td>' + mEsc(e.party) + '</td><td>' + mEsc(e.mode) + '</td><td align="right">' + (e.amtIn ? '₹' + mRound2(e.amtIn).toFixed(2) : '-') + '</td><td align="right">' + (e.amtOut ? '₹' + mRound2(e.amtOut).toFixed(2) : '-') + '</td></tr>';
    }).join('');
    const html = '<div style="font-family:Arial;padding:8px;"><h3 style="text-align:center;margin:0;">' + mEsc((APP.meta && APP.meta.shopName) || 'Shop') + ' — DAY BOOK</h3><p style="text-align:center;margin:2px 0 8px;">Date: ' + mEsc(dt) + ' | ' + mEsc(gEl('margDbSummary').textContent) + '</p><table border="1" cellpadding="4" style="width:100%;border-collapse:collapse;font-size:11px;"><thead><tr><th>Type</th><th>Ref</th><th>Party / Particulars</th><th>Mode</th><th>In (+)</th><th>Out (-)</th></tr></thead><tbody>' + trs + '</tbody></table></div>';
    if (typeof triggerPrintHtml === 'function') triggerPrintHtml(html, '@page{size:A4;margin:8mm;}');
  };

  /* ---------- GLOBAL KEYBOARD SHORTCUT ENGINE ---------- */
  function focusActiveSearch() {
    const map = {
      sale: 'saleSearch', stock: 'stockFilter', finder: 'finderInput',
      history: 'histSearch', csc: 'cscSearch', service: 'srvSearch',
      ledger: 'custLedgerSearch', payments: 'opSearch', helpdesk: 'tkSearch', labels: 'lblSearch'
    };
    const id = map[APP.activeTab];
    const el = id ? gEl(id) : null;
    if (el) { el.focus(); if (el.select) el.select(); return true; }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    if (!isLoggedMain()) return;
    const k = e.key;
    const lk = k.toLowerCase();
    const modalOpen = anyModalOpen();

    if (k === 'F1') { e.preventDefault(); openMargShortcutsModal(); return; }
    if (k === 'F9' && !e.shiftKey) { e.preventDefault(); openMargCalcModal(); return; }
    if (k === 'F12') { e.preventDefault(); if (e.shiftKey) { if (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') openMargLicenseModal(false); } else openMargCmdModal(); return; }

    if (k === 'Escape') {
      const openMenu = document.querySelector('.marg-menu-item.open');
      if (openMenu) { closeAllMargMenus(); return; }
      if (modalOpen) return;
      const sBox = gEl('saleSearchResults');
      if (sBox && !sBox.classList.contains('d-none')) { sBox.classList.add('d-none'); return; }
      if (APP.activeTab !== 'dash') switchTab('dash');
      return;
    }

    if (e.ctrlKey && !e.altKey) {
      if (e.shiftKey && lk === 'p') { e.preventDefault(); reprintLastSaleBill(); return; }
      if (lk === 's' || k === 'Enter' || lk === 'w') {
        if (APP.activeTab === 'sale' && !modalOpen) { e.preventDefault(); submitSaleBill(); return; }
      }
      if (lk === 'f' && !modalOpen) { if (focusActiveSearch()) { e.preventDefault(); return; } }
      if (lk === 'h' && APP.activeTab === 'sale' && !modalOpen) { e.preventDefault(); holdCurrentBill(); return; }
      if (lk === 'd' && APP.activeTab === 'sale' && !modalOpen) { e.preventDefault(); generateQuotation(); return; }
      if (lk === 'p') {
        const rm = gEl('receiptModal');
        if (rm && rm.classList.contains('show')) { e.preventDefault(); printCurrentReceipt(); return; }
        if (APP.activeTab === 'stock' && !modalOpen) { e.preventDefault(); printStockReport(); return; }
      }
      return;
    }

    if (modalOpen) return;

    if (k === 'F2') { e.preventDefault(); goSaleFocus(); return; }
    if (k === 'F3') { e.preventDefault(); if (mCan('in')) { switchTab('in'); switchStockSub('create'); } return; }
    if (k === 'F4') {
      e.preventDefault();
      if (e.shiftKey) { if (mCan('payments')) switchTab('payments'); }
      else if (APP.activeTab === 'sale') openQrForSaleBill();
      else if (mCan('payments')) openUpiCollectModal({ sourceType: 'DIRECT_PAY', amount: '' });
      return;
    }
    if (k === 'F5') { e.preventDefault(); if (mCan('history')) switchTab('history'); return; }
    if (k === 'F6') { e.preventDefault(); if (mCan('ledger')) { switchTab('ledger'); switchLedgerSub('cust'); } return; }
    if (k === 'F7') { e.preventDefault(); if (mCan('csc')) switchTab('csc'); return; }
    if (k === 'F8') { e.preventDefault(); if (mCan('service')) switchTab('service'); return; }
    if (k === 'F9' && e.shiftKey) { e.preventDefault(); if (mCan('kharcha')) switchTab('kharcha'); return; }
    if (k === 'F10') {
      e.preventDefault();
      if (APP.activeTab === 'sale') submitSaleBill();
      else if (mCan('kharcha')) { switchTab('kharcha'); switchKharchaSub('close'); }
      return;
    }
    if (k === 'F11' && e.shiftKey) { e.preventDefault(); if (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') switchTab('admin'); return; }

    if (e.altKey && !e.ctrlKey) {
      const map = {
        n: function () { goSaleFocus(); },
        p: function () { if (mCan('in')) { switchTab('in'); switchStockSub('in'); setTimeout(function () { const el = gEl('inBarcode'); if (el) el.focus(); }, 90); } },
        i: function () { if (mCan('stock')) switchTab('stock'); },
        m: function () { if (mCan('history')) { switchTab('history'); switchHistSub('bills'); } },
        l: function () { if (mCan('ledger')) { switchTab('ledger'); switchLedgerSub('cust'); } },
        s: function () { if (mCan('finder')) { switchTab('finder'); setTimeout(function () { const el = gEl('finderInput'); if (el) el.focus(); }, 90); } },
        c: function () { if (mCan('csc')) switchTab('csc'); },
        r: function () { if (e.shiftKey) holdCurrentBill(); else openHeldBillsModal(); },
        q: function () { if (mCan('sale')) openSavedQuotesModal(); },
        g: function () { if (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') { switchTab('history'); switchHistSub('gst'); } else mToast('GST report sirf Admin ke liye.', 'warning'); },
        e: function () { if (mCan('kharcha')) { switchTab('kharcha'); switchKharchaSub('exp'); } },
        a: function () { if (mCan('att')) switchTab('att'); },
        d: function () { switchTab('dash'); },
        b: function () { if (mCan('labels')) switchTab('labels'); },
        t: function () { window.toggleMargTheme(); },
        k: function () { if (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER') openMargLicenseModal(false); else mToast('License control sirf Shopkeeper/Admin ke liye hai.', 'warning'); },
        x: function () { if (confirm('Logout karna chahte hain?')) doLogout(); }
      };
      if (map[lk]) { e.preventDefault(); map[lk](); }
    }
  });

  /* ---------- BOOT ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    MARG_STATE.themeMode = getThemeMode(); MARG_STATE.themeOn = (MARG_STATE.themeMode !== 'modern');
    MARG_STATE.dockOpen = safeLsGet(DOCK_KEY, '1') !== '0';
    buildMargChrome();
    buildErpGatewayPanel();
    ensureMargModals();
    patchSaleFunctions();
    applyMargTheme();
  });
})();




/* =====================================================================
 * ShopManager v8.0 — MANDATORY FIRST-LOGIN FREE TRIAL / LICENSE GATE
 * Flow:
 *   - UNACTIVATED (Fresh Shop): On SHOPKEEPER login -> MUST pick either:
 *       1) Start 6-Month Free Trial (180 Days)  [one-time, unlocks full app + shows Trial & Buy button]
 *       2) Buy & Activate 1-Year License Key (₹1,500 | APNA100 -₹100 = ₹1,400)
 *   - TRIAL_ACTIVE: Full app unlocked; Topbar + Banner + Shop Panel show BOTH Trial countdown & Buy Key button!
 *   - TRIAL_EXPIRED / PAID_EXPIRED: Hard lock screen (NO trial restart; ONLY Buy/Activate/Renew + Backup + Logout).
 *   - STAFF: Clean notice ("Shopkeeper se license activate/renew karwayein") — NO price/coupon/key input!
 *   - CLIENT: Clean maintenance/renewal notice — NO price/coupon/key input!
 *   - OWNER (Developer/Admin): NEVER locked out; full access to 👑 Dev Controls!
 * ===================================================================== */
(function () {
  'use strict';

  const LIC_CACHE_KEY = 'apnasuhil_v73_lic_cache';
  const LIC_STATE = {
    snap: null,
    couponApplied: false,
    couponCode: '',
    couponDiscount: 0,
    locked: false,
    devQrDataUrl: null,
    devQrFetched: false
  };
  window._margClearDevQrCache = function () { LIC_STATE.devQrDataUrl = null; LIC_STATE.devQrFetched = false; };

  function el(id) { return document.getElementById(id); }
  function lEsc(s) {
    return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function lToast(msg, t) { if (typeof toast === 'function') toast(msg, t || 'info'); else alert(msg); }

  function saveLicCache(snap) {
    if (!snap) return;
    try { localStorage.setItem(LIC_CACHE_KEY, JSON.stringify(snap)); } catch (e) {}
  }
  function loadLicCache() {
    try { return JSON.parse(localStorage.getItem(LIC_CACHE_KEY) || 'null'); } catch (e) { return null; }
  }

  function effectiveLocked(snap) {
    if (!snap) return false;
    if (snap.status === 'UNACTIVATED' || snap.isUnactivated) return true;
    if (snap.isLocked || snap.isExpired) return true;
    if (snap.expiryMs && Date.now() > Number(snap.expiryMs)) return true;
    return false;
  }

  function getRole() {
    return (typeof APP !== 'undefined' && APP.loggedIn) ? (APP.role || 'STAFF') : '';
  }


  function downloadBase64Pdf(b64, fileName) {
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = fileName || 'ShopManager_License_Receipt.pdf';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { try { URL.revokeObjectURL(objUrl); } catch (e) {} }, 10000);
    } catch (e) { lToast('PDF download fail: ' + e.message, 'danger'); }
  }

  document.addEventListener('click', function (ev) {
    const dlBtn = ev.target && ev.target.closest ? ev.target.closest('.marg-lic-dl-btn') : null;
    if (dlBtn) { window._margDownloadLicPdf(dlBtn.getAttribute('data-recno') || ''); return; }
    const emBtn = ev.target && ev.target.closest ? ev.target.closest('.marg-lic-mail-btn') : null;
    if (emBtn) { window._margResendLicEmail(emBtn.getAttribute('data-recno') || '', emBtn.getAttribute('data-email') || ''); return; }
  });

  window._margDownloadLicPdf = function (receiptNo) {
    invokeBackend_('getLicenseReceiptPdf', [receiptNo, APP.auth], function (res) {
      if (res && res.ok && res.pdfBase64) { downloadBase64Pdf(res.pdfBase64, res.fileName); lToast('PDF download shuru ho gayi!', 'success'); }
      else lToast((res && res.error) || 'PDF load fail', 'danger');
    }, function () { lToast('Network error', 'danger'); });
  };
  window._margResendLicEmail = function (receiptNo, defEmail) {
    const em = prompt('Receipt PDF kis email par bhejein?', defEmail || '');
    if (!em || !em.trim()) return;
    invokeBackend_('sendLicenseReceiptNow', [receiptNo, em.trim(), APP.auth], function (res) {
      if (res && res.ok) { lToast(res.message, 'success'); window.renderAdminInlineLicense(); }
      else lToast((res && res.error) || 'Mail fail', 'danger');
    }, function () { lToast('Network error', 'danger'); });
  };
  window._margSaveLicEmail = function () {
    const em = (el('admLicEmailIn') && el('admLicEmailIn').value || '').trim();
    const ph = (el('admLicPhoneIn') && el('admLicPhoneIn').value || '').trim();
    invokeBackend_('saveLicenseClientContact', [{ clientEmail: em, clientPhone: ph }, APP.auth], function (res) {
      if (res && res.ok) { updateLicenseUI(res.license); lToast(res.message, 'success'); }
      else lToast((res && res.error) || 'Save fail', 'danger');
    }, function () { lToast('Network error', 'danger'); });
  };

  function closeLicOverlay() {
    const ov = el('margLicOverlay');
    if (ov) ov.remove();
    LIC_STATE.locked = false;
  }

  function ensureTopbarLicPill() {
    const topGrp = document.querySelector('#mainApp .topbar > div:last-child');
    if (topGrp && !el('margLicTopPill')) {
      const p = document.createElement('button');
      p.id = 'margLicTopPill';
      p.type = 'button';
      p.className = 'marg-lic-pill warn';
      p.title = 'Software License / Free Trial / Product Key (Alt+K)';
      p.onclick = function () { window.openMargLicenseModal(false); };
      topGrp.insertBefore(p, topGrp.firstChild);
    }
    return el('margLicTopPill');
  }

  function updateLicenseUI(snap) {
    if (snap) {
      LIC_STATE.snap = snap;
      saveLicCache(snap);
    } else {
      snap = LIC_STATE.snap || loadLicCache();
    }
    const role = getRole();
    const isMgr = (role === 'OWNER' || role === 'SHOPKEEPER');
    const isDev = (role === 'OWNER');
    const isLocked = effectiveLocked(snap);

    // 1. Topbar Pill (visible ONLY to OWNER and SHOPKEEPER — hidden from STAFF & CLIENT!)
    const pill = ensureTopbarLicPill();
    if (pill) {
      pill.classList.toggle('d-none', !isMgr);
      if (isMgr) {
        if (!snap) {
          pill.className = 'marg-lic-pill warn';
          pill.textContent = '⚠ Deploy v8.0';
        } else if (snap.status === 'UNACTIVATED') {
          pill.className = 'marg-lic-pill expired';
          pill.textContent = '🎁 Trial / Buy';
        } else if (snap.status === 'DEACTIVATED') {
          pill.className = 'marg-lic-pill expired';
          pill.textContent = '⛔ DEACTIVATED';
        } else if (isLocked) {
          pill.className = 'marg-lic-pill expired';
          pill.textContent = '🔒 EXPIRED';
        } else if (snap.isTrial) {
          pill.className = 'marg-lic-pill ' + (snap.daysLeft <= 30 ? 'warn' : 'trial');
          pill.textContent = '⏳ Trial ' + snap.daysLeft + 'd | Buy';
        } else {
          pill.className = 'marg-lic-pill ' + (snap.daysLeft <= 30 ? 'warn' : 'paid');
          pill.textContent = '✓ Lic: ' + snap.daysLeft + 'd';
        }
      }
    }

    // 2. Trial / Renewal Banner inside mainApp (gives Trial users BOTH Trial status + Buy button!)
    const mainApp = el('mainApp');
    if (mainApp && !el('margLicRenewBanner')) {
      const bn = document.createElement('div');
      bn.id = 'margLicRenewBanner';
      bn.className = 'marg-lic-banner d-none';
      const offBar = el('offlineBanner');
      if (offBar) offBar.insertAdjacentElement('afterend', bn);
      else mainApp.appendChild(bn);
    }
    const bn = el('margLicRenewBanner');
    if (bn) {
      if (!isMgr || !snap) {
        bn.className = 'marg-lic-banner d-none';
      } else if (isLocked) {
        bn.className = 'marg-lic-banner expired';
        bn.innerHTML = '<span>🔒 ' + lEsc(snap.message) + '</span>' +
          '<div class="d-flex gap-1 flex-wrap">' +
            (isDev ? '<button type="button" class="btn btn-sm btn-warning text-dark fw-bold" onclick="switchTab(\'admin\');switchAdminSub(\'dev\')">👑 Dev Controls</button>' : '') +
            '<button type="button" class="btn btn-sm btn-danger fw-bold" onclick="window.openMargLicenseModal(' + (isDev ? 'false' : 'true') + ')">🔑 ' + (snap.status === 'UNACTIVATED' ? 'Start Trial / Buy Key' : 'Renew Now') + '</button>' +
          '</div>';
      } else if (snap.isTrial) {
        bn.className = 'marg-lic-banner';
        bn.innerHTML = '<span>🎁 <strong>Free Trial Active</strong> — <strong>' + snap.daysLeft + ' din</strong> baaki (Valid till ' + lEsc(snap.expiryDisplay) + '). Full version ₹' + snap.annualFee + '/yr (Coupon <code>' + lEsc(snap.couponCode) + '</code> → <strong>₹' + snap.netWithCoupon + '/yr</strong>).</span>' +
          '<button type="button" class="btn btn-sm btn-success fw-bold" onclick="window.openMargLicenseModal(false)">🔑 Buy / Activate 1-Year Key</button>';
      } else if (snap.showRenewalBanner) {
        bn.className = 'marg-lic-banner';
        bn.innerHTML = '<span>⚠ <strong>Annual License Renewal:</strong> Sirf <strong>' + snap.daysLeft + ' din</strong> baaki (Valid till ' + lEsc(snap.expiryDisplay) + '). Coupon <code>' + lEsc(snap.couponCode) + '</code> se <strong>₹' + snap.netWithCoupon + '/yr</strong>.</span>' +
          '<button type="button" class="btn btn-sm btn-dark fw-bold" onclick="window.openMargLicenseModal(false)">🔑 Renew License</button>';
      } else {
        bn.className = 'marg-lic-banner d-none';
      }
    }

    // 3. Enforce MANDATORY hard lock for SHOPKEEPER, STAFF, and CLIENT (NEVER lock OWNER / Developer!)
    if (typeof APP !== 'undefined' && APP.loggedIn && snap) {
      if (isLocked && !isDev) {
        renderLicOverlay(snap, true);
      } else if (!isLocked && LIC_STATE.locked) {
        closeLicOverlay();
      }
    }

    // Update inline Admin License tab if currently open
    if (el('admLicenseInlineBox') && el('admSub-license') && !el('admSub-license').classList.contains('d-none')) {
      window.renderAdminInlineLicense();
    }
  }

  function getNetPayable(snap) {
    const base = Number((snap && snap.annualFee) || 1500);
    return Math.max(0, base - (LIC_STATE.couponApplied ? LIC_STATE.couponDiscount : 0));
  }

  function renderLicQr(snap) {
    const box = el('mlcQrBox');
    const wrap = el('mlcQrWrap');
    if (!box || !wrap) return;
    if (!snap || (!snap.devUpiId && !snap.hasDevQrImg)) {
      wrap.classList.add('d-none');
      return;
    }
    wrap.classList.remove('d-none');
    box.innerHTML = '';
    const amt = getNetPayable(snap);
    if (!snap.devUpiId) { if (el('mlcUpiDeepLink')) el('mlcUpiDeepLink').classList.add('d-none'); } else { if (el('mlcUpiDeepLink')) el('mlcUpiDeepLink').classList.remove('d-none'); }
    const upiUrl = !snap.devUpiId ? '#' : ('upi://pay?pa=' + encodeURIComponent(snap.devUpiId) +
      '&pn=' + encodeURIComponent(snap.devUpiName || 'ApnaSuhil') +
      '&am=' + encodeURIComponent(amt.toFixed(2)) +
      '&cu=INR&tn=' + encodeURIComponent('ShopManager License ' + (snap.installId || '')));
    if (!snap.devUpiId) { box.innerHTML = ''; } else if (typeof QRCode !== 'undefined') {
      new QRCode(box, { text: upiUrl, width: 132, height: 132 });
    } else {
      box.textContent = snap.devUpiId;
    }
    if (el('mlcUpiLbl')) el('mlcUpiLbl').textContent = snap.devUpiId ? (snap.devUpiId + ' (₹' + amt + ')') : ('Scan Official Developer QR (₹' + amt + ')');
    if (el('mlcUpiDeepLink')) el('mlcUpiDeepLink').href = upiUrl;
    const imWrap0 = el('mlcDevQrImgWrap');
    if (snap.hasDevQrImg && APP && APP.auth && APP.auth.token) {
      const paintQr = function (dUrl) {
        const imWrap = el('mlcDevQrImgWrap');
        if (!imWrap) return;
        if (dUrl) {
          imWrap.classList.remove('d-none');
          imWrap.innerHTML = '<img src="' + dUrl + '" style="max-width:140px;max-height:140px;border:1px solid #004e5e;background:#fff;padding:2px;" alt="Developer QR"><div class="small text-success fw-bold" style="font-size:10px;">Official Developer QR</div>';
        } else {
          imWrap.classList.add('d-none'); imWrap.innerHTML = '';
        }
      };
      if (LIC_STATE.devQrFetched) {
        paintQr(LIC_STATE.devQrDataUrl);
      } else {
        invokeBackend_('getDevLicenseQr', [APP.auth], function (qrRes) {
          LIC_STATE.devQrFetched = true;
          LIC_STATE.devQrDataUrl = (qrRes && qrRes.ok && qrRes.found && qrRes.dataUrl) ? qrRes.dataUrl : '';
          paintQr(LIC_STATE.devQrDataUrl);
        });
      }
    } else if (imWrap0) {
      LIC_STATE.devQrFetched = false; LIC_STATE.devQrDataUrl = null;
      imWrap0.classList.add('d-none'); imWrap0.innerHTML = '';
    }
  }

  function updatePriceView(snap) {
    const net = getNetPayable(snap);
    if (el('mlcBaseFee')) el('mlcBaseFee').textContent = '₹' + Number(snap.annualFee || 1500);
    if (el('mlcDiscRow')) {
      el('mlcDiscRow').classList.toggle('d-none', !LIC_STATE.couponApplied);
      if (el('mlcDiscCodeLbl')) el('mlcDiscCodeLbl').textContent = LIC_STATE.couponCode;
      if (el('mlcDiscAmt')) el('mlcDiscAmt').textContent = '-₹' + LIC_STATE.couponDiscount;
    }
    if (el('mlcNetFee')) el('mlcNetFee').textContent = '₹' + net;
    renderLicQr(snap);
    const waBtn = el('mlcWaBuyBtn');
    if (waBtn) {
      const shopName = (typeof APP !== 'undefined' && APP.meta && APP.meta.shopName) ? APP.meta.shopName : 'My Shop';
      const txt = 'Namaste! Mujhe ShopManager v8.0 ka 1-Year Product Key purchase/renew karna hai.\n' +
        'Shop: ' + shopName + '\n' +
        'Install ID: ' + (snap.installId || '-') + '\n' +
        (LIC_STATE.couponApplied ? 'Coupon: ' + LIC_STATE.couponCode + ' (-₹' + LIC_STATE.couponDiscount + ')\n' : '') +
        'Payable Amount: ₹' + net + '/year';
      const waDigits = String(snap.devWhatsapp || '').replace(/\D/g, '');
      waBtn.onclick = function () {
        if (waDigits.length >= 10) {
          window.open('https://wa.me/' + waDigits + '?text=' + encodeURIComponent(txt), '_blank');
        } else {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(function () {});
          window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
          lToast('Order details copy ho gayi! Developer ke WhatsApp par send karein.', 'info');
        }
      };
    }
  }

  function renderLicOverlay(snap, hardLock) {
    closeLicOverlay();
    const role = getRole();
    const isDev = (role === 'OWNER');
    const isShop = (role === 'SHOPKEEPER');
    const isMgr = (isDev || isShop);
    const isUnact = (snap.status === 'UNACTIVATED' || snap.isUnactivated);
    const lockActive = Boolean(hardLock && !isDev);
    LIC_STATE.locked = lockActive;

    const ov = document.createElement('div');
    ov.id = 'margLicOverlay';
    ov.className = 'marg-lic-overlay';

    // Clean restricted screen for CLIENT & STAFF (NO price/coupon/Install ID/Key box!)
    if (!isMgr) {
      const isDeact = (snap.status === 'DEACTIVATED');
      const titleTxt = role === 'CLIENT' ? 'Service Temporarily Paused' : (isDeact ? 'Shop License Deactivated' : 'Shop License Activation Pending');
      const bodyTxt = role === 'CLIENT'
        ? 'Is shop ka software abhi renewal/maintenance mein hai. Kripya shop se sampark karein.'
        : (isDeact
            ? 'Is shop ka software license Developer dwara temporarily deactivate kiya gaya hai. Kripya <strong>Shopkeeper</strong> se contact karein.'
            : 'Software license abhi activate ya renew nahi hua hai. Kripya <strong>Shopkeeper</strong> se contact karein taaki woh Free Trial ya 1-Year License activate kar sakein.');
      ov.innerHTML =
        '<div class="marg-lic-card" style="max-width:440px;">' +
          '<div class="marg-lic-card-hdr"><h6 class="mb-0 fw-bold">🔒 ' + titleTxt + '</h6></div>' +
          '<div class="p-4 text-center">' +
            '<p class="small mb-3">' + bodyTxt + '</p>' +
            '<div class="d-flex justify-content-center gap-2">' +
              '<button type="button" class="btn btn-outline-dark btn-sm" id="mlcStaffChkBtn">↻ Check Again</button>' +
              '<button type="button" class="btn btn-danger btn-sm" onclick="doLogout()">Logout</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(ov);
      if (el('mlcStaffChkBtn')) {
        el('mlcStaffChkBtn').onclick = function () {
          invokeBackend_('getLicenseStatus', [APP && APP.auth ? APP.auth : null], function (r) {
            if (r && r.ok && r.license) {
              updateLicenseUI(r.license);
              if (!effectiveLocked(r.license)) { closeLicOverlay(); if (typeof refreshAll === 'function') refreshAll(); lToast('License active! Welcome.', 'success'); }
              else lToast('Abhi activate nahi hua hai. Shopkeeper se contact karein.', 'warning');
            }
          }, function () { lToast('Internet check karein.', 'warning'); });
        };
      }
      return;
    }

    const canStartTrial = Boolean((snap.canStartTrial || (isUnact && !snap.trialUsed)) && snap.status !== 'DEACTIVATED');
    const statusBadge = snap.status === 'DEACTIVATED'
      ? '<span class="badge bg-danger">⛔ DEACTIVATED — LOCKED</span>'
      : (isUnact
      ? '<span class="badge bg-warning text-dark">NEW — ACTIVATION REQUIRED</span>'
      : (effectiveLocked(snap)
          ? '<span class="badge bg-danger">EXPIRED — LOCKED</span>'
          : (snap.isTrial ? '<span class="badge bg-warning text-dark">FREE TRIAL (' + snap.daysLeft + ' din baaki)</span>' : '<span class="badge bg-success">PAID ACTIVE (' + snap.daysLeft + ' din baaki)</span>'));)

    // Free Trial Option Card (shown prominently when unactivated & trial not yet used!)
    const trialCardHtml = canStartTrial
      ? '<div class="lic-choice-card trial-card mb-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2">' +
            '<div>' +
              '<div class="fw-bold text-dark fs-6">🎁 Option 1: Start ' + lEsc(snap.trialDaysTotal || 180) + '-Day Free Trial (6 Months)</div>' +
              '<div class="small text-muted">Pehle 6 mahine bilkul FREE chalayein — sabhi billing, GST, CSC, repair, staff &amp; reports unlocked! Trial ke dauran bhi kabhi bhi 1-Year Key kharid kar activate kar sakte hain.</div>' +
            '</div>' +
            '<button type="button" class="btn btn-warning text-dark fw-bold px-4" id="mlcStartTrialBtn">🎁 Start 6-Month Free Trial</button>' +
          '</div>' +
          '<div id="mlcTrialMsg" class="small mt-1"></div>' +
        '</div>'
      : '';

    const buyOptionLbl = canStartTrial ? '🔑 Option 2: Buy &amp; Activate 1-Year License' : '💳 Annual License Plan (1 Year / ' + lEsc(snap.paidDaysTotal || 365) + ' Days)';

    ov.innerHTML =
      '<div class="marg-lic-card">' +
        '<div class="marg-lic-card-hdr">' +
          '<div>' +
            '<h6 class="mb-0 fw-bold">🔑 ShopManager v8.0 — ' + (isUnact ? 'Welcome! Choose Free Trial or License' : 'Software License &amp; Product Key') + '</h6>' +
            '<small class="text-white-50">6-Month Free Trial • Annual Fee ₹' + lEsc(snap.annualFee) + '/year (Coupon ' + lEsc(snap.couponCode) + ': ₹' + lEsc(snap.netWithCoupon) + ')</small>' +
          '</div>' +
          (lockActive ? '' : '<button type="button" class="btn btn-sm btn-light" id="mlcCloseBtn">✕</button>') +
        '</div>' +
        '<div class="p-3">' +
          '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 p-2 border bg-white">' +
            '<div><div class="small text-muted">Current Status</div>' + statusBadge + ' <small class="ms-1 text-muted">Valid Till: <strong>' + lEsc(snap.expiryDisplay) + '</strong></small></div>' +
            '<div class="text-end small text-muted">Shop ID: <span class="font-monospace" id="mlcInstallId">' + lEsc(snap.installId) + '</span> <button type="button" class="btn btn-xs btn-outline-secondary ms-1" id="mlcCopyIdBtn">Copy</button></div>' +
          '</div>' +

          (lockActive && !isUnact ? '<div class="alert alert-danger py-2 small fw-bold mb-3">⚠ ' + lEsc(snap.message) + '</div>' : '') +
          trialCardHtml +

          '<div class="row g-2 mb-3">' +
            '<div class="col-md-7">' +
              '<div class="marg-lic-price-box h-100">' +
                '<div class="fw-bold small text-primary mb-2">' + buyOptionLbl + '</div>' +
                '<div class="d-flex justify-content-between small mb-1"><span>Annual Software Fee:</span><strong id="mlcBaseFee">₹' + lEsc(snap.annualFee) + '</strong></div>' +
                '<div class="d-flex justify-content-between small text-success mb-1 d-none" id="mlcDiscRow"><span>Discount Coupon (<span id="mlcDiscCodeLbl"></span>):</span><strong id="mlcDiscAmt">-₹0</strong></div>' +
                '<div class="d-flex justify-content-between border-top pt-1 mb-2"><span class="fw-bold">Net Payable (1 Year):</span><strong class="fs-5 text-success" id="mlcNetFee">₹' + lEsc(snap.annualFee) + '</strong></div>' +
                '<div class="input-group input-group-sm mb-2">' +
                  '<input type="text" id="mlcCouponIn" class="form-control text-uppercase" placeholder="Coupon Code (e.g. ' + lEsc(snap.couponCode) + ')">' +
                  '<button class="btn btn-warning text-dark fw-bold" type="button" id="mlcApplyCpnBtn">Apply Coupon</button>' +
                '</div>' +
                '<div id="mlcCouponMsg" class="small mb-2"></div>' +
                '<div class="d-flex flex-wrap gap-1">' +
                  '<button type="button" class="btn btn-success btn-sm flex-fill fw-bold" id="mlcWaBuyBtn">📲 Buy / Renew on WhatsApp</button>' +
                  (snap.devPhone ? '<a class="btn btn-outline-primary btn-sm fw-bold" href="tel:' + lEsc(snap.devPhone) + '">📞 Call Admin</a>' : '') +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="col-md-5">' +
              '<div class="marg-lic-price-box h-100 text-center d-flex flex-column justify-content-center">' +
                '<div id="mlcQrWrap">' +
                  '<div class="small fw-bold mb-1">Scan UPI QR to Pay</div>' +
                  '<div id="mlcDevQrImgWrap" class="d-none mb-1"></div><div id="mlcQrBox" class="d-inline-block bg-white p-1 border mb-1"></div>' +
                  '<div class="small font-monospace fw-bold text-primary" id="mlcUpiLbl"></div>' +
                  '<a id="mlcUpiDeepLink" class="btn btn-xs btn-outline-success mt-1" href="#">Open UPI App</a>' +
                '</div>' +
                (!snap.devUpiId && !snap.hasDevQrImg ? '<div class="small text-muted">Developer: <strong>' + lEsc(snap.devName) + '</strong>' + (snap.devEmail ? '<br>' + lEsc(snap.devEmail) : '') + '<br><span class="text-danger">Payment karke Product Key WhatsApp / Call se lein.</span></div>' : '') +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="border border-primary p-2 bg-white mb-2">' +
            '<div class="small fw-bold text-primary mb-1">📧 Auto Receipt PDF &amp; Renewal Reminder Email</div>' +
            '<div class="row g-1">' +
              '<div class="col-md-5"><input type="email" id="mlcBuyerEmail" class="form-control form-control-sm" placeholder="Shopkeeper Email ID *" value="' + lEsc(snap.clientEmail || '') + '"></div>' +
              '<div class="col-md-3"><input type="tel" id="mlcBuyerPhone" class="form-control form-control-sm" placeholder="Mobile No." value="' + lEsc(snap.clientPhone || '') + '"></div>' +
              '<div class="col-md-4"><input type="text" id="mlcPayRef" class="form-control form-control-sm font-monospace" placeholder="Payment UTR / Ref No."></div>' +
            '</div>' +
            '<div class="mt-2 d-flex flex-wrap gap-1 align-items-center">' +
              '<button type="button" id="mlcSubmitPayReqBtn" class="btn btn-warning text-dark btn-sm fw-bold flex-fill">📤 Maine Payment Kar Di — UTR Submit Karein &amp; Developer ko Notify Karein</button>' +
            '</div>' +
            '<div id="mlcPayReqMsg" class="small mt-1"></div>' +
            '<div class="small text-muted mt-1">Purchase / Key activate hote hi <b>Payment Receipt PDF</b> aur aage <b>Renewal Reminder</b> isi email par automatic aayenge.</div>' +
          '</div>' +

          '<div class="border border-2 border-success p-3 bg-white mb-3 rounded-2">' +
            '<label class="form-label fw-bold text-dark mb-1">🔑 Activation Key Dalein (Windows Product Key jaisa)</label>' +
            '<div class="input-group">' +
              '<input type="text" id="mlcKeyInput" class="form-control marg-key-input text-center" style="font-size:1rem;letter-spacing:1.5px;" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autocomplete="off">' +
              '<button type="button" class="btn btn-success fw-bold px-4" id="mlcActivateBtn">✓ Activate</button>' +
            '</div>' +
            '<div class="small text-muted mt-1">Developer se mili 20-letter key yahan paste karein — apne aap dash (-) lag jayega!</div>' +
            '<div id="mlcKeyMsg" class="small mt-1"></div>' +
          '</div>' +

          '<div class="d-flex justify-content-between flex-wrap gap-2 mt-2">' +
            '<div><button type="button" class="btn btn-outline-success btn-sm" id="mlcBackupBtn">⬇ Download Safe Backup (.json)</button></div>' +
            '<div class="d-flex gap-1">' +
              (isDev ? '<button type="button" class="btn btn-dark btn-sm text-warning" onclick="document.getElementById(\'margLicOverlay\')?.remove();switchTab(\'admin\');switchAdminSub(\'dev\')">👑 Dev Controls</button>' : '') +
              '<button type="button" class="btn btn-outline-dark btn-sm" id="mlcRefreshBtn">↻ Check Status</button>' +
              '<button type="button" class="btn btn-outline-danger btn-sm" onclick="doLogout()">Logout</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(ov);

    if (el('mlcCloseBtn')) el('mlcCloseBtn').onclick = closeLicOverlay;
    if (el('mlcCopyIdBtn')) {
      el('mlcCopyIdBtn').onclick = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(snap.installId).catch(function () {});
        lToast('Install ID copied: ' + snap.installId, 'success');
      };
    }
    if (el('mlcStartTrialBtn')) {
      el('mlcStartTrialBtn').onclick = function () {
        el('mlcStartTrialBtn').disabled = true;
        el('mlcTrialMsg').innerHTML = '<span class="text-primary">Starting 6-Month Free Trial...</span>';
        const bMeta = { clientEmail: (el('mlcBuyerEmail') && el('mlcBuyerEmail').value || '').trim(), clientPhone: (el('mlcBuyerPhone') && el('mlcBuyerPhone').value || '').trim(), clientName: (typeof APP !== 'undefined' && APP.auth ? APP.auth.staffName : '') };
        invokeBackend_('startFreeTrial', [APP.auth, bMeta], function (res) {
          el('mlcStartTrialBtn').disabled = false;
          if (!res || !res.ok) {
            el('mlcTrialMsg').innerHTML = '<span class="text-danger fw-bold">✕ ' + lEsc((res && res.error) || 'Trial start fail') + '</span>';
            return;
          }
          LIC_STATE.locked = false;
          closeLicOverlay();
          updateLicenseUI(res.license);
          lToast(res.message, 'success');
          if (typeof refreshAll === 'function') refreshAll();
        }, function (err) {
          el('mlcStartTrialBtn').disabled = false;
          el('mlcTrialMsg').innerHTML = '<span class="text-danger fw-bold">Network Error: ' + lEsc(err && err.message ? err.message : 'Internet check karein') + '</span>';
        });
      };
    }
    if (el('mlcApplyCpnBtn')) {
      el('mlcApplyCpnBtn').onclick = function () {
        const c = (el('mlcCouponIn').value || '').trim().toUpperCase();
        if (!c) { el('mlcCouponMsg').innerHTML = '<span class="text-danger">Coupon code likhein (hint: ' + lEsc(snap.couponCode) + ')</span>'; return; }
        invokeBackend_('validateLicenseCoupon', [c], function (res) {
          if (res && res.ok && res.valid) {
            LIC_STATE.couponApplied = true;
            LIC_STATE.couponCode = res.couponCode;
            LIC_STATE.couponDiscount = Number(res.discount || 100);
            el('mlcCouponMsg').innerHTML = '<span class="text-success fw-bold">✓ ' + lEsc(res.message) + '</span>';
          } else {
            LIC_STATE.couponApplied = false;
            LIC_STATE.couponDiscount = 0;
            el('mlcCouponMsg').innerHTML = '<span class="text-danger fw-bold">✕ ' + lEsc((res && res.error) || 'Invalid coupon') + '</span>';
          }
          updatePriceView(snap);
        }, function () {
          if (c === String(snap.couponCode || '').toUpperCase()) {
            LIC_STATE.couponApplied = true; LIC_STATE.couponCode = c; LIC_STATE.couponDiscount = Number(snap.couponDiscount || 100);
            el('mlcCouponMsg').innerHTML = '<span class="text-success fw-bold">✓ Coupon applied! -₹' + LIC_STATE.couponDiscount + '</span>';
          } else {
            LIC_STATE.couponApplied = false; LIC_STATE.couponDiscount = 0;
            el('mlcCouponMsg').innerHTML = '<span class="text-danger fw-bold">✕ Invalid coupon</span>';
          }
          updatePriceView(snap);
        });
      };
    }
    if (el('mlcSubmitPayReqBtn')) {
      el('mlcSubmitPayReqBtn').onclick = function () {
        const utr = (el('mlcPayRef') ? el('mlcPayRef').value : '').trim();
        const em = (el('mlcBuyerEmail') ? el('mlcBuyerEmail').value : '').trim();
        const ph = (el('mlcBuyerPhone') ? el('mlcBuyerPhone').value : '').trim();
        const msgEl = el('mlcPayReqMsg');
        if (!utr || utr.length < 6) {
          if (msgEl) msgEl.innerHTML = '<span class="text-danger fw-bold">⚠ Pehle upar Payment UTR / Ref No (6+ chars) daalein!</span>';
          lToast('Pehle payment ka UTR / Transaction Ref No (6+ chars) daalein!', 'warning');
          if (el('mlcPayRef')) el('mlcPayRef').focus();
          return;
        }
        const btn = el('mlcSubmitPayReqBtn');
        const origLbl = btn.textContent;
        btn.disabled = true; btn.textContent = 'Submitting UTR...';
        if (msgEl) msgEl.innerHTML = '<span class="text-primary">Sending UTR alert to Developer...</span>';
        invokeBackend_('submitLicensePaymentRequest', [{
          utrNo: utr, clientEmail: em, clientPhone: ph,
          clientName: (typeof APP !== 'undefined' && APP.auth ? APP.auth.staffName : ''),
          couponCode: LIC_STATE.couponApplied ? LIC_STATE.couponCode : '',
          amount: getNetPayable(snap)
        }, APP.auth], function (res) {
          btn.disabled = false; btn.textContent = origLbl;
          if (res && res.ok) {
            if (msgEl) msgEl.innerHTML = '<span class="text-success fw-bold">✓ ' + lEsc(res.message) + '</span>';
            lToast(res.message, 'success');
            if (res.license) { LIC_STATE.snap = res.license; saveLicCache(res.license); }
          } else {
            const errTxt = (res && res.error) || 'Submit fail';
            if (msgEl) msgEl.innerHTML = '<span class="text-danger fw-bold">✕ ' + lEsc(errTxt) + '</span>';
            lToast(errTxt, 'danger');
          }
        }, function (err) {
          btn.disabled = false; btn.textContent = origLbl;
          const eTxt = 'Network Error: ' + (err && err.message ? err.message : 'Internet check karein');
          if (msgEl) msgEl.innerHTML = '<span class="text-danger fw-bold">✕ ' + lEsc(eTxt) + '</span>';
          lToast(eTxt, 'danger');
        });
      };
    }
        if (el('mlcKeyInput')) {
      el('mlcKeyInput').addEventListener('input', function () {
        const raw = this.value;
        if (/^AS7\./i.test(raw.trim())) return; // Keep legacy AS7. key as-is
        const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
        const parts = clean.match(/.{1,5}/g);
        this.value = parts ? parts.join('-') : '';
      });
    }
    if (el('mlcActivateBtn')) {
      el('mlcActivateBtn').onclick = function () {
        const key = (el('mlcKeyInput').value || '').trim();
        if (!key) { el('mlcKeyMsg').innerHTML = '<span class="text-danger fw-bold">Product Key paste karein!</span>'; return; }
        el('mlcActivateBtn').disabled = true;
        el('mlcKeyMsg').innerHTML = '<span class="text-primary">Activation Key check ho rahi hai...</span>';
        const bEmail = (el('mlcBuyerEmail') && el('mlcBuyerEmail').value || '').trim();
        if (!bEmail && !snap.clientEmail && !confirm('Shopkeeper Email ID khali hai — bina email ke automatic Receipt PDF mail nahi jayega. Kya bina email activate karein?')) { el('mlcActivateBtn').disabled = false; el('mlcKeyMsg').innerHTML = ''; return; }
        const bMeta = {
          clientEmail: bEmail,
          clientPhone: (el('mlcBuyerPhone') && el('mlcBuyerPhone').value || '').trim(),
          clientName: (typeof APP !== 'undefined' && APP.auth ? APP.auth.staffName : ''),
          paymentRef: (el('mlcPayRef') && el('mlcPayRef').value || '').trim(),
          couponCode: LIC_STATE.couponApplied ? LIC_STATE.couponCode : ''
        };
        invokeBackend_('activateProductKey', [key, APP.auth, bMeta], function (res) {
          el('mlcActivateBtn').disabled = false;
          if (!res || !res.ok) {
            el('mlcKeyMsg').innerHTML = '<span class="text-danger fw-bold">✕ ' + lEsc((res && res.error) || 'Activation fail') + '</span>';
            return;
          }
          LIC_STATE.locked = false;
          closeLicOverlay();
          updateLicenseUI(res.license);
          if (res.pdfBase64) downloadBase64Pdf(res.pdfBase64, res.pdfFileName || 'License_Receipt.pdf');
          lToast(res.message + (res.emailMsg ? ' • ' + res.emailMsg : ''), res.emailSent ? 'success' : 'warning');
          if (typeof refreshAll === 'function') refreshAll();
        }, function (err) {
          el('mlcActivateBtn').disabled = false;
          el('mlcKeyMsg').innerHTML = '<span class="text-danger fw-bold">Network Error: ' + lEsc(err && err.message ? err.message : 'Internet check karein') + '</span>';
        });
      };
    }
    if (el('mlcBackupBtn')) {
      el('mlcBackupBtn').onclick = function () { if (typeof downloadFullBackup === 'function') downloadFullBackup(); };
    }
    if (el('mlcRefreshBtn')) {
      el('mlcRefreshBtn').onclick = function () {
        invokeBackend_('getLicenseStatus', [APP && APP.auth ? APP.auth : null], function (res) {
          if (res && res.ok && res.license) {
            updateLicenseUI(res.license);
            renderLicOverlay(res.license, effectiveLocked(res.license));
            lToast('Status refreshed!', 'success');
          }
        }, function () { lToast('Refresh fail — net check karein.', 'warning'); });
      };
    }
    updatePriceView(snap);
  }

  window.openMargLicenseModal = function (hardLock) {
    const role = getRole();
    if (role === 'STAFF' && !hardLock) {
      lToast('License control sirf Shopkeeper / Admin ke liye hai.', 'warning');
      return;
    }
    if (typeof invokeBackend_ === 'function' && typeof getApiUrl_ === 'function' && getApiUrl_() && navigator.onLine) {
      invokeBackend_('getLicenseStatus', [APP && APP.auth ? APP.auth : null], function (res) {
        if (res && res.ok && res.license) {
          updateLicenseUI(res.license);
          renderLicOverlay(res.license, Boolean(hardLock || effectiveLocked(res.license)));
        } else {
          const cached = LIC_STATE.snap || loadLicCache();
          if (cached) renderLicOverlay(cached, Boolean(hardLock || effectiveLocked(cached)));
          else alert('Google Sheet Apps Script me "Code-v8.0.1-Final.js" paste karke New Version Deploy karein taaki License & 6-Month Free Trial gate active ho!');
        }
      }, function () {
        const cached = LIC_STATE.snap || loadLicCache();
        if (cached) renderLicOverlay(cached, Boolean(hardLock || effectiveLocked(cached)));
        else lToast('Server se connect nahi ho paya.', 'warning');
      });
      return;
    }
    const cached = LIC_STATE.snap || loadLicCache();
    if (cached) renderLicOverlay(cached, Boolean(hardLock || effectiveLocked(cached)));
    else lToast('Internet connect karke License status check karein.', 'warning');
  };

  window.checkOfflineLicenseGate = function () {
    const cached = LIC_STATE.snap || loadLicCache();
    if (cached) updateLicenseUI(cached);
  };

  window._margGetLicSummaryHtml = function () {
    const snap = LIC_STATE.snap || loadLicCache();
    if (!snap) return '<button type="button" class="btn btn-xs btn-warning text-dark fw-bold" onclick="openMargLicenseModal(false)">⚠ Deploy v8.0</button>';
    if (snap.status === 'UNACTIVATED') {
      return '<span class="text-danger fw-bold">Not Activated</span> <button type="button" class="btn btn-xs btn-warning text-dark fw-bold ms-1" onclick="openMargLicenseModal(false)">Trial / Buy</button>';
    }
    if (snap.status === 'DEACTIVATED') {
      return '<span class="text-danger fw-bold">DEACTIVATED</span> <button type="button" class="btn btn-xs btn-danger ms-1" onclick="openMargLicenseModal(false)">Details</button>';
    }
    if (effectiveLocked(snap)) {
      return '<span class="text-danger fw-bold">EXPIRED (' + lEsc(snap.expiryDisplay) + ')</span> <button type="button" class="btn btn-xs btn-danger ms-1" onclick="openMargLicenseModal(false)">Renew</button>';
    }
    return (snap.isTrial ? '<span class="text-warning-emphasis fw-bold">Trial: ' + snap.daysLeft + 'd</span>' : '<span class="text-success fw-bold">Paid: ' + snap.daysLeft + 'd</span>') +
      ' <small class="text-muted">(' + lEsc(snap.expiryDisplay) + ')</small> <button type="button" class="btn btn-xs btn-success fw-bold ms-1" onclick="openMargLicenseModal(false)">' + (snap.isTrial ? 'Buy Key' : 'Renew') + '</button>';
  };

  window.renderAdminInlineLicense = function () {
    const box = el('admLicenseInlineBox');
    if (!box) return;
    const snap = LIC_STATE.snap || loadLicCache();
    if (!snap) {
      box.innerHTML =
        '<div class="alert alert-warning mb-2"><strong>⚠ Old Backend Detected!</strong> Google Sheet → Extensions → Apps Script me <code>Code-v8.0.1-Final.js</code> paste karke <strong>New Version Deploy</strong> karein.</div>' +
        '<button type="button" class="btn btn-sm btn-primary" onclick="openMargLicenseModal(false)">↻ Check Backend License Now</button>';
      return;
    }
    const isUnact = (snap.status === 'UNACTIVATED');
    const isLock = effectiveLocked(snap);
    box.innerHTML =
      '<div class="lic-inline-grid mb-3">' +
        '<div class="lic-inline-box">' +
          '<div class="fw-bold text-primary mb-1">📜 Current Shop License</div>' +
          '<div>Status: <span class="badge ' + (isLock ? 'bg-danger' : (snap.isTrial ? 'bg-warning text-dark' : 'bg-success')) + '">' + lEsc(snap.status) + '</span></div>' +
          '<div class="mt-1">Install ID: <strong class="font-monospace bg-warning-subtle px-1 border">' + lEsc(snap.installId) + '</strong></div>' +
          '<div>Valid Till: <strong>' + lEsc(snap.expiryDisplay) + '</strong> (' + snap.daysLeft + ' din baaki)</div>' +
          '<div>Auto Renewal Mail: <strong>' + (snap.autoRenewalEmailOn !== false && snap.renewalTriggerActive ? '✅ ON' : '⚠ Check Dev Trigger') + '</strong></div>' +
          (snap.lastReminderSentAt ? '<div class="small text-muted">Last Reminder: ' + lEsc(snap.lastReminderSentAt) + '</div>' : '') +
        '</div>' +
        '<div class="lic-inline-box">' +
          '<div class="fw-bold text-success mb-1">📧 Receipt &amp; Renewal Email ID</div>' +
          '<div class="row g-1 mb-2">' +
            '<div class="col-7"><input type="email" id="admLicEmailIn" class="form-control form-control-sm" placeholder="shopkeeper@gmail.com" value="' + lEsc(snap.clientEmail || '') + '"></div>' +
            '<div class="col-5"><input type="tel" id="admLicPhoneIn" class="form-control form-control-sm" placeholder="Mobile" value="' + lEsc(snap.clientPhone || '') + '"></div>' +
          '</div>' +
          '<div class="d-flex gap-1 flex-wrap">' +
            '<button type="button" class="btn btn-xs btn-primary fw-bold" onclick="window._margSaveLicEmail()">💾 Save Email</button>' +
            (isUnact && !snap.trialUsed ? '<button type="button" class="btn btn-xs btn-warning text-dark fw-bold" onclick="openMargLicenseModal(false)">🎁 Free Trial</button>' : '') +
            '<button type="button" class="btn btn-xs btn-success fw-bold" onclick="openMargLicenseModal(false)">🔑 Buy / Activate Key</button>' +
          '</div>' +
          '<div class="small text-muted mt-1">Fee: <strong>₹' + lEsc(snap.annualFee) + '/yr</strong> | Coupon <code>' + lEsc(snap.couponCode) + '</code> → <strong>₹' + lEsc(snap.netWithCoupon) + '/yr</strong></div>' +
        '</div>' +
      '</div>' +
      '<div class="border rounded p-2 bg-white">' +
        '<div class="d-flex justify-content-between align-items-center mb-1"><strong class="small text-dark">🧾 License Payment Receipts History (PDF &amp; Email)</strong><button type="button" class="btn btn-xs btn-outline-primary" onclick="window.renderAdminInlineLicense()">↻ Refresh</button></div>' +
        '<div class="table-responsive"><table class="table table-sm table-bordered mb-0"><thead class="table-light"><tr><th>Receipt No</th><th>Date</th><th>Plan / Serial</th><th>Valid Till</th><th>Paid</th><th>Email</th><th>Actions</th></tr></thead><tbody id="admLicRecBody"><tr><td colspan="7" class="text-center text-muted py-2">Loading receipts...</td></tr></tbody></table></div>' +
      '</div>';

    if (typeof invokeBackend_ === 'function' && navigator.onLine) {
      invokeBackend_('getLicenseReceipts', [APP.auth], function (res) {
        const tb = el('admLicRecBody'); if (!tb) return;
        const list = (res && res.ok && res.receipts) ? res.receipts : [];
        tb.innerHTML = !list.length
          ? '<tr><td colspan="7" class="text-center text-muted py-2">Abhi koi paid license receipt nahi hai.</td></tr>'
          : list.map(function (r) {
              return '<tr>' +
                '<td class="font-monospace small fw-bold">' + lEsc(r.receiptNo) + '</td>' +
                '<td class="small">' + lEsc(r.dateDisplay || r.date) + '</td>' +
                '<td class="small">' + lEsc(r.planLabel) + '<br><span class="text-muted">SER-' + lEsc(r.keySerial) + '</span></td>' +
                '<td class="small">' + lEsc(r.validTillDisplay) + '</td>' +
                '<td class="fw-bold text-success">₹' + Number(r.netAmount || 0).toFixed(2) + (r.discount > 0 ? '<br><small class="text-muted">' + lEsc(r.couponCode) + '</small>' : '') + '</td>' +
                '<td class="small">' + (r.emailSent ? '<span class="badge bg-success">Sent</span><br>' + lEsc(r.emailTo || r.clientEmail) : '<span class="badge bg-warning text-dark">Pending</span>') + '</td>' +
                '<td class="text-nowrap">' +
                  '<button type="button" class="btn btn-xs btn-outline-primary me-1 marg-lic-dl-btn" data-recno="' + lEsc(r.receiptNo) + '">⬇ PDF</button>' +
                  '<button type="button" class="btn btn-xs btn-outline-success marg-lic-mail-btn" data-recno="' + lEsc(r.receiptNo) + '" data-email="' + lEsc(r.clientEmail || snap.clientEmail || '') + '">✉ Mail</button>' +
                '</td></tr>';
            }).join('');
      }, function () {
        const tb = el('admLicRecBody'); if (tb) tb.innerHTML = '<tr><td colspan="7" class="text-center text-danger py-2">Receipts load fail.</td></tr>';
      });
    }
  };

  window.updateMargLicenseFromServer = function (snap) {
    if (snap) updateLicenseUI(snap);
  };

  function installLicenseHooks() {
    if (typeof window.invokeBackend_ === 'function' && !window.invokeBackend_._licHooked) {
      const origInvoke = window.invokeBackend_;
      const wrappedInvoke = function (fnName, args, onOk, onErr) {
        return origInvoke(fnName, args, function (res) {
          if (res && res.license) updateLicenseUI(res.license);
          if (res && (res.licenseExpired || res.licenseLocked) && res.license && getRole() !== 'OWNER') {
            renderLicOverlay(res.license, true);
          }
          if (onOk) onOk(res);
        }, onErr);
      };
      wrappedInvoke._licHooked = true;
      window.invokeBackend_ = wrappedInvoke;
    }

    if (typeof window.enterLoggedInApp_ === 'function' && !window.enterLoggedInApp_._licHooked) {
      const origEnter = window.enterLoggedInApp_;
      const wrappedEnter = function (res) {
        const ret = origEnter.apply(this, arguments);
        if (res && res.license) updateLicenseUI(res.license);
        else updateLicenseUI(null);
        return ret;
      };
      wrappedEnter._licHooked = true;
      window.enterLoggedInApp_ = wrappedEnter;
    }

    if (typeof window.enterClientPortal_ === 'function' && !window.enterClientPortal_._licHooked) {
      const origCl = window.enterClientPortal_;
      const wrappedCl = function (res) {
        const ret = origCl.apply(this, arguments);
        if (res && res.license) updateLicenseUI(res.license);
        return ret;
      };
      wrappedCl._licHooked = true;
      window.enterClientPortal_ = wrappedCl;
    }

    if (typeof window.doLocalLogoutOnly_ === 'function' && !window.doLocalLogoutOnly_._licHooked) {
      const origOut = window.doLocalLogoutOnly_;
      const wrappedOut = function () {
        closeLicOverlay();
        window._margClearDevQrCache();
        return origOut.apply(this, arguments);
      };
      wrappedOut._licHooked = true;
      window.doLocalLogoutOnly_ = wrappedOut;
    }

    if (typeof window.openSupportModal === 'function' && !window.openSupportModal._licHooked) {
      const origSup = window.openSupportModal;
      const wrappedSup = function () {
        const ret = origSup.apply(this, arguments);
        const cu = el('supChangeUrlBtn');
        if (cu) cu.classList.toggle('d-none', !(typeof APP !== 'undefined' && APP.loggedIn && APP.role === 'OWNER'));
        const body = document.querySelector('#supportModal .modal-body');
        const isMgr = (typeof APP !== 'undefined' && APP.loggedIn && (APP.role === 'OWNER' || APP.role === 'SHOPKEEPER'));
        let sb = el('supLicBtn');
        if (body && !sb) {
          sb = document.createElement('button');
          sb.id = 'supLicBtn';
          sb.type = 'button';
          sb.className = 'btn btn-warning btn-sm w-100 fw-bold mt-2 text-dark';
          sb.textContent = '🔑 Software License / Free Trial / Key (Alt+K)';
          sb.onclick = function () {
            const sm = bootstrap.Modal.getInstance(el('supportModal'));
            if (sm) sm.hide();
            window.openMargLicenseModal(false);
          };
          body.appendChild(sb);
        }
        if (sb) sb.classList.toggle('d-none', !isMgr);
        return ret;
      };
      wrappedSup._licHooked = true;
      window.openSupportModal = wrappedSup;
    }
  }

  installLicenseHooks();
  const _initC = loadLicCache();
  if (_initC) LIC_STATE.snap = _initC;
  document.addEventListener('DOMContentLoaded', function () {
    installLicenseHooks();
    if (typeof APP !== 'undefined' && APP.loggedIn) updateLicenseUI(LIC_STATE.snap);
  });
})();