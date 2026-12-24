import ExcelJS from 'exceljs';
import { formatProcessName } from '@/constants/wip';
import type { WipLot } from '@/types/api';

const timelineStages = [
  ['Cut', /^cut(?:ting)?\b/i],
  ['Emb', /^emb(?:roidery)?\b/i],
  ['Sew', /^sew(?:ing)?\b/i],
  ['Out Receipt', /^(warehouse|out(?:source)? receipt)/i],
  ['Finish', /^fin(?:ish(?:ing)?)?\b/i],
] as const;

const outsideRoute = 'N/A';
const missingStage = '——';
const timelineDate = (iso: string) => iso.slice(0, 10).replace(/-/g, '/');

function stageRange(row: WipLot, pattern: RegExp, asOf: string): ExcelJS.CellValue {
  if (!row.stageHistory?.length) return missingStage;
  const matches = row.stageHistory.filter(stage => pattern.test(stage.name.trim()));
  if (!matches.length) return outsideRoute;
  const starts = matches.flatMap(stage => stage.start ? [stage.start] : []);
  if (!starts.length) return missingStage;
  const start = starts.sort()[0];
  const prefix = timelineDate(start) + ' – ';
  if (matches.every(stage => stage.done)) {
    const end = matches.map(stage => stage.finish || stage.start || start).sort().pop()!;
    return prefix + timelineDate(end);
  }
  const days = Math.floor((Date.parse(asOf) - Date.parse(start)) / 86400000);
  if (!Number.isFinite(days) || days < 0) return prefix + 'In progress';
  return { richText: [
    { text: prefix + 'In progress' },
    { text: ' (' + days + 'd)', font: { bold: true, color: { argb: 'FFCC4141' } } },
  ] };
}

