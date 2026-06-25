/* ============================================================
   calendar.js  —  InstructorHub Calendar Page
   Month / Week / Agenda views, WhatsApp Alerts, Detail Panel
   ============================================================ */

'use strict';

/* ── STORE (mirrors sessions.js) ────────────────────────── */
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
    const e = { ...data, id: P + Date.now() + '_' + Math.random().toString(36).slice(2, 6) };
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
const DAYS_SHORT  = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_FULL   = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June',
                     'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function fmtDate(str) {
  if (!str) return '—';
  try { const d = new Date(str + 'T00:00:00'); return `${String(d.getDate()).padStart(2,'0')} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`; }
  catch { return str; }
}
function todayStr() { return new Date().toISOString().split('T')[0]; }
function fmtDuration(min) { if (!min) return '—'; const h = Math.floor(min/60), m = min%60; return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`; }

/* ── COURSE COLOUR PALETTE ──────────────────────────────── */
const PALETTE = ['#2563EB','#7C3AED','#059669','#D97706','#DC2626','#0891B2','#0D9488','#9333EA','#EA580C'];

/* ── TOAST ──────────────────────────────────────────────── */
const Toast = {
  show(msg, type = 'info', dur = 3500) {
    const s = document.getElementById('toastStack');
    if (!s) return;
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast t-${type}`;
    el.innerHTML = `<span class="toast-ico">${icons[type] || 'ℹ️'}</span><span class="toast-msg">${msg}</span><span class="toast-x" onclick="this.parentElement.remove()">✕</span>`;
    s.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, dur);
  }
};

/* ── MODAL ──────────────────────────────────────────────── */
const Modal = {
  open(id)   { const e = document.getElementById(id); if (e) { e.classList.add('open'); document.body.style.overflow = 'hidden'; } },
  close(id)  { const e = document.getElementById(id); if (e) { e.classList.remove('open'); document.body.style.overflow = ''; } },
  closeAll() { document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); document.body.style.overflow = ''; }
};

/* ── STATE ──────────────────────────────────────────────── */
let allSessions = [];
let allCourses  = [];
let calView     = 'month';   // 'month' | 'week' | 'agenda'
let curDate     = new Date(); // reference date for navigation

/* ── LOAD DATA ──────────────────────────────────────────── */
async function loadData() {
  [allSessions, allCourses] = await Promise.all([
    Store.getAll('sessions'),
    Store.getAll('courses')
  ]);
  allSessions.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
}

/* ── COURSE HELPERS ─────────────────────────────────────── */
function courseMap() {
  const m = {};
  allCourses.forEach(c => { m[c.id] = c; });
  return m;
}
function courseColor(session) {
  const cm = courseMap();
  return (cm[session.courseId]?.color) || session.courseColor || '#2563EB';
}
function courseName(session) {
  const cm = courseMap();
  return cm[session.courseId]?.name || session.courseName || 'Unknown';
}

/* ── STATUS BADGE ────────────────────────────────────────── */
function statusBadgeClass(status) {
  return { upcoming: 'b-upcoming', delivered: 'b-delivered', missed: 'b-missed', cancelled: 'b-cancelled' }[status] || 'b-upcoming';
}

/* ── FILTER SESSIONS ─────────────────────────────────────── */
function getFilteredSessions() {
  const courseFilter = document.getElementById('calFilterCourse')?.value || '';
  return allSessions.filter(s => !courseFilter || s.courseId === courseFilter);
}

/* ── SESSIONS BY DATE MAP ────────────────────────────────── */
function buildDateMap(sessions) {
  const m = {};
  sessions.forEach(s => {
    if (!s.date) return;
    if (!m[s.date]) m[s.date] = [];
    m[s.date].push(s);
  });
  return m;
}

/* ─────────────────────────────────────────────────────────
   MONTH VIEW
   ───────────────────────────────────────────────────────── */
