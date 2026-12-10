import { getPool } from './db.js';
import { openQueryLiteral } from './report-scope.js';

// Read-only, line-level relationship. A WO can legitimately have several ERP lines.
export async function getOutsourcedProcesses(mo, wo) {
  if (!String(mo ?? '').trim() || !String(wo ?? '').trim()) return [];
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT DISTINCT process, processName, closeType,
           moLineId, contractNo, contractLineId, orderNo
    FROM OPENQUERY([RDS], '
      SELECT p.def02 AS process, p.pro_name AS processName,
             hd.close_type AS closeType, wo.sheet_id AS moLineId,
             hd.sheet_no AS contractNo, hd.sheet_id AS contractLineId,
             wo.ord_no AS orderNo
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
