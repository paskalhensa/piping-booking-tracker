export const TAB_ORDER = ['hotel', 'mobil', 'registrasi', 'tiket'];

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
    }
  }
};