function renderMonthView() {
  const grid = document.getElementById('calGrid');
  if (!grid) return;

  const year  = curDate.getFullYear();
  const month = curDate.getMonth();

  // Update header
  document.getElementById('calMonthLabel').textContent = `${MONTHS_FULL[month]} ${year}`;
  document.getElementById('calMonthSub').textContent =
    `${new Date(year, month, 1).toLocaleDateString('en-GB', { weekday: 'long' })} → ${new Date(year, month + 1, 0).toLocaleDateString('en-GB', { weekday: 'long' })}`;

  const today    = todayStr();
  const sessions = getFilteredSessions();
  const dateMap  = buildDateMap(sessions);

  // First cell: day-of-week of 1st
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev  = new Date(year, month, 0).getDate();

  let cells = '';
  let totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;

  for (let i = 0; i < totalCells; i++) {
    let dateStr, isOther = false, dayNum;

    if (i < firstDay) {
      dayNum  = daysInPrev - firstDay + i + 1;
      const d = new Date(year, month - 1, dayNum);
      dateStr  = d.toISOString().split('T')[0];
      isOther  = true;
    } else if (i >= firstDay + daysInMonth) {
      dayNum  = i - firstDay - daysInMonth + 1;
      const d = new Date(year, month + 1, dayNum);
      dateStr  = d.toISOString().split('T')[0];
      isOther  = true;
    } else {
      dayNum  = i - firstDay + 1;
      dateStr  = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }

    const isToday   = dateStr === today;
    const daySess   = dateMap[dateStr] || [];
    const maxShow   = 3;
    const overflow  = daySess.length - maxShow;

    let cls = 'cal-cell';
    if (isOther)          cls += ' other-month';
    if (isToday)          cls += ' today';
    if (daySess.length)   cls += ' has-sessions';

    let eventsHtml = daySess.slice(0, maxShow).map(s => {
      const col = courseColor(s);
      const bg  = col + '22';
      return `<div class="cal-event" style="background:${bg};color:${col}" onclick="openDetailPanel('${s.id}');event.stopPropagation()">
        <span class="cal-event-dot" style="background:${col}"></span>
        ${courseName(s)} #${s.number || '?'}
      </div>`;
    }).join('');

    if (overflow > 0) {
      eventsHtml += `<div class="cal-more" onclick="showDayAgenda('${dateStr}');event.stopPropagation()">+${overflow} more</div>`;
    }

    cells += `
      <div class="${cls}" data-date="${dateStr}" data-count="${daySess.length}"
           onclick="${daySess.length ? `showDayAgenda('${dateStr}')` : ''}">
        <div class="cal-date">${dayNum}</div>
        <div class="cal-events">${eventsHtml}</div>
      </div>`;
  }

  grid.innerHTML = cells;
}

/* ─────────────────────────────────────────────────────────
   WEEK VIEW
   ───────────────────────────────────────────────────────── */
