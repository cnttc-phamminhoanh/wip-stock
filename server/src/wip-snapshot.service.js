import { getPool, sql } from "./db.js";
import { moScope, RDS_LINK } from "./report-scope.js";

// Names used by the snapshot; retain compatibility with older remark records.
export function snapshotProcess(value) {
  const key = String(value || "")
    .trim()
    .toUpperCase();
  return (
    {
      "CUT#CUT": "Cut - before print & emb",
      CUT: "Cut - before print & emb",
      PRINT: "Print",
      PRI: "Print",
      EMB: "Embroidery",
      SEW: "Sew",
      SOCK: "Sock",
      SOCKS: "Sock",
      PACKING: "Packing",
      "FIN#FINISHING": "Finishing",
    }[key] ||
    (/^EMB-[A-Z]$/.test(key) ? "Embroidery" : String(value || "").trim())
  );
}

const dateOnly = (value) =>
  value ? new Date(value).toISOString().slice(0, 10) : null;
const normalizedStyle = (value) =>
  String(value || "")
    .replace(/\s+/g, "")
    .toUpperCase();

export function resolveSnapshotUnit(moUnits, style) {
  const units = [...new Set(moUnits.map((row) => row.unit).filter(Boolean))];
  if (units.length === 1) return units[0];
  const matches = moUnits.filter(
    (row) =>
      row.style &&
      normalizedStyle(style).startsWith(normalizedStyle(row.style)),
  );
  const longest = Math.max(
    0,
    ...matches.map((row) => normalizedStyle(row.style).length),
  );
  const matchedUnits = [
    ...new Set(
      matches
        .filter((row) => normalizedStyle(row.style).length === longest)
        .map((row) => row.unit)
        .filter(Boolean),
    ),
  ];
  return matchedUnits.length === 1 ? matchedUnits[0] : null;
}

