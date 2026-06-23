/* ============================================================
   dashboard.js  —  InstructorHub Dashboard
   Full standalone JS: data layer, UI, charts, interactions
   ============================================================ */

'use strict';

// ── STORE (localStorage with optional Firebase passthrough) ─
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

// ── SEED DEMO DATA ──────────────────────────────────────────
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

  const c1 = await Store.add('courses', {
    name: 'Front_End_Black_House', companyId: bhId, companyName: 'Black House',
    startDate: '2026-04-28', endDate: '2026-07-28', status: 'active', mode: 'offline',
    paymentModel: 'studentBased', students: 6, earningsPerStudent: 350,
    expectedIncome: 2100, sessionCount: 24, completedSessions: 6, color: '#2563EB'
  });
  const c2 = await Store.add('courses', {
    name: 'React Advanced', companyId: amitId, companyName: 'AMIT',
    startDate: '2026-05-01', endDate: '2026-08-01', status: 'active', mode: 'online',
    paymentModel: 'hourly', hourlyRate: 150, totalHours: 20,
    expectedIncome: 3000, sessionCount: 20, completedSessions: 12, color: '#7C3AED'
  });
  const c3 = await Store.add('courses', {
    name: 'JavaScript Pro', companyId: amitId, companyName: 'AMIT',
    startDate: '2026-03-15', endDate: '2026-06-15', status: 'paused', mode: 'online',
    paymentModel: 'fixed', fixedAmount: 1500,
    expectedIncome: 1500, sessionCount: 20, completedSessions: 16, color: '#0D9488'
  });

  // Sessions
  const topics = [
    'HTML Fundamentals', 'CSS Basics & Box Model', 'Flexbox Layout',
    'CSS Grid', 'Responsive Design', 'JavaScript Fundamentals',
    'DOM Manipulation', 'Events & Listeners', 'ES6+ Features',
    'Arrays & Objects', 'Functions & Scope', 'Async & Promises',
    'Fetch API', 'React Intro', 'React Components',
    'Props & State', 'React Hooks', 'useEffect',
    'React Router', 'Redux Basics', 'API Integration',
    'CSS Frameworks', 'Project Work', 'Final Presentation'
  ];
  let d = new Date('2026-04-28'), cnt = 0;
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  while (cnt < 24) {
    const dow = d.getDay();
    if (dow === 2 || dow === 4) {
      await Store.add('sessions', {
        courseId: c1, courseColor: '#2563EB', courseName: 'Front_End_Black_House',
        number: cnt + 1, date: d.toISOString().split('T')[0],
        day: days[dow], time: '17:00', duration: 120,
        topic: topics[cnt] || `Session ${cnt + 1}`,
        status: cnt < 6 ? 'delivered' : cnt < 8 ? 'missed' : 'upcoming',
        notes: ''
      });
      cnt++;
    }
    d.setDate(d.getDate() + 1);
  }

  // Income
  await Store.add('income', { source: 'Black House', companyId: bhId, courseId: c1, category: 'courseIncome', amount: 700,  date: '2026-05-01', status: 'received', notes: 'First instalment' });
  await Store.add('income', { source: 'Black House', companyId: bhId, courseId: c1, category: 'courseIncome', amount: 700,  date: '2026-06-01', status: 'received', notes: 'Second instalment' });
  await Store.add('income', { source: 'Freelance',   companyId: '',   courseId: '',  category: 'freelance',   amount: 1500, date: '2026-06-05', status: 'received', notes: '' });
  await Store.add('income', { source: 'Black House', companyId: bhId, courseId: c1, category: 'courseIncome', amount: 700,  date: '2026-07-01', status: 'pending',  notes: 'Final instalment' });

  // Tasks
  await Store.add('tasks', { title: 'Prepare React slides',        courseId: c1, priority: 'high',   dueDate: '2026-06-20', status: 'pending' });
  await Store.add('tasks', { title: 'Update student gradebook',    courseId: c1, priority: 'medium', dueDate: '2026-06-15', status: 'pending' });
  await Store.add('tasks', { title: 'Send invoice to Black House', courseId: c1, priority: 'high',   dueDate: '2026-07-01', status: 'pending' });
  await Store.add('tasks', { title: 'Book venue for offline session', courseId: c1, priority: 'low', dueDate: '2026-06-25', status: 'done' });

  console.log('✅ Demo data seeded');
}

// ── FORMATTERS ───────────────────────────────────────────────
function fmtDate(str) {
  if (!str) return '—';
  try {
    return new Date(str + 'T00:00:00').toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
  } catch { return str; }
}

