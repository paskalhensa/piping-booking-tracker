import { state } from './store.js';
import { BOOKING_TYPES } from './config.js';

export function formatDateRange(checkIn, checkOut) {
  if (!checkIn || !checkOut) return '';
  const start = new Date(checkIn + 'T12:00:00');
  const end = new Date(checkOut + 'T12:00:00');
  const opts = { day: 'numeric', month: 'short' };
  return `${start.toLocaleDateString('en-GB', opts)} - ${end.toLocaleDateString('en-GB', opts)}`;
}

export function renderCurrentView() {
  if (state.showingHistory) renderHistory();
  else renderCards();
}

export function renderCards() {
  const q = (document.getElementById('searchInput').value || '').toLowerCase();
  const list = state.bookings[state.currentTab]
    .filter(b => {
      const s = (b.hotel + b.guest + b.sales + b.code).toLowerCase();
      return s.includes(q) && !b.done;
    })
    .sort((a, b) => new Date(a.checkIn || 0) - new Date(b.checkIn || 0));

  const cont = document.getElementById('cardList');
  if (!list.length) {
    cont.innerHTML = '<div class="empty">No bookings found</div>';
    return;
  }
  cont.innerHTML = list.map(b => renderCard(b)).join('');

  requestAnimationFrame(() => {
    cont.querySelectorAll('.log-entry textarea').forEach(ta => {
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
    });
  });
}

export function renderCard(b) {
  const sortedLog = [...(b.log || [])]
    .map((e, i) => ({ ...e, origIdx: i }))
    .sort((a, c) => a.date.localeCompare(c.date));

  const logHtml = sortedLog.map((e) => `
    <div class="log-entry">
      <input type="date" value="${e.date}"
        style="border:none;background:transparent;font-size:0.75rem;color:var(--color-text-tertiary);width:130px;cursor:pointer;"
        onclick="this.showPicker()"
        data-action="updateLog" data-id="${b.id}" data-type="${b.type}" data-idx="${e.origIdx}" data-field="date">
      <textarea
        style="border:none;background:transparent;font-size:0.75rem;flex:1;outline:none;color:var(--color-text-primary);resize:none;overflow:hidden;min-height:18px;line-height:1.4;font-family:inherit;padding:0;"
        oninput="this.style.height='auto';this.style.height=this.scrollHeight+'px'"
        data-action="updateLog" data-id="${b.id}" data-type="${b.type}" data-idx="${e.origIdx}" data-field="action">${e.action}</textarea>
    </div>`).join('');

  let mainInfo;
  const salesCode = [b.sales, b.code].filter(Boolean).join(' &mdash; ');
  if (b.type === 'tiket') {
    const dates = (b.tiketDates || []).map(d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })).join(', ') || 'No dates';
    const pendampingInfo = (b.pendamping || []).length
      ? `<div class="hotel-name" style="margin-top:2px;">${b.pendamping.length} pendamping (${b.pendamping.join(' & ')})</div>`
      : '';
    mainInfo = `<div class="date-range">${dates}</div>${pendampingInfo}`;
  } else {
    const detail = [formatDateRange(b.checkIn, b.checkOut), b.hotel].filter(Boolean).join(' &bull; ');
    mainInfo = `<div class="date-range">${detail}</div>`;
  }

  return `<div class="card type-${b.type}">
    <div class="card-header">
      <div class="guest-name" style="font-size:0.9375rem;font-weight:600;">${b.guest}</div>
      <input type="checkbox" title="Mark done" style="width:18px;height:18px;accent-color:#1e88e5;cursor:pointer;"
        data-action="markDone" data-id="${b.id}" data-type="${b.type}">
    </div>
    <div class="card-body">
      ${mainInfo}
      ${salesCode ? `<div class="hotel-name" style="margin-top:2px;">${salesCode}</div>` : ''}
      <div class="log-list">${logHtml}</div>
      <div class="log-add">
        <input type="date" data-log-date="${b.id}" onclick="this.showPicker()">
        <input type="text" data-log-action="${b.id}" data-log-type="${b.type}" placeholder="Action...">
        <button data-action="addLog" data-id="${b.id}" data-type="${b.type}">+</button>
      </div>
      <div class="notes-section">
        <div class="notes-header">&#9203; Notes</div>
        <textarea class="notes-input" rows="2" data-action="updateNotes" data-type="${b.type}" data-id="${b.id}">${b.notes || ''}</textarea>
      </div>
      <button class="card-menu" data-action="editBooking" data-id="${b.id}">✏️</button>
      <button class="card-menu" data-action="deleteBooking" data-id="${b.id}">🗑️</button>
    </div>
  </div>`;
}

