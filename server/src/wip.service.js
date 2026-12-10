import { getOutsourcedProcesses } from './wip-outsourcing.service.js';
import { getPool, sql } from "./db.js";
import { openQueryLiteral } from "./report-scope.js";
// Legacy IGM rollback: restore this import and uncomment the two legacy sections;
// remove the loadOverviewData/getTimelineData aliases from the snapshot import.
// import { REPORT_DAYS, moScope } from './report-scope.js';
import {
  loadSnapshotOverview as loadOverviewData,
  loadSnapshotTimeline as getTimelineData,
  snapshotProcess,
} from "./wip-snapshot.service.js";

export const WIP_LEVEL_KEYS = ["green", "yellow", "orange", "red"];
export const WIP_BLOCK_MIN_DAYS = 2;
export const WIP_REMARK_MAX = 120;

export async function updateRemark({ wo, process, remark, user }) {
  // Reuse the server snapshot that supplied the dashboard instead of querying
  // both linked ERP servers again for each note. Refresh snapshots over 5 min.
  const rows =
    overviewCache && overviewCache.expires + 240_000 > Date.now()
      ? await overviewCache.promise
      : await getOverviewData(await getAsOf());
  const current = rows.find((row) => row.wo === wo && row.process === process);
  if (!current || process === "UNCLASSIFIED" || process === "Material Issue") {
    const error = new Error("WO or Process not found in current WIP");
    error.status = 404;
    error.code = "NOT_FOUND";
    throw error;
  }
  const pool = await getPool();
  const result = await pool
    .request()
    .input("mo", sql.VarChar(50), current.mo)
    .input("wo", sql.VarChar(100), current.wo)
    .input("process", sql.NVarChar(100), current.process)
    .input("stepNo", sql.Int, current.stepNo ?? null)
    .input("idleDays", sql.Int, current.idleDays ?? null)
    .input("lastSwipeDate", sql.Date, current.lastSwipeDate ?? null)
    .input("remark", sql.NVarChar(1000), remark)
    .input("user", sql.NVarChar(100), user).query(`
      INSERT INTO dbo.bi_wip_bottleneck_history
        (mo_no, wrk_order, process, step_no, idle_days,
         last_swipe_date, remark, created_by)
      OUTPUT INSERTED.id, INSERTED.remark,
             INSERTED.created_by AS remarkBy,
             INSERTED.created_at AS remarkDate
      VALUES (@mo, @wo, @process, @stepNo, @idleDays,
              @lastSwipeDate, @remark, @user)
    `);
  const saved = result.recordset[0];
  current.remark = saved.remark;
  current.remarkBy = saved.remarkBy;
  current.remarkDate = saved.remarkDate;
  return { stockId: Number(current.stockId), wo, process, ...saved };
}

// const LEVEL_CASE = `CASE
//     WHEN DATEDIFF(day, s.IssueDate, @asOf) >= 29 THEN 3
//     WHEN DATEDIFF(day, s.IssueDate, @asOf) >= 22 THEN 2
//     WHEN DATEDIFF(day, s.IssueDate, @asOf) >= 15 THEN 1
//     ELSE 0 END`;

// const STOCK_COLUMNS = `
//   s.StockID AS stockId,
//   s.DeptID AS deptId,
//   d.NameEN AS deptName,
//   d.Seq AS seq,
//   s.Style AS style,
//   s.WO AS wo,
//   s.PO AS po,
//   s.Buyer AS buyer,
//   s.FamilyCode AS familyCode,
//   pt.ProductType AS productType,
//   s.Qty AS qty,
//   s.Unit AS unit,
//   s.SMV AS smv,
//   s.StepName AS stepName,
//   CONVERT(char(10), s.IssueDate, 23) AS issueDate,
//   CONVERT(char(10), s.StageStartDate, 23) AS stageStartDate,
//   CONVERT(char(10), s.LastSwipeDate, 23) AS lastSwipeDate,
//   CONVERT(char(10), s.LastestDate, 23) AS lastestDate,
//   CONVERT(char(10), s.ClosedAt, 23) AS closedAt,
//   DATEDIFF(day, s.IssueDate, @asOf) AS ageDays,
//   CASE WHEN s.LastSwipeDate IS NULL THEN 0
//        ELSE DATEDIFF(day, s.LastSwipeDate, @asOf) END AS idleDays,
//   DATEDIFF(day, s.LastestDate, @asOf) AS lateDays,
//   CAST(CAST(s.Qty * ISNULL(s.UnitPrice, 0) AS decimal(18, 2)) AS float) AS usd,
//   ${LEVEL_CASE} AS ageLevel,
//   CAST(s.IsDuplicate AS int) AS isDuplicate,
//   NULLIF(LTRIM(RTRIM(s.Remark)), '') AS remark`;

// const FROM_STOCK = `
//   FROM wip.bi_stock s
//   JOIN dim.department d ON d.DeptID = s.DeptID
//   JOIN dim.product_type pt ON pt.FamilyCode = s.FamilyCode`;