function fmtCurrency(n) {
  if (n == null) return '—';
  return n.toLocaleString('en-EG') + ' EGP';
}

function today() { return new Date().toISOString().split('T')[0]; }

function dayLabel(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  const t = today();
  if (dateStr === t) return 'Today';
  const diff = Math.round((d - new Date(t + 'T00:00:00')) / 86400000);
  if (diff === 1) return 'Tomorrow';
  if (diff < 7)  return d.toLocaleDateString('en-US', { weekday: 'short' });
  return fmtDate(dateStr);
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
    document.querySelectorAll('.modal-bg.open').forEach(m => { m.classList.remove('open'); });
    document.body.style.overflow = '';
  }
};

// ── CHART INSTANCES ──────────────────────────────────────────
let incomeChart = null;
let sessionsChart = null;

// ── RENDER KPIs ──────────────────────────────────────────────
async function renderKPIs() {
  const [courses, sessions, tasks, income] = await Promise.all([
    Store.getAll('courses'), Store.getAll('sessions'),
    Store.getAll('tasks'),   Store.getAll('income')
  ]);

  const now = new Date();
  const tm = now.getMonth(), ty = now.getFullYear();
  const todayStr = today();

  const activeCourses  = courses.filter(c => c.status === 'active').length;
  const upcomingSess   = sessions.filter(s => s.status === 'upcoming' && s.date >= todayStr).length;
  const sessMonth      = sessions.filter(s => {
    const d = new Date(s.date);
    return d.getMonth() === tm && d.getFullYear() === ty;
  }).length;
  const hoursMonth     = sessions
    .filter(s => s.status === 'delivered' && new Date(s.date).getMonth() === tm)
    .reduce((a, s) => a + (s.duration || 0) / 60, 0);
  const incMonth       = income
    .filter(i => i.status === 'received' && new Date(i.date).getMonth() === tm && new Date(i.date).getFullYear() === ty)
    .reduce((a, i) => a + (i.amount || 0), 0);
  const totalIncome    = income.filter(i => i.status === 'received').reduce((a, i) => a + (i.amount || 0), 0);
  const pendingTasks   = tasks.filter(t => t.status !== 'done').length;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('kpi-courses',    activeCourses);
  set('kpi-upcoming',   upcomingSess);
  set('kpi-sess-month', sessMonth);
  set('kpi-hours',      hoursMonth.toFixed(1) + 'h');
  set('kpi-inc-month',  fmtCurrency(incMonth));
  set('kpi-total-inc',  fmtCurrency(totalIncome));

  const taskEl = document.getElementById('kpi-tasks');
  if (taskEl) {
    taskEl.textContent = pendingTasks;
    taskEl.closest('.kpi')?.classList.toggle('kpi-red', pendingTasks > 0);
  }
}

// ── RENDER INCOME CHART ──────────────────────────────────────
async function renderIncomeChart() {
  const income = await Store.getAll('income');
  const canvas = document.getElementById('incomeChart');
  if (!canvas || typeof Chart === 'undefined') return;

  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ label: d.toLocaleString('default', { month: 'short' }), m: d.getMonth(), y: d.getFullYear() });
  }

  const received = months.map(m =>
    income.filter(i => i.status === 'received' && i.date &&
      new Date(i.date).getMonth() === m.m && new Date(i.date).getFullYear() === m.y)
    .reduce((a, i) => a + (i.amount || 0), 0)
  );
  const pending = months.map(m =>
    income.filter(i => i.status === 'pending' && i.date &&
      new Date(i.date).getMonth() === m.m && new Date(i.date).getFullYear() === m.y)
    .reduce((a, i) => a + (i.amount || 0), 0)
  );

  if (incomeChart) incomeChart.destroy();
  incomeChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: months.map(m => m.label),
      datasets: [
        {
          label: 'Received',
          data: received,
          backgroundColor: 'rgba(37,99,235,0.15)',
          borderColor: '#2563EB',
          borderWidth: 2,
          borderRadius: 7,
          borderSkipped: false
        },
        {
          label: 'Pending',
          data: pending,
          backgroundColor: 'rgba(217,119,6,0.12)',
          borderColor: '#D97706',
          borderWidth: 2,
          borderRadius: 7,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ' ' + fmtCurrency(ctx.raw) } } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#F1F5F9' }, ticks: { callback: v => v.toLocaleString() } },
        x: { grid: { display: false } }
      }
    }
  });
}