function renderWeekView() {
  const container = document.getElementById('weekGrid');
  if (!container) return;

  // Find Monday of curDate's week (or Sunday — using Sunday start)
  const d     = new Date(curDate);
  const day   = d.getDay();
  const diff  = d.getDate() - day;
  const weekStart = new Date(d.setDate(diff));

  const today    = todayStr();
  const sessions = getFilteredSessions();
  const dateMap  = buildDateMap(sessions);

  // Header label
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6);
  document.getElementById('calMonthLabel').textContent =
    `${MONTHS_SHORT[weekStart.getMonth()]} ${weekStart.getDate()} – ${MONTHS_SHORT[weekEnd.getMonth()]} ${weekEnd.getDate()}, ${weekEnd.getFullYear()}`;
  document.getElementById('calMonthSub').textContent = 'Week View';

  // Build 7 day columns
  const days = [];
  for (let i = 0; i < 7; i++) {
    const dd = new Date(weekStart);
    dd.setDate(weekStart.getDate() + i);
    days.push(dd);
  }

  // Hours: 7am – 10pm
  const HOUR_START = 7;
  const HOUR_END   = 22;
  const HOURS      = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => i + HOUR_START);

  // Header row
  let headerHtml = `<div class="week-header">
    <div class="week-header-time"></div>
    ${days.map(dd => {
      const ds  = dd.toISOString().split('T')[0];
      const cls = ds === today ? 'week-header-day today-col' : 'week-header-day';
      return `<div class="${cls}">
        <div class="whd-name">${DAYS_SHORT[dd.getDay()]}</div>
        <div class="whd-num">${dd.getDate()}</div>
      </div>`;
    }).join('')}
  </div>`;

  // Body
  let timeCols = HOURS.map(h => {
    const label = h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`;
    return `<div class="week-time-slot">${label}</div>`;
  }).join('');

  let dayCols = days.map(dd => {
    const ds   = dd.toISOString().split('T')[0];
    const cls  = ds === today ? 'week-day-col today-col' : 'week-day-col';
    const sess = dateMap[ds] || [];

    let slots = HOURS.map(h => {
      // Find sessions that start in this hour
      const inHour = sess.filter(s => {
        if (!s.time) return false;
        const sh = parseInt(s.time.split(':')[0]);
        return sh === h;
      });
      const eventsHtml = inHour.map(s => {
        const col = courseColor(s);
        const sm  = parseInt((s.time || '00:00').split(':')[1] || 0);
        const dur = s.duration || 60;
        const topPct  = (sm / 60) * 100;
        const heightPx = Math.max((dur / 60) * 56, 20);
        return `<div class="week-event" style="background:${col}22;color:${col};border-left:3px solid ${col};top:${topPct}%;height:${heightPx}px"
          onclick="openDetailPanel('${s.id}');event.stopPropagation()">
          ${courseName(s)} #${s.number || '?'}<br><span style="font-weight:400;opacity:.75">${s.time}</span>
        </div>`;
      }).join('');

      return `<div class="week-hour-slot">${eventsHtml}</div>`;
    }).join('');

    return `<div class="${cls}">${slots}</div>`;
  }).join('');

  container.innerHTML = `
    ${headerHtml}
    <div class="week-body">
      <div class="week-time-col">${timeCols}</div>
      ${dayCols}
    </div>`;
}

/* ─────────────────────────────────────────────────────────
   AGENDA VIEW  (next 60 days from curDate)
   ───────────────────────────────────────────────────────── */
function renderAgendaView() {
  const container = document.getElementById('agendaList');
  if (!container) return;

  const today    = todayStr();
  const sessions = getFilteredSessions();

  // Group by date
  const dateMap = buildDateMap(sessions);
  const dates   = Object.keys(dateMap).sort();

  document.getElementById('calMonthLabel').textContent = 'Agenda';
  document.getElementById('calMonthSub').textContent   = `${sessions.length} session${sessions.length !== 1 ? 's' : ''} total`;

  if (dates.length === 0) {
    container.innerHTML = `<div class="agenda-empty">📅 No sessions to display. Try adding sessions first.</div>`;
    return;
  }

  container.innerHTML = dates.map(dateStr => {
    const d    = new Date(dateStr + 'T00:00:00');
    const sess = dateMap[dateStr];
    const isToday = dateStr === today;

    const sessRows = sess.map(s => {
      const col = courseColor(s);
      const bs  = statusBadgeClass(s.status);
      return `
        <div class="agenda-session" onclick="openDetailPanel('${s.id}')">
          <span class="as-num">#${s.number || '?'}</span>
          <span class="as-time">${s.time || '—'}</span>
          <span class="as-dot" style="background:${col}"></span>
          <div class="as-info">
            <div class="as-course" style="color:${col}">${courseName(s)}</div>
            <div class="as-topic">${s.topic || 'No topic'}</div>
          </div>
          <span class="as-dur">${fmtDuration(s.duration)}</span>
          <span class="badge ${bs}">${s.status || 'upcoming'}</span>
        </div>`;
    }).join('');

    return `
      <div class="agenda-day">
        <div class="agenda-day-header">
          <span class="adh-date">${String(d.getDate()).padStart(2,'0')} ${MONTHS_SHORT[d.getMonth()]}</span>
          <span class="adh-day">${DAYS_FULL[d.getDay()]}</span>
          ${isToday ? '<span class="adh-today-badge">Today</span>' : ''}
        </div>
        <div class="agenda-sessions">${sessRows}</div>
      </div>`;
  }).join('');
}

/* ─────────────────────────────────────────────────────────
   UPCOMING STRIP
   ───────────────────────────────────────────────────────── */
function renderUpcomingStrip() {
  const list = document.getElementById('stripList');
  if (!list) return;

  const today    = todayStr();
  const upcoming = allSessions
    .filter(s => s.date >= today && s.status !== 'cancelled' && s.status !== 'missed')
    .slice(0, 10);

  if (upcoming.length === 0) {
    list.innerHTML = `<div style="color:var(--txt-3);font-size:13px;padding:8px">No upcoming sessions</div>`;
    return;
  }

  list.innerHTML = upcoming.map(s => {
    const col = courseColor(s);
    const d   = new Date(s.date + 'T00:00:00');
    return `
      <div class="strip-item" style="border-top-color:${col}" onclick="openDetailPanel('${s.id}')">
        <div class="si-course" style="color:${col}">${courseName(s)}</div>
        <div class="si-num">#${s.number || '?'}</div>
        <div class="si-date">${fmtDate(s.date)}</div>
        <div class="si-time">${s.time || '—'} · ${DAYS_SHORT[d.getDay()]}</div>
      </div>`;
  }).join('');
}

/* ─────────────────────────────────────────────────────────
   COURSE FILTER DROPDOWN
   ───────────────────────────────────────────────────────── */
async function populateCourseFilter() {
  const sel = document.getElementById('calFilterCourse');
  if (!sel) return;
  const first = sel.options[0];
  sel.innerHTML = '';
  if (first) sel.appendChild(first);
  allCourses.forEach(c => {
    const o = document.createElement('option');
    o.value = c.id; o.textContent = c.name; sel.appendChild(o);
  });
}

/* ─────────────────────────────────────────────────────────
   RENDER CALENDAR  (dispatches to view)
   ───────────────────────────────────────────────────────── */
async function renderCalendar() {
  await loadData();
  populateCourseFilter();

  // Show/hide view containers
  document.getElementById('monthView').style.display  = calView === 'month'  ? 'block' : 'none';
  document.getElementById('weekView').style.display   = calView === 'week'   ? 'block' : 'none';
  document.getElementById('agendaView').style.display = calView === 'agenda' ? 'block' : 'none';

  if      (calView === 'month')  renderMonthView();
  else if (calView === 'week')   renderWeekView();
  else if (calView === 'agenda') renderAgendaView();

  renderUpcomingStrip();
}

/* ─────────────────────────────────────────────────────────
   NAVIGATION
   ───────────────────────────────────────────────────────── */
function navigate(dir) {
  if (calView === 'month') {
    curDate = new Date(curDate.getFullYear(), curDate.getMonth() + dir, 1);
  } else if (calView === 'week') {
    curDate.setDate(curDate.getDate() + dir * 7);
  } else {
    curDate.setDate(curDate.getDate() + dir * 30);
  }
  renderCalendar();
}

function goToday() {
  curDate = new Date();
  renderCalendar();
}

/* ─────────────────────────────────────────────────────────
   VIEW SWITCH
   ───────────────────────────────────────────────────────── */
function setCalView(v) {
  calView = v;
  ['viewMonth', 'viewWeek', 'viewAgenda'].forEach(id => {
    document.getElementById(id)?.classList.remove('active');
  });
  const map = { month: 'viewMonth', week: 'viewWeek', agenda: 'viewAgenda' };
  document.getElementById(map[v])?.classList.add('active');
  renderCalendar();
}

/* ─────────────────────────────────────────────────────────
   DAY AGENDA (click on month cell → show detail panel list)
   ───────────────────────────────────────────────────────── */
function showDayAgenda(dateStr) {
  const daySessions = allSessions.filter(s => s.date === dateStr);
  if (daySessions.length === 0) return;
  if (daySessions.length === 1) { openDetailPanel(daySessions[0].id); return; }

  const d = new Date(dateStr + 'T00:00:00');
  const hd = document.getElementById('dpHeader');
  const body = document.getElementById('dpBody');
  const ft   = document.getElementById('dpFooter');

  if (hd) hd.innerHTML = `<span style="font-weight:700">${DAYS_FULL[d.getDay()]}, ${fmtDate(dateStr)}</span>`;

  if (body) {
    body.innerHTML = daySessions.map(s => {
      const col = courseColor(s);
      const bs  = statusBadgeClass(s.status);
      return `
        <div class="dp-row" style="cursor:pointer;flex-direction:column;gap:4px;align-items:flex-start"
             onclick="openDetailPanel('${s.id}')">
          <div style="display:flex;align-items:center;gap:8px;width:100%">
            <span style="width:10px;height:10px;border-radius:50%;background:${col};flex-shrink:0"></span>
            <span style="font-weight:700;color:${col}">${courseName(s)} #${s.number || '?'}</span>
            <span class="badge ${bs}" style="margin-left:auto">${s.status}</span>
          </div>
          <div style="padding-left:18px;font-size:12px;color:var(--txt-2)">${s.time || '—'} · ${fmtDuration(s.duration)} · ${s.topic || 'No topic'}</div>
        </div>`;
    }).join('');
  }
  if (ft) ft.innerHTML = `<button class="btn btn-secondary btn-sm" onclick="closeDetailPanel()">Close</button>`;
  document.getElementById('detailPanel')?.classList.add('open');
}

/* ─────────────────────────────────────────────────────────
   DETAIL PANEL
   ───────────────────────────────────────────────────────── */
async function openDetailPanel(id) {
  const s = await Store.getById('sessions', id);
  if (!s) return;

  const col = courseColor(s);
  const bs  = statusBadgeClass(s.status);

  const hd = document.getElementById('dpHeader');
  if (hd) hd.innerHTML = `<span style="color:${col};font-weight:700">Session #${s.number}</span> <span class="badge ${bs}">${s.status}</span>`;

  const body = document.getElementById('dpBody');
  if (body) {
    body.innerHTML = `
      <div class="dp-row"><span class="dp-label">Course</span><span class="dp-value" style="color:${col}">${courseName(s)}</span></div>
      <div class="dp-row"><span class="dp-label">Date</span><span class="dp-value">${fmtDate(s.date)}</span></div>
      <div class="dp-row"><span class="dp-label">Day</span><span class="dp-value">${s.date ? DAYS_FULL[new Date(s.date + 'T00:00:00').getDay()] : '—'}</span></div>
      <div class="dp-row"><span class="dp-label">Time</span><span class="dp-value">${s.time || '—'}</span></div>
      <div class="dp-row"><span class="dp-label">Duration</span><span class="dp-value">${fmtDuration(s.duration)}</span></div>
      <div class="dp-row"><span class="dp-label">Topic</span><span class="dp-value">${s.topic || '—'}</span></div>
      <div class="dp-row"><span class="dp-label">Status</span><span class="dp-value"><span class="badge ${bs}">${s.status}</span></span></div>
      ${s.notes ? `<div class="dp-row" style="flex-direction:column;gap:6px;align-items:flex-start"><span class="dp-label">Notes</span><span style="font-size:13px;color:var(--txt-2)">${s.notes}</span></div>` : ''}
      <div style="margin-top:20px">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--txt-3);margin-bottom:10px">Change Status</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${['upcoming','delivered','missed','cancelled'].map(st => `
            <button onclick="quickStatus('${s.id}','${st}')" style="padding:6px 12px;border-radius:var(--r-full);font-size:11px;font-weight:700;cursor:pointer;border:1.5px solid ${s.status===st?'var(--primary)':'var(--border)'};background:${s.status===st?'var(--primary)':'var(--surface)'};color:${s.status===st?'#fff':'var(--txt-2)'}">
              ${st.charAt(0).toUpperCase() + st.slice(1)}
            </button>`).join('')}
        </div>
      </div>`;
  }

  const ft = document.getElementById('dpFooter');
  if (ft) {
    ft.innerHTML = `
      <button class="btn btn-secondary btn-sm" onclick="closeDetailPanel()">Close</button>
      <button class="btn btn-wa btn-sm" onclick="sendWhatsAppForSession('${s.id}')">📲 WhatsApp</button>
      <button class="btn btn-primary btn-sm" onclick="window.location.href='sessions.html'">✏️ Edit in Sessions</button>`;
  }

  document.getElementById('detailPanel')?.classList.add('open');
}

function closeDetailPanel() {
  document.getElementById('detailPanel')?.classList.remove('open');
}

async function quickStatus(id, status) {
  await Store.update('sessions', id, { status });
  Toast.show(`Marked as ${status}`, 'success');
  await renderCalendar();
  openDetailPanel(id);
}

/* ─────────────────────────────────────────────────────────
   WHATSAPP ALERTS MODAL
   ───────────────────────────────────────────────────────── */

// Load saved WA settings from localStorage
function loadWaSettings() {
  try { return JSON.parse(localStorage.getItem('ih_wa_settings') || '{}'); } catch { return {}; }
}
function saveWaSettingsObj(obj) { localStorage.setItem('ih_wa_settings', JSON.stringify(obj)); }

function openWhatsAppModal() {
  const settings = loadWaSettings();

  // Restore phone
  const codeEl  = document.getElementById('waCountryCode');
  const phoneEl = document.getElementById('waPhone');
  const remEl   = document.getElementById('waReminderBefore');
  const langEl  = document.getElementById('waLang');

  if (codeEl  && settings.countryCode)    codeEl.value  = settings.countryCode;
  if (phoneEl && settings.phone)          phoneEl.value = settings.phone;
  if (remEl   && settings.reminderBefore) remEl.value   = settings.reminderBefore;
  if (langEl  && settings.lang)           langEl.value  = settings.lang;

  renderWaCourseList();
  renderWaAlerts();
  Modal.open('whatsappModal');
}

function saveWaSettings() {
  const settings = loadWaSettings();
  const codeEl  = document.getElementById('waCountryCode');
  const phoneEl = document.getElementById('waPhone');
  const remEl   = document.getElementById('waReminderBefore');
  const langEl  = document.getElementById('waLang');

  const phone = phoneEl?.value?.trim().replace(/^0/, '');
  if (!phone) { Toast.show('Enter your phone number', 'warning'); return; }

  settings.countryCode     = codeEl?.value  || '+20';
  settings.phone           = phone;
  settings.reminderBefore  = remEl?.value   || '60';
  settings.lang            = langEl?.value  || 'ar';

  saveWaSettingsObj(settings);
  Toast.show('WhatsApp settings saved ✅', 'success');
}

function renderWaCourseList() {
  const container = document.getElementById('waCourseList');
  if (!container) return;
  const settings = loadWaSettings();
  const courseSettings = settings.courses || {};

  container.innerHTML = allCourses.map((c, idx) => {
    const cs  = courseSettings[c.id] || {};
    const col = c.color || PALETTE[idx % PALETTE.length];
    return `
      <div class="wa-course-item">
        <div class="wci-header">
          <span class="wci-dot" style="background:${col}"></span>
          <span class="wci-name">${c.name}</span>
          <label class="wci-toggle">
            <input type="checkbox" id="waToggle_${c.id}" ${cs.enabled !== false ? 'checked' : ''}
              onchange="saveWaCourseToggle('${c.id}',this.checked)">
            <span class="wci-slider"></span>
          </label>
        </div>
        <div class="wci-fields">
          <input class="wci-link-input" id="waLink_${c.id}" type="url"
            placeholder="WhatsApp group link (optional)"
            value="${cs.groupLink || ''}"
            onchange="saveWaCourseLink('${c.id}',this.value)">
          <button class="wa-test-btn" onclick="testWaForCourse('${c.id}')">Test</button>
        </div>
      </div>`;
  }).join('') || '<div style="color:var(--txt-3);font-size:13px">No courses found. Add courses first.</div>';
}

function saveWaCourseToggle(courseId, enabled) {
  const settings = loadWaSettings();
  if (!settings.courses) settings.courses = {};
  if (!settings.courses[courseId]) settings.courses[courseId] = {};
  settings.courses[courseId].enabled = enabled;
  saveWaSettingsObj(settings);
}

function saveWaCourseLink(courseId, link) {
  const settings = loadWaSettings();
  if (!settings.courses) settings.courses = {};
  if (!settings.courses[courseId]) settings.courses[courseId] = {};
  settings.courses[courseId].groupLink = link;
  saveWaSettingsObj(settings);
}

function testWaForCourse(courseId) {
  const settings = loadWaSettings();
  const phone    = buildFullPhone(settings);
  const cs       = (settings.courses || {})[courseId] || {};
  const course   = allCourses.find(c => c.id === courseId);
  if (!course) return;

  const msg = buildWaMessage({ courseName: course.name, number: '?', date: todayStr(), time: '17:00', lang: settings.lang || 'ar' });
  openWa(phone, msg, cs.groupLink);
}

function renderWaAlerts() {
  const container = document.getElementById('waAlertsList');
  if (!container) return;
  const settings = loadWaSettings();
  const courseSettings = settings.courses || {};
  const today    = todayStr();
  const next7    = new Date(); next7.setDate(next7.getDate() + 7);
  const next7Str = next7.toISOString().split('T')[0];

  const upcoming = allSessions.filter(s =>
    s.date >= today &&
    s.date <= next7Str &&
    s.status !== 'cancelled' &&
    (courseSettings[s.courseId]?.enabled !== false)
  ).slice(0, 20);

  if (upcoming.length === 0) {
    container.innerHTML = `<div class="wa-no-alerts">✅ No upcoming sessions in the next 7 days</div>`;
    return;
  }

  container.innerHTML = upcoming.map(s => {
    const col = courseColor(s);
    return `
      <div class="wa-alert-item">
        <span style="width:8px;height:8px;border-radius:50%;background:${col};flex-shrink:0"></span>
        <div class="wai-info">
          <div class="wai-course" style="color:${col}">${courseName(s)} #${s.number || '?'}</div>
          <div class="wai-date">${fmtDate(s.date)}</div>
          <div class="wai-time">${s.time || '—'} · ${fmtDuration(s.duration)}</div>
        </div>
        <button class="wa-send-btn" onclick="sendWhatsAppForSession('${s.id}')">📲 Send</button>
      </div>`;
  }).join('');
}

/* ── Build full phone number ────────────────────────────── */
function buildFullPhone(settings) {
  if (!settings.phone) return '';
  return (settings.countryCode || '+20') + settings.phone.replace(/^0/, '');
}

/* ── Build WhatsApp message ─────────────────────────────── */
function buildWaMessage({ courseName, number, date, time, lang }) {
  const d   = date ? new Date(date + 'T00:00:00') : new Date();
  const day = DAYS_FULL[d.getDay()];
  const fDate = fmtDate(date);

  if (lang === 'ar') {
    return `📚 تذكير بالجلسة\n\n📘 الكورس: ${courseName}\n🔢 الجلسة: #${number || '?'}\n📅 التاريخ: ${fDate}\n🗓️ اليوم: ${day}\n⏰ الوقت: ${time || '—'}\n\nالسلامة عليكم 🎓`;
  }
  return `📚 Session Reminder\n\n📘 Course: ${courseName}\n🔢 Session: #${number || '?'}\n📅 Date: ${fDate}\n🗓️ Day: ${day}\n⏰ Time: ${time || '—'}\n\nSee you there! 🎓`;
}

/* ── Open WhatsApp URL ──────────────────────────────────── */
function openWa(phone, msg, groupLink) {
  const encoded = encodeURIComponent(msg);
  if (groupLink && groupLink.startsWith('https://')) {
    // Group link — just open it
    window.open(groupLink, '_blank');
    return;
  }
  if (phone) {
    window.open(`https://wa.me/${phone.replace(/\D/g, '')}?text=${encoded}`, '_blank');
  } else {
    // No phone: open general wa.me with message only
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  }
}

async function sendWhatsAppForSession(id) {
  const s = await Store.getById('sessions', id);
  if (!s) return;
  const settings = loadWaSettings();
  const phone    = buildFullPhone(settings);
  const cs       = (settings.courses || {})[s.courseId] || {};
  const msg      = buildWaMessage({
    courseName: courseName(s),
    number: s.number,
    date: s.date,
    time: s.time,
    lang: settings.lang || 'ar'
  });
  openWa(phone, msg, cs.groupLink);
}

function sendAllUpcoming() {
  const settings = loadWaSettings();
  const phone    = buildFullPhone(settings);
  const today    = todayStr();
  const next7    = new Date(); next7.setDate(next7.getDate() + 7);
  const next7Str = next7.toISOString().split('T')[0];
  const courseSettings = settings.courses || {};

  const sessions = allSessions.filter(s =>
    s.date >= today && s.date <= next7Str &&
    s.status !== 'cancelled' &&
    courseSettings[s.courseId]?.enabled !== false
  );

  if (sessions.length === 0) { Toast.show('No upcoming sessions to send', 'info'); return; }

  // Open one by one (browsers may block multiple popups — warn user)
  if (sessions.length > 3) {
    Toast.show(`Opening ${sessions.length} WhatsApp messages — allow popups if blocked`, 'warning', 5000);
  }

  sessions.forEach((s, i) => {
    setTimeout(() => sendWhatsAppForSession(s.id), i * 800);
  });
}

/* ─────────────────────────────────────────────────────────
   SIDEBAR / TOPBAR INIT
   ───────────────────────────────────────────────────────── */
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
}

