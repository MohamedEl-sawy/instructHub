/* ============================================================
   sessions.js  —  InstructorHub Sessions Page
   Full CRUD, Smart Generator, Filters, Detail Panel
   ============================================================ */

'use strict';

/* ── STORE ──────────────────────────────────────────────── */
const Store = (() => {
  const P = 'ih_';
  async function getAll(col) {
    try { if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) return FirebaseService.db.getAll(col); } catch (_) {}
    const r = localStorage.getItem(P + col); return r ? JSON.parse(r) : [];
  }
  async function getById(col, id) { return (await getAll(col)).find(x => x.id === id) || null; }
  async function add(col, data) {
    try { if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) return FirebaseService.db.add(col, data); } catch (_) {}
    const items = await getAll(col);
    const e = { ...data, id: P + Date.now() + '_' + Math.random().toString(36).slice(2,6) };
    items.push(e); localStorage.setItem(P + col, JSON.stringify(items)); return e.id;
  }
  async function update(col, id, data) {
    try { if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) return FirebaseService.db.update(col, id, data); } catch (_) {}
    const items = await getAll(col);
    const i = items.findIndex(x => x.id === id);
    if (i > -1) items[i] = { ...items[i], ...data };
    localStorage.setItem(P + col, JSON.stringify(items));
  }
  async function remove(col, id) {
    try { if (typeof FirebaseService !== 'undefined' && FirebaseService.isReady) return FirebaseService.db.remove(col, id); } catch (_) {}
    const items = await getAll(col); localStorage.setItem(P + col, JSON.stringify(items.filter(x => x.id !== id)));
  }
  return { getAll, getById, add, update, remove };
})();

/* ── FORMATTERS ─────────────────────────────────────────── */
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function fmtDate(str) {
  if (!str) return '—';
  try { const d = new Date(str + 'T00:00:00'); return `${String(d.getDate()).padStart(2,'0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }
  catch { return str; }
}
function getDayName(str) {
  if (!str) return '';
  try { return DAYS[new Date(str + 'T00:00:00').getDay()]; } catch { return ''; }
}
function fmtDuration(min) { if (!min) return '—'; const h = Math.floor(min/60), m = min%60; return h ? `${h}h${m?` ${m}m`:''}` : `${m}m`; }
function todayStr() { return new Date().toISOString().split('T')[0]; }

/* ── TOAST ──────────────────────────────────────────────── */
const Toast = {
  show(msg, type = 'info', dur = 3500) {
    let s = document.getElementById('toastStack');
    if (!s) { s = document.createElement('div'); s.id = 'toastStack'; s.className = 'toast-stack'; document.body.appendChild(s); }
    const icons = { success:'✅', error:'❌', warning:'⚠️', info:'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast t-${type}`;
    el.innerHTML = `<span class="toast-ico">${icons[type]||'ℹ️'}</span><span class="toast-msg">${msg}</span><span class="toast-x" onclick="this.parentElement.remove()">✕</span>`;
    s.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, dur);
  }
};

/* ── MODAL ──────────────────────────────────────────────── */
const Modal = {
  open(id)   { const e=document.getElementById(id); if(e){e.classList.add('open'); document.body.style.overflow='hidden';} },
  close(id)  { const e=document.getElementById(id); if(e){e.classList.remove('open'); document.body.style.overflow='';} },
  closeAll() { document.querySelectorAll('.modal-bg.open').forEach(m=>m.classList.remove('open')); document.body.style.overflow=''; }
};

/* ── STATE ──────────────────────────────────────────────── */
let allSessions  = [];
let allCourses   = [];
let currentView  = 'table'; // 'table' | 'cards'
let editingId    = null;

/* ── LOAD DATA ──────────────────────────────────────────── */
async function loadData() {
  [allSessions, allCourses] = await Promise.all([Store.getAll('sessions'), Store.getAll('courses')]);
  allSessions.sort((a,b) => (a.date||'').localeCompare(b.date||'') || (a.number||0)-(b.number||0));
}

/* ── COURSE MAP ─────────────────────────────────────────── */
function courseMap() {
  const m = {};
  allCourses.forEach(c => { m[c.id] = c; });
  return m;
}

/* ── FILTER ─────────────────────────────────────────────── */
function getFiltered() {
  const search  = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const course  = document.getElementById('filterCourse')?.value  || '';
  const status  = document.getElementById('filterStatus')?.value  || '';
  const month   = document.getElementById('filterMonth')?.value   || '';

  return allSessions.filter(s => {
    if (course && s.courseId !== course) return false;
    if (status && s.status   !== status)  return false;
    if (month  && !(s.date||'').startsWith(month)) return false;
    if (search) {
      const cm = courseMap();
      const name = (cm[s.courseId]?.name || s.courseName || '').toLowerCase();
      const topic = (s.topic || '').toLowerCase();
      if (!name.includes(search) && !topic.includes(search) && !String(s.number).includes(search)) return false;
    }
    return true;
  });
}