// ── RENDER SESSIONS PIE ──────────────────────────────────────
async function renderSessionsChart() {
  const sessions = await Store.getAll('sessions');
  const canvas = document.getElementById('sessionsChart');
  if (!canvas || typeof Chart === 'undefined') return;

  const delivered  = sessions.filter(s => s.status === 'delivered').length;
  const upcoming   = sessions.filter(s => s.status === 'upcoming').length;
  const missed     = sessions.filter(s => s.status === 'missed').length;
  const cancelled  = sessions.filter(s => s.status === 'cancelled').length;

  if (sessionsChart) sessionsChart.destroy();
  sessionsChart = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Delivered', 'Upcoming', 'Missed', 'Cancelled'],
      datasets: [{
        data: [delivered, upcoming, missed, cancelled],
        backgroundColor: ['#059669', '#2563EB', '#DC2626', '#94A3B8'],
        borderWidth: 0,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, padding: 12, font: { size: 11 } } }
      }
    }
  });
}

// ── RENDER UPCOMING SESSIONS ─────────────────────────────────
async function renderUpcomingSessions() {
  const sessions = await Store.getAll('sessions');
  const courses  = await Store.getAll('courses');
  const list     = document.getElementById('upcomingList');
  if (!list) return;

  const todayStr = today();
  const upcoming = sessions
    .filter(s => s.status === 'upcoming' && s.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time?.localeCompare(b.time))
    .slice(0, 5);

  const cmap = {};
  courses.forEach(c => { cmap[c.id] = c; });

  if (upcoming.length === 0) {
    list.innerHTML = `<div style="padding:20px;text-align:center;color:var(--txt-3);font-size:13px">No upcoming sessions scheduled</div>`;
    return;
  }

  list.innerHTML = upcoming.map(s => {
    const course = cmap[s.courseId] || {};
    const color  = course.color || s.courseColor || '#2563EB';
    const dl     = dayLabel(s.date);
    const badgeClass = dl === 'Today' ? 'badge-today' : dl === 'Tomorrow' ? 'badge-soon' : 'badge-later';
    return `
      <div class="session-item">
        <div class="session-time">
          <div class="time-val">${s.time || '—'}</div>
          <div class="time-day">${dl}</div>
        </div>
        <span class="session-dot" style="background:${color}"></span>
        <div class="session-info">
          <span class="session-course">${course.name || s.courseName || '—'}</span>
          <span class="session-meta">Session #${s.number || '?'} · ${s.topic || 'No topic yet'}</span>
        </div>
        <span class="badge ${badgeClass}">${dl}</span>
      </div>`;
  }).join('');
}

// ── RENDER COURSE PROGRESS ───────────────────────────────────
async function renderCourseProgress() {
  const courses = await Store.getAll('courses');
  const list    = document.getElementById('progressList');
  if (!list) return;

  const active = courses.filter(c => c.status === 'active').slice(0, 4);

  if (active.length === 0) {
    list.innerHTML = `<p style="color:var(--txt-3);font-size:13px;padding:8px 0">No active courses</p>`;
    return;
  }

  list.innerHTML = active.map(c => {
    const pct  = c.sessionCount > 0 ? Math.round(((c.completedSessions || 0) / c.sessionCount) * 100) : 0;
    const color = c.color || '#2563EB';
    return `
      <div class="prog-item">
        <div class="prog-row">
          <span class="prog-name">${c.name}</span>
          <span class="prog-pct" style="color:${color}">${pct}%</span>
        </div>
        <div class="prog-bar">
          <div class="prog-fill" style="width:${pct}%;background:${color}"></div>
        </div>
        <div class="prog-sub">${c.completedSessions || 0} / ${c.sessionCount || 0} sessions · ${c.companyName || '—'}</div>
      </div>`;
  }).join('');
}