export function renderHistory() {
  const cont = document.getElementById('cardList');
  const q = (document.getElementById('searchInput').value || '').toLowerCase();
  const all = state.bookings[state.currentTab]
    .filter(b => {
      const s = (b.hotel + b.guest + b.sales + b.code).toLowerCase();
      return b.done && s.includes(q);
    })
    .sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));

  if (!all.length) {
    cont.innerHTML = '<div class="empty">No completed bookings</div>';
    return;
  }

  cont.innerHTML = all.map(b => `
    <div class="card type-${b.type}" style="opacity:0.6;">
      <div class="card-header">
        <div>
          <div class="guest-name" style="font-size:0.9375rem;font-weight:600;">${b.guest}</div>
          <div style="font-size:0.625rem;color:var(--color-text-tertiary);">Done ${b.doneAt || ''}</div>
        </div>
        <input type="checkbox" checked title="Mark undone" style="width:18px;height:18px;accent-color:#1e88e5;cursor:pointer;"
          data-action="markDone" data-id="${b.id}" data-type="${b.type}">
      </div>
      <div class="card-body">
        <div class="date-range">${[formatDateRange(b.checkIn, b.checkOut), b.hotel].filter(Boolean).join(' &bull; ')}</div>
        ${[b.sales, b.code].filter(Boolean).length
          ? `<div class="hotel-name" style="margin-top:2px;">${[b.sales, b.code].filter(Boolean).join(' &mdash; ')}</div>`
          : ''}
        ${(b.log && b.log.length) ? `
        <div class="log-list" style="margin-top:8px;">
          ${[...b.log].sort((a, c) => a.date.localeCompare(c.date)).map(e => `
          <div class="log-entry">
            <span style="font-size:0.75rem;color:var(--color-text-tertiary);min-width:100px;">${e.date}</span>
            <span style="font-size:0.75rem;color:var(--color-text-primary);line-height:1.4;">${e.action}</span>
          </div>`).join('')}
        </div>` : ''}
      </div>
    </div>`).join('');
}

export function renderPendampingList() {
  const list = document.getElementById('pendampingList');
  if (!list) return;
  list.innerHTML = state.modalPendamping.map((p, i) => `
    <div style="display:flex;gap:6px;align-items:center;">
      <input class="form-input" value="${p.replace(/"/g, '&quot;')}" placeholder="e.g. Istri"
        data-action="updatePendamping" data-idx="${i}"
        style="flex:1;">
      <button data-action="removePendamping" data-idx="${i}" style="border:none;background:none;color:#9e9e9e;cursor:pointer;font-size:1rem;padding:0 4px;">✕</button>
    </div>`).join('');
}

export function renderTiketDateList() {
  const list = document.getElementById('tiketDateList');
  if (!list) return;
  list.innerHTML = state.modalTiketDates.map((d, i) => `
    <div style="display:flex;gap:6px;align-items:center;">
      <input class="form-input" type="date" value="${d}" onclick="this.showPicker()"
        data-action="updateTiketDate" data-idx="${i}"
        style="flex:1;">
      <button data-action="removeTiketDate" data-idx="${i}" style="border:none;background:none;color:#9e9e9e;cursor:pointer;font-size:1rem;padding:0 4px;">✕</button>
    </div>`).join('');
}

export function updateHistoryButton() {
  const btn = document.getElementById('historyBtn');
  if (!btn) return;
  btn.style.background = state.showingHistory ? '#e3f2fd' : '';
  btn.style.color = state.showingHistory ? '#1e88e5' : '';
}