const number = (value) =>
  value === null || value === undefined ? 0 : Number(value);

const nullableNumber = (value) => (value == null ? null : Number(value));

const toLot = (row) => ({
  stockId: nullableNumber(row.stockId),
  mo: row.mo,
  deptId: /^cut(?:$|[ #\-])/i.test(String(row.process || "").trim())
    ? "CUT"
    : row.process,
  deptName: row.process,
  seq: null,

  style: row.style,
  customerStyle: row.customerStyle,
  wo: row.wo,
  po: row.po,
  buyer: row.buyer,
  familyCode: null,
  productType: row.productType,

  qty: nullableNumber(row.qty),
  unit: row.unit,
  smv: nullableNumber(row.smv),
  stepNo: nullableNumber(row.stepNo),
  stepName: row.stepName,
  stepSMV: nullableNumber(row.stepSMV),

  issueDate: row.issueDate,
  stageStartDate: row.stageStartDate,
  lastSwipeDate: row.lastSwipeDate,
  lastestDate: row.lastSwipeDate,
  shipDate: row.shipDate,
  crd: row.crd ?? null,

  ageDays: nullableNumber(row.ageDays),
  idleDays: nullableNumber(row.idleDays),
  lateDays: null,
  level: nullableNumber(row.ageLevel),

  usd: null,
  moWipValue: nullableNumber(row.moWipValue),

  inputQty: nullableNumber(row.inputQty),
  outputQty: nullableNumber(row.outputQty),
  pendingQty: nullableNumber(row.pendingQty),
  stepPendingQty: nullableNumber(row.stepPendingQty),
  status: row.status ?? null,
  isCurrent: row.isCurrent ?? false,
  processDone: row.processDone ?? false,
  syncedAt: row.syncedAt ?? null,

  isDuplicate: false,
  remark: row.remark ?? null,
  remarkDate: row.remarkDate ?? null,
  remarkBy: row.remarkBy ?? null,
});

const dayDiff = (from, to) => {
  if (!from || !to) return null;

  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86400000,
  );
};

export async function getAsOf() {
  const pool = await getPool();

  const result = await pool.request().query(`
    SELECT CONVERT(char(10), GETDATE(), 23) AS asOf
  `);

  return result.recordset[0].asOf;
}

let overviewCache = null;
async function getOverviewData(asOf) {
  if (overviewCache?.asOf === asOf && overviewCache.expires > Date.now())
    return overviewCache.promise;
  const entry = { asOf, expires: Infinity, promise: null };
  entry.promise = loadOverviewData(asOf)
    .then((rows) => {
      entry.expires = Date.now() + 60_000;
      return rows;
    })
    .catch((error) => {
      if (overviewCache === entry) overviewCache = null;
      throw error;
    });
  overviewCache = entry;
  return entry.promise;
}

// LEGACY IGM SOURCE ? retained for manual rollback; not executed.
// async function loadOverviewData(asOf) {
//   const pool = await getPool();
//   // Scope by the actual first material issue, keeping full scan history.
//   const eligible = await pool.request()
//     .input('asOf', sql.Date, asOf)
//     .input('days', sql.Int, REPORT_DAYS)
//     .query(`
//       SELECT d.mo_no
//       FROM [RDS].erp_t8_GI.dbo.scm_out2 d
//       JOIN [RDS].erp_t8_GI.dbo.scm_out1 h ON h.sheet_no = d.sheet_no
//       WHERE h.sheet_type = 'WLAGI' AND h.check_date IS NOT NULL
//         AND EXISTS (SELECT 1 FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT w WHERE w.mo_no = d.mo_no)
//       GROUP BY d.mo_no
//       HAVING MIN(h.check_date) >= DATEADD(day, 1 - @days, @asOf)
//         AND MIN(h.check_date) < DATEADD(day, 1, @asOf)
//     `);
//   const mos = eligible.recordset.map(row => row.mo_no).filter(Boolean);
//   const rows = [];
//   // Keep each remote OPENQUERY bounded to a small set of manufacturing orders.
//   for (let offset = 0; offset < mos.length; offset += 100) {
//     rows.push(...await getOverviewBatch(asOf, mos.slice(offset, offset + 100)));
//   }
//   return rows.sort((a, b) => (b.ageDays ?? -1) - (a.ageDays ?? -1) || (b.idleDays ?? -1) - (a.idleDays ?? -1));
// }
//
// async function getOverviewBatch(asOf, mos) {
//   const scope = moScope(mos);
//   const pool = await getPool();
//
//   const result = await pool.request().input("asOf", sql.Date, asOf).query(`
//       ;WITH WIP_MO AS (
// SELECT mo_no, SUM(end_usd) AS WIPValue
//             FROM (
//                 SELECT mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip,
//                        SUM(end_qty) AS end_qty, SUM(end_usd) AS end_usd
//                 FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
//                 WHERE mo_no IN (${scope.local})
//                 GROUP BY mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip
//                 HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
//             ) d
//             GROUP BY mo_no
// ),
// IssueData AS (
// SELECT d.mo_no, CAST(MIN(h.check_date) AS DATE) AS IssueDate
//             FROM [RDS].erp_t8_GI.dbo.scm_out2 d
//             JOIN [RDS].erp_t8_GI.dbo.scm_out1 h ON h.sheet_no = d.sheet_no
//             WHERE h.sheet_type = 'WLAGI' AND h.check_date IS NOT NULL AND d.mo_no IN (${scope.local}) AND h.check_date < DATEADD(day, 1, @asOf)
//             GROUP BY d.mo_no
// ),
// UnitData AS (
//     SELECT * FROM OPENQUERY([RDS], '
//       SELECT DISTINCT sheet_no AS MO, LTRIM(RTRIM(def02)) AS StyleT8,
//              NULLIF(LTRIM(RTRIM(unit_no)), '''') AS Unit
//       FROM erp_t8_GI.dbo.sfc_mo2
//       WHERE sheet_no IN (${scope.remote})
//     ')
// ),
// WOData AS (
// SELECT * FROM OPENQUERY(IGARMENT, '
//                 SELECT WrkOrderID, TRIM(ExtField07) AS MO, TRIM(WrkOrder) AS WrkOrder, TRIM(Style) AS Style,
//                        TRIM(ExtField10) AS CustomerStyle, OrderNo AS PO, Buyer, ExtField01 AS ProductType,
//                        ExtField09 AS ItemCode, Qty AS OrderQty, ShipDate
//                 FROM pywrkord
//                 WHERE ExtField07 IN (${scope.remote})
//             ')
// ),
// RoutingData AS (
// SELECT * FROM OPENQUERY(IGARMENT, '
//                 SELECT TRIM(WrkOrder) AS WrkOrder, TRIM(Process) AS Process, StepNo, NextStep,
//                        Description AS StepName, FirstStep, LastStep, StepTime AS SMV
//                 FROM pywrkstp
//                 WHERE WrkOrder IN (SELECT WrkOrder FROM pywrkord WHERE ExtField07 IN (${scope.remote}))
//             ')
// ),
// ScanData AS (
// SELECT TRIM(WrkOrder) AS WrkOrder, StepNo,
//                    CAST(MIN(RegDate) AS DATE) AS FirstDate, CAST(MAX(RegDate) AS DATE) AS LastDate,
//                    SUM(Qty) AS ScanQty
//             FROM OPENQUERY(IGARMENT, '
//                 SELECT WrkOrder, StepNo, RegDate, Qty
//                 FROM pyregsum
//                 WHERE WrkOrder IN (SELECT WrkOrder FROM pywrkord WHERE ExtField07 IN (${scope.remote}))
//             ')
//             GROUP BY TRIM(WrkOrder), StepNo
// ),
// StepData AS (
// SELECT w.WrkOrderID, w.MO, w.WrkOrder, w.Style, w.CustomerStyle, w.PO, w.Buyer,
//                    w.ProductType, w.ItemCode, w.OrderQty, w.ShipDate,
//                    s.Process, s.StepNo, s.NextStep, s.StepName, s.FirstStep, s.LastStep, s.SMV,
//                    r.FirstDate, r.LastDate, ISNULL(r.ScanQty, 0) AS ScanQty
//             FROM WOData w
//             LEFT JOIN RoutingData s ON w.WrkOrder COLLATE DATABASE_DEFAULT = s.WrkOrder COLLATE DATABASE_DEFAULT
//             LEFT JOIN ScanData r ON s.WrkOrder COLLATE DATABASE_DEFAULT = r.WrkOrder COLLATE DATABASE_DEFAULT
//                 AND s.StepNo = r.StepNo
// ),
// ProcessData AS (
//                 SELECT WrkOrder, Process, OrderQty, MIN(FirstDate) AS FirstDate, MAX(LastDate) AS LastDate,
//                        SUM(SMV) AS StageSMV,
//                        SUM(CASE WHEN FirstStep = 1 THEN ScanQty ELSE 0 END) AS InputQty,
//                        SUM(CASE WHEN LastStep = 1 THEN ScanQty ELSE 0 END) AS OutputQty,
//                        SUM(CASE WHEN FirstStep = 1 THEN 1 ELSE 0 END) AS FirstStepCount,
//                        SUM(CASE WHEN LastStep = 1 THEN 1 ELSE 0 END) AS LastStepCount
//                 FROM StepData
//                 WHERE Process IS NOT NULL
//                 GROUP BY WrkOrder, Process, OrderQty
//             ),
//             StageRanked AS (
//                 SELECT *, InputQty - OutputQty AS PendingQty, DATEDIFF(day, LastDate, @asOf) AS IdleDays,
//                        ROW_NUMBER() OVER (PARTITION BY WrkOrder ORDER BY InputQty - OutputQty DESC,
//                            DATEDIFF(day, LastDate, @asOf) DESC, FirstDate, Process) AS rn
//                 FROM ProcessData
//                 WHERE FirstDate IS NOT NULL AND FirstStepCount = 1 AND LastStepCount = 1
//                   AND OrderQty > 0 AND OutputQty < OrderQty AND InputQty > OutputQty
//                   AND Process NOT LIKE 'WAREHOUSE%'
//             ),
//             StepRanked AS (
//                 SELECT c.WrkOrder, c.Process, c.StepNo, c.StepName, c.SMV AS StepSMV,
//                        p.ScanQty - c.ScanQty AS StepPendingQty,
//                        ROW_NUMBER() OVER (PARTITION BY c.WrkOrder, c.Process ORDER BY p.ScanQty - c.ScanQty DESC,
//                            DATEDIFF(day, c.LastDate, @asOf) DESC, c.StepNo) AS rn
//                 FROM StepData c
//                 JOIN StepData p ON p.WrkOrder = c.WrkOrder AND p.Process = c.Process AND p.NextStep = c.StepNo
//                 WHERE p.ScanQty > c.ScanQty
//             )
// SELECT w.WrkOrderID AS stockId, m.mo_no AS mo, w.Style AS style, w.CustomerStyle AS customerStyle,
//                    w.WrkOrder AS wo, w.PO AS po, w.Buyer AS buyer, w.ProductType AS productType,
//                    w.ItemCode AS itemCode, w.OrderQty AS qty,
//                    CASE WHEN mu.UnitCount = 1 THEN mu.Unit ELSE u.Unit END AS unit,
//                    COALESCE(s.Process, 'UNCLASSIFIED') AS process, s.StageSMV AS smv,
//                    b.StepNo AS stepNo, b.StepName AS stepName, b.StepSMV AS stepSMV,
//                    CONVERT(char(10), i.IssueDate, 23) AS issueDate,
//                    CONVERT(char(10), CASE WHEN s.Process IN ('CUT','CUT#CUT') THEN i.IssueDate ELSE s.FirstDate END, 23) AS stageStartDate,
//                    CONVERT(char(10), s.LastDate, 23) AS lastSwipeDate, CONVERT(char(10), w.ShipDate, 23) AS shipDate,
//                    DATEDIFF(day, i.IssueDate, @asOf) AS ageDays, s.IdleDays AS idleDays,
//                    s.InputQty AS inputQty, s.OutputQty AS outputQty, s.PendingQty AS pendingQty,
//                    b.StepPendingQty AS stepPendingQty, m.WIPValue AS moWipValue,
//                    h.remark AS remark, h.created_at AS remarkDate, h.created_by AS remarkBy,
//                    CASE WHEN i.IssueDate IS NULL OR i.IssueDate > @asOf THEN NULL
//                         WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 29 THEN 3
//                         WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 22 THEN 2
//                         WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 15 THEN 1
//                         ELSE 0 END AS ageLevel
//             FROM WIP_MO m
//             LEFT JOIN WOData w ON m.mo_no COLLATE DATABASE_DEFAULT = w.MO COLLATE DATABASE_DEFAULT
//             OUTER APPLY (
//               SELECT COUNT(DISTINCT d.Unit) AS UnitCount, MAX(d.Unit) AS Unit
//               FROM UnitData d
//               WHERE d.MO COLLATE DATABASE_DEFAULT = w.MO COLLATE DATABASE_DEFAULT
//             ) mu
//             OUTER APPLY (
//               SELECT TOP 1 CASE WHEN COUNT(DISTINCT d.Unit) = 1 THEN MAX(d.Unit) END AS Unit
//               FROM UnitData d
//               WHERE d.MO COLLATE DATABASE_DEFAULT = w.MO COLLATE DATABASE_DEFAULT
//                 AND NULLIF(REPLACE(d.StyleT8, ' ', ''), '') IS NOT NULL
//                 AND LEFT(REPLACE(w.Style, ' ', ''), LEN(REPLACE(d.StyleT8, ' ', ''))) COLLATE DATABASE_DEFAULT
//                     = REPLACE(d.StyleT8, ' ', '') COLLATE DATABASE_DEFAULT
//               GROUP BY LEN(REPLACE(d.StyleT8, ' ', ''))
//               ORDER BY LEN(REPLACE(d.StyleT8, ' ', '')) DESC
//             ) u
//             LEFT JOIN IssueData i ON m.mo_no = i.mo_no
//             LEFT JOIN StageRanked s ON w.WrkOrder = s.WrkOrder AND s.rn = 1
//             LEFT JOIN StepRanked b ON s.WrkOrder = b.WrkOrder AND s.Process = b.Process
//                  AND b.rn = 1 AND s.IdleDays > 2 AND s.PendingQty > 0
//             OUTER APPLY (
//                 SELECT TOP 1 h.remark, h.created_at, h.created_by
//                 FROM dbo.bi_wip_bottleneck_history h
//                 WHERE h.wrk_order = w.WrkOrder COLLATE DATABASE_DEFAULT
//                   AND h.process = s.Process COLLATE DATABASE_DEFAULT
//                   AND h.last_swipe_date = s.LastDate AND h.resolved_date IS NULL
//                   AND s.IdleDays > 2 AND s.PendingQty > 0
//                 ORDER BY h.created_at DESC, h.id DESC
//             ) h
//             ORDER BY ageDays DESC, idleDays DESC;
// `);
//
//   return result.recordset;
// }
//
//
async function openRowsAuditFilter(audit) {
  return audit ? "" : "AND s.IsDuplicate = 0";
}

export async function getSummary(audit) {
  const asOf = await getAsOf();
  const rows = (await getOverviewData(asOf)).map(toLot);

  const summarize = (items) => ({
    styles: new Set(items.map((r) => r.style).filter(Boolean)).size,
    qty: items.reduce((sum, r) => sum + number(r.qty), 0),
  });

  const pool = await getPool();

  const stockResult = await pool.request().input("asOf", sql.Date, asOf).query(`
      ;with completed_mo as (
          select mo_no
          from dbo.bi_wip_data
          where is_ov = 1
          group by mo_no
          having min(cast(isnull(wo_done,0) as int)) = 1
      )
      select
          sum(case when datediff(day,s.made_lot_date,@asOf) <= 14
              then s.end_usd else 0 end) as green,
          sum(case when datediff(day,s.made_lot_date,@asOf) between 15 and 21
              then s.end_usd else 0 end) as yellow,
          sum(case when datediff(day,s.made_lot_date,@asOf) between 22 and 28
              then s.end_usd else 0 end) as orange,
          sum(case when datediff(day,s.made_lot_date,@asOf) >= 29
              then s.end_usd else 0 end) as red,
          sum(s.end_usd) as totalUsd
      from dbo.bi_stock s
      where s.st_name = 'WIP'
      and not exists (
          select 1 from completed_mo c where c.mo_no = s.mo_no
      )
  `);

  const stockValue = stockResult.recordset[0];
  const totalUsd = number(stockValue.totalUsd);

  const buckets = WIP_LEVEL_KEYS.map((key, level) => {
    const items = rows.filter((r) => r.level === level);
    const usd = number(stockValue[key]);

    return {
      level,
      key,
      ...summarize(items),
      usd,
      percentage: totalUsd > 0 ? (usd / totalUsd) * 100 : 0,
      stageCount: new Set(items.map((r) => r.deptId)).size,
    };
  });

  const priority = [
    "material issue",
    "cut",
    "print",
    "embroidery",
    "sock",
    "sew",
    "finishing",
    "packing",
    "j material",
    "plastic component",
  ];
  const rank = (name) => {
    const index = priority.indexOf(
      String(name || "")
        .trim()
        .toLowerCase(),
    );
    return index < 0 ? priority.length : index;
  };
  const processList = [...new Set(rows.map((r) => r.deptId))].sort(
    (a, b) => rank(a) - rank(b),
  );

  const stages = processList.map((id, index) => {
    const items = rows.filter((r) => r.deptId === id);
    const levels = WIP_LEVEL_KEYS.map(
      (_, level) => items.filter((r) => r.level === level).length,
    );

    return {
      id,
      seq: index + 1,
      nameEn: id,
      steps: [],
      ...summarize(items),
      usd: null,
      levels,
      dupCount: 0,
      maxLevel: Math.max(0, ...items.map((r) => r.level ?? 0)),
    };
  });

  return {
    asOf,
    buckets,
    stages,
    dupCount: 0,
    totalStyles: summarize(rows).styles,
    totalUsd,
  };
}

export async function getLots({ level, q, audit } = {}) {
  const asOf = await getAsOf();
  let rows = (await getOverviewData(asOf)).map(toLot);

  const keyword = String(q || "")
    .trim()
    .toLowerCase();
  const levelValue = level == null || level === "" ? null : Number(level);

  if (levelValue !== null && !Number.isNaN(levelValue)) {
    rows = rows.filter((row) => row.level === levelValue);
  }

  if (keyword) {
    rows = rows.filter((row) =>
      [row.style, row.wo, row.po, row.mo, row.customerStyle].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(keyword),
      ),
    );
  }

  rows.sort(
    (a, b) =>
      (b.level ?? -1) - (a.level ?? -1) ||
      (b.ageDays ?? -1) - (a.ageDays ?? -1) ||
      (b.idleDays ?? -1) - (a.idleDays ?? -1),
  );

  return { asOf, rows };
}