// ── RENDER TASKS ─────────────────────────────────────────────
async function renderTasks() {
  const tasks   = await Store.getAll('tasks');
  const courses = await Store.getAll('courses');
  const list    = document.getElementById('taskList');
  if (!list) return;

  const cmap = {};
  courses.forEach(c => { cmap[c.id] = c.name; });

  const todayStr = today();
  const sorted   = [...tasks].sort((a, b) => {
    if (a.status === 'done' && b.status !== 'done') return 1;
    if (a.status !== 'done' && b.status === 'done') return -1;
    return (a.dueDate || '').localeCompare(b.dueDate || '');
  }).slice(0, 6);

  if (sorted.length === 0) {
    list.innerHTML = `<p style="color:var(--txt-3);font-size:13px;padding:8px 12px">All done! 🎉</p>`;
    return;
  }

  list.innerHTML = sorted.map(t => {
    const done     = t.status === 'done';
    const overdue  = !done && t.dueDate && t.dueDate < todayStr;
    const priClass = t.priority === 'high' ? 'pri-high' : t.priority === 'low' ? 'pri-low' : 'pri-medium';
    return `
      <div class="task-row ${done ? 'done' : ''}">
        <div class="task-check ${done ? 'done' : ''}" data-id="${t.id}" data-status="${t.status}" onclick="toggleTask(this)">
          ${done ? '✓' : ''}
        </div>
        <span class="task-name" style="${overdue ? 'color:var(--danger)' : ''}">${t.title}${overdue ? ' ⚠️' : ''}</span>
        <span class="priority ${priClass}">${t.priority || 'med'}</span>
      </div>`;
  }).join('');
}

// ── TOGGLE TASK ───────────────────────────────────────────────
async function toggleTask(el) {
  const id      = el.dataset.id;
  const current = el.dataset.status;
  const next    = current === 'done' ? 'pending' : 'done';
  await Store.update('tasks', id, { status: next });
  Toast.show(next === 'done' ? 'Task marked complete ✓' : 'Task reopened', 'success');
  renderTasks();
  renderKPIs();
}

// ── RENDER ACTIVITY ───────────────────────────────────────────
async function renderActivity() {
  const sessions = await Store.getAll('sessions');
  const income   = await Store.getAll('income');
  const list     = document.getElementById('activityList');
  if (!list) return;

  const events = [];

  sessions
    .filter(s => s.status === 'delivered')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
    .forEach(s => events.push({
      icon: '✅', bg: '#ECFDF5',
      text: `Session #${s.number} delivered — ${s.topic || s.courseName || '—'}`,
      time: fmtDate(s.date)
    }));

  income
    .filter(i => i.status === 'received')
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 2)
    .forEach(i => events.push({
      icon: '💰', bg: '#EFF6FF',
      text: `Income logged — ${i.source}: ${fmtCurrency(i.amount)}`,
      time: fmtDate(i.date)
    }));

  events.sort(() => Math.random() - 0.5); // shuffle slightly for variety
  events.splice(5);

  if (events.length === 0) {
    list.innerHTML = `<p style="color:var(--txt-3);font-size:13px;padding:8px 0">No recent activity</p>`;
    return;
  }

  list.innerHTML = events.map(e => `
    <div class="activity-item">
      <div class="act-icon" style="background:${e.bg}">${e.icon}</div>
      <div class="act-body">
        <div class="act-text">${e.text}</div>
        <div class="act-time">${e.time}</div>
      </div>
    </div>`).join('');
}

// ── RENDER PENDING PAYMENTS ───────────────────────────────────
async function renderPendingPayments() {
  const income = await Store.getAll('income');
  const list   = document.getElementById('pendingPayments');
  if (!list) return;

  const pending = income.filter(i => i.status === 'pending').slice(0, 4);

  if (pending.length === 0) {
    list.innerHTML = `<p style="color:var(--txt-3);font-size:13px;padding:8px 0">No pending payments 🎉</p>`;
    return;
  }

  const icons = { courseIncome: '📚', freelance: '💻', consultation: '🤝', workshop: '🎓', other: '💼' };

  list.innerHTML = pending.map(p => `
    <div class="payment-row">
      <div class="pay-icon" style="background:var(--warning-l)">${icons[p.category] || '💰'}</div>
      <div class="pay-info">
        <div class="pay-name">${p.source || '—'}</div>
        <div class="pay-due">Due: ${fmtDate(p.date)}</div>
      </div>
      <div class="pay-amount">${fmtCurrency(p.amount)}</div>
    </div>`).join('');
}

// ── ADD INCOME MODAL ──────────────────────────────────────────
async function populateIncomeModal() {
  const courses   = await Store.getAll('courses');
  const companies = await Store.getAll('companies');

  const cSel = document.getElementById('inc-course');
  const coSel = document.getElementById('inc-company');

  if (cSel) {
    cSel.innerHTML = '<option value="">Select course…</option>' +
      courses.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  }
  if (coSel) {
    coSel.innerHTML = '<option value="">Select company…</option>' +
      companies.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  }
}