function initDropdowns() {
  const uTrigger = document.getElementById('userTrigger');
  const uDrop    = document.getElementById('userDrop');
  uTrigger?.addEventListener('click', e => { e.stopPropagation(); uDrop?.classList.toggle('open'); });
  document.addEventListener('click', () => uDrop?.classList.remove('open'));

  const nBtn   = document.getElementById('notifBtn');
  const nPanel = document.getElementById('notifPanel');
  nBtn?.addEventListener('click', e => {
    e.stopPropagation();
    nPanel?.classList.toggle('open');
    uDrop?.classList.remove('open');
  });
  document.addEventListener('click', e => {
    if (!nPanel?.contains(e.target) && e.target !== nBtn) nPanel?.classList.remove('open');
  });
}

function initModals() {
  document.querySelectorAll('.modal-bg').forEach(bg => {
    bg.addEventListener('click', e => { if (e.target === bg) Modal.closeAll(); });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { Modal.closeAll(); closeDetailPanel(); }
  });
}

function initDate() {
  const el = document.getElementById('topbarDate');
  if (el) el.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

/* ── EXPOSE GLOBALS ─────────────────────────────────────── */
window.navigate              = navigate;
window.goToday               = goToday;
window.setCalView            = setCalView;
window.renderCalendar        = renderCalendar;
window.openDetailPanel       = openDetailPanel;
window.closeDetailPanel      = closeDetailPanel;
window.quickStatus           = quickStatus;
window.showDayAgenda         = showDayAgenda;
window.openWhatsAppModal     = openWhatsAppModal;
window.saveWaSettings        = saveWaSettings;
window.saveWaCourseToggle    = saveWaCourseToggle;
window.saveWaCourseLink      = saveWaCourseLink;
window.testWaForCourse       = testWaForCourse;
window.sendWhatsAppForSession = sendWhatsAppForSession;
window.sendAllUpcoming       = sendAllUpcoming;
window.Modal                 = Modal;
window.Toast                 = Toast;

/* ── BOOT ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  initSidebar();
  initDropdowns();
  initModals();
  initDate();
  await renderCalendar();
});