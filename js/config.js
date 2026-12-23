export const TAB_ORDER = ['hotel', 'mobil', 'registrasi', 'tiket'];

// ── Excel export helpers ──────────────────────────────────────────────────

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
  const status = b.done ? `Done${b.doneAt ? ` (${b.doneAt})` : ''}` : 'Active';
  const logs = [...(b.log || [])]
    .sort((x, y) => x.date.localeCompare(y.date))
    .map(e => `${e.date}: ${e.action}`);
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
      return [b.guest, `${b.checkIn} → ${b.checkOut}`, b.hotel, b.sales, b.code, b.done ? `Done: ${b.doneAt}` : 'Active', b.notes];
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
      return [b.guest, `${b.checkIn} → ${b.checkOut}`, b.hotel, b.sales, b.code, b.done ? `Done: ${b.doneAt}` : 'Active', b.notes];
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
      return [b.guest, `${b.checkIn} → ${b.checkOut}`, b.hotel, b.sales, b.code, b.done ? `Done: ${b.doneAt}` : 'Active', b.notes];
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
      return [b.guest, (b.tiketDates || []).join(', '), (b.pendamping || []).join(', '), b.sales, b.code, b.done ? `Done: ${b.doneAt}` : 'Active', b.notes];
    },
    sheetName: 'Tiket',
    excelLabels: ['Name', 'Dates', 'Pendamping', 'Progress'],
    excelValues(b) {
      return [b.guest, excelDates(b), (b.pendamping || []).join(', '), excelProgress(b)];
    }
  }
};
