import { state } from './store.js';
import { BOOKING_TYPES, TAB_ORDER, stepText, stepSortKey } from './config.js';
import { db, collection, addDoc } from './firebase.js';
import { loadBookings } from './services.js';
import { renderCurrentView } from './ui.js';

export function exportData(includeIds = false) {
  const all = [
    ...state.bookings.hotel,
    ...state.bookings.mobil,
    ...state.bookings.registrasi,
    ...state.bookings.tiket
  ];
  const payload = includeIds ? all : all.map(({ id, ...rest }) => rest);
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = includeIds
    ? `bookings-backup-${new Date().toISOString().slice(0, 10)}.json`
    : `bookings-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importData(file) {
  if (!file) return;
  if (!confirm("This will ADD all bookings from the file (no duplicates removed). Continue?")) {
    return;
  }
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('Invalid format');
    let count = 0;
    for (const entry of data) {
      if (!entry.type || !entry.guest) continue;
      await addDoc(collection(db, "bookings"), entry);
      count++;
    }
    alert(`Imported ${count} bookings.`);
    await loadBookings();
    renderCurrentView();
  } catch (err) {
    alert('Import failed: ' + err.message);
  }
}

export async function exportExcel(btn) {
  const done = (msg) => {
    if (btn) { btn.disabled = false; btn.textContent = '\u{1F4CA} Export as Excel'; }
    if (msg) alert(msg);
  };

  try {
    if (btn) { btn.disabled = true; btn.textContent = '\u{23F3} Loading library...'; }

    if (!window.XLSX) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
        s.onload = res;
        s.onerror = () => rej(new Error('Failed to load Excel library. Check your internet connection.'));
        document.head.appendChild(s);
      });
    }

    const XLSX = window.XLSX;

    if (btn) { btn.textContent = '\u{23F3} Generating spreadsheet...'; }

    function columnWidth(label, rows, idx) {
      const longest = rows.reduce((max, row) => {
        const cell = String(row[idx] ?? '');
        const longestLine = cell.split('\n').reduce((m, line) => Math.max(m, line.length), 0);
        return Math.max(max, longestLine);
      }, 0);
      return Math.min(70, Math.max(label.length + 2, longest + 2));
    }

    const wb = XLSX.utils.book_new();

    for (const typeKey of TAB_ORDER) {
      const cfg = BOOKING_TYPES[typeKey];
      const all = [...(state.bookings[typeKey] || [])];
      const active = all.filter(b => !b.done)
        .sort((a, b) => (Number(!!a.ready) - Number(!!b.ready)) ||
          ((a.checkIn || a.tiketDates?.[0] || '').localeCompare(b.checkIn || b.tiketDates?.[0] || '')));
      const finished = all.filter(b => b.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
      const rows = [...active, ...finished].map(cfg.excelValues);

      const ws = XLSX.utils.aoa_to_sheet([cfg.excelLabels, ...rows]);
      ws['!cols'] = cfg.excelLabels.map((label, i) => ({ wch: columnWidth(label, rows, i) }));
      XLSX.utils.book_append_sheet(wb, ws, cfg.sheetName);
    }

    XLSX.writeFile(wb, `bookings-${new Date().toISOString().slice(0, 10)}.xlsx`);
    done();
  } catch (e) {
    done('Export failed: ' + (e.message || 'Unknown error'));
    throw e;
  }
}

export async function exportDocx(btn) {
  const done = (msg) => {
    if (btn) { btn.disabled = false; btn.textContent = '\u{1F4C4} Export as Word'; }
    if (msg) alert(msg);
  };

  try {
    if (btn) { btn.disabled = true; btn.textContent = '\u{23F3} Loading library...'; }

    if (!window.docx) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://unpkg.com/docx@8.5.0/build/index.umd.js';
        s.onload = res;
        s.onerror = () => rej(new Error('Failed to load docx library. Check your internet connection.'));
        document.head.appendChild(s);
      });
    }

    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
      HeadingLevel, AlignmentType, BorderStyle, WidthType, ShadingType } = window.docx;

    if (btn) { btn.textContent = '\u{23F3} Generating document...'; }

    const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
    const borders = { top: border, bottom: border, left: border, right: border };
    const cellMargins = { top: 80, bottom: 80, left: 120, right: 120 };

    function makeHeaderRow(labels, colWidths) {
      return new TableRow({
        children: labels.map((label, i) => new TableCell({
          borders, margins: cellMargins,
          width: { size: colWidths[i], type: WidthType.DXA },
          shading: { fill: "1e88e5", type: ShadingType.CLEAR },
          children: [new Paragraph({
            children: [new TextRun({ text: label, bold: true, color: "FFFFFF", size: 22 })]
          })]
        }))
      });
    }

    function buildLogRuns(log) {
      if (!log || !log.length) return [new TextRun({ text: '—', size: 18, color: '999999' })];
      const lines = log.map(stepText).sort((a, b) => stepSortKey(a) - stepSortKey(b));
      const runs = [];
      lines.forEach((line, i) => {
        if (i > 0) runs.push(new TextRun({ break: 1 }));
        runs.push(new TextRun({ text: line, size: 17 }));
      });
      return runs;
    }

    function makeBookingRow(b, valsFn, cols, isDone) {
      const vals = valsFn(b);
      const logCell = new TableCell({
        borders, margins: cellMargins,
        width: { size: cols[cols.length - 1], type: WidthType.DXA },
        children: [new Paragraph({ spacing: { after: 0 }, children: buildLogRuns(b.log) })]
      });
      return new TableRow({
        children: vals.map((val, i) => new TableCell({
          borders, margins: cellMargins,
          width: { size: cols[i], type: WidthType.DXA },
          children: [new Paragraph({ children: [new TextRun({ text: val || '—', size: 20, ...(isDone ? { color: '888888' } : {}) })] })]
        })).concat(logCell)
      });
    }

    function sectionHeading(text) {
      return new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 300, after: 120 },
        children: [new TextRun({ text, bold: true, size: 28 })]
      });
    }

    function noDataPara() {
      return new Paragraph({ children: [new TextRun({ text: 'No entries.', italics: true, color: "999999", size: 20 })] });
    }

    function buildTypeTable(allBookings, cols, labels, valsFn) {
      const active = allBookings.filter(b => !b.done)
        .sort((a, b) => (Number(!!a.ready) - Number(!!b.ready)) ||
          ((a.checkIn || '').localeCompare(b.checkIn || '')));
      const done = allBookings.filter(b => b.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
      if (!active.length && !done.length) return null;
      const rows = [makeHeaderRow(labels, cols)];
      for (const b of active) rows.push(makeBookingRow(b, valsFn, cols, false));
      if (done.length) {
        rows.push(new TableRow({
          children: [new TableCell({
            borders, margins: cellMargins,
            columnSpan: cols.length,
            width: { size: cols.reduce((a, c) => a + c, 0), type: WidthType.DXA },
            shading: { fill: "F5F5F5", type: ShadingType.CLEAR },
            children: [new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ text: '✓ Completed', bold: true, size: 20, color: '666666' })]
            })]
          })]
        }));
        for (const b of done) rows.push(makeBookingRow(b, valsFn, cols, true));
      }
      return new Table({ width: { size: cols.reduce((a, c) => a + c, 0), type: WidthType.DXA }, columnWidths: cols, rows });
    }

    const children = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [new TextRun({ text: 'Booking Tracker — Export', bold: true, size: 36 })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
        children: [new TextRun({ text: `Generated: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, size: 20, color: "777777" })]
      }),
    ];

    for (const [typeKey, cfg] of Object.entries(BOOKING_TYPES)) {
      children.push(sectionHeading(`${cfg.icon} ${cfg.label}`));
      const table = buildTypeTable(state.bookings[typeKey], cfg.docxColumns, cfg.docxLabels, cfg.docxValues);
      children.push(table || noDataPara());
    }

    const doc = new Document({
      styles: {
        default: { document: { run: { font: "Arial", size: 22 } } },
        paragraphStyles: [
          {
            id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
            run: { size: 28, bold: true, font: "Arial", color: "1e88e5" },
            paragraph: { spacing: { before: 300, after: 120 }, outlineLevel: 0 }
          }
        ]
      },
      sections: [{
        properties: {
          page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 } }
        },
        children
      }]
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookings-${new Date().toISOString().slice(0, 10)}.docx`;
    a.click();
    URL.revokeObjectURL(url);
    done();
  } catch (e) {
    done('Export failed: ' + (e.message || 'Unknown error'));
    throw e;
  }
}
