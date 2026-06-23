/* ============================================================
   courses.js  —  InstructorHub Courses Page
   Full standalone JS: uses same Store, Toast, Modal as dashboard
   ============================================================ */

'use strict';

// ── STORE (same localStorage layer as dashboard.js) ─────────
const Store = (() => {
  const P = 'ih_';

  async function getAll(col) {
    try {
      if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) {
        return FirebaseService.db.getAll(col);
      }
    } catch (_) {}
    const raw = localStorage.getItem(P + col);
    return raw ? JSON.parse(raw) : [];
  }

  async function add(col, data) {
    try {
      if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) {
        return FirebaseService.db.add(col, data);
      }
    } catch (_) {}
    const items = await getAll(col);
    const entry = { ...data, id: P + Date.now() + '_' + Math.random().toString(36).slice(2, 6) };
    items.push(entry);
    localStorage.setItem(P + col, JSON.stringify(items));
    return entry.id;
  }

  async function update(col, id, data) {
    try {
      if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) {
        return FirebaseService.db.update(col, id, data);
      }
    } catch (_) {}
    const items = await getAll(col);
    const i = items.findIndex(x => x.id === id);
    if (i > -1) items[i] = { ...items[i], ...data };
    localStorage.setItem(P + col, JSON.stringify(items));
  }

  async function remove(col, id) {
    try {
      if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) {
        return FirebaseService.db.remove(col, id);
      }
    } catch (_) {}
    const items = await getAll(col);
    localStorage.setItem(P + col, JSON.stringify(items.filter(x => x.id !== id)));
  }

  async function getById(col, id) {
    const items = await getAll(col);
    return items.find(x => x.id === id) || null;
  }

  return { getAll, add, update, remove, getById };
})();

// ── SEED DEMO DATA (same as dashboard — safe to run twice) ──
async function seedIfEmpty() {
  const existing = await Store.getAll('courses');
  if (existing.length > 0) return;

  const bhId = await Store.add('companies', {
    name: 'Black House', contact: 'Ahmed Hassan',
    email: 'contact@blackhouse.com', paymentType: 'Student Based'
  });
  const amitId = await Store.add('companies', {
    name: 'AMIT', contact: 'Sara Mohamed',
    email: 'sara@amit.edu.eg', paymentType: 'Hourly'
  });

  await Store.add('courses', {
    name: 'Front_End_Black_House', companyId: bhId, companyName: 'Black House',
    startDate: '2026-04-28', endDate: '2026-07-28', status: 'active', mode: 'offline',
    paymentModel: 'studentBased', students: 6, earningsPerStudent: 350,
    expectedIncome: 2100, sessionCount: 24, completedSessions: 6, color: '#2563EB'
  });
  await Store.add('courses', {
    name: 'React Advanced', companyId: amitId, companyName: 'AMIT',
    startDate: '2026-05-01', endDate: '2026-08-01', status: 'active', mode: 'online',
    paymentModel: 'hourly', hourlyRate: 150, totalHours: 20,
    expectedIncome: 3000, sessionCount: 20, completedSessions: 12, color: '#7C3AED'
  });
  await Store.add('courses', {
    name: 'JavaScript Pro', companyId: amitId, companyName: 'AMIT',
    startDate: '2026-03-15', endDate: '2026-06-15', status: 'paused', mode: 'online',
    paymentModel: 'fixed', fixedAmount: 1500,
    expectedIncome: 1500, sessionCount: 20, completedSessions: 16, color: '#0D9488'
  });

  console.log('✅ Demo courses seeded');
}