export async function loadSnapshotOverview() {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT d.id AS stockId, d.mo_no AS mo, d.item_code AS itemCode, d.wo, d.style,
           d.cust_po AS po, d.buyer, d.product_type AS productType,
           d.cust_style AS customerStyle, d.wo_qty AS qty,
           CASE
                WHEN activity.id IS NULL AND d.iss_date IS NOT NULL AND route.isPackingOnly = 1 THEN 'Packing'
                WHEN activity.id IS NULL AND d.iss_date IS NOT NULL THEN 'Material Issue'
                ELSE COALESCE(NULLIF(LTRIM(RTRIM(activity.proc_name)), ''), 'UNCLASSIFIED')
            END AS process,
            CASE
                WHEN activity.id IS NULL AND d.iss_date IS NOT NULL AND route.isPackingOnly = 1 THEN 'Packing'
                WHEN UPPER(LTRIM(RTRIM(activity.proc_name))) = 'GISF'
                  OR UPPER(LTRIM(RTRIM(activity.proc_name))) LIKE 'WAREHOUSE%'
                THEN COALESCE(previous_stage.proc_name,
                    CASE WHEN d.iss_date IS NOT NULL THEN 'Material Issue' ELSE 'UNCLASSIFIED' END)
                WHEN activity.id IS NULL AND d.iss_date IS NOT NULL THEN 'Material Issue'
                ELSE COALESCE(NULLIF(LTRIM(RTRIM(activity.proc_name)), ''), 'UNCLASSIFIED')
            END AS overviewProcess,
            activity.seq, activity.smv, activity.step_no AS stepNo, activity.step_name AS stepName,
           d.iss_date AS issueDate,
           (SELECT x.proc_name AS name, CONVERT(char(10), x.fst_date, 23) AS start,
                   CONVERT(char(10), COALESCE(x.end_date, x.lst_date), 23) AS finish,
                   CAST(x.proc_done AS bit) AS done
            FROM dbo.bi_wip_stock x
            WHERE x.mo_no = d.mo_no AND x.wo = d.wo
              AND (x.item_code = d.item_code OR (x.item_code IS NULL AND d.item_code IS NULL))
              AND NULLIF(LTRIM(RTRIM(x.proc_name)), '') IS NOT NULL
            FOR JSON PATH) AS stageHistory,
            route.isPackingOnly AS isPackingOnly,
            CASE WHEN activity.id IS NULL THEN d.iss_date ELSE activity.fst_date END AS stageStartDate,
           activity.lst_date AS lastSwipeDate, d.age AS ageDays, 
           CASE
                WHEN activity.id IS NULL AND d.iss_date IS NOT NULL THEN DATEDIFF(DAY,d.iss_date,GETDATE())
                ELSE activity.idle
            END AS idleDays,
           activity.max_idle AS maxIdle, activity.qty_in AS inputQty, activity.qty_out AS outputQty, activity.qty_rem AS pendingQty,
           activity.is_cur AS isCurrent, activity.proc_done AS processDone, d.wo_done AS woDone,
           d.status, d.stock_sync AS stockSync, d.ig_sync AS igSync, d.synced_at AS syncedAt
    FROM dbo.bi_wip_stock d
    OUTER APPLY (
        SELECT CASE
            WHEN COUNT(*) > 0
            AND SUM(CASE WHEN UPPER(LTRIM(RTRIM(x.proc_name))) = 'PACKING' THEN 1 ELSE 0 END) = COUNT(*)
            THEN 1 ELSE 0
        END AS isPackingOnly
        FROM dbo.bi_wip_stock x
        WHERE x.mo_no = d.mo_no AND x.wo = d.wo
          AND (x.item_code = d.item_code OR (x.item_code IS NULL AND d.item_code IS NULL))
          AND NULLIF(LTRIM(RTRIM(x.proc_name)), '') IS NOT NULL
          AND UPPER(LTRIM(RTRIM(x.proc_name))) NOT IN ('GISF', 'MATERIAL ISSUE')
          AND UPPER(LTRIM(RTRIM(x.proc_name))) NOT LIKE 'WAREHOUSE%'
    ) route
    OUTER APPLY (
        SELECT TOP 1 x.* FROM dbo.bi_wip_stock x
        WHERE x.mo_no = d.mo_no AND x.wo = d.wo
          AND (x.item_code = d.item_code OR (x.item_code IS NULL AND d.item_code IS NULL))
          AND x.is_cur = 1
          AND (x.fst_date IS NOT NULL OR x.lst_date IS NOT NULL OR x.lst_time IS NOT NULL)
        ORDER BY x.fst_date ASC, x.seq ASC, x.id
    ) activity
      OUTER APPLY (
          SELECT TOP 1 x.proc_name
          FROM dbo.bi_wip_stock x
          WHERE x.mo_no = d.mo_no AND x.wo = d.wo
            AND (x.item_code = d.item_code OR (x.item_code IS NULL AND d.item_code IS NULL))
            AND x.seq < activity.seq
            AND (x.fst_date IS NOT NULL OR x.lst_date IS NOT NULL OR x.lst_time IS NOT NULL)
            AND UPPER(LTRIM(RTRIM(COALESCE(x.proc_name, '')))) <> 'GISF'
            AND UPPER(LTRIM(RTRIM(COALESCE(x.proc_name, '')))) NOT LIKE 'WAREHOUSE%'
            AND NULLIF(LTRIM(RTRIM(x.proc_name)), '') IS NOT NULL
          ORDER BY x.seq DESC, x.lst_time DESC, x.id
      ) previous_stage
      WHERE d.is_ov = 1 AND ISNULL(d.wo_done, 0) = 0
      AND NULLIF(LTRIM(RTRIM(REPLACE(REPLACE(REPLACE(d.wo, CHAR(9), ''), CHAR(10), ''), CHAR(13), ''))), '') IS NOT NULL
      -- No issue-date restriction: include the full snapshot history.
    ORDER BY d.age DESC, activity.idle DESC, d.mo_no, d.wo, d.id;
  `);
  const rows = result.recordset;
  const mos = [...new Set(rows.map((row) => row.mo).filter(Boolean))];
  const unitsByMo = new Map();
  const valuesByMo = new Map();
  const crdByMo = new Map();
  for (let offset = 0; offset < mos.length; offset += 100) {
    const scope = moScope(mos.slice(offset, offset + 100));
    const enrichment = await pool.request().query(`
      SELECT * FROM OPENQUERY([${RDS_LINK}], '
        SELECT DISTINCT sheet_no AS mo, LTRIM(RTRIM(def02)) AS style,
               NULLIF(LTRIM(RTRIM(unit_no)), '''') AS unit
        FROM erp_t8_GI.dbo.sfc_mo2 WHERE sheet_no IN (${scope.remote})
      ');
      SELECT mo_no AS mo, SUM(value) AS value FROM (
        SELECT mo_no, SUM(end_usd) AS value
        FROM [${RDS_LINK}].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
        WHERE mo_no IN (${scope.local})
        GROUP BY mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip
        HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
      ) d GROUP BY mo_no;
      SELECT * FROM OPENQUERY([${RDS_LINK}], '
        SELECT m.sheet_no AS mo, MIN(CAST(o.del_date AS date)) AS crd
        FROM erp_t8_GI.dbo.sfc_mo2 m
        INNER JOIN erp_t8_GI.dbo.sal_order2 o ON o.sheet_no = m.ord_no
        WHERE m.sheet_no IN (${scope.remote})
        GROUP BY m.sheet_no
      ');
    `);
    for (const row of enrichment.recordsets[0]) {
      const list = unitsByMo.get(row.mo) || [];
      list.push(row);
      unitsByMo.set(row.mo, list);
    }
    enrichment.recordsets[1].forEach((row) =>
      valuesByMo.set(row.mo, row.value),
    );
    enrichment.recordsets[2].forEach((row) =>
      crdByMo.set(row.mo, dateOnly(row.crd)),
    );
  }
  // A single read of remark history, bounded to WOs in the current snapshot.
  const remarks = await pool.request().query(`
    SELECT h.id, h.wrk_order AS wo, h.process, h.last_swipe_date AS lastSwipeDate,
           h.remark, h.created_by AS remarkBy, h.created_at AS remarkDate
    FROM dbo.bi_wip_bottleneck_history h
    WHERE h.resolved_date IS NULL AND EXISTS (
      SELECT 1 FROM dbo.bi_wip_stock d WHERE d.wo = h.wrk_order AND d.is_ov = 1
    ) ORDER BY h.created_at DESC, h.id DESC;
  `);
  return rows.map((row) => {
    const remark = remarks.recordset.find(
      (h) =>
        h.wo === row.wo &&
        snapshotProcess(h.process).toUpperCase() ===
          row.process.toUpperCase() &&
        dateOnly(h.lastSwipeDate) === dateOnly(row.lastSwipeDate),
    );
    const age = row.ageDays;
    return {
      ...row,
      // Delivery date is not present in the snapshot; never invent it.
      shipDate: null,
      crd: crdByMo.get(row.mo) ?? null,
      unit: resolveSnapshotUnit(unitsByMo.get(row.mo) || [], row.style),
      moWipValue: valuesByMo.get(row.mo) ?? null,
      stageHistory: JSON.parse(row.stageHistory || "[]"),
      issueDate: dateOnly(row.issueDate),
      stageStartDate: dateOnly(row.stageStartDate),
      lastSwipeDate: dateOnly(row.lastSwipeDate),
      ageLevel:
        age == null || age < 0
          ? null
          : age >= 29
            ? 3
            : age >= 22
              ? 2
              : age >= 15
                ? 1
                : 0,
      remark: remark?.remark ?? null,
      remarkBy: remark?.remarkBy ?? null,
      remarkDate: remark?.remarkDate ?? null,
    };
  });
}

export async function loadSnapshotTimeline(wo, mo) {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("wo", sql.VarChar(100), wo)
    .input("mo", sql.VarChar(50), mo).query(`
    SELECT proc_name AS process, seq, step_no AS stepNo, st_date AS startDate, fst_date AS firstDate, lst_date AS lastDate, end_date AS endDate, 
           transfer_qty AS transferQty, transfer_date AS transferDate, outsource_end_date AS outsourceEndDate,
           qty_in AS inputQty, qty_out AS completedQty, qty_rem AS remainingQty, idle AS idleDays, max_idle AS maxIdle, idle_fr AS idleFrom, idle_to AS idleTo,
           gap AS gapDays, swipe_dates AS swipeDates, is_cur AS isCurrent, proc_done AS processDone, has_data AS hasData, status, synced_at AS syncedAt
    FROM dbo.bi_wip_stock
    WHERE wo = @wo AND mo_no = @mo AND NULLIF(LTRIM(RTRIM(proc_name)), '') IS NOT NULL
    ORDER BY CASE WHEN seq IS NULL THEN 1 ELSE 0 END, seq, id;
  `);
  return result.recordset.map((row) => ({
    ...row,
    process: row.process.trim(),
    startDate: dateOnly(row.startDate),
    firstDate: dateOnly(row.firstDate),
    lastDate: dateOnly(row.lastDate),
    endDate: dateOnly(row.endDate),
    transferDate: dateOnly(row.transferDate),
    outsourceEndDate: dateOnly(row.outsourceEndDate),
    idleFrom: dateOnly(row.idleFrom),
    idleTo: dateOnly(row.idleTo),
  }));
}
