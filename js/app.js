import { BOOKING_TYPES, stepText, stepSortKey, todayStep } from './config.js';
import { auth, provider, onAuthStateChanged, signInWithPopup, signOut } from './firebase.js';
import { state } from './store.js';
import * as svc from './services.js';
import * as ui from './ui.js';
import { mdToHtml, elToMd } from './md.js';
import { exportData, importData, exportDocx, exportExcel } from './export.js';

// ── Auth ──────────────────────────────────────────────────────────────────

async function signInWithGoogle() {
  try { await signInWithPopup(auth, provider); }
  catch (e) { alert('Sign in failed: ' + e.message); }
}

async function handleSignOut() {
  if (!confirm('Sign out?')) return;
  await signOut(auth);
}

onAuthStateChanged(auth, user => {
  const appEl = document.getElementById('app');
  const loginEl = document.getElementById('loginScreen');
  if (user) {
    loginEl.style.display = 'none';
    appEl.style.display = 'flex';
    svc.loadBookings().then(async () => {
      await migrateLegacyLogs();
      ui.renderCurrentView();
    });
  } else {
    loginEl.style.display = 'flex';
    appEl.style.display = 'none';
  }
});

// ── Offline detection ─────────────────────────────────────────────────────

window.addEventListener('online', () => document.getElementById('offlineBanner').classList.remove('show'));
window.addEventListener('offline', () => document.getElementById('offlineBanner').classList.add('show'));
if (!navigator.onLine) document.getElementById('offlineBanner').classList.add('show');

// ── Utility ───────────────────────────────────────────────────────────────

function toLocalISO(date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().split('T')[0];
}

// ── Modal helpers ─────────────────────────────────────────────────────────

function resetForm() {
  document.getElementById('fDetails').innerHTML = '';
  document.getElementById('fDates').value = '';
}

// "Rosa/VIC" → ["Rosa", "VIC"]; "Adri" → ["Adri", ""].
function splitSlash(s) {
  const i = s.indexOf('/');
  return i >= 0 ? [s.slice(0, i), s.slice(i + 1)] : [s, ''];
}

// Line 1: "YGY - HENDRY - Rosa/VIC" → Wil - Guest - Sales/Div.
// 3+ parts: wil, guest, sales/div · 2 parts: guest, sales/div · 1 part: guest.
function parseIdentity(line) {
  const p = String(line || '')
    .replace(/\s*[-–—]\s*$/, '')
    .split(/\s+[-–—]\s+/)
    .map(s => s.trim());
  let wil = '', guest = '', sales = '', div = '';
  if (p.length >= 3) {
    wil = p[0];
    guest = p[1];
    [sales, div] = splitSlash(p.slice(2).join(' - '));
  } else if (p.length === 2) {
    guest = p[0];
    [sales, div] = splitSlash(p[1]);
  } else {
    guest = p[0] || '';
  }
  const code = div ? (wil ? `${wil}/${div}` : div) : wil;
  return { guest, sales, code };
}

// Line 1 = identity, line 2 = detail, lines 3+ = notes.
function splitDetails(text) {
  const parts = text.split(/\r?\n/).map(p => p.trim());
  const { guest, sales, code } = parseIdentity(parts[0] || '');
  const hotel = parts[1] || '';
  const notes = parts.slice(2).join('\n').replace(/^\n+/, '');
  return { guest, hotel, sales, code, notes };
}

function joinDetails(b) {
  const lines = [ui.identityLine(b), b.hotel || '', ...(b.notes || '').split('\n')]
    .map(x => (x || '').trim());
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines.join('\n');
}

function buildBookingData() {
  const details = elToMd(document.getElementById('fDetails')).trim();

  if (!details) { alert('Fill required'); return null; }
  const { guest, hotel, sales, code, notes } = splitDetails(details);

  if (state.modalType === 'tiket') {
    return {
      hotel: '', code, guest, sales, notes,
      checkIn: '', checkOut: '',
      pendamping: state.modalPendamping.filter(x => x.trim()),
      tiketDates: state.modalTiketDates.filter(x => x),
      type: 'tiket'
    };
  }

  const checkIn = state.dateRange?.[0] ? toLocalISO(state.dateRange[0]) : '';
  const checkOut = state.dateRange?.[1] ? toLocalISO(state.dateRange[1]) : '';
  return { hotel, code, guest, sales, checkIn, checkOut, notes, type: state.modalType };
}

// ── Modal ─────────────────────────────────────────────────────────────────