// ── FORMATTERS ───────────────────────────────────────────────
function fmtCurrency(n) {
  if (n == null) return '—';
  return n.toLocaleString('en-EG') + ' EGP';
}
function fmtDate(str) {
  if (!str) return '—';
  try {
    return new Date(str + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return str; }
}

// ── TOAST ────────────────────────────────────────────────────
const Toast = {
  show(msg, type = 'info', duration = 3500) {
    let stack = document.getElementById('toastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toastStack';
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast t-${type}`;
    el.innerHTML = `<span class="toast-ico">${icons[type] || 'ℹ️'}</span>
                    <span class="toast-msg">${msg}</span>
                    <span class="toast-x" onclick="this.parentElement.remove()">✕</span>`;
    stack.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, duration);
  }
};

// ── MODAL ────────────────────────────────────────────────────
const Modal = {
  open(id) {
    const el = document.getElementById(id);
    if (el) { el.classList.add('open'); document.body.style.overflow = 'hidden'; }
  },
  close(id) {
    const el = document.getElementById(id);
    if (el) { el.classList.remove('open'); document.body.style.overflow = ''; }
  },
  closeAll() {
    document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open'));
    document.body.style.overflow = '';
  }
};

// ── STATE ─────────────────────────────────────────────────────
let allCourses   = [];
let allCompanies = [];
let filterText   = '';
let filterStatus = '';
let filterMode   = '';
let isListView   = false;

// ── RENDER KPIs ──────────────────────────────────────────────
async function renderKPIs() {
  const [courses, income] = await Promise.all([
    Store.getAll('courses'),
    Store.getAll('income')
  ]);

  const active    = courses.filter(c => c.status === 'active').length;
  const completed = courses.filter(c => c.status === 'completed').length;
  const total     = courses.length;
  const expected  = courses.reduce((a, c) => a + (c.expectedIncome || 0), 0);

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('kpi-active',    active);
  set('kpi-completed', completed);
  set('kpi-total',     total);
  set('kpi-income',    fmtCurrency(expected));
}

// ── BUILD COURSE CARD (grid mode) ─────────────────────────────
function buildCard(c, companies) {
  const pct  = c.sessionCount > 0 ? Math.round(((c.completedSessions || 0) / c.sessionCount) * 100) : 0;
  const color = c.color || '#2563EB';

  const badgeMap = { active: 'badge-active', paused: 'badge-paused', completed: 'badge-completed' };
  const badgeClass = badgeMap[c.status] || 'badge-completed';
  const statusLabel = c.status ? c.status.charAt(0).toUpperCase() + c.status.slice(1) : '—';

  const modeIcon = c.mode === 'online' ? '🌐' : '🏢';

  let payInfo = '';
  if (c.paymentModel === 'studentBased') payInfo = `${c.students || 0} students × ${fmtCurrency(c.earningsPerStudent)}`;
  else if (c.paymentModel === 'hourly')  payInfo = `${c.totalHours || 0}h × ${fmtCurrency(c.hourlyRate)}`;
  else if (c.paymentModel === 'fixed')   payInfo = 'Fixed rate';

  return `
    <div class="course-card" id="card-${c.id}">
      <div class="course-card-accent" style="background:linear-gradient(90deg,${color},${color}88)"></div>
      <div class="course-card-top">
        <div class="course-name">${c.name}</div>
        <span class="badge ${badgeClass}">${statusLabel}</span>
      </div>
      <div class="course-company">🏢 ${c.companyName || '—'}</div>

      <div class="course-prog-row">
        <span class="prog-label">Progress</span>
        <span class="prog-pct" style="color:${color}">${pct}%</span>
      </div>
      <div class="prog-bar">
        <div class="prog-fill" style="width:${pct}%;background:${color}"></div>
      </div>

      <div class="course-meta">
        <div class="meta-item">
          <div class="meta-label">Expected</div>
          <div class="meta-val income">${fmtCurrency(c.expectedIncome)}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Sessions</div>
          <div class="meta-val">${c.completedSessions || 0}/${c.sessionCount || 0}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Dates</div>
          <div class="meta-val" style="font-size:11px">${fmtDate(c.startDate)} → ${fmtDate(c.endDate)}</div>
        </div>
      </div>

      <div class="course-footer">
        <span class="course-mode-badge">${modeIcon} ${c.mode || '—'}</span>
        <div class="course-actions">
          <button class="action-btn" title="View" onclick="viewCourse('${c.id}')">👁</button>
          <button class="action-btn" title="Edit" onclick="editCourse('${c.id}')">✏️</button>
          <button class="action-btn del" title="Delete" onclick="deleteCourse('${c.id}')">🗑</button>
        </div>
      </div>
    </div>`;
}

// ── RENDER COURSES ────────────────────────────────────────────
async function renderCourses() {
  allCourses   = await Store.getAll('courses');
  allCompanies = await Store.getAll('companies');

  let filtered = allCourses;

  if (filterText) {
    const q = filterText.toLowerCase();
    filtered = filtered.filter(c =>
      c.name?.toLowerCase().includes(q) ||
      c.companyName?.toLowerCase().includes(q)
    );
  }
  if (filterStatus) filtered = filtered.filter(c => c.status === filterStatus);
  if (filterMode)   filtered = filtered.filter(c => c.mode === filterMode);

  const grid  = document.getElementById('coursesGrid');
  const empty = document.getElementById('emptyState');

  if (filtered.length === 0) {
    grid.innerHTML = '';
    grid.style.display = 'none';
    empty.style.display = 'flex';
    return;
  }

  grid.style.display = '';
  empty.style.display = 'none';
  grid.innerHTML = filtered.map(c => buildCard(c, allCompanies)).join('');
}

// ── VIEW COURSE ───────────────────────────────────────────────
async function viewCourse(id) {
  const c = await Store.getById('courses', id);
  if (!c) return;

  const pct   = c.sessionCount > 0 ? Math.round(((c.completedSessions || 0) / c.sessionCount) * 100) : 0;
  const color = c.color || '#2563EB';

  document.getElementById('viewCourseTitle').textContent = `📚 ${c.name}`;

  let payDetails = '';
  if (c.paymentModel === 'studentBased') payDetails = `${c.students || 0} students × ${fmtCurrency(c.earningsPerStudent)}`;
  else if (c.paymentModel === 'hourly')  payDetails = `${c.totalHours || 0}h × ${fmtCurrency(c.hourlyRate)}/hr`;
  else if (c.paymentModel === 'fixed')   payDetails = `Fixed: ${fmtCurrency(c.fixedAmount)}`;

  document.getElementById('viewCourseBody').innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">
      <div style="width:14px;height:14px;border-radius:50%;background:${color};flex-shrink:0"></div>
      <h3 style="font-size:18px;font-weight:800">${c.name}</h3>
      <span class="badge ${c.status === 'active' ? 'badge-active' : c.status === 'paused' ? 'badge-paused' : 'badge-completed'}">${c.status}</span>
    </div>

    <div style="margin-bottom:18px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:12px;color:var(--txt-3);font-weight:600">Progress — ${pct}%</span>
        <span style="font-size:12px;font-weight:700;color:${color}">${c.completedSessions||0}/${c.sessionCount||0} sessions</span>
      </div>
      <div class="prog-bar">
        <div class="prog-fill" style="width:${pct}%;background:${color}"></div>
      </div>
    </div>

    <div class="view-detail-grid">
      <div class="vd-item"><div class="vd-label">Company</div><div class="vd-val">🏢 ${c.companyName || '—'}</div></div>
      <div class="vd-item"><div class="vd-label">Mode</div><div class="vd-val">${c.mode === 'online' ? '🌐 Online' : '🏢 Offline'}</div></div>
      <div class="vd-item"><div class="vd-label">Start Date</div><div class="vd-val">${fmtDate(c.startDate)}</div></div>
      <div class="vd-item"><div class="vd-label">End Date</div><div class="vd-val">${fmtDate(c.endDate)}</div></div>
      <div class="vd-item"><div class="vd-label">Payment Model</div><div class="vd-val">${c.paymentModel || '—'}</div></div>
      <div class="vd-item"><div class="vd-label">Payment Details</div><div class="vd-val">${payDetails || '—'}</div></div>
      <div class="vd-item"><div class="vd-label">Expected Income</div><div class="vd-val" style="color:var(--success)">${fmtCurrency(c.expectedIncome)}</div></div>
      <div class="vd-item"><div class="vd-label">Status</div><div class="vd-val">${c.status}</div></div>
    </div>`;

  document.getElementById('editFromViewBtn').onclick = () => {
    Modal.close('viewCourseModal');
    editCourse(id);
  };

  Modal.open('viewCourseModal');
}

// ── OPEN ADD COURSE MODAL ─────────────────────────────────────
async function openAddCourseModal() {
  document.getElementById('courseModalTitle').textContent = '📚 New Course';
  document.getElementById('courseForm').reset();
  document.getElementById('course-id').value = '';
  document.getElementById('course-color').value = '#2563EB';

  await populateCompanySelect();
  togglePayFields();

  const btn = document.getElementById('saveCourseBtn');
  btn.textContent = 'Save Course';

  Modal.open('courseModal');
}

// ── EDIT COURSE ───────────────────────────────────────────────
async function editCourse(id) {
  const c = await Store.getById('courses', id);
  if (!c) return;

  document.getElementById('courseModalTitle').textContent = '✏️ Edit Course';
  await populateCompanySelect(c.companyId);

  const set = (field, val) => {
    const el = document.getElementById(`course-${field}`);
    if (el) el.value = val ?? '';
  };

  document.getElementById('course-id').value = c.id;
  set('name',      c.name);
  set('start',     c.startDate);
  set('end',       c.endDate);
  set('status',    c.status);
  set('mode',      c.mode);
  set('payModel',  c.paymentModel);
  set('color',     c.color || '#2563EB');
  set('students',  c.students);
  set('eps',       c.earningsPerStudent);
  set('rate',      c.hourlyRate);
  set('hours',     c.totalHours);
  set('fixed',     c.fixedAmount);
  set('sessions',  c.sessionCount);
  set('done',      c.completedSessions);

  togglePayFields();

  const btn = document.getElementById('saveCourseBtn');
  btn.textContent = 'Update Course';

  Modal.open('courseModal');
}

// ── SAVE COURSE ───────────────────────────────────────────────
async function saveCourse() {
  const form = document.getElementById('courseForm');

  const id         = document.getElementById('course-id').value;
  const name       = form.querySelector('[name=name]')?.value?.trim();
  const companyId  = form.querySelector('[name=companyId]')?.value;
  const startDate  = form.querySelector('[name=startDate]')?.value;
  const endDate    = form.querySelector('[name=endDate]')?.value;
  const status     = form.querySelector('[name=status]')?.value;
  const mode       = form.querySelector('[name=mode]')?.value;
  const paymentModel = form.querySelector('[name=paymentModel]')?.value;
  const color      = form.querySelector('[name=color]')?.value;
  const sessionCount       = parseInt(form.querySelector('[name=sessionCount]')?.value) || 0;
  const completedSessions  = parseInt(form.querySelector('[name=completedSessions]')?.value) || 0;

  if (!name) { Toast.show('Course name is required', 'warning'); return; }

  // Payment fields
  const students            = parseInt(form.querySelector('[name=students]')?.value) || 0;
  const earningsPerStudent  = parseFloat(form.querySelector('[name=earningsPerStudent]')?.value) || 0;
  const hourlyRate          = parseFloat(form.querySelector('[name=hourlyRate]')?.value) || 0;
  const totalHours          = parseFloat(form.querySelector('[name=totalHours]')?.value) || 0;
  const fixedAmount         = parseFloat(form.querySelector('[name=fixedAmount]')?.value) || 0;

  let expectedIncome = 0;
  if (paymentModel === 'studentBased') expectedIncome = students * earningsPerStudent;
  else if (paymentModel === 'hourly')  expectedIncome = hourlyRate * totalHours;
  else if (paymentModel === 'fixed')   expectedIncome = fixedAmount;

  // Company name lookup
  const company = allCompanies.find(co => co.id === companyId);
  const companyName = company?.name || '';

  const data = {
    name, companyId, companyName, startDate, endDate, status, mode,
    paymentModel, color, sessionCount, completedSessions, expectedIncome,
    students, earningsPerStudent, hourlyRate, totalHours, fixedAmount
  };

  const btn = document.getElementById('saveCourseBtn');
  btn.disabled = true;
  btn.textContent = 'Saving…';

  try {
    if (id) {
      await Store.update('courses', id, data);
      Toast.show('Course updated!', 'success');
    } else {
      await Store.add('courses', data);
      Toast.show('Course added!', 'success');
    }
    Modal.close('courseModal');
    await renderAll();
  } catch (e) {
    Toast.show('Error: ' + e.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = id ? 'Update Course' : 'Save Course';
  }
}

// ── DELETE COURSE ─────────────────────────────────────────────
async function deleteCourse(id) {
  const c = await Store.getById('courses', id);
  if (!c) return;

  if (!confirm(`Delete "${c.name}"? This cannot be undone.`)) return;

  await Store.remove('courses', id);
  Toast.show('Course deleted', 'info');
  await renderAll();
}

// ── POPULATE COMPANY SELECT ───────────────────────────────────
async function populateCompanySelect(selectedId = '') {
  allCompanies = await Store.getAll('companies');
  const sel = document.getElementById('course-company');
  if (!sel) return;
  sel.innerHTML = '<option value="">Select company…</option>' +
    allCompanies.map(c => `<option value="${c.id}" ${c.id === selectedId ? 'selected' : ''}>${c.name}</option>`).join('');
}

// ── TOGGLE PAY FIELDS ─────────────────────────────────────────
function togglePayFields() {
  const model = document.getElementById('course-payModel')?.value || 'studentBased';
  ['studentBased', 'hourly', 'fixed'].forEach(m => {
    const el = document.getElementById(`fields-${m}`);
    if (el) el.style.display = m === model ? '' : 'none';
  });
}

// ── SIDEBAR ───────────────────────────────────────────────────
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const menuBtn = document.getElementById('mobileMenuBtn');

  menuBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('show');
  });
  overlay?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
      sidebar.classList.remove('open');
      overlay.classList.remove('show');
    }
  });
}