export async function createWipWorkbook(rows: WipLot[], asOf: string, filters: string) {
  const book = new ExcelJS.Workbook();
  book.creator = 'WIP Stock Analysis';
  book.created = new Date();
  const summary = book.addWorksheet('Tong quan');
  summary.columns = [{ width: 30 }, { width: 65 }];
  const moValues = new Map<string, number>();
  rows.forEach(row => { moValues.set(row.mo, row.moWipValue ?? 0); });
  summary.addRows([
    ['WIP STOCK ANALYSIS', ''],
    ['Ngay du lieu', asOf], ['Bo loc da ap dung', filters],
    ['So style', new Set(rows.map(row => row.style).filter(Boolean)).size],
    ['So dong WO', rows.length],
    ['Số lượng đơn theo đơn vị', [...rows.reduce((totals, row) => {
      const unit = row.unit || '—'; totals.set(unit, (totals.get(unit) || 0) + row.qty); return totals;
    }, new Map<string, number>())].map(([unit, qty]) => `${qty.toLocaleString('en-US')} ${unit}`).join(' · ')],
    ['Gia tri WIP theo MO (USD)', [...moValues.values()].reduce((sum, value) => sum + value, 0)],
    ['Luu y', 'Số lượng đơn WO từ IGM; đơn vị từ T8. Không phải số lượng tồn thực tế. Giá trị MO tính một lần mỗi MO.'],
    [], ['Cong doan', 'So dong WO'],
  ]);
  const stages = new Map<string, number>();
  rows.forEach(row => stages.set(row.deptId, (stages.get(row.deptId) ?? 0) + 1));
  stages.forEach((count, stage) => summary.addRow([formatProcessName(stage), count]));
  summary.getCell('B7').numFmt = '$#,##0.00';
  summary.getRow(8).height = 42;
  summary.getCell('B8').alignment = { wrapText: true, vertical: 'middle' };
  const dashboard = book.addWorksheet('Theo cong doan', {
    views: [{ showGridLines: false, zoomScale: 80 }],
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  dashboard.columns = [36, 18, 24, 22, 17, 17, 17, 32, 19, 15, 42, 16].map(width => ({ width }));
  dashboard.mergeCells('A1:L1');
  dashboard.getCell('A1').value = 'WIP STOCK ANALYSIS';
  dashboard.getCell('A1').font = { name: 'Calibri', size: 18, bold: true, color: { argb: 'FF1B2432' } };
  dashboard.getRow(1).height = 36;
  dashboard.mergeCells('A2:L2');
  dashboard.getCell('A2').value = `Ngày dữ liệu: ${asOf}  |  ${filters}`;
  dashboard.getCell('A2').font = { name: 'Calibri', size: 10, color: { argb: 'FF64748B' } };
  const groups = new Map<string, WipLot[]>();
  rows.forEach(row => { const group = groups.get(row.deptId) ?? []; group.push(row); groups.set(row.deptId, group); });
  const fill = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
  const gridLine: ExcelJS.Border = { style: 'medium', color: { argb: 'FF333333' } };
  const groupLine: ExcelJS.Border = { style: 'medium', color: { argb: 'FF000000' } };
  const dateValue = (value: string | null) => value ? new Date(`${value}T00:00:00Z`) : null;
  for (const [stage, lots] of groups) {
    dashboard.addRow([]).height = 12;
    const title = dashboard.addRow([`${formatProcessName(stage)}     ${new Set(lots.map(lot => lot.style).filter(Boolean)).size} mã hàng`]);
    dashboard.mergeCells(title.number, 1, title.number, 12);
    title.height = 32;
    title.getCell(1).fill = fill('FFF1F5F9');
    title.getCell(1).font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF1B2432' } };
    title.getCell(1).alignment = { vertical: 'middle', indent: 1 };
    title.getCell(1).border = { top: groupLine, bottom: gridLine, left: groupLine, right: groupLine };
    const header = dashboard.addRow(['MÃ HÀNG / WO', 'Cust PO', 'KHÁCH HÀNG', 'LOẠI SẢN PHẨM', 'SỐ LƯỢNG', 'NGÀY BẮT ĐẦU', 'QUẸT GẦN NHẤT', 'BƯỚC NGHẼN', 'NGÀY CHƯA QUẸT', 'SMV (PHÚT)', 'GHI CHÚ', 'TUỔI TỒN']);
    header.height = 26;
    header.eachCell(cell => {
      cell.fill = fill('FFF1F5FB');
      cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF64748B' } };
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = { top: gridLine, bottom: gridLine, left: gridLine, right: gridLine };
    });
    for (const lot of lots) {
      const row = dashboard.addRow([
        '', lot.po, lot.buyer, lot.productType, lot.qty,
        dateValue(lot.stageStartDate), dateValue(lot.lastSwipeDate), lot.stepName || '—',
        lot.idleDays, lot.smv, lot.remark || '', lot.ageDays,
      ]);
      row.height = Math.max(38, Math.ceil((lot.remark || '').length / 40) * 15 + 12);
      row.eachCell({ includeEmpty: true }, cell => {
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
        cell.fill = fill('FFFFFFFF');
        cell.alignment = { vertical: 'middle', wrapText: true };
        cell.border = { top: gridLine, bottom: gridLine, left: gridLine, right: gridLine };
      });
      row.getCell(1).value = { richText: [
        { text: lot.style || '—', font: { name: 'Calibri', bold: true, size: 11, color: { argb: 'FF0F172A' } } },
        { text: `\n${lot.wo || ''}`, font: { name: 'Calibri', size: 9, color: { argb: 'FF64748B' } } },
      ] };
      row.getCell(5).numFmt = `#,##0" ${String(lot.unit || '—').replace(/"/g, '""')}"`;
      row.getCell(5).font = { name: 'Calibri', size: 10, bold: true };
      [6, 7].forEach(column => { row.getCell(column).numFmt = 'dd/mm/yyyy'; });
      row.getCell(9).numFmt = '0"d"';
      row.getCell(9).alignment = { horizontal: 'center', vertical: 'middle' };
      if (lot.idleDays != null && lot.idleDays > 2) row.getCell(9).font = { bold: true, color: { argb: 'FFD97706' } };
      row.getCell(10).numFmt = '0.0';
      if (lot.remark) {
        row.getCell(11).fill = fill('FFFFF8E6');
        row.getCell(11).font = { name: 'Calibri', size: 10, color: { argb: 'FF946215' } };
      }
      if (lot.level != null && lot.ageDays != null) {
        row.getCell(12).fill = fill(['FF12855A', 'FFEAC84F', 'FFBF5F18', 'FFC0301F'][lot.level]);
        row.getCell(12).font = { name: 'Calibri', size: 10, bold: true, color: { argb: lot.level === 1 ? 'FF43350A' : 'FFFFFFFF' } };
        row.getCell(12).numFmt = '0" NGÀY"';
        row.getCell(12).alignment = { horizontal: 'center', vertical: 'middle' };
      }
    }
  }
  dashboard.pageSetup.printArea = `A1:L${dashboard.rowCount}`;
  book.views = [{ x: 0, y: 0, width: 16000, height: 10000, visibility: 'visible', activeTab: 2, firstSheet: 0 }];
  const detail = book.addWorksheet('Chi tiet WIP', { views: [{ state: 'frozen', ySplit: 2, xSplit: 3 }] });
  detail.columns = [
    { header: 'Style', key: 'style', width: 19 },
    { header: 'WO', key: 'wo', width: 26 },
    { header: 'MO', key: 'mo', width: 19 },
    { header: 'Buyer', key: 'buyer', width: 18 },
    { header: 'Cust PO', key: 'po', width: 18 },
    { header: 'Product Type', key: 'productType', width: 18 },
    { header: 'Qty', key: 'qty', width: 15},
    { header: 'Unit (T8)', key: 'unit', width: 15 },
    { header: 'Current Process', key: 'deptId', width: 20 },
    { header: 'Last swipe date', key: 'lastSwipeDate', width: 21 },
    { header: 'Age (d)', key: 'ageDays', width: 15 },
    { header: 'Current Qty', key: 'currentQty', width: 15 },
    { header: 'Material Issue', key: 'mi', width: 28 },
    ...timelineStages.map(([header]) => ({ header, key: header, width: 32 })),
    { header: 'Idle (days)', key: 'idleDays', width: 15 },
    { header: 'Bottleneck step', key: 'stepName', width: 35 },
    { header: 'SMV (min)', key: 'smv', width: 15 },
    { header: 'Remark', key: 'remark', width: 50 },
    { header: 'Remark by', key: 'remarkBy', width: 20 },
    { header: 'Remark date', key: 'remarkDate', width: 24 },
  ];
  detail.insertRow(1, []);
  const bands = [
    [1, 8, 'Order Information', 'FF39688F'],
    [9, 12, 'Current Status', 'FF2B567E'],
    [13, 18, 'Timeline', 'FF1D456C'],
    [19, detail.columnCount, 'Additional Details', 'FF103254'],
  ] as const;
  detail.getRow(1).height = 32;
  for (const [first, last, label, color] of bands) {
    detail.mergeCells(1, first, 1, last);
    const cell = detail.getCell(1, first);
    cell.value = label;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
    cell.font = { name: 'Calibri', bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  }
  rows.forEach((row, index) => {
    const record = detail.addRow({ ...row,
      currentQty: row.pendingQty ?? (row.deptId === 'Material Issue' ? row.qty : null),
      lastSwipeDate: dateValue(row.lastSwipeDate),
      remarkDate: dateValue(row.remarkDate?.slice(0, 10) ?? null),
      mi: row.issueDate ? [timelineDate(row.issueDate), timelineDate(row.issueDate)].join(' – ') : missingStage,
      ...Object.fromEntries(timelineStages.map(([key, pattern]) => [key, stageRange(row, pattern, asOf)])),
      deptId: formatProcessName(row.deptId),
    });
    record.height = 32;
    for (let columnNumber = 1; columnNumber <= detail.columnCount; columnNumber++) {
      const cell = record.getCell(columnNumber);
      cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF334155' } };
      cell.alignment = { vertical: 'middle', wrapText: columnNumber > 2 };
      if (columnNumber >= bands[2][0] && columnNumber <= bands[2][1]) {
        cell.alignment = { ...cell.alignment, horizontal: 'center' };
      }
      if (cell.value === outsideRoute) {
        cell.font = { ...cell.font, italic: true, color: { argb: 'FF52677C' } };
      } else if (cell.value === missingStage) {
        cell.font = { ...cell.font, bold: true };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      }
      if (index % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    }
    if (row.level != null) record.getCell('ageDays').fill = {
      type: 'pattern', pattern: 'solid', fgColor: { argb: ['FFE7F6ED', 'FFFFF6DA', 'FFFFEDDF', 'FFFDEAEA'][row.level] },
    };
  });
  ['lastSwipeDate', 'remarkDate'].forEach(key => { detail.getColumn(key).numFmt = 'yyyy/mm/dd'; });
  detail.getColumn('qty').numFmt = '#,##0';
  detail.getColumn('smv').numFmt = '0.00';
  detail.getColumn('currentQty').numFmt = '#,##0';
  detail.autoFilter = { from: 'A2', to: detail.getCell(2, detail.columnCount).address };
  for (const row of [summary.getRow(1), summary.getRow(10), detail.getRow(2)]) {
    row.height = 28;
    row.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDF1F9' } };
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1B2432' } };
      cell.alignment = { vertical: 'middle', wrapText: true };
    });
  }
  detail.getRow(2).height = 36;
  detail.getRow(2).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3F1FF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  return book;
}

export async function downloadWipExcel(rows: WipLot[], asOf: string, filters: string) {
  const book = await createWipWorkbook(rows, asOf, filters);
  const data = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([data as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `WIP-Stock-${asOf}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
