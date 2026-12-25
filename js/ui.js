import { state } from './store.js';
import { BOOKING_TYPES, stepText, stepSortKey } from './config.js';

// First line of a card: "YGY - HENDRY - Rosa/VIC"
// = Wil (from code) - Guest - Sales/Div (rest of code).
export function identityLine(b) {
  const code = (b.code || '').trim();
  const slash = code.indexOf('/');
  const wil = slash >= 0 ? code.slice(0, slash) : code;
  const div = slash >= 0 ? code.slice(slash + 1) : '';
  const guest = (b.guest || '').trim();
  const sales = (b.sales || '').trim();
  let tail = '';
  if (sales && div) tail = `${sales}/${div}`;
  else if (sales) tail = sales;
  else if (div) tail = `/${div}`;
  return [wil, guest, tail].filter(Boolean).join(' - ');
}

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
    // Active first by date, "done" (ready) bookings sink to the bottom.
    .sort((a, b) => (Number(!!a.ready) - Number(!!b.ready)) ||
      (new Date(a.checkIn || 0) - new Date(b.checkIn || 0)));

  const cont = document.getElementById('cardList');
  if (!list.length) {
    cont.innerHTML = '<div class="empty">No bookings found</div>';
    return;
  }
  cont.innerHTML = list.map(b => renderCard(b)).join('');
}

export function renderCard(b) {
  const sortedLog = [...(b.log || [])]
    .map((e, i) => ({ text: stepText(e), origIdx: i }))
    .sort((a, c) => stepSortKey(a.text) - stepSortKey(c.text));

  const logHtml = sortedLog.map((e) => `
    <div class="log-entry">
      <input type="text" value="${e.text.replace(/"/g, '&quot;')}"
        style="border:none;background:transparent;font-size:0.75rem;flex:1;outline:none;color:var(--color-text-primary);font-family:inherit;padding:0;"
        data-action="updateLog" data-id="${b.id}" data-type="${b.type}" data-idx="${e.origIdx}">
    </div>`).join('');

  let mainInfo;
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

  return `<div class="card type-${b.type}"${b.ready ? ' style="opacity:0.55;"' : ''}>
    <div class="card-header">
      <div>
        <div class="guest-name" style="font-size:0.9375rem;font-weight:600;">${identityLine(b)}</div>
        ${b.ready ? `<div style="font-size:0.625rem;color:var(--color-text-tertiary);">Done ${b.readyAt || ''}</div>` : ''}
      </div>
      ${b.ready ? `
      <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
        <button data-action="setActive" data-id="${b.id}" data-type="${b.type}" title="Move back to active"
          style="border:1px solid var(--color-border-tertiary);background:none;border-radius:6px;
            padding:3px 8px;cursor:pointer;font-size:0.75rem;color:var(--color-text-secondary);font-family:inherit;">
          &#8617; Active
        </button>
        <button data-action="complete" data-id="${b.id}" data-type="${b.type}" title="Mark as completed"
          style="border:1px solid #1e88e5;background:#1e88e5;border-radius:6px;
            padding:3px 8px;cursor:pointer;font-size:0.75rem;color:#fff;font-family:inherit;">
          &#10003; Complete
        </button>
      </div>` : `
      <input type="checkbox" title="Mark done"
        style="width:18px;height:18px;accent-color:#1e88e5;cursor:pointer;"
        data-action="markDone" data-id="${b.id}" data-type="${b.type}">`}
    </div>
    <div class="card-body">
      ${mainInfo}
      <div class="log-list">${logHtml}</div>
      <div class="log-add">
        <input type="text" data-log-action="${b.id}" data-log-type="${b.type}" placeholder="12 Des : Advise">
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
          <div class="guest-name" style="font-size:0.9375rem;font-weight:600;">${identityLine(b)}</div>
          <div style="font-size:0.625rem;color:var(--color-text-tertiary);">Done ${b.doneAt || ''}</div>
        </div>
        <input type="checkbox" checked title="Move back to done" style="width:18px;height:18px;accent-color:#1e88e5;cursor:pointer;"
          data-action="reopen" data-id="${b.id}" data-type="${b.type}">
      </div>
      <div class="card-body">
        <div class="date-range">${[formatDateRange(b.checkIn, b.checkOut), b.hotel].filter(Boolean).join(' &bull; ')}</div>
        ${(b.log && b.log.length) ? `
        <div class="log-list" style="margin-top:8px;">
          ${[...b.log]
            .map(e => stepText(e))
            .sort((a, c) => stepSortKey(a) - stepSortKey(c))
            .map(t => `
          <div class="log-entry">
            <span style="font-size:0.75rem;color:var(--color-text-primary);line-height:1.4;">${t}</span>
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