async function saveIncome() {
  const form = document.getElementById('incomeForm');
  if (!form) return;

  const source   = form.querySelector('[name=source]')?.value?.trim();
  const amount   = parseFloat(form.querySelector('[name=amount]')?.value);
  const date     = form.querySelector('[name=date]')?.value;
  const category = form.querySelector('[name=category]')?.value;
  const status   = form.querySelector('[name=status]')?.value;
  const courseId = form.querySelector('[name=courseId]')?.value;
  const companyId = form.querySelector('[name=companyId]')?.value;
  const notes    = form.querySelector('[name=notes]')?.value;

  if (!source) { Toast.show('Source is required', 'warning'); return; }
  if (!amount || isNaN(amount)) { Toast.show('Valid amount is required', 'warning'); return; }
  if (!date) { Toast.show('Date is required', 'warning'); return; }

  const btn = document.getElementById('saveIncomeBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }

  try {
    await Store.add('income', { source, amount, date, category, status, courseId, companyId, notes });
    Modal.close('addIncomeModal');
    Toast.show('Income logged successfully!', 'success');
    form.reset();
    await renderAll();
  } catch (e) {
    Toast.show('Error: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Log Income'; }
  }
}

// ── ADD TASK MODAL ────────────────────────────────────────────
async function populateTaskModal() {
  const courses = await Store.getAll('courses');
  const sel = document.getElementById('task-course');
  if (sel) {
    sel.innerHTML = '<option value="">Select course…</option>' +
      courses.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  }
}

async function saveTask() {
  const form = document.getElementById('taskForm');
  if (!form) return;

  const title    = form.querySelector('[name=title]')?.value?.trim();
  const priority = form.querySelector('[name=priority]')?.value;
  const dueDate  = form.querySelector('[name=dueDate]')?.value;
  const courseId = form.querySelector('[name=courseId]')?.value;
  const notes    = form.querySelector('[name=notes]')?.value;

  if (!title) { Toast.show('Task title is required', 'warning'); return; }

  const btn = document.getElementById('saveTaskBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }

  try {
    await Store.add('tasks', { title, priority, dueDate, courseId, notes, status: 'pending' });
    Modal.close('addTaskModal');
    Toast.show('Task added!', 'success');
    form.reset();
    await renderTasks();
    await renderKPIs();
  } catch (e) {
    Toast.show('Error: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Add Task'; }
  }
}

// ── SIDEBAR ───────────────────────────────────────────────────
function initSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('sidebarOverlay');
  const menuBtn  = document.getElementById('mobileMenuBtn');
  const toggleBtn = document.getElementById('sidebarToggleBtn');

  menuBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('show');
  });

  overlay?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
  });

  // Desktop collapse
  toggleBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
    const main   = document.querySelector('.main');
    const topbar = document.querySelector('.topbar');
    const w = sidebar.classList.contains('collapsed') ? '68px' : '248px';
    if (main)   main.style.marginLeft = w;
    if (topbar) topbar.style.left     = w;
    sidebar.style.width = w;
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

// ── MODALS INIT ───────────────────────────────────────────────
function initModals() {
  document.querySelectorAll('.modal-bg').forEach(bg => {
    bg.addEventListener('click', e => { if (e.target === bg) Modal.closeAll(); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') Modal.closeAll(); });
}

// ── DATE ─────────────────────────────────────────────────────
function initDate() {
  const el = document.getElementById('topbarDate');
  if (el) el.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

// ── UPDATE BANNER GREETING ────────────────────────────────────
function initBannerGreeting() {
  const el   = document.getElementById('bannerGreeting');
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  if (el) el.textContent = greet + ', Mohamed 👋';
}

// ── RENDER ALL ────────────────────────────────────────────────
async function renderAll() {
  await Promise.all([
    renderKPIs(),
    renderUpcomingSessions(),
    renderCourseProgress(),
    renderTasks(),
    renderActivity(),
    renderPendingPayments(),
    renderIncomeChart(),
    renderSessionsChart()
  ]);
}

// ── BOOT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initSidebar();
  initNotifications();
  initUserDropdown();
  initModals();
  initDate();
  initBannerGreeting();

  await seedIfEmpty();
  await renderAll();

  // Expose for inline onclick
  window.toggleTask   = toggleTask;
  window.Modal        = Modal;
  window.Toast        = Toast;
  window.saveIncome   = saveIncome;
  window.saveTask     = saveTask;
  window.populateIncomeModal = populateIncomeModal;
  window.populateTaskModal   = populateTaskModal;
});