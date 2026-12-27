const API_URL = 'https://script.google.com/macros/s/AKfycbzpqkdXcJygqDgCR4KhZrqoOawq5eC4dj2ONHSubaF4mjGaWj5aXsEVut5ByDbLUZ3v/exec';

const state = {
  hqs: [],
  hqLists: { HQ_Name: [], FLM_Name: [], SLM_Name: [] },
  products: [],
  brands: [],
  photoFile: null,
  session: {
    dashboard: null,
    manager: null
  }
};

function $(id) {
  return document.getElementById(id);
}

function todayIST() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`; }  function makeSubmissionKey() { if (window.crypto && typeof window.crypto.randomUUID === 'function') { return `RM-${window.crypto.randomUUID()}`;
  }
  return `RM-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function showModal(title, message, type = 'info') {
  const modal = $('submitModal');
  const card = modal.querySelector('.modal-card');
  $('modalTitle').textContent = title;
  $('modalMessage').textContent = message;
  card.classList.remove('is-success', 'is-error');
  if (type === 'success') card.classList.add('is-success');
  if (type === 'error') card.classList.add('is-error');
  modal.classList.remove('hidden');
}

function hideModal() {
  $('submitModal').classList.add('hidden');
}

async function apiPost(payload) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text || `HTTP ${res.status}`); } }  function switchTab(tabName) { document.querySelectorAll('.tab').forEach(btn => { btn.classList.toggle('active', btn.dataset.tab === tabName); }); document.querySelectorAll('.panel').forEach(panel => { panel.classList.toggle('active', panel.id === `panel-${tabName}`);
  });
}