function openModal(keepData = false) {
  if (!keepData) {
    state.modalPendamping = [];
    state.modalTiketDates = [];
    state.editingId = null;
    datePicker.clear();
    state.dateRange = null;
    resetForm();
  }
  ui.renderPendampingList();
  ui.renderTiketDateList();
  document.getElementById('overlay').classList.add('open');
  document.querySelector('.modal-title').textContent = state.editingId ? 'Edit Booking' : 'Add Booking';
  setModalType(state.modalType);
}

function closeModal() {
  document.getElementById('overlay').classList.remove('open');
  state.editingId = null;
}

function setModalType(t) {
  state.modalType = t;
  document.querySelectorAll('.modal-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.modalType === t);
  });
  const modal = document.querySelector('.modal');
  modal.style.background = BOOKING_TYPES[t].color || 'white';

  const isTiket = t === 'tiket';
  document.getElementById('tiketFields').style.display = isTiket ? 'block' : 'none';
  document.getElementById('fDatesWrap').style.display = isTiket ? 'none' : 'block';
}

function addPendampingRow() {
  state.modalPendamping.push('');
  ui.renderPendampingList();
  const inputs = document.querySelectorAll('#pendampingList input');
  inputs[inputs.length - 1]?.focus();
}

function removePendampingRow(i) {
  state.modalPendamping.splice(i, 1);
  ui.renderPendampingList();
}

function updatePendamping(i, val) { state.modalPendamping[i] = val; }

function addTiketDateRow() {
  state.modalTiketDates.push('');
  ui.renderTiketDateList();
  const inputs = document.querySelectorAll('#tiketDateList input');
  inputs[inputs.length - 1]?.showPicker();
}

function removeTiketDateRow(i) {
  state.modalTiketDates.splice(i, 1);
  ui.renderTiketDateList();
}

function updateTiketDate(i, val) { state.modalTiketDates[i] = val; }

// ── Booking actions ───────────────────────────────────────────────────────

async function handleAddBooking() {
  const data = buildBookingData();
  if (!data) return;

  if (state.editingId) {
    const existing = svc.findBookingById(state.editingId);
    if (state.modalType !== 'tiket' && (!state.dateRange || !state.dateRange.length)) {
      data.checkIn = existing?.checkIn || '';
      data.checkOut = existing?.checkOut || '';
    }
    await svc.updateBooking(state.editingId, data);
    closeModal();
    await svc.loadBookings();
    ui.renderCurrentView();
  } else {
    data.log = [];
    await svc.createBooking(data);
    closeModal();
    ui.renderCurrentView();
  }
}

function handleEditBooking(id) {
  const b = svc.findBookingById(id);
  if (!b) return;

  document.getElementById('fDetails').innerHTML = mdToHtml(joinDetails(b));

  state.modalType = b.type;
  state.editingId = id;

  if (b.type === 'tiket') {
    state.modalPendamping = [...(b.pendamping || [])];
    state.modalTiketDates = [...(b.tiketDates || [])];
    datePicker.clear();
    state.dateRange = null;
  } else if (b.checkIn && b.checkOut) {
    datePicker.setDate([
      new Date(b.checkIn + 'T12:00:00'),
      new Date(b.checkOut + 'T12:00:00')
    ]);
  } else {
    datePicker.clear();
    state.dateRange = null;
  }

  openModal(true);
}

async function handleDeleteBooking(id) {
  if (!confirm("Delete this booking?")) return;
  await svc.removeBooking(id);
  await svc.loadBookings();
  ui.renderCurrentView();
}

// Three-state flow: active → done (grey, bottom of list) → completed (History).
//  - markDone:  active card checkbox → done
//  - setActive: done card "↩ Active" button → active
//  - complete:  done card "✓ Complete" button → completed (History)
//  - reopen:    History checkbox → back to done
async function handleStatusAction(id, type, action) {
  const b = state.bookings[type].find(x => x.id === id);
  if (!b) return;

  const today = new Date().toISOString().split('T')[0];
  let patch;

  if (action === 'markDone') {
    if (!confirm("Mark this booking as done?")) { ui.renderCurrentView(); return; }
    b.ready = true;
    b.readyAt = today;
    patch = { ready: true, readyAt: b.readyAt };
  } else if (action === 'setActive') {
    if (!confirm("Move this booking back to active?")) { ui.renderCurrentView(); return; }
    b.ready = false;
    b.readyAt = null;
    patch = { ready: false, readyAt: null };
  } else if (action === 'complete') {
    if (!confirm("Mark this booking as completed?")) { ui.renderCurrentView(); return; }
    b.done = true;
    b.doneAt = today;
    patch = { done: true, doneAt: b.doneAt };
  } else if (action === 'reopen') {
    if (!confirm("Move this booking back to done (not yet archived)?")) { ui.renderCurrentView(); return; }
    b.done = false;
    b.doneAt = null;
    b.ready = true;
    b.readyAt = b.readyAt || today;
    patch = { done: false, doneAt: null, ready: true, readyAt: b.readyAt };
  } else {
    return;
  }

  ui.renderCurrentView();
  svc.updateBooking(id, patch);
}