async function getNplData(mo, current) {
  const pool = await getPool();

  const result = await pool.request().input("mo", sql.VarChar(50), mo).query(`
      SELECT goods_type_desc AS category, goods_no AS itemCode,
             goods_name AS itemName, NULL AS lotNo, unit_no AS unit,
             SUM(end_qty) AS qty, SUM(end_usd) AS amount
      FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
      WHERE mo_no = @mo
      GROUP BY goods_type_desc, goods_no, goods_name,
               effect_no, unit_no, mo_no, goods_no_cip
      HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
      ORDER BY goods_type_desc, goods_no
    `);

  const lines = result.recordset.map((r, index) => ({
    seq: index + 1,
    category: r.category,
    itemCode: r.itemCode,
    itemName: r.itemName,
    lotNo: r.lotNo,
    unit: r.unit,
    qty: number(r.qty),
    amount: number(r.amount),
  }));

  return {
    mo,
    scope: "MO",
    style: current.style,
    orderQty: current.qty,
    lines,
    totalAmount:
      Math.round(lines.reduce((sum, r) => sum + r.amount, 0) * 100) / 100,
    categoryCount: new Set(lines.map((r) => r.category)).size,
  };
}

// LEGACY IGM SOURCE ? retained for manual rollback; not executed.
// async function getTimelineData(wo) {
//   const pool = await getPool();
//   const remoteWo = openQueryLiteral(wo);
//
//   const result = await pool.request().input("wo", sql.VarChar(100), wo).query(`
//       ;WITH Routing AS (
//         SELECT * FROM OPENQUERY(IGARMENT, '
//           SELECT WrkOrder, SeqNo, StepNo, TRIM(Process) AS Process,
//                  Description AS StepName, StepTime AS SMV, FirstStep, LastStep, NextStep
//           FROM pywrkstp
//           WHERE WrkOrder = ${remoteWo}
//         ')
//       ),
//       Swipe AS (
//         SELECT * FROM OPENQUERY(IGARMENT, '
//           SELECT DISTINCT WrkOrder, StepNo, DATE(RegDate) AS SwipeDate
//           FROM pyregsum
//           WHERE WrkOrder = ${remoteWo}
//         ')
//       ),
//       BundleData AS (
//         SELECT * FROM OPENQUERY(IGARMENT, '
//           SELECT WrkOrder, BundleNo, Qty
//           FROM pybundle
//           WHERE WrkOrder = ${remoteWo}
//             AND BundleNo > 0
//         ')
//       ),
//       TicketData AS (
//         SELECT * FROM OPENQUERY(IGARMENT, '
//           SELECT WrkOrder, BundleNo, StepNo
//           FROM pytckreg
//           WHERE WrkOrder = ${remoteWo} AND BundleNo > 0
//           UNION
//           SELECT WrkOrder, BundleNo, StepNo
//           FROM pywrktck
//           WHERE WrkOrder = ${remoteWo} AND BundleNo > 0
//         ')
//       ),
//       ProcessEnd AS (
//         SELECT WrkOrder, Process,
//                CASE
//                  WHEN SUM(CASE WHEN LastStep = 1 THEN 1 ELSE 0 END) = 1
//                    THEN MAX(CASE WHEN LastStep = 1 THEN StepNo END)
//                  WHEN SUM(CASE WHEN LastStep = 1 THEN 1 ELSE 0 END) = 0
//                   AND SUM(CASE WHEN NextStep = 0 THEN 1 ELSE 0 END) = 1
//                    THEN MAX(CASE WHEN NextStep = 0 THEN StepNo END)
//                  ELSE NULL
//                END AS EndStep
//         FROM Routing
//         GROUP BY WrkOrder, Process
//       ),
//       BundleProcess AS (
//         SELECT t.WrkOrder, t.BundleNo, r.Process,
//                MAX(CASE WHEN t.StepNo = e.EndStep THEN 1 ELSE 0 END) AS IsCompleted
//         FROM TicketData t
//         JOIN Routing r ON t.WrkOrder = r.WrkOrder AND t.StepNo = r.StepNo
//         JOIN ProcessEnd e ON r.WrkOrder = e.WrkOrder AND r.Process = e.Process
//         GROUP BY t.WrkOrder, t.BundleNo, r.Process
//       ),
//       ProcessQty AS (
//         SELECT p.WrkOrder, p.Process,
//                SUM(b.Qty) AS inputQty,
//                SUM(CASE WHEN p.IsCompleted = 1 THEN b.Qty ELSE 0 END) AS completedQty,
//                SUM(CASE WHEN p.IsCompleted = 0 THEN b.Qty ELSE 0 END) AS remainingQty
//         FROM BundleProcess p
//         JOIN BundleData b ON p.WrkOrder = b.WrkOrder AND p.BundleNo = b.BundleNo
//         GROUP BY p.WrkOrder, p.Process
//       ),
//       ProcessDate AS (
//         SELECT r.WrkOrder, r.Process, MIN(r.StepNo) AS seq,
//                MIN(s.SwipeDate) AS firstDate, MAX(s.SwipeDate) AS lastDate
//         FROM Routing r
//         LEFT JOIN Swipe s ON r.WrkOrder = s.WrkOrder AND r.StepNo = s.StepNo
//         GROUP BY r.WrkOrder, r.Process
//       ),
//       Daily AS (
//         SELECT DISTINCT r.WrkOrder, r.Process, s.SwipeDate
//         FROM Routing r
//         JOIN Swipe s ON r.WrkOrder = s.WrkOrder AND r.StepNo = s.StepNo
//       ),
//       GapData AS (
//         SELECT *, LAG(SwipeDate) OVER (
//           PARTITION BY WrkOrder, Process ORDER BY SwipeDate
//         ) AS previousDate
//         FROM Daily
//       ),
//       GapRanked AS (
//         SELECT *, DATEDIFF(day, previousDate, SwipeDate) AS maxIdle,
//                ROW_NUMBER() OVER (PARTITION BY WrkOrder, Process
//                  ORDER BY DATEDIFF(day, previousDate, SwipeDate) DESC, SwipeDate DESC) AS rn
//         FROM GapData WHERE previousDate IS NOT NULL
//       )
//       SELECT p.Process AS process, p.seq,
//              CONVERT(char(10), p.firstDate, 23) AS firstDate,
//              CONVERT(char(10), p.lastDate, 23) AS lastDate,
//              ISNULL(q.inputQty, 0) AS inputQty,
//              CASE WHEN e.EndStep IS NOT NULL THEN ISNULL(q.completedQty, 0) END AS completedQty,
//              CASE WHEN e.EndStep IS NOT NULL THEN ISNULL(q.remainingQty, 0) END AS remainingQty,
//              g.maxIdle,
//              CONVERT(char(10), g.previousDate, 23) AS idleFrom,
//              CONVERT(char(10), g.SwipeDate, 23) AS idleTo,
//              STUFF((
//                   SELECT ',' + CONVERT(varchar(10), d.SwipeDate, 23)
//                   FROM Daily d
//                   WHERE d.WrkOrder = p.WrkOrder AND d.Process = p.Process
//                   ORDER BY d.SwipeDate
//                   FOR XML PATH(''), TYPE
//               ).value('.', 'varchar(max)'), 1, 1, '') AS swipeDates
//       FROM ProcessDate p
//       LEFT JOIN ProcessEnd e ON p.WrkOrder = e.WrkOrder AND p.Process = e.Process
//       LEFT JOIN ProcessQty q ON p.WrkOrder = q.WrkOrder AND p.Process = q.Process
//       LEFT JOIN GapRanked g ON p.WrkOrder = g.WrkOrder AND p.Process = g.Process AND g.rn = 1
//       WHERE p.WrkOrder = @wo
//       ORDER BY p.seq
//     `);
//
//   return result.recordset;
// }
//
//
async function getBottleneckHistory(wo) {
  const pool = await getPool();

  const result = await pool.request().input("wo", sql.VarChar(100), wo).query(`
      SELECT id, process, step_no AS stepNo, idle_days AS idleDays,
             remark, created_by AS createdBy, created_at AS createdAt,
             CONVERT(char(10), last_swipe_date, 23) AS lastSwipeDate,
             CONVERT(char(10), resolved_date, 23) AS resolvedDate
      FROM dbo.bi_wip_bottleneck_history
      WHERE wrk_order = @wo
      ORDER BY created_at DESC, id DESC
    `);

  return result.recordset;
}