/* ── RENDER STATS ────────────────────────────────────────── */
async function renderStats() {
  const today = todayStr();
  const upcoming  = allSessions.filter(s => s.status === 'upcoming').length;
  const delivered = allSessions.filter(s => s.status === 'delivered').length;
  const missed    = allSessions.filter(s => s.status === 'missed').length;
  const total     = allSessions.length;
  const set = (id,v) => { const el=document.getElementById(id); if(el) el.textContent=v; };
  set('stat-total',     total);
  set('stat-upcoming',  upcoming);
  set('stat-delivered', delivered);
  set('stat-missed',    missed);
}

/* ── RENDER TABLE ────────────────────────────────────────── */
function renderTable(sessions) {
  const tbody = document.getElementById('sessionsTableBody');
  if (!tbody) return;
  const cm = courseMap();

  if (sessions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:48px;color:var(--txt-3)">No sessions match your filters</td></tr>`;
    return;
  }

  tbody.innerHTML = sessions.map(s => {
    const course = cm[s.courseId] || {};
    const color  = course.color || s.courseColor || '#2563EB';
    const bs     = statusBadgeClass(s.status);
    return `
      <tr data-id="${s.id}">
        <td><span class="sess-num">${s.number||'—'}</span></td>
        <td>
          <div class="course-chip">
            <span class="course-dot" style="background:${color}"></span>
            <span style="font-weight:600">${course.name || s.courseName || '—'}</span>
          </div>
        </td>
        <td>${fmtDate(s.date)}</td>
        <td class="hide-sm">${getDayName(s.date) || s.day || '—'}</td>
        <td>${s.time || '—'}</td>
        <td class="hide-sm">${fmtDuration(s.duration)}</td>
        <td class="topic-cell hide-sm" title="${s.topic||''}">${s.topic || '<span style="color:var(--txt-3)">—</span>'}</td>
        <td><span class="badge ${bs}">${s.status||'upcoming'}</span></td>
        <td>
          <div class="row-actions">
            <button class="ra-btn" onclick="openDetailPanel('${s.id}')" title="View details">👁</button>
            <button class="ra-btn" onclick="openEditModal('${s.id}')" title="Edit">✏️</button>
            <button class="ra-btn del" onclick="deleteSession('${s.id}')" title="Delete">🗑️</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ── RENDER CARDS ────────────────────────────────────────── */
function renderCards(sessions) {
  const wrap = document.getElementById('sessionsCards');
  if (!wrap) return;
  const cm = courseMap();

  if (sessions.length === 0) {
    wrap.innerHTML = `<div class="empty-state"><div class="empty-ico">📅</div><div class="empty-title">No sessions found</div><div class="empty-desc">Try adjusting your filters or add a new session.</div></div>`;
    return;
  }

  wrap.innerHTML = sessions.map(s => {
    const course = cm[s.courseId] || {};
    const color  = course.color || s.courseColor || '#2563EB';
    const bs     = statusBadgeClass(s.status);
    return `
      <div class="session-card sc-${s.status||'upcoming'}">
        <div class="sc-num">#${s.number||'?'}</div>
        <div class="sc-course">
          <span class="course-dot" style="background:${color}"></span>
          ${course.name || s.courseName || '—'}
        </div>
        <div class="sc-date">${fmtDate(s.date)}</div>
        <div class="sc-time">${s.time||'—'}</div>
        <div class="sc-topic">${s.topic || '<span style="color:var(--txt-3)">No topic</span>'}</div>
        <div class="sc-dur">${fmtDuration(s.duration)}</div>
        <span class="badge ${bs}">${s.status||'upcoming'}</span>
        <div class="sc-actions">
          <button class="ra-btn" onclick="openDetailPanel('${s.id}')" title="View">👁</button>
          <button class="ra-btn" onclick="openEditModal('${s.id}')" title="Edit">✏️</button>
          <button class="ra-btn del" onclick="deleteSession('${s.id}')" title="Delete">🗑️</button>
        </div>
      </div>`;
  }).join('');
}

function statusBadgeClass(status) {
  return { upcoming:'b-upcoming', delivered:'b-delivered', missed:'b-missed', cancelled:'b-cancelled' }[status] || 'b-upcoming';
}

/* ── RENDER ──────────────────────────────────────────────── */
async function render() {
  await loadData();
  const filtered = getFiltered();
  renderStats();
  if (currentView === 'table') {
    document.getElementById('tableView').style.display = 'block';
    document.getElementById('cardsView').style.display = 'none';
    renderTable(filtered);
  } else {
    document.getElementById('tableView').style.display = 'none';
    document.getElementById('cardsView').style.display = 'block';
    renderCards(filtered);
  }
  updateCountLabel(filtered.length);
}

function updateCountLabel(count) {
  const el = document.getElementById('resultsCount');
  if (el) el.textContent = `${count} session${count !== 1 ? 's' : ''}`;
}

/* ── POPULATE COURSE DROPDOWNS ───────────────────────────── */
async function populateCourseDropdowns() {
  const courses = await Store.getAll('courses');
  ['filterCourse','addCourseSelect','editCourseSelect','genCourseSelect'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const first = el.options[0];
    el.innerHTML = '';
    if (first) el.appendChild(first);
    courses.forEach(c => {
      const o = document.createElement('option');
      o.value = c.id; o.textContent = c.name; el.appendChild(o);
    });
  });
}

/* ── ADD SESSION MODAL ───────────────────────────────────── */
function openAddModal() {
  editingId = null;
  const form = document.getElementById('sessionForm');
  if (form) form.reset();
  document.getElementById('modalTitle').textContent = '➕ Add Session';
  document.getElementById('saveBtn').textContent = 'Add Session';
  // Default time and duration
  const tEl = document.getElementById('addTimeInput');
  const dEl = document.getElementById('addDurationInput');
  if (tEl) tEl.value = '17:00';
  if (dEl) dEl.value = '120';
  Modal.open('sessionModal');
}

/* ── EDIT SESSION MODAL ─────────────────────────────────── */
async function openEditModal(id) {
  editingId = id;
  const s = await Store.getById('sessions', id);
  if (!s) return;

  document.getElementById('modalTitle').textContent = '✏️ Edit Session';
  document.getElementById('saveBtn').textContent = 'Save Changes';

  const set = (elId, val) => { const el = document.getElementById(elId); if (el) el.value = val || ''; };
  set('addCourseSelect',   s.courseId);
  set('addNumberInput',    s.number);
  set('addDateInput',      s.date);
  set('addTimeInput',      s.time || '17:00');
  set('addDurationInput',  s.duration || 120);
  set('addTopicInput',     s.topic);
  set('addStatusSelect',   s.status || 'upcoming');
  set('addNotesInput',     s.notes);

  Modal.open('sessionModal');
}

/* ── SAVE SESSION ────────────────────────────────────────── */
async function saveSession() {
  const courseId = document.getElementById('addCourseSelect')?.value;
  const number   = parseInt(document.getElementById('addNumberInput')?.value) || 0;
  const date     = document.getElementById('addDateInput')?.value;
  const time     = document.getElementById('addTimeInput')?.value;
  const duration = parseInt(document.getElementById('addDurationInput')?.value) || 120;
  const topic    = document.getElementById('addTopicInput')?.value?.trim();
  const status   = document.getElementById('addStatusSelect')?.value;
  const notes    = document.getElementById('addNotesInput')?.value?.trim();

  if (!courseId) { Toast.show('Please select a course', 'warning'); return; }
  if (!date)     { Toast.show('Date is required', 'warning'); return; }

  const course    = allCourses.find(c => c.id === courseId) || {};
  const btn       = document.getElementById('saveBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }

  try {
    const data = { courseId, courseName: course.name, courseColor: course.color, number, date, day: getDayName(date), time, duration, topic, status: status || 'upcoming', notes };
    if (editingId) {
      await Store.update('sessions', editingId, data);
      Toast.show('Session updated!', 'success');
    } else {
      await Store.add('sessions', data);
      Toast.show('Session added!', 'success');
    }
    Modal.close('sessionModal');
    await render();
  } catch (e) {
    Toast.show('Error: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = editingId ? 'Save Changes' : 'Add Session'; }
  }
}

/* ── DELETE SESSION ─────────────────────────────────────── */
async function deleteSession(id) {
  if (!confirm('Delete this session? This cannot be undone.')) return;
  await Store.remove('sessions', id);
  Toast.show('Session deleted', 'success');
  closeDetailPanel();
  await render();
}

/* ── DETAIL PANEL ────────────────────────────────────────── */
async function openDetailPanel(id) {
  const s = await Store.getById('sessions', id);
  if (!s) return;
  const course = allCourses.find(c => c.id === s.courseId) || {};
  const color  = course.color || s.courseColor || '#2563EB';
  const bs     = statusBadgeClass(s.status);

  const hd = document.getElementById('dpHeader');
  if (hd) hd.innerHTML = `<span style="color:${color};font-weight:700;font-size:1rem">Session #${s.number}</span> <span class="badge ${bs}">${s.status}</span>`;

  const body = document.getElementById('dpBody');
  if (body) {
    body.innerHTML = `
      <div class="dp-row"><span class="dp-label">Course</span><span class="dp-value" style="color:${color}">${course.name || s.courseName || '—'}</span></div>
      <div class="dp-row"><span class="dp-label">Date</span><span class="dp-value">${fmtDate(s.date)}</span></div>
      <div class="dp-row"><span class="dp-label">Day</span><span class="dp-value">${getDayName(s.date) || s.day || '—'}</span></div>
      <div class="dp-row"><span class="dp-label">Time</span><span class="dp-value">${s.time || '—'}</span></div>
      <div class="dp-row"><span class="dp-label">Duration</span><span class="dp-value">${fmtDuration(s.duration)}</span></div>
      <div class="dp-row"><span class="dp-label">Topic</span><span class="dp-value">${s.topic || '—'}</span></div>
      <div class="dp-row"><span class="dp-label">Status</span><span class="dp-value"><span class="badge ${bs}">${s.status}</span></span></div>
      ${s.notes ? `<div class="dp-row" style="flex-direction:column;gap:6px"><span class="dp-label">Notes</span><span style="font-size:13px;color:var(--txt-2)">${s.notes}</span></div>` : ''}
      <div style="margin-top:20px">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--txt-3);margin-bottom:10px">Change Status</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${['upcoming','delivered','missed','cancelled'].map(st => `
            <button onclick="quickStatus('${s.id}','${st}')" style="padding:6px 12px;border-radius:var(--r-full);font-size:11px;font-weight:700;cursor:pointer;border:1.5px solid ${s.status===st?'var(--primary)':'var(--border)'};background:${s.status===st?'var(--primary)':'var(--surface)'};color:${s.status===st?'#fff':'var(--txt-2)'}">
              ${st.charAt(0).toUpperCase()+st.slice(1)}
            </button>`).join('')}
        </div>
      </div>`;
  }

  const ft = document.getElementById('dpFooter');
  if (ft) {
    ft.innerHTML = `
      <button class="btn btn-secondary btn-sm" onclick="closeDetailPanel()">Close</button>
      <button class="btn btn-primary btn-sm" onclick="openEditModal('${s.id}');closeDetailPanel()">✏️ Edit</button>
      <button class="btn btn-danger btn-sm" onclick="deleteSession('${s.id}')">🗑️ Delete</button>`;
  }

  document.getElementById('detailPanel')?.classList.add('open');
}

function closeDetailPanel() { document.getElementById('detailPanel')?.classList.remove('open'); }

async function quickStatus(id, status) {
  await Store.update('sessions', id, { status });
  Toast.show(`Marked as ${status}`, 'success');
  await render();
  openDetailPanel(id);
}

/* ── SMART SESSION GENERATOR ─────────────────────────────── */
let generatorDays = [];

function toggleDay(el) {
  const day = parseInt(el.dataset.day);
  el.classList.toggle('on');
  if (generatorDays.includes(day)) {
    generatorDays = generatorDays.filter(d => d !== day);
  } else {
    generatorDays.push(day);
  }
  previewGenerator();
}

function buildGeneratorDates() {
  const startStr = document.getElementById('genStart')?.value;
  const endStr   = document.getElementById('genEnd')?.value;
  const count    = parseInt(document.getElementById('genCount')?.value) || 0;

  if (!startStr || !endStr || generatorDays.length === 0) return null;

  const start = new Date(startStr + 'T00:00:00');
  const end   = new Date(endStr   + 'T00:00:00');
  if (start > end) return null;

  const dates = [];
  let cur = new Date(start);
  while (cur <= end && dates.length < count) {
    if (generatorDays.includes(cur.getDay())) {
      dates.push(cur.toISOString().split('T')[0]);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function previewGenerator() {
  const preview = document.getElementById('genPreview');
  if (!preview) return;
  const dates = buildGeneratorDates();
  const time  = document.getElementById('genTime')?.value || '17:00';

  if (!dates || dates.length === 0) {
    preview.classList.remove('show');
    return;
  }

  preview.classList.add('show');
  document.getElementById('genPreviewTitle').textContent = `Preview: ${dates.length} sessions will be created`;
  document.getElementById('genPreviewList').innerHTML = dates.slice(0, 8).map((d, i) => `
    <div class="gen-preview-item">
      <span class="gpi-num">#${i+1}</span>
      <span style="font-weight:600">${fmtDate(d)}</span>
      <span style="color:var(--txt-3)">${DAYS[new Date(d+'T00:00:00').getDay()]}</span>
      <span style="color:var(--txt-3)">${time}</span>
    </div>`).join('')
    + (dates.length > 8 ? `<div style="padding:6px 10px;font-size:12px;color:var(--txt-3)">…and ${dates.length - 8} more</div>` : '');
}

async function runGenerator() {
  const courseId  = document.getElementById('genCourseSelect')?.value;
  const time      = document.getElementById('genTime')?.value || '17:00';
  const duration  = parseInt(document.getElementById('genDuration')?.value) || 120;
  const dates     = buildGeneratorDates();

  if (!courseId) { Toast.show('Select a course first', 'warning'); return; }
  if (!dates || dates.length === 0) { Toast.show('Set start/end date, count, and select at least one day', 'warning'); return; }

  const course    = allCourses.find(c => c.id === courseId) || {};
  const existing  = allSessions.filter(s => s.courseId === courseId);
  const existDates = new Set(existing.map(s => s.date + '_' + s.time));

  const btn = document.getElementById('genRunBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Generating…'; }

  let created = 0, skipped = 0;
  try {
    for (let i = 0; i < dates.length; i++) {
      const key = dates[i] + '_' + time;
      if (existDates.has(key)) { skipped++; continue; }
      await Store.add('sessions', {
        courseId, courseName: course.name, courseColor: course.color,
        number: existing.length + created + 1,
        date: dates[i], day: DAYS[new Date(dates[i]+'T00:00:00').getDay()],
        time, duration, topic: '', status: 'upcoming', notes: ''
      });
      created++;
    }
    document.getElementById('genPreview')?.classList.remove('show');
    Toast.show(`✅ Generated ${created} sessions${skipped ? ` (${skipped} conflicts skipped)` : ''}`, 'success');
    await render();
  } catch (e) {
    Toast.show('Error: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '⚡ Generate Sessions'; }
  }
}

/* ── VIEW SWITCH ─────────────────────────────────────────── */
function setView(v) {
  currentView = v;
  document.querySelectorAll('.view-tab').forEach(t => t.classList.toggle('active', t.dataset.view === v));
  render();
}

/* ── SIDEBAR / TOPBAR INIT ───────────────────────────────── */
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const menuBtn = document.getElementById('mobileMenuBtn');
  menuBtn?.addEventListener('click', () => { sidebar.classList.toggle('open'); overlay.classList.toggle('show'); });
  overlay?.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('show'); });
}
function initDropdowns() {
  const uTrigger = document.getElementById('userTrigger');
  const uDrop    = document.getElementById('userDrop');
  uTrigger?.addEventListener('click', e => { e.stopPropagation(); uDrop?.classList.toggle('open'); });
  document.addEventListener('click', () => uDrop?.classList.remove('open'));

  const nBtn   = document.getElementById('notifBtn');
  const nPanel = document.getElementById('notifPanel');
  nBtn?.addEventListener('click', e => { e.stopPropagation(); nPanel?.classList.toggle('open'); uDrop?.classList.remove('open'); });
  document.addEventListener('click', e => { if (!nPanel?.contains(e.target) && e.target !== nBtn) nPanel?.classList.remove('open'); });
}
function initModals() {
  document.querySelectorAll('.modal-bg').forEach(bg => {
    bg.addEventListener('click', e => { if (e.target === bg) Modal.closeAll(); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { Modal.closeAll(); closeDetailPanel(); } });
}
function initDate() {
  const el = document.getElementById('topbarDate');
  if (el) el.textContent = new Date().toLocaleDateString('en-GB', { weekday:'short', day:'2-digit', month:'short', year:'numeric' });
}

/* ── EXPOSE GLOBALS ─────────────────────────────────────── */
window.openAddModal      = openAddModal;
window.openEditModal     = openEditModal;
window.saveSession       = saveSession;
window.deleteSession     = deleteSession;
window.openDetailPanel   = openDetailPanel;
window.closeDetailPanel  = closeDetailPanel;
window.quickStatus       = quickStatus;
window.toggleDay         = toggleDay;
window.previewGenerator  = previewGenerator;
window.runGenerator      = runGenerator;
window.setView           = setView;
window.render            = render;
window.Modal             = Modal;
window.Toast             = Toast;

/* ── BOOT ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  initSidebar();
  initDropdowns();
  initModals();
  initDate();
  await populateCourseDropdowns();
  await render();
});