async function handleAddLogEntry(id, type) {
  const el = document.querySelector(`[data-log-action="${id}"]`);
  if (!el) return;
  let val = elToMd(el).trim();
  if (!val) return;
  // Default to today's date when the line has no "12 Des :" prefix
  // (bold markers are ignored when checking).
  if (!/^\d{1,2}\s+[A-Za-z]{3}\s*:/i.test(val.replace(/\*\*/g, ''))) {
    val = `${todayStep()} : ${val}`;
  }

  const b = state.bookings[type].find(x => x.id === id);
  if (!b) return;

  const log = [...(b.log || []).map(stepText), val]
    .sort((a, c) => stepSortKey(a) - stepSortKey(c));
  el.innerHTML = '';
  b.log = log;
  ui.renderCards();
  svc.updateBooking(id, { log });
}

// ── Migration: legacy { date, action } steps → one-liners ─────────────────

let migrationDeclined = false;

async function migrateLegacyLogs() {
  if (migrationDeclined) return;
  const targets = [];
  for (const arr of Object.values(state.bookings)) {
    for (const b of arr) {
      if (Array.isArray(b.log) && b.log.some(e => e && typeof e === 'object')) {
        targets.push(b);
      }
    }
  }
  if (!targets.length) return;

  const ok = confirm(
    `Found ${targets.length} booking(s) using the old date + action step format.\n\n` +
    `A JSON backup will download first, then steps will be converted to one-liners like "12 Des : Advise".\n\n` +
    `Continue?`
  );
  if (!ok) { migrationDeclined = true; return; }

  try {
    exportData(true); // backup with ids, before any writes
    for (const b of targets) {
      const log = (b.log || [])
        .map(stepText)
        .sort((a, c) => stepSortKey(a) - stepSortKey(c));
      b.log = log;
      await svc.updateBooking(b.id, { log });
    }
    alert('Steps converted to one-liners.');
  } catch (err) {
    alert('Migration failed: ' + err.message);
  }
}

// ── Tabs & search ─────────────────────────────────────────────────────────

function switchTab(tab) {
  state.currentTab = tab;
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  ui.renderCurrentView();
}

function handleSearch() {
  ui.renderCurrentView();
}

// ── History ───────────────────────────────────────────────────────────────

function toggleHistory() {
  state.showingHistory = !state.showingHistory;
  ui.updateHistoryButton();
  ui.renderCurrentView();
}

// ── Data menu ─────────────────────────────────────────────────────────────

function toggleDataMenu() {
  const m = document.getElementById('dataMenu');
  m.style.display = m.style.display === 'none' ? 'block' : 'none';
}

// ── Event delegation ──────────────────────────────────────────────────────

// Card list — live edits in contenteditable fields (notes & action steps).
// 'input' keeps local state fresh so re-renders don't lose typing; 'focusout'
// persists to Firestore once the field is left (replaces the old 'change' events).
document.getElementById('cardList').addEventListener('input', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, type, idx } = el.dataset;
  const b = state.bookings[type] && state.bookings[type].find(x => x.id === el.dataset.id);
  if (!b) return;
  if (action === 'updateLog' && Array.isArray(b.log)) {
    const i = parseInt(idx, 10);
    if (Number.isNaN(i)) return;
    b.log[i] = elToMd(el);
    el.dataset.dirty = '1';
  } else if (action === 'updateNotes') {
    b.notes = elToMd(el);
    el.dataset.dirty = '1';
  }
});

document.getElementById('cardList').addEventListener('focusout', e => {
  const el = e.target.closest('[data-action]');
  if (!el || !el.dataset.dirty) return;
  delete el.dataset.dirty;
  const { action, id, type, idx } = el.dataset;
  const b = state.bookings[type] && state.bookings[type].find(x => x.id === id);
  if (!b) return;
  if (action === 'updateLog' && Array.isArray(b.log)) {
    const i = parseInt(idx, 10);
    if (Number.isNaN(i)) return;
    svc.updateBooking(id, { log: b.log.map(stepText) });
  } else if (action === 'updateNotes') {
    svc.updateBooking(id, { notes: b.notes || '' });
  }
});