export async function getStyleDetail(style, wo = null) {
  const asOf = await getAsOf();
  const rows = (await getOverviewData(asOf)).map(toLot);

  const matches = rows.filter((r) => r.style === style && (!wo || r.wo === wo));

  if (!matches.length) {
    const error = new Error(`Style ${style} is not currently in WIP`);
    error.status = 404;
    error.code = "NOT_FOUND";
    throw error;
  }

  if (matches.length > 1) {
    const error = new Error("Please specify WO");
    error.status = 400;
    error.code = "WO_REQUIRED";
    throw error;
  }

  const current = matches[0];

  const [timeline, npl, outsourcedProcesses] = await Promise.all([
    getTimelineData(current.wo, current.mo),
    getNplData(current.mo, current),
    getOutsourcedProcesses(current.mo, current.wo),
  ]);

  // Infer resolved episodes in memory. A detail GET never updates history tables.
  const history = (await getBottleneckHistory(current.wo)).map((log) => {
    if (log.resolvedDate) return log;
    const dates = (
      timeline.find(
        (row) =>
          row.process.toUpperCase() ===
          snapshotProcess(log.process).toUpperCase(),
      )?.swipeDates || ""
    )
      .split(",")
      .filter(Boolean)
      .sort();
    const resolvedDate = dates.find((date) => date > log.lastSwipeDate);
    return resolvedDate
      ? {
          ...log,
          resolvedDate,
          idleDays: dayDiff(log.lastSwipeDate, resolvedDate),
        }
      : log;
  });

  return {
    asOf,
    lot: current,
    sittingIn: current.deptName,
    flow: buildFlow(current, timeline, history, asOf).map((node) => {
      // IGM embroidery variants (EMB-A, EMB-B, ...) share ERP's EMB code.
      // Accessory routes remain separate; swipe activity never hides outsourcing.
      const processCode = node.key
        .trim()
        .toUpperCase()
        .replace(/^EMB-[A-Z]$/, "EMB");
      const matches = outsourcedProcesses.filter(
        (item) =>
          snapshotProcess(item.process).toUpperCase() ===
          snapshotProcess(processCode).toUpperCase(),
      );
      // Only close this process when every matching outsourcing record is closed.
      // This is an in-memory presentation rule; it never updates the snapshot.
      const outsourcingCompleted =
        matches.length > 0 &&
        matches.every((item) => String(item.closeType ?? "").trim() === "999");
      return {
        ...node,
        isOutsourced: matches.length > 0,
        outsourcingCompleted,
        processDone: Boolean(node.processDone || outsourcingCompleted),
        kind: outsourcingCompleted && node.kind !== "now" ? "done" : node.kind,
        blockedDays: outsourcingCompleted ? null : node.blockedDays,
        outsourcingCodes: [
          ...new Set(
            matches.map((item) => String(item.outsourcingCode ?? "").trim()).filter(Boolean),
          ),
        ],
      };
    }),
    npl,
  };
}

