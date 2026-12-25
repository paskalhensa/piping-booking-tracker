export const TAB_ORDER = ['hotel', 'mobil', 'registrasi', 'tiket'];

// ── Step (log) one-liner helpers ───────────────────────────────────────────

const ID_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Normalizes a log entry to a one-liner: "12 Des : Advise".
// Accepts legacy { date, action } objects as well as plain strings.
export function stepText(e) {
  if (e == null) return '';
  if (typeof e === 'string') return e;
  let datePart = '';
  const d = String(e.date || '').split('-');
  if (d.length === 3) {
    const mon = ID_MONTHS[parseInt(d[1], 10) - 1];
    const day = parseInt(d[2], 10);
    if (mon && day) datePart = `${day} ${mon}`;
  }
  const action = String(e.action || '').trim();
  if (datePart && action) return `${datePart} : ${action}`;
  return action || datePart;
}

// Sort key for one-liners: month*100 + day; entries without a date sort last.
// **bold** markers are ignored so bolded dates still sort correctly.
export function stepSortKey(s) {
  const m = String(s || '').replace(/\*\*/g, '').match(/^\s*(\d{1,2})\s+([A-Za-z]{3})/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  let mon = ID_MONTHS.findIndex(x => x.toLowerCase() === m[2].toLowerCase());
  if (mon < 0) mon = EN_MONTHS.findIndex(x => x.toLowerCase() === m[2].toLowerCase());
  if (mon < 0) return Number.MAX_SAFE_INTEGER;
  return mon * 100 + parseInt(m[1], 10);
}

// Today's date as a step prefix, e.g. "25 Des".
export function todayStep() {
  const d = new Date();
  return `${d.getDate()} ${ID_MONTHS[d.getMonth()]}`;
}

// ── Card ordering ─────────────────────────────────────────────────────────

// Event start timestamp (check-in, or first tiket date); 0 when unknown.
export function eventTs(b) {
  const d = b.checkIn || (Array.isArray(b.tiketDates) && b.tiketDates[0]) || '';
  return d ? (Date.parse(d + 'T00:00:00') || 0) : 0;
}

// Active cards first — newest added on top. Cards marked done sink below and
// keep event-date order. Bookings saved before createdAt existed fall back to
// their document id (Firestore auto-ids sort roughly by creation time).
export function compareCards(a, b) {
  const ar = !!a.ready, br = !!b.ready;
  if (ar !== br) return ar ? 1 : -1;
  if (ar) return eventTs(a) - eventTs(b);
  const at = a.createdAt || 0, bt = b.createdAt || 0;
  if (at !== bt) return bt - at;
  return String(b.id || '').localeCompare(String(a.id || ''));
}

// ── Excel export helpers ──────────────────────────────────────────────────

// Active → Ready (done, not archived) → Done (completed).
export function statusText(b) {
  if (b.done) return `Done: ${b.doneAt || ''}`;
  if (b.ready) return `Ready${b.readyAt ? ` (${b.readyAt})` : ''}`;
  return 'Active';
}

function excelDates(b) {
  const opts = { day: 'numeric', month: 'short', year: 'numeric' };
  if (!b.checkIn && !b.checkOut) {
    return (b.tiketDates || [])
      .map(d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', opts))
      .join(', ');
  }
  const start = b.checkIn ? new Date(b.checkIn + 'T12:00:00').toLocaleDateString('en-GB', opts) : '';
  const end = b.checkOut ? new Date(b.checkOut + 'T12:00:00').toLocaleDateString('en-GB', opts) : '';
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

function excelProgress(b) {
  const status = statusText(b);
  const logs = [...(b.log || [])]
    .map(stepText)
    .sort((a, c) => stepSortKey(a) - stepSortKey(c));
  return logs.length ? `${status} | ${logs.join(' | ')}` : status;
}

export const BOOKING_TYPES = {
  hotel: {
    label: 'Hotel',
    icon: '\u{1F3E8}',
    color: '#f5f5f5',
    borderColor: '#bdbdbd',
    badgeBg: '#f5f5f5',
    badgeColor: '#616161',
    hotelLabel: 'Hotel Name',
    hasDates: true,
    hasPendamping: false,
    hasTiketDates: false,
    docxColumns: [1100, 1800, 1100, 800, 760, 900, 1000, 900],
    docxLabels: ['Guest', 'Dates', 'Hotel', 'Sales', 'Wil/Div', 'Status', 'Notes', 'Log'],
    docxValues(b) {
      return [b.guest, `${b.checkIn} → ${b.checkOut}`, b.hotel, b.sales, b.code, statusText(b), b.notes];
    },
    sheetName: 'Hotel',
    excelLabels: ['Name', 'Hotel', 'Date', 'Progress'],
    excelValues(b) {
      return [b.guest, b.hotel, excelDates(b), excelProgress(b)];
    }
  },
  mobil: {
    label: 'Mobil',
    icon: '\u{1F697}',
    color: '#fff0f0',
    borderColor: '#ef9a9a',
    badgeBg: '#ffebee',
    badgeColor: '#c62828',
    hotelLabel: 'Location',
    hasDates: true,
    hasPendamping: false,
    hasTiketDates: false,
    docxColumns: [1100, 1800, 1300, 800, 760, 900, 900, 800],
    docxLabels: ['Guest', 'Dates', 'Location', 'Sales', 'Wil/Div', 'Status', 'Notes', 'Log'],
    docxValues(b) {
      return [b.guest, `${b.checkIn} → ${b.checkOut}`, b.hotel, b.sales, b.code, statusText(b), b.notes];
    },
    sheetName: 'Mobil',
    excelLabels: ['Name', 'Location', 'Date', 'Progress'],
    excelValues(b) {
      return [b.guest, b.hotel, excelDates(b), excelProgress(b)];
    }
  },
  registrasi: {
    label: 'Registrasi',
    icon: '\u{1F4CB}',
    color: '#fff3a0',
    borderColor: '#f0b800',
    badgeBg: '#fff8e1',
    badgeColor: '#f57f17',
    hotelLabel: 'Event',
    hasDates: true,
    hasPendamping: false,
    hasTiketDates: false,
    docxColumns: [1200, 1700, 1200, 800, 760, 900, 1000, 800],
    docxLabels: ['Guest', 'Dates', 'Event', 'Sales', 'Wil/Div', 'Status', 'Notes', 'Log'],
    docxValues(b) {
      return [b.guest, `${b.checkIn} → ${b.checkOut}`, b.hotel, b.sales, b.code, statusText(b), b.notes];
    },
    sheetName: 'Reg',
    excelLabels: ['Name', 'Event', 'Event Date', 'Progress'],
    excelValues(b) {
      return [b.guest, b.hotel, excelDates(b), excelProgress(b)];
    }
  },
  tiket: {
    label: 'Tiket',
    icon: '\u{1F3AB}',
    color: '#d4edda',
    borderColor: '#66bb6a',
    badgeBg: '#e8f5e9',
    badgeColor: '#2e7d32',
    hotelLabel: '',
    hasDates: false,
    hasPendamping: true,
    hasTiketDates: true,
    docxColumns: [1200, 1700, 1200, 800, 760, 900, 1000, 800],
    docxLabels: ['Guest', 'Tanggal', 'Pendamping', 'Sales', 'Wil/Div', 'Status', 'Notes', 'Log'],
    docxValues(b) {
      return [b.guest, (b.tiketDates || []).join(', '), (b.pendamping || []).join(', '), b.sales, b.code, statusText(b), b.notes];
    },
    sheetName: 'Tiket',
    excelLabels: ['Name', 'Dates', 'Pendamping', 'Progress'],
    excelValues(b) {
      return [b.guest, excelDates(b), (b.pendamping || []).join(', '), excelProgress(b)];
    }
  }
};