// Card list — click events (buttons)
document.getElementById('cardList').addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id, type } = el.dataset;
  switch (action) {
    case 'markDone':
    case 'setActive':
    case 'complete':
    case 'reopen':
      handleStatusAction(id, type, action);
      break;
    case 'addLog':
      handleAddLogEntry(id, type);
      break;
    case 'editBooking':
      handleEditBooking(id);
      break;
    case 'deleteBooking':
      handleDeleteBooking(id);
      break;
  }
});

// Card list — Enter key handling for the action-step fields
document.getElementById('cardList').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  // Enter in the "add action" box submits the step.
  const addEl = e.target.closest('[data-log-action]');
  if (addEl) {
    e.preventDefault();
    handleAddLogEntry(addEl.dataset.logAction, addEl.dataset.logType);
    return;
  }
  // Steps are one-liners: Enter does nothing inside an existing action.
  if (e.target.closest('[data-action="updateLog"]')) e.preventDefault();
});

// Ctrl/Cmd+B — bold inside contenteditable fields (handled natively by the
// browser); swallow it everywhere else so no browser shortcut fires.
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'b' || e.key === 'B')) {
    const el = document.activeElement;
    if (!el || !el.isContentEditable) e.preventDefault();
  }
});

// Tab bar
document.querySelector('.tabs').addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) switchTab(tab.dataset.tab);
});

// FAB
document.getElementById('fabBtn').addEventListener('click', () => openModal());

// Overlay
document.getElementById('overlay').addEventListener('click', function (e) {
  if (e.target === this) closeModal();
});

// Modal close button
document.querySelector('.btn-close').addEventListener('click', closeModal);

// Modal tabs
document.querySelector('.modal-tabs').addEventListener('click', e => {
  const tab = e.target.closest('[data-modal-type]');
  if (tab) setModalType(tab.dataset.modalType);
});

// Modal — pendamping & tiket date delegation
const modal = document.querySelector('.modal');
modal.addEventListener('input', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, idx } = el.dataset;
  if (action === 'updatePendamping') updatePendamping(parseInt(idx), el.value);
  if (action === 'updateTiketDate') updateTiketDate(parseInt(idx), el.value);
});
modal.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, idx } = el.dataset;
  if (action === 'removePendamping') removePendampingRow(parseInt(idx));
  if (action === 'removeTiketDate') removeTiketDateRow(parseInt(idx));
});

// Add pendamping / tiket date buttons
document.getElementById('addPendampingBtn').addEventListener('click', addPendampingRow);
document.getElementById('addTiketDateBtn').addEventListener('click', addTiketDateRow);

// Add Booking submit button
document.querySelector('.btn-primary').addEventListener('click', handleAddBooking);

// Login button
document.getElementById('googleSignInBtn').addEventListener('click', signInWithGoogle);

// Search input
document.getElementById('searchInput').addEventListener('input', handleSearch);

// History toggle
document.getElementById('historyBtn').addEventListener('click', toggleHistory);

// Data menu toggle
document.querySelector('[data-action="toggleDataMenu"]').addEventListener('click', toggleDataMenu);

// Data menu — actions
document.getElementById('dataMenu').addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  toggleDataMenu();
  const { action } = el.dataset;
  switch (action) {
    case 'exportData':
      exportData();
      break;
    case 'exportDocx':
      exportDocx(el);
      break;
    case 'exportExcel':
      exportExcel(el);
      break;
    case 'signOut':
      handleSignOut();
      break;
  }
});

// Import file input
document.getElementById('importFileInput').addEventListener('change', function (e) {
  toggleDataMenu();
  importData(e.target.files[0]);
  e.target.value = '';
});

// Close data menu when clicking outside
document.addEventListener('click', function (e) {
  if (!e.target.closest('#dataMenu') && !e.target.closest('[data-action="toggleDataMenu"]')) {
    const m = document.getElementById('dataMenu');
    if (m) m.style.display = 'none';
  }
});

// ── Flatpickr ─────────────────────────────────────────────────────────────

const datePicker = flatpickr('#fDates', {
  mode: 'range',
  dateFormat: 'd M Y',
  onChange(dates) {
    state.dateRange = dates;
  }
});

// ── Service worker ────────────────────────────────────────────────────────

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => { });
}