// ── NOTIFICATIONS ─────────────────────────────────────────────
function initNotifications() {
  const btn   = document.getElementById('notifBtn');
  const panel = document.getElementById('notifPanel');
  if (!btn || !panel) return;
  btn.addEventListener('click', e => {
    e.stopPropagation();
    panel.classList.toggle('open');
    document.getElementById('userDrop')?.classList.remove('open');
  });
  document.addEventListener('click', e => {
    if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove('open');
  });
}

// ── USER DROPDOWN ─────────────────────────────────────────────
function initUserDropdown() {
  const trigger = document.getElementById('userTrigger');
  const drop    = document.getElementById('userDrop');
  if (!trigger || !drop) return;
  trigger.addEventListener('click', e => {
    e.stopPropagation();
    drop.classList.toggle('open');
    document.getElementById('notifPanel')?.classList.remove('open');
  });
  document.addEventListener('click', e => {
    if (!drop.contains(e.target) && e.target !== trigger) drop.classList.remove('open');
  });
}

// ── MODALS ────────────────────────────────────────────────────
function initModals() {
  document.querySelectorAll('.modal-bg').forEach(bg => {
    bg.addEventListener('click', e => { if (e.target === bg) Modal.closeAll(); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') Modal.closeAll(); });
}

// ── DATE ──────────────────────────────────────────────────────
function initDate() {
  const el = document.getElementById('topbarDate');
  if (el) el.textContent = new Date().toLocaleDateString('en-GB', { weekday:'short', day:'2-digit', month:'short', year:'numeric' });
}

// ── FILTERS ───────────────────────────────────────────────────
function initFilters() {
  // Topbar search (mirrors filter)
  document.getElementById('searchInput')?.addEventListener('input', e => {
    filterText = e.target.value;
    document.getElementById('filterSearch').value = filterText;
    renderCourses();
  });

  // Toolbar search
  document.getElementById('filterSearch')?.addEventListener('input', e => {
    filterText = e.target.value;
    renderCourses();
  });

  document.getElementById('filterStatus')?.addEventListener('change', e => {
    filterStatus = e.target.value;
    renderCourses();
  });

  document.getElementById('filterMode')?.addEventListener('change', e => {
    filterMode = e.target.value;
    renderCourses();
  });

  // View toggle
  document.getElementById('viewGrid')?.addEventListener('click', () => {
    isListView = false;
    document.getElementById('coursesGrid').classList.remove('list-view');
    document.getElementById('viewGrid').classList.add('active');
    document.getElementById('viewList').classList.remove('active');
  });

  document.getElementById('viewList')?.addEventListener('click', () => {
    isListView = true;
    document.getElementById('coursesGrid').classList.add('list-view');
    document.getElementById('viewList').classList.add('active');
    document.getElementById('viewGrid').classList.remove('active');
  });

  // Generate Sessions button
  document.getElementById('generateSessionsBtn')?.addEventListener('click', () => {
    Toast.show('Session generator coming soon!', 'info');
  });
}

// ── RENDER ALL ────────────────────────────────────────────────
async function renderAll() {
  await renderKPIs();
  await renderCourses();
}

// ── BOOT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initSidebar();
  initNotifications();
  initUserDropdown();
  initModals();
  initDate();
  initFilters();

  await seedIfEmpty();
  await renderAll();

  // Expose globals
  window.Toast             = Toast;
  window.Modal             = Modal;
  window.Store             = Store;
  window.openAddCourseModal = openAddCourseModal;
  window.viewCourse        = viewCourse;
  window.editCourse        = editCourse;
  window.deleteCourse      = deleteCourse;
  window.saveCourse        = saveCourse;
  window.togglePayFields   = togglePayFields;
});