function populateHqSelects() {
  const hqNames = state.hqs
    .map(h => (typeof h === 'string' ? h : h.hq || h.name || ''))
    .filter(Boolean);

  const lists = state.hqLists || {};
  const roleConfig = {
    MR:  { key: 'HQ_Name',  label: 'HQ *',       placeholder: 'Select HQ' },
    FLM: { key: 'FLM_Name', label: 'FLM Name *', placeholder: 'Select FLM' },
    SLM: { key: 'SLM_Name', label: 'SLM Name *', placeholder: 'Select SLM' }
  };

  const bookSel = $('hqSelect');
  if (bookSel) {
    const prev = bookSel.value;
    bookSel.innerHTML = '<option value="">Select HQ</option>' +
      hqNames.map(hq => `<option value="${escapeHtml(hq)}">${escapeHtml(hq)}</option>`).join('');
    if (prev && hqNames.includes(prev)) bookSel.value = prev;
  }

  const dashHqFilter = $('dashHq');
  if (dashHqFilter) {
    const prev = dashHqFilter.value;
    dashHqFilter.innerHTML = '<option value="">All HQs</option>' +
      hqNames.map(hq => `<option value="${escapeHtml(hq)}">${escapeHtml(hq)}</option>`).join('');
    if (prev) dashHqFilter.value = prev;
  }

  document.querySelectorAll('[data-role="hq"]').forEach(sel => {
    const gate = sel.closest('[data-gate]') || sel.closest('.auth-gate');
    const desigEl = gate?.querySelector('[data-role="designation"]');
    const labelEl = gate?.querySelector('[data-role="hq-label"]');
    const role = (desigEl?.value || '').trim().toUpperCase();
    const cfg = roleConfig[role];

    if (!cfg) {
      if (labelEl) labelEl.textContent = 'HQ *';
      sel.disabled = true;
      sel.innerHTML = '<option value="">Select Designation first</option>';
      return;
    }

    if (labelEl) labelEl.textContent = cfg.label;
    const roleList = Array.isArray(lists[cfg.key]) ? lists[cfg.key] : [];

    sel.disabled = false;
    sel.innerHTML = `<option value="">${escapeHtml(cfg.placeholder)}</option>` +
      roleList.map(item => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join('');
  });
}

function renderProducts() {
  const wrap = $('productList');
  if (!state.products.length) {
    wrap.innerHTML = '<div class="dash-empty">No active products found.</div>';
    return;
  }
  wrap.innerHTML = state.products.map((p, i) => {
    const name = typeof p === 'string' ? p : (p.name || p.productName || `Item ${i + 1}`); const id = typeof p === 'object' && p.id ? p.id : name; const brand = typeof p === 'object' && p.brand ? ` (${p.brand})` : '';
    return `
      <div class="product-row">
        <span class="product-name">${escapeHtml(name + brand)}</span>
        <input type="number" min="0" step="1" value="0" class="product-qty" data-product="${escapeHtml(name)}" data-product-id="${escapeHtml(id)}" inputmode="numeric" />
      </div>
    `;
  }).join('');
  updateTotalQty();
}

function updateTotalQty() {
  let total = 0;
  document.querySelectorAll('.product-qty').forEach(inp => {
    total += Math.max(0, parseInt(inp.value, 10) || 0);
  });
  $('totalQtyBadge').textContent = `Total: ${total}`;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadMetadata() {
  try {
    const data = await apiPost({ action: 'metadata' });
    state.hqs = Array.isArray(data.hqs) ? data.hqs : [];
    state.hqLists = (data.hqLists && typeof data.hqLists === 'object')
      ? {
          HQ_Name: Array.isArray(data.hqLists.HQ_Name) ? data.hqLists.HQ_Name : [],
          FLM_Name: Array.isArray(data.hqLists.FLM_Name) ? data.hqLists.FLM_Name : [],
          SLM_Name: Array.isArray(data.hqLists.SLM_Name) ? data.hqLists.SLM_Name : []
        }
      : { HQ_Name: [], FLM_Name: [], SLM_Name: [] };
    state.products = Array.isArray(data.products) ? data.products : [];
    state.brands = Array.isArray(data.activeBrands) ? data.activeBrands : [];
    populateHqSelects();
    renderProducts();
    populateBrandSelect(state.brands);
  } catch (err) {
    $('hqSelect').innerHTML = '<option value="">Failed to load HQs</option>';
    $('productList').innerHTML = `<div class="status error">${escapeHtml(err.message)}</div>`;
  }
}

function populateBrandSelect(brands) {
  const sel = $('brandInactiveSelect');
  if (!sel) return;
  const list = Array.from(new Set((brands || []).filter(Boolean)));
  if (!list.length) {
    sel.innerHTML = '<option value="">All Brands</option>';
    return;
  }
  sel.innerHTML = list.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
}

function renderListRows(containerId, rows, formatter, emptyText) {
  const el = $(containerId);
  if (!el) return;
  if (!Array.isArray(rows) || !rows.length) {
    el.innerHTML = `<div class="dash-empty">${escapeHtml(emptyText)}</div>`;
    return;
  }
  el.innerHTML = rows.map(formatter).join('');
}

function renderMrDashboardSections_(data) {
  renderListRows(
    'deniedOrdersList',
    data.deniedOrders,
    r => `<div class="dash-row dash-row-3">
      <span>${escapeHtml(r.orderId || r.pendingId || '-')}</span>
      <span>${escapeHtml(r.wsfaCode || r.wsfaNumber || '-')}</span>
      <span class="badge-denied">${escapeHtml(r.reason || r.status || 'DENIED')}</span>
    </div>`,
    'No denied orders.'
  );

  renderListRows(
    'orderHistoryList',
    data.orderHistory,
    r => `<div class="dash-row dash-row-3">
      <span>${escapeHtml(r.orderLabel || r.orderId || '-')}</span>
      <span>${escapeHtml(r.date || '-')}</span>
      <span>${escapeHtml(r.wsfaCode || r.wsfaNumber || '-')}</span>
    </div>`,
    'No order history found.'
  );

  renderListRows(
    'inactiveDocsList',
    data.inactiveDoctors14d,
    r => `<div class="dash-row dash-row-3">
      <span>${escapeHtml(r.wsfaNumber || r.wsfaCode || '-')}</span>
      <span>${escapeHtml(r.drName || '-')}</span>
      <span>${escapeHtml(r.lastOrderDate || 'Never')}</span>
    </div>`,
    'No doctors inactive for 14+ days.'
  );

  renderListRows(
    'inactiveBrandDocsList',
    data.inactiveByBrand14d,
    r => `<div class="dash-row dash-row-4">
      <span>${escapeHtml(r.wsfaNumber || r.wsfaCode || '-')}</span>
      <span>${escapeHtml(r.drName || '-')}</span>
      <span>${escapeHtml(r.brand \vert{}\vert{}$('brandInactiveSelect')?.value || '-')}</span>
      <span>${escapeHtml(r.lastOrderDate || 'Never')}</span>
    </div>`,
    'No brand-inactive doctors for 14+ days.'
  );
}

async function loadDashboard(brandOverride = '') {
  const errEl = $('dashError');
  errEl.textContent = '';

  const session = state.session.dashboard || {};
  const pin = ($('dashPin')?.value || session.code || '').trim();
  const date = $('dashDate')?.value || todayIST();
  const hq = $('dashHq')?.value || session.hq || '';
  const brand = brandOverride || $('brandInactiveSelect')?.value || '';

  try {
    const data = await apiPost({
      action: 'dashboard',
      pin,
      code: pin,
      designation: session.designation || '',
      hq,
      date,
      brand
    });

    if (data.ok === false || data.authorized === false) {
      throw new Error(data.message || data.error || 'Failed to load dashboard.');
    }

    const kpis = data.kpis || {};
    $('kpiBookings').textContent = data.bookings ?? data.totalBookings ?? kpis.totalBookings ?? 0;
    $('kpiQty').textContent = data.totalQty ?? kpis.totalQty ?? 0;
    $('kpiWsfa').textContent = data.activeWsfa ?? kpis.activeBookers ?? 0;

    if (Array.isArray(data.activeBrands) && data.activeBrands.length) {
      populateBrandSelect(data.activeBrands);
      if (brand) $('brandInactiveSelect').value = brand;
    }

    renderMrDashboardSections_(data);

    const hqRows = Array.isArray(data.hqLeaderboard) ? data.hqLeaderboard : [];
    $('hqTable').innerHTML = hqRows.length
      ? `<table><thead><tr><th>HQ</th><th>Orders</th><th>Qty</th></tr></thead><tbody>${ hqRows.map(r => `<tr><td>${escapeHtml(r.hq \vert{}\vert{} '-')}</td><td>${escapeHtml(r.bookings ?? 0)}</td><td>${escapeHtml(r.qty ?? 0)}</td></tr>`).join('') }</tbody></table>` : '<div class="dash-empty">No HQ summary rows.</div>';  $('waSummary').textContent = data.waSummary \vert{}\vert{} data.whatsappSummary \vert{}\vert{} ''; $('dashContent').classList.remove('hidden'); } catch (err) { errEl.textContent = err.message; } }  function bindGate(gateKey) { const gate = document.querySelector(`[data-gate="${gateKey}"]`);
  const content = document.querySelector(`[data-content="${gateKey}"]`); if (!gate \vert{}\vert{} !content) return;  const desigSel = gate.querySelector('[data-role="designation"]'); const hqSel = gate.querySelector('[data-role="hq"]'); const codeInp = gate.querySelector('[data-role="code"]'); const statusEl = gate.querySelector('[data-role="status"]'); const unlockBtn = gate.querySelector('[data-role="unlock"]');  desigSel.addEventListener('change', () => { populateHqSelects(); statusEl.className = 'status muted'; statusEl.textContent = desigSel.value ? 'Select HQ/Name and enter code.' : 'Select Designation first.'; });  unlockBtn.addEventListener('click', async () => { const designation = desigSel.value.trim(); const hq = hqSel.value.trim(); const code = codeInp.value.trim(); if (!designation \vert{}\vert{} !hq \vert{}\vert{} !code) { statusEl.className = 'status error'; statusEl.textContent = 'Designation, HQ/Name, and code are required.'; return; }  unlockBtn.disabled = true; statusEl.className = 'status muted'; statusEl.textContent = 'Verifying...';  try { const res = await apiPost({ action: 'verifyAccess', scope: gateKey, designation, hq, code }); if (res.ok === false \vert{}\vert{} res.authorized === false) { throw new Error(res.error \vert{}\vert{} res.message \vert{}\vert{} 'Access denied.'); }  state.session[gateKey] = { designation, hq, code, allowedHqs: Array.isArray(res.scope?.allowedHqs) ? res.scope.allowedHqs : [] }; gate.classList.add('hidden'); content.classList.remove('hidden');  if (gateKey === 'dashboard') { $('dashPin').value = code; const dashHq = $('dashHq'); if (designation.toUpperCase() === 'MR' && dashHq && hq) { dashHq.value = hq; } if (!$('dashDate').value) $('dashDate').value = todayIST(); await loadDashboard(); } } catch (err) { statusEl.className = 'status error'; statusEl.textContent = err.message; } finally { unlockBtn.disabled = false; } }); }  document.addEventListener('DOMContentLoaded', () => { if ($('dashDate') && !$('dashDate').value) $('dashDate').value = todayIST();  document.querySelectorAll('.tab').forEach(btn => { btn.addEventListener('click', () => switchTab(btn.dataset.tab)); });  document.querySelectorAll('[data-back-to]').forEach(btn => { btn.addEventListener('click', () => switchTab(btn.dataset.backTo)); });  $('productList').addEventListener('input', e => { if (e.target.classList.contains('product-qty')) updateTotalQty(); });  $('photoInput').addEventListener('change', e => { const file = e.target.files && e.target.files[0]; state.photoFile = file \vert{}\vert{} null; $('photoStatus').textContent = file ? `Selected: ${file.name}` : 'No photo captured yet.';
    $('photoStatus').className = file ? 'status ok' : 'status muted';
  });

  $('orderForm').addEventListener('submit', async e => {
    e.preventDefault();
    const hq = $('hqSelect').value.trim();
    const secretCode = $('secretCode').value.trim();
    const wsfaCode = $('wsfaCode').value.trim();
    const items = [];
    const quantities = {};

    document.querySelectorAll('.product-qty').forEach(inp => {
      const qty = Math.max(0, parseInt(inp.value, 10) || 0);
      if (qty > 0) {
        items.push({ product: inp.dataset.product, qty });
        quantities[inp.dataset.productId || inp.dataset.product] = qty;
      }
    });

    if (!hq || !secretCode || !/^\d+$/.test(wsfaCode) || !items.length) {
      showModal('Missing Details', 'Select HQ, enter secret code, numeric WSFA code, and at least 1 product qty.', 'error');
      return;
    }

    $('submitBtn').disabled = true;
    try {
      const res = await apiPost({
        action: 'submitOrder',
        hq,
        hqName: hq,
        secretCode,
        wsfaCode,
        items,
        quantities,
        submissionKey: makeSubmissionKey(),
        photoVerified: Boolean(state.photoFile),
        photoName: state.photoFile ? state.photoFile.name : ''
      });
      if (res.success === false || res.ok === false) {
        throw new Error(res.message || res.error || 'Order failed.');
      }
      showModal('Order Submitted', res.message || `Reference



// const API_URL = 'https://script.google.com/macros/s/AKfycbzpqkdXcJygqDgCR4KhZrqoOawq5eC4dj2ONHSubaF4mjGaWj5aXsEVut5ByDbLUZ3v/exec';

// const state = {
//   hqs: [],
//   products: [],
//   brands: [],
//   photoFile: null,
//   session: {
//     dashboard: null,
//     manager: null
//   }
// };

// function $(id) {
//   return document.getElementById(id);
// }

// function todayIST() {
//   const parts = new Intl.DateTimeFormat('en-CA', {
//     timeZone: 'Asia/Kolkata',
//     year: 'numeric',
//     month: '2-digit',
//     day: '2-digit'
//   }).formatToParts(new Date());
//   const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
//   return `${map.year}-${map.month}-${map.day}`;
// }

// function showModal(title, message, type = 'info') {
//   const modal = $('submitModal');
//   const card = modal.querySelector('.modal-card');
//   $('modalTitle').textContent = title;
//   $('modalMessage').textContent = message;
//   card.classList.remove('is-success', 'is-error');
//   if (type === 'success') card.classList.add('is-success');
//   if (type === 'error') card.classList.add('is-error');
//   modal.classList.remove('hidden');
// }

// function hideModal() {
//   $('submitModal').classList.add('hidden');
// }

// async function apiPost(payload) {
//   const res = await fetch(API_URL, {
//     method: 'POST',
//     headers: { 'Content-Type': 'text/plain;charset=utf-8' },
//     body: JSON.stringify(payload)
//   });
//   const text = await res.text();
//   try {
//     return JSON.parse(text);
//   } catch {
//     throw new Error(text || `HTTP ${res.status}`);
//   }
// }

// function switchTab(tabName) {
//   document.querySelectorAll('.tab').forEach(btn => {
//     btn.classList.toggle('active', btn.dataset.tab === tabName);
//   });
//   document.querySelectorAll('.panel').forEach(panel => {
//     panel.classList.toggle('active', panel.id === `panel-${tabName}`);
//   });
// }

// function populateHqSelects() {
//   const hqNames = state.hqs.map(h => (typeof h === 'string' ? h : h.hq || h.name || '')).filter(Boolean);
//   const bookSel = $('hqSelect');
//   if (bookSel) {
//     bookSel.innerHTML = '<option value="">Select HQ</option>' +
//       hqNames.map(hq => `<option value="${escapeHtml(hq)}">${escapeHtml(hq)}</option>`).join('');
//   }

//   const dashHqFilter = $('dashHq');
//   if (dashHqFilter) {
//     const prev = dashHqFilter.value;
//     dashHqFilter.innerHTML = '<option value="">All HQs</option>' +
//       hqNames.map(hq => `<option value="${escapeHtml(hq)}">${escapeHtml(hq)}</option>`).join('');
//     if (prev) dashHqFilter.value = prev;
//   }

//   document.querySelectorAll('[data-role="hq"]').forEach(sel => {
//     const desigEl = sel.closest('.auth-gate')?.querySelector('[data-role="designation"]');
//     const hasDesig = Boolean(desigEl && desigEl.value);
//     sel.disabled = !hasDesig;
//     sel.innerHTML = hasDesig
//       ? '<option value="">Select HQ</option>' + hqNames.map(hq => `<option value="${escapeHtml(hq)}">${escapeHtml(hq)}</option>`).join('')
//       : '<option value="">Select Designation first</option>';
//   });
// }

// function renderProducts() {
//   const wrap = $('productList');
//   if (!state.products.length) {
//     wrap.innerHTML = '<div class="dash-empty">No active products found.</div>';
//     return;
//   }
//   wrap.innerHTML = state.products.map((p, i) => {
//     const name = typeof p === 'string' ? p : (p.name || p.productName || `Item ${i + 1}`);
//     const brand = typeof p === 'object' && p.brand ? ` (${p.brand})` : '';
//     return `
//       <div class="product-row">
//         <span class="product-name">${escapeHtml(name + brand)}</span>
//         <input type="number" min="0" step="1" value="0" class="product-qty" data-product="${escapeHtml(name)}" inputmode="numeric" />
//       </div>
//     `;
//   }).join('');
//   updateTotalQty();
// }

// function updateTotalQty() {
//   let total = 0;
//   document.querySelectorAll('.product-qty').forEach(inp => {
//     total += Math.max(0, parseInt(inp.value, 10) || 0);
//   });
//   $('totalQtyBadge').textContent = `Total: ${total}`;
// }

// function escapeHtml(val) {
//   return String(val ?? '')
//     .replace(/&/g, '&amp;')
//     .replace(/</g, '&lt;')
//     .replace(/>/g, '&gt;')
//     .replace(/"/g, '&quot;');
// }

// async function loadMetadata() {
//   try {
//     const data = await apiPost({ action: 'metadata' });
//     state.hqs = Array.isArray(data.hqs) ? data.hqs : [];
//     state.products = Array.isArray(data.products) ? data.products : [];
//     state.brands = Array.isArray(data.activeBrands) ? data.activeBrands : [];
//     populateHqSelects();
//     renderProducts();
//     populateBrandSelect(state.brands);
//   } catch (err) {
//     $('hqSelect').innerHTML = '<option value="">Failed to load HQs</option>';
//     $('productList').innerHTML = `<div class="status error">${escapeHtml(err.message)}</div>`;
//   }
// }

// function populateBrandSelect(brands) {
//   const sel = $('brandInactiveSelect');
//   if (!sel) return;
//   const list = Array.from(new Set((brands || []).filter(Boolean)));
//   if (!list.length) {
//     sel.innerHTML = '<option value="">All Brands</option>';
//     return;
//   }
//   sel.innerHTML = list.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
// }

// function renderListRows(containerId, rows, formatter, emptyText) {
//   const el = $(containerId);
//   if (!el) return;
//   if (!Array.isArray(rows) || !rows.length) {
//     el.innerHTML = `<div class="dash-empty">${escapeHtml(emptyText)}</div>`;
//     return;
//   }
//   el.innerHTML = rows.map(formatter).join('');
// }

// function renderMrDashboardSections_(data) {
//   renderListRows(
//     'deniedOrdersList',
//     data.deniedOrders,
//     r => `<div class="dash-row dash-row-3">
//       <span>${escapeHtml(r.orderId || r.pendingId || '-')}</span>
//       <span>${escapeHtml(r.wsfaCode || r.wsfaNumber || '-')}</span>
//       <span class="badge-denied">${escapeHtml(r.reason || r.status || 'DENIED')}</span>
//     </div>`,
//     'No denied orders.'
//   );

//   renderListRows(
//     'orderHistoryList',
//     data.orderHistory,
//     r => `<div class="dash-row dash-row-3">
//       <span>${escapeHtml(r.orderLabel || r.orderId || '-')}</span>
//       <span>${escapeHtml(r.date || '-')}</span>
//       <span>${escapeHtml(r.wsfaCode || r.wsfaNumber || '-')}</span>
//     </div>`,
//     'No order history found.'
//   );

//   renderListRows(
//     'inactiveDocsList',
//     data.inactiveDoctors14d,
//     r => `<div class="dash-row dash-row-3">
//       <span>${escapeHtml(r.wsfaNumber || r.wsfaCode || '-')}</span>
//       <span>${escapeHtml(r.drName || '-')}</span>
//       <span>${escapeHtml(r.lastOrderDate || 'Never')}</span>
//     </div>`,
//     'No doctors inactive for 14+ days.'
//   );

//   renderListRows(
//     'inactiveBrandDocsList',
//     data.inactiveByBrand14d,
//     r => `<div class="dash-row dash-row-4">
//       <span>${escapeHtml(r.wsfaNumber || r.wsfaCode || '-')}</span>
//       <span>${escapeHtml(r.drName || '-')}</span>
//       <span>${escapeHtml(r.brand || $('brandInactiveSelect')?.value || '-')}</span>
//       <span>${escapeHtml(r.lastOrderDate || 'Never')}</span>
//     </div>`,
//     'No brand-inactive doctors for 14+ days.'
//   );
// }

// async function loadDashboard(brandOverride = '') {
//   const errEl = $('dashError');
//   errEl.textContent = '';

//   const session = state.session.dashboard || {};
//   const pin = ($('dashPin')?.value || session.code || '').trim();
//   const date = $('dashDate')?.value || todayIST();
//   const hq = $('dashHq')?.value || session.hq || '';
//   const brand = brandOverride || $('brandInactiveSelect')?.value || '';

//   try {
//     const data = await apiPost({
//       action: 'dashboard',
//       pin,
//       code: pin,
//       designation: session.designation || '',
//       hq,
//       date,
//       brand
//     });

//     if (data.ok === false || data.authorized === false) {
//       throw new Error(data.message || data.error || 'Failed to load dashboard.');
//     }

//     $('kpiBookings').textContent = data.bookings ?? data.totalBookings ?? 0;
//     $('kpiQty').textContent = data.totalQty ?? 0;
//     $('kpiWsfa').textContent = data.activeWsfa ?? 0;

//     if (Array.isArray(data.activeBrands) && data.activeBrands.length) {
//       populateBrandSelect(data.activeBrands);
//       if (brand) $('brandInactiveSelect').value = brand;
//     }

//     renderMrDashboardSections_(data);

//     const hqRows = Array.isArray(data.hqLeaderboard) ? data.hqLeaderboard : [];
//     $('hqTable').innerHTML = hqRows.length
//       ? `<table><thead><tr><th>HQ</th><th>Orders</th><th>Qty</th></tr></thead><tbody>${
//           hqRows.map(r => `<tr><td>${escapeHtml(r.hq || '-')}</td><td>${escapeHtml(r.bookings ?? 0)}</td><td>${escapeHtml(r.qty ?? 0)}</td></tr>`).join('')
//         }</tbody></table>`
//       : '<div class="dash-empty">No HQ summary rows.</div>';

//     $('waSummary').textContent = data.waSummary || '';
//     $('dashContent').classList.remove('hidden');
//   } catch (err) {
//     errEl.textContent = err.message;
//   }
// }

// function bindGate(gateKey) {
//   const gate = document.querySelector(`[data-gate="${gateKey}"]`);
//   const content = document.querySelector(`[data-content="${gateKey}"]`);
//   if (!gate || !content) return;

//   const desigSel = gate.querySelector('[data-role="designation"]');
//   const hqSel = gate.querySelector('[data-role="hq"]');
//   const codeInp = gate.querySelector('[data-role="code"]');
//   const statusEl = gate.querySelector('[data-role="status"]');
//   const unlockBtn = gate.querySelector('[data-role="unlock"]');

//   desigSel.addEventListener('change', () => {
//     populateHqSelects();
//     statusEl.textContent = desigSel.value ? 'Select HQ and enter code.' : 'Select Designation first.';
//   });

//   unlockBtn.addEventListener('click', async () => {
//     const designation = desigSel.value.trim();
//     const hq = hqSel.value.trim();
//     const code = codeInp.value.trim();
//     if (!designation || !hq || !code) {
//       statusEl.className = 'status error';
//       statusEl.textContent = 'Designation, HQ, and code are required.';
//       return;
//     }

//     unlockBtn.disabled = true;
//     statusEl.className = 'status muted';
//     statusEl.textContent = 'Verifying...';

//     try {
//       const res = await apiPost({ action: 'verifyAccess', scope: gateKey, designation, hq, code });
//       if (res.ok === false || res.authorized === false) {
//         throw new Error(res.message || 'Access denied.');
//       }

//       state.session[gateKey] = { designation, hq, code };
//       gate.classList.add('hidden');
//       content.classList.remove('hidden');

//       if (gateKey === 'dashboard') {
//         $('dashPin').value = code;
//         $('dashHq').value = hq;
//         if (!$('dashDate').value) $('dashDate').value = todayIST();
//         await loadDashboard();
//       }
//     } catch (err) {
//       statusEl.className = 'status error';
//       statusEl.textContent = err.message;
//     } finally {
//       unlockBtn.disabled = false;
//     }
//   });
// }

// document.addEventListener('DOMContentLoaded', () => {
//   if ($('dashDate') && !$('dashDate').value) $('dashDate').value = todayIST();

//   document.querySelectorAll('.tab').forEach(btn => {
//     btn.addEventListener('click', () => switchTab(btn.dataset.tab));
//   });

//   document.querySelectorAll('[data-back-to]').forEach(btn => {
//     btn.addEventListener('click', () => switchTab(btn.dataset.backTo));
//   });

//   $('productList').addEventListener('input', e => {
//     if (e.target.classList.contains('product-qty')) updateTotalQty();
//   });

//   $('photoInput').addEventListener('change', e => {
//     const file = e.target.files && e.target.files[0];
//     state.photoFile = file || null;
//     $('photoStatus').textContent = file ? `Selected: ${file.name}` : 'No photo captured yet.';
//     $('photoStatus').className = file ? 'status ok' : 'status muted';
//   });

//   $('orderForm').addEventListener('submit', async e => {
//     e.preventDefault();
//     const hq = $('hqSelect').value.trim();
//     const secretCode = $('secretCode').value.trim();
//     const wsfaCode = $('wsfaCode').value.trim();
//     const items = [];
//     document.querySelectorAll('.product-qty').forEach(inp => {
//       const qty = Math.max(0, parseInt(inp.value, 10) || 0);
//       if (qty > 0) items.push({ product: inp.dataset.product, qty });
//     });

//     if (!hq || !secretCode || !/^\d+$/.test(wsfaCode) || !items.length) {
//       showModal('Missing Details', 'Select HQ, enter secret code, numeric WSFA code, and at least 1 product qty.', 'error');
//       return;
//     }

//     $('submitBtn').disabled = true;
//     try {
//       const res = await apiPost({ action: 'submitOrder', hq, secretCode, wsfaCode, items });
//       if (res.ok === false) throw new Error(res.message || 'Order failed.');
//       showModal('Order Submitted', res.message || `Reference: ${res.pendingId || res.bookingId || 'OK'}`, 'success');
//       document.querySelectorAll('.product-qty').forEach(inp => { inp.value = '0'; });
//       updateTotalQty();
//     } catch (err) {
//       showModal('Submission Failed', err.message, 'error');
//     } finally {
//       $('submitBtn').disabled = false;
//     }
//   });

//   $('loadDashBtn').addEventListener('click', () => loadDashboard());
//   $('brandInactiveSelect').addEventListener('change', e => loadDashboard(e.target.value));
//   $('copyWaBtn').addEventListener('click', async () => {
//     const txt = $('waSummary').textContent || '';
//     if (!txt) return;
//     await navigator.clipboard?.writeText(txt);
//     showModal('Copied', 'WhatsApp summary copied to clipboard.', 'success');
//   });

//   $('modalCloseBtn').addEventListener('click', hideModal);
//   $('submitModal').addEventListener('click', e => {
//     if (e.target === $('submitModal')) hideModal();
//   });

//   bindGate('dashboard');
//   bindGate('manager');
//   loadMetadata();

//   if ('serviceWorker' in navigator) {
//     navigator.serviceWorker.register('./sw.js').catch(() => {});
//   }
// });