function buildFlow(current, timeline, history = [], asOf) {
  const nodes = [
    {
      key: "issue",
      kind: "issue",
      label: "Material issue",
      date: current.issueDate,
      gapDays: null,
      blockedDays: null,
      reason: null,
      note: null,
      stepName: null,
      lastSwipeDate: null,
    },
  ];

  const scanned = timeline
    .filter((row) => row.firstDate)
    .sort(
      (a, b) =>
        a.firstDate.localeCompare(b.firstDate) ||
        (a.seq ?? Infinity) - (b.seq ?? Infinity),
    );

  let scannedIndex = 0;

  const orderedTimeline = timeline.map((row) =>
    row.firstDate ? scanned[scannedIndex++] : row,
  );

  orderedTimeline.forEach((row) => {
    const isCurrent = Boolean(row.isCurrent);
    const woQty = nullableNumber(current.qty);
    const completedQty = nullableNumber(row.completedQty);
    const plannedRemainingQty =
      woQty !== null && woQty > 0 && completedQty !== null
        ? Math.max(woQty - completedQty, 0)
        : null;

    const logs = history.filter(
      (h) =>
        snapshotProcess(h.process).toUpperCase() === row.process.toUpperCase(),
    );

    const activeLog =
      logs.find(
        (h) =>
          h.resolvedDate == null &&
          h.lastSwipeDate === row.lastDate &&
          row.remainingQty > 0,
      ) || null;

    const maxLog =
      [...logs]
        .filter((h) => h.resolvedDate != null)
        .sort((a, b) => Number(b.idleDays) - Number(a.idleDays))[0] || null;

    const displayLog = activeLog || maxLog;

    nodes.push({
      key: row.process,
      kind: row.processDone
        ? "done"
        : isCurrent && (row.firstDate || row.lastDate)
          ? "now"
          : row.firstDate
            ? "started"
            : "todo",
      isCurrent,
      processDone: Boolean(row.processDone),
      label: row.process,

      date: row.startDate ?? row.firstDate,
      firstSwipeDate: row.firstDate,
      lastSwipeDate: row.lastDate,
      endDate: row.processDone ? row.endDate : null,
      transferQty: nullableNumber(row.transferQty),
      transferDate: row.transferDate ?? null,
      gapDays: nullableNumber(row.gapDays),
      waitingDays: null,
      waitingStatus: null,

      inputQty: nullableNumber(row.inputQty),
      completedQty: completedQty,
      remainingQty: nullableNumber(row.remainingQty),
      plannedRemainingQty,
      woQty,

      idleDays: nullableNumber(row.idleDays),

      maxIdle: nullableNumber(row.maxIdle),
      idleFrom: row.idleFrom ?? null,
      idleTo: row.idleTo ?? null,

      blockedDays:
        !row.processDone &&
        row.remainingQty > 0 &&
        row.idleDays > WIP_BLOCK_MIN_DAYS
          ? row.idleDays
          : null,
      reason: displayLog?.remark ?? null,
      remarkIdleDays: nullableNumber(displayLog?.idleDays),
      remarkDate: displayLog?.createdAt ?? null,
      remarkBy: displayLog?.createdBy ?? null,

      history: logs,
    });
  });

  // Connections follow the displayed first-swipe order, which can differ from
  // the routing order used by bi_wip_data.gap. Calculate only in memory.
  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const curr = nodes[i];

    const prevEndDate = prev.kind === "issue" ? prev.date : prev.endDate;

    const currStartDate = curr.date;

    curr.gapDays =
      prevEndDate && currStartDate ? dayDiff(prevEndDate, currStartDate) : null;
  }

  const cut = nodes.find((node) => node.key.toUpperCase() === "CUT");
  const sew = nodes.find((node) => node.key.toUpperCase() === "SEW");

  if (
    cut?.processDone &&
    cut.endDate &&
    sew &&
    !sew.processDone &&
    !sew.firstSwipeDate
  ) {
    sew.waitingDays = dayDiff(cut.endDate, asOf);

    if (cut.transferQty === 0) {
      sew.waitingStatus = "Waiting for Transfer";
    } else if (cut.transferQty > 0 && cut.transferDate) {
      sew.waitingStatus = "Waiting for Sewing";
    }
  }

  return nodes;
}
