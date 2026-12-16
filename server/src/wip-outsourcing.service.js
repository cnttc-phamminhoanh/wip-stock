import { getPool } from './db.js';
import { openQueryLiteral, RDS_LINK } from './report-scope.js';

// Read-only, line-level relationship. A WO can legitimately have several ERP lines.
export async function getOutsourcedProcesses(mo, wo) {
  if (!String(mo ?? '').trim() || !String(wo ?? '').trim()) return [];
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT DISTINCT process, processName, closeType,
           moLineId, contractNo, contractLineId, orderNo, sheetQty, unitNo
    FROM OPENQUERY([${RDS_LINK}], '
      SELECT p.def02 AS process, p.pro_name AS processName,
             hd.close_type AS closeType, wo.sheet_id AS moLineId,
             hd.sheet_no AS contractNo, hd.sheet_id AS contractLineId,
             wo.ord_no AS orderNo, hd.sheet_qty AS sheetQty, hd.unit_no AS unitNo
      FROM erp_t8_GI.dbo.sfc_mo2 wo
      INNER JOIN erp_t8_GI.dbo.sfc_mo1 wh
        ON wh.sheet_no = wo.sheet_no AND wh.sheet_kind = ''0''
      INNER JOIN erp_t8_GI.dbo.sfc_mo2 hd
        ON hd.mo_no0 = wo.sheet_no AND hd.mo_id0 = wo.sheet_id
       AND hd.ord_no = wo.ord_no
      INNER JOIN erp_t8_GI.dbo.sfc_mo1 hh
        ON hh.sheet_no = hd.sheet_no AND hh.sheet_kind = ''1''
      INNER JOIN erp_t8_GI.dbo.bas_pro p ON p.pro_no = hd.pro_no
      WHERE wo.sheet_no = ${openQueryLiteral(String(mo).trim())}
        AND LTRIM(RTRIM(wo.def16)) = ${openQueryLiteral(String(wo).trim())}
        AND NULLIF(LTRIM(RTRIM(wo.ord_no)), '''') IS NOT NULL
        AND NULLIF(LTRIM(RTRIM(p.def02)), '''') IS NOT NULL
    ')
  `);
  // Supplier codes are intentionally not inferred from MO-level control rows.
  return result.recordset;
}

export function outsourcingQuantity(records) {
  // Quantity only: equivalent to contractNo LIKE '%WF%'. Other contracts still
  // participate in outsourcing identification and completion status.
  const quantityRecords = records.filter(row => String(row.contractNo ?? '').toUpperCase().includes('WF'));
  const lines = new Map(quantityRecords.map(row => [JSON.stringify([row.contractNo, row.contractLineId]), row]));
  const quantities = [...lines.values()].map(row => row.sheetQty == null ? null : Number(row.sheetQty));
  if (!quantities.length || quantities.some(qty => qty === null || !Number.isFinite(qty))) return null;
  return quantities.reduce((sum, qty) => sum + qty, 0);
}

export function outsourcingQuantities(records) {
  const lines = new Map(records
    .filter(row => String(row.contractNo ?? '').toUpperCase().includes('WF'))
    .map(row => [JSON.stringify([row.contractNo, row.contractLineId]), row]));
  const groups = new Map();
  for (const row of lines.values()) {
    const unit = String(row.unitNo ?? '').trim();
    const group = groups.get(unit) ?? { unit: unit || null, qty: 0 };
    const qty = row.sheetQty == null ? null : Number(row.sheetQty);
    group.qty = group.qty === null || qty === null || !Number.isFinite(qty) ? null : group.qty + qty;
    groups.set(unit, group);
  }
  return [...groups.values()];
}  

export function outsourceReceiptQuantity(records, unitNo) {
  const unit = String(unitNo ?? '').trim().toUpperCase();
  if (!unit) return null;

  const quantityRecords = records.filter(row => {
    const code = String(row.contractNo ?? '').toUpperCase();
    return code.includes('WF') ||
           code.includes('GIGA') ||
           code.includes('GIGD');
  });

  const lines = new Map(quantityRecords.map(row => [
    JSON.stringify([row.contractNo, row.contractLineId]), row
  ]));

  const rows = [...lines.values()];

  if (!rows.length || rows.some(row =>
    String(row.unitNo ?? '').trim().toUpperCase() !== unit ||
    row.sheetQty == null ||
    !Number.isFinite(Number(row.sheetQty)) ||
    Number(row.sheetQty) < 0
  )) return null;

  return rows.reduce((sum, row) => sum + Number(row.sheetQty), 0);
}