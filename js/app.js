import { BOOKING_TYPES } from './config.js';
import { auth, provider, onAuthStateChanged, signInWithPopup, signOut } from './firebase.js';
import { state } from './store.js';
import * as svc from './services.js';
import * as ui from './ui.js';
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
    svc.loadBookings().then(() => ui.renderCurrentView());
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
  document.getElementById('fGuest').value = '';
  document.getElementById('fHotel').value = '';
  document.getElementById('fCode').value = '';
  document.getElementById('fSales').value = '';
  document.getElementById('fNotes').value = '';
  document.getElementById('fDates').value = '';
}

function buildBookingData() {
  const hotel = document.getElementById('fHotel').value.trim();
  const code = document.getElementById('fCode').value.trim().toUpperCase();
  const guest = document.getElementById('fGuest').value.trim();
  const sales = document.getElementById('fSales').value.trim();
  const notes = document.getElementById('fNotes').value.trim();

  if (state.modalType === 'tiket') {
    if (!guest || !code) { alert('Fill required'); return null; }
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
  if (!hotel || !code || !guest) { alert('Fill required'); return null; }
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
  document.querySelector('.form-row:has(#fHotel)').style.display = isTiket ? 'none' : 'grid';
  document.getElementById('fHotelLabel').textContent = BOOKING_TYPES[t].hotelLabel || 'Hotel Name';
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

  document.getElementById('fGuest').value = b.guest || '';
  document.getElementById('fHotel').value = b.hotel || '';
  document.getElementById('fCode').value = b.code || '';
  document.getElementById('fSales').value = b.sales || '';
  document.getElementById('fNotes').value = b.notes || '';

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

async function handleMarkDone(id, type, checked, el) {
  if (checked && !confirm("Mark this booking as done?")) { el.checked = false; return; }
  if (!checked && !confirm("Move this booking back to active?")) { el.checked = true; return; }

  const b = state.bookings[type].find(x => x.id === id);
  if (!b) return;
  b.done = checked;
  b.doneAt = checked ? new Date().toISOString().split('T')[0] : null;
  ui.renderCurrentView();
  svc.updateBooking(id, { done: checked, doneAt: b.doneAt });
}

async function handleAddLogEntry(id, type) {
  const dateEl = document.querySelector(`[data-log-date="${id}"]`);
  const actionEl = document.querySelector(`[data-log-action="${id}"]`);
  if (!dateEl || !actionEl) return;
  const dateVal = dateEl.value;
  const actionVal = actionEl.value.trim();
  if (!dateVal || !actionVal) return;

  const b = state.bookings[type].find(x => x.id === id);
  if (!b) return;

  const log = [...(b.log || []), { date: dateVal, action: actionVal }]
    .sort((a, b) => a.date.localeCompare(b.date));
  dateEl.value = '';
  actionEl.value = '';
  b.log = log;
  ui.renderCards();
  svc.updateBooking(id, { log });
}

function handleUpdateLogEntry(id, type, idx, field, val) {
  const b = state.bookings[type].find(x => x.id === id);
  if (!b) return;
  b.log[idx][field] = val;
  svc.updateBooking(id, { log: b.log });
}

function handleUpdateNotes(type, id, val) {
  svc.updateBooking(id, { notes: val });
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

// Card list — change events (checkboxes, inputs, textareas)
document.getElementById('cardList').addEventListener('change', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id, type, idx, field } = el.dataset;
  switch (action) {
    case 'markDone':
      handleMarkDone(id, type, el.checked, el);
      break;
    case 'updateLog':
      handleUpdateLogEntry(id, type, parseInt(idx), field, el.value);
      break;
    case 'updateNotes':
      handleUpdateNotes(type, id, el.value);
      break;
  }
});

// Card list — click events (buttons)
document.getElementById('cardList').addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id, type } = el.dataset;
  switch (action) {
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

// Card list — Enter key on log action input
document.getElementById('cardList').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset.logAction) {
    e.preventDefault();
    handleAddLogEntry(e.target.dataset.logAction, e.target.dataset.logType);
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
