import {
  getOutsourcedProcesses,
  outsourcingQuantity,
  outsourcingQuantities,
  outsourceReceiptQuantity,
} from "./wip-outsourcing.service.js";
import { getPool, sql } from "./db.js";
import { openQueryLiteral, RDS_LINK } from "./report-scope.js";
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
  if (!current || !current.wo || process === "UNCLASSIFIED") {
    const error = new Error("WO or Process not found in current WIP");
    error.status = 404;
    error.code = "NOT_FOUND";
    throw error;
  }

  const isMaterialIssue = process === "Material Issue";

  const idleDays = isMaterialIssue
    ? dayDiff(current.issueDate, await getAsOf())
    : current.idleDays;

  const pool = await getPool();
  const result = await pool
    .request()
    .input("mo", sql.VarChar(50), current.mo)
    .input("wo", sql.VarChar(100), current.wo)
    .input("process", sql.NVarChar(100), current.process)
    .input("stepNo", sql.Int, current.stepNo ?? null)
    .input("idleDays", sql.Int, idleDays ?? null)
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

const number = (value) =>
  value === null || value === undefined ? 0 : Number(value);

const nullableNumber = (value) => (value == null ? null : Number(value));

const toLot = (row) => ({
  stockId: nullableNumber(row.stockId),
  mo: row.mo,
  deptId: /^cut(?:$|[ #-])/i.test(
    String(row.overviewProcess || row.process || "").trim(),
  )
    ? "CUT"
    : row.overviewProcess || row.process,
  deptName: row.process,
  seq: null,

  style: row.style,
  customerStyle: row.customerStyle,
  wo: row.wo,
  po: row.po,
  buyer: row.buyer,
  familyCode: null,
  productType: row.productType,
  isPackingOnly: Boolean(row.isPackingOnly),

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
  maxIdle: nullableNumber(row.maxIdle),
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

const WIP_REMAINING_CTE = `
    ;with wo_data as (
        select mo_no,wo,max(wo_qty) as wo_qty,
               max(wip_end_qty) as wip_end_qty,
               min(cast(isnull(wo_done,0) as int)) as wo_done
        from dbo.bi_wip_stock
        where is_ov = 1
        group by mo_no,wo
    ),
    mo_rate as (
        select mo_no,
               case
                   when min(wo_done) = 1 then 0
                   when mo_no not like 'MOGIB%' then 1
                   when sum(case when isnull(wo_qty,0) <= 0 then 1 else 0 end) > 0 then 1
                   else sum(case
                       when wo_done = 1 then 0
                       when isnull(wip_end_qty,0) <= 0 then wo_qty
                       when wip_end_qty >= wo_qty * 0.9 then 0
                       else wo_qty - wip_end_qty
                   end) * 1.0 / nullif(sum(wo_qty),0)
               end as remaining_rate
        from wo_data
        group by mo_no
    )
`;

async function getMoRemainingRate(mo) {
  const pool = await getPool();

  const result = await pool.request().input("mo", sql.VarChar(50), mo).query(`
      ${WIP_REMAINING_CTE}
      select remaining_rate
      from mo_rate
      where mo_no = @mo
    `);

  return Number(result.recordset[0]?.remaining_rate ?? 1);
}

export async function getSummary(_audit) {
  const asOf = await getAsOf();
  const rows = (await getOverviewData(asOf)).map(toLot);

  const summarize = (items) => ({
    styles: new Set(items.map((r) => r.style).filter(Boolean)).size,
    qty: items.reduce((sum, r) => sum + number(r.qty), 0),
  });

  const pool = await getPool();

  const stockResult = await pool.request().input("asOf", sql.Date, asOf).query(`
      ${WIP_REMAINING_CTE},
      stock_value as (
          select datediff(day,s.made_lot_date,@asOf) as age,
                s.end_usd * isnull(m.remaining_rate,1) as usd
          from dbo.bi_stock s
          left join mo_rate m on m.mo_no = s.mo_no
          where s.st_name = 'WIP' and isnull(s.mo_no,'') not like '%W%'
      )
      select
          sum(case when age <= 14 then usd else 0 end) as green,
          sum(case when age between 15 and 21 then usd else 0 end) as yellow,
          sum(case when age between 22 and 28 then usd else 0 end) as orange,
          sum(case when age >= 29 then usd else 0 end) as red,
          sum(usd) as totalUsd,
          (select max(synced_at) from dbo.bi_wip_stock) as syncedAt
      from stock_value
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
    syncedAt: stockValue.syncedAt ?? null,
    buckets,
    stages,
    dupCount: 0,
    totalStyles: summarize(rows).styles,
    totalUsd,
  };
}

export async function getLots({ level, q, audit: _audit } = {}) {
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

  rows.sort((a, b) => {
    const aNoStyle = a.deptId === "Material Issue" && !a.style ? 1 : 0;
    const bNoStyle = b.deptId === "Material Issue" && !b.style ? 1 : 0;

    return (
      aNoStyle - bNoStyle ||
      (b.level ?? -1) - (a.level ?? -1) ||
      (b.ageDays ?? -1) - (a.ageDays ?? -1) ||
      (b.idleDays ?? -1) - (a.idleDays ?? -1)
    );
  });

  return { asOf, rows };
}

async function getNplData(mo, current, remainingRate = 1) {
  const pool = await getPool();

  const result = await pool.request().input("mo", sql.VarChar(50), mo).query(`
      WITH wip AS (
          SELECT goods_type_desc AS category, goods_no AS itemCode,
                goods_name AS itemName, unit_no AS unit, mo_no,
                SUM(end_qty) AS qty, SUM(end_usd) AS amount
          FROM [${RDS_LINK}].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
          WHERE mo_no = @mo
          GROUP BY goods_type_desc, goods_no, goods_name,
                  effect_no, unit_no, mo_no, goods_no_cip
          HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
      ),
      lot_detail AS (
          SELECT DISTINCT mo_no, goods_no,
                LTRIM(RTRIM(made_lot)) AS lotNo
          FROM [${RDS_LINK}].erp_t8_GI.dbo.scm_out2
          WHERE mo_no = @mo AND sheet_sta = 1 AND add_flag = 1
            AND NULLIF(LTRIM(RTRIM(made_lot)), '') IS NOT NULL
      ),
      lots AS (
          SELECT mo_no, goods_no,
                STRING_AGG(CAST(lotNo AS nvarchar(max)), ', ') AS lotNo
          FROM lot_detail
          GROUP BY mo_no, goods_no
      )
      SELECT w.category, w.itemCode, w.itemName,
            l.lotNo, w.unit, w.qty, w.amount
      FROM wip w
      LEFT JOIN lots l ON l.mo_no = w.mo_no AND l.goods_no = w.itemCode
      ORDER BY w.category, w.itemCode
    `);

  const lines = result.recordset.map((r, index) => ({
    seq: index + 1,
    category: r.category,
    itemCode: r.itemCode,
    itemName: r.itemName,
    lotNo: r.lotNo,
    unit: r.unit,
    qty: number(r.qty),
    amount: number(r.amount) * remainingRate,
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
  const remainingRate = await getMoRemainingRate(current.mo);

  const [timeline, npl, allOutsourcedProcesses] = await Promise.all([
    getTimelineData(current.wo, current.mo),
    getNplData(current.mo, current, remainingRate),
    getOutsourcedProcesses(current.mo, current.wo),
  ]);

  const outsourcedProcesses = allOutsourcedProcesses.filter((item) => {
    const code = String(item.contractNo ?? "").toUpperCase();
    return !code.includes("GIGA") && !code.includes("GIGD");
  });

  const receiptPlanQty = outsourceReceiptQuantity(
    allOutsourcedProcesses,
    current.unit,
  );

  const outsourceStartDate =
    timeline.find((row) => String(row.process).trim().toUpperCase() === "CUT")
      ?.transferDate ?? null;

  const outsourceEndDate =
    timeline.find((row) => String(row.process).trim().toUpperCase() === "SEW")
      ?.outsourceEndDate ?? null;

  // Infer resolved episodes in memory. A detail GET never updates history tables.
  const firstProductionDate =
    timeline
      .map((row) => row.firstDate)
      .filter(Boolean)
      .sort()[0] ?? null;

  const history = (await getBottleneckHistory(current.wo)).map((log) => {
    if (log.resolvedDate) return log;

    if (log.process === "Material Issue") {
      return firstProductionDate
        ? {
            ...log,
            resolvedDate: firstProductionDate,
            idleDays: Math.max(
              dayDiff(current.issueDate, firstProductionDate) ?? 0,
              0,
            ),
          }
        : log;
    }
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

  const flow = buildFlow(current, timeline, history, asOf).map((node) => {
    if (node.kind === "issue") return node;
    const processCode = node.key
      .trim()
      .toUpperCase()
      .replace(/^EMB-[A-Z]$/, "EMB");
    const matches = outsourcedProcesses.filter(
      (item) =>
        snapshotProcess(item.process).toUpperCase() ===
        snapshotProcess(processCode).toUpperCase(),
    );
    const isSewOutsourced = matches.length > 0 && processCode === "SEW";
    const startDates = [
      node.firstSwipeDate,
      isSewOutsourced ? outsourceStartDate : null,
    ]
      .filter(Boolean)
      .sort();

    const combinedStartDate = startDates[0] ?? null;
    // Only close this process when every matching outsourcing record is closed.
    // This is an in-memory presentation rule; it never updates the snapshot.
    const isOutsourced = matches.length > 0;

    const isWarehouseProcess =
      processCode === "GISF" || processCode.startsWith("WAREHOUSE");

    const quantityMatches = isWarehouseProcess ? outsourcedProcesses : matches;

    const outsourcedQty = outsourcingQuantity(quantityMatches);
    const outsourcedGroups = outsourcingQuantities(quantityMatches);

    const deductOutsourcing =
      !processCode.startsWith("WAREHOUSE") &&
      (isOutsourced || (isWarehouseProcess && outsourcedQty !== null));

    const outsourcingCompleted =
      isOutsourced &&
      matches.every((item) => String(item.closeType ?? "").trim() === "999");

    const woQty = nullableNumber(node.woQty);
    const completedQty = nullableNumber(node.completedQty);

    const sameUnit =
      outsourcedGroups.length === 1 &&
      Boolean(current.unit) &&
      String(outsourcedGroups[0].unit ?? "")
        .trim()
        .toUpperCase() ===
        String(current.unit ?? "")
          .trim()
          .toUpperCase();

    const validQty =
      woQty !== null &&
      woQty > 0 &&
      outsourcedQty !== null &&
      outsourcedQty >= 0 &&
      outsourcedQty <= woQty &&
      sameUnit;

    const inHousePlanQty = processCode.startsWith("WAREHOUSE")
      ? receiptPlanQty
      : !deductOutsourcing
        ? woQty
        : validQty
          ? woQty - outsourcedQty
          : null;

    const plannedRemainingQty =
      inHousePlanQty === 0
        ? 0
        : inHousePlanQty !== null && completedQty !== null
          ? Math.max(inHousePlanQty - completedQty, 0)
          : null;

    const inHouseCompleted =
      inHousePlanQty === 0 ||
      (inHousePlanQty !== null &&
        completedQty !== null &&
        completedQty >= inHousePlanQty * 0.9);

    const processDone = isOutsourced
      ? validQty && inHouseCompleted && outsourcingCompleted
      : node.processDone;

    const endDates = [
      inHousePlanQty > 0 && inHouseCompleted ? node.rawEndDate : null,
      isSewOutsourced ? outsourceEndDate : null,
    ]
      .filter(Boolean)
      .sort();

    const combinedEndDate = endDates[endDates.length - 1] ?? null;

    return {
      ...node,
      date: isSewOutsourced ? combinedStartDate : node.date,
      firstSwipeDate: isSewOutsourced ? combinedStartDate : node.firstSwipeDate,
      endDate: isSewOutsourced
        ? processDone
          ? combinedEndDate
          : null
        : node.endDate,
      isOutsourced,
      outsourcingQty: outsourcedQty,
      outsourcingQuantities: outsourcedGroups,
      outsourcingCompleted,

      inHousePlanQty,
      inHouseCompleted,
      plannedRemainingQty,

      processDone,
      kind:
        node.kind === "issue"
          ? "issue"
          : processDone
            ? "done"
            : isSewOutsourced && combinedStartDate
              ? node.isCurrent
                ? "now"
                : "started"
              : node.kind === "done"
                ? node.isCurrent
                  ? "now"
                  : node.firstSwipeDate
                    ? "started"
                    : "todo"
                : node.kind,

      blockedDays: inHouseCompleted ? null : node.blockedDays,

      outsourcingCodes: [
        ...new Set(
          matches
            .map((item) => String(item.outsourcingCode ?? "").trim())
            .filter(Boolean),
        ),
      ],
    };
  });

  const startedNodes = flow
    .filter((node) => node.kind !== "issue" && node.firstSwipeDate)
    .sort((a, b) => a.firstSwipeDate.localeCompare(b.firstSwipeDate));

  let startedIndex = 0;

  const orderedFlow = flow.map((node) =>
    node.kind !== "issue" && node.firstSwipeDate
      ? startedNodes[startedIndex++]
      : node,
  );

  const displayFlow = orderedFlow
    .filter((node) => node.key.trim().toUpperCase() !== "GISF")
    .map((node) => ({
      ...node,
      label: node.key.trim().toUpperCase().startsWith("WAREHOUSE")
        ? "Outsource Receipt"
        : node.label,
    }));

  updateFlowConnections(displayFlow, asOf);

  return {
    asOf,
    lot: {
      ...current,
      moWipValue:
        current.moWipValue == null ? null : current.moWipValue * remainingRate,
    },
    sittingIn: current.deptName,
    flow: displayFlow,
    npl,
  };
}

async function getMaterialIssueStatus(mo) {
  const pool = await getPool();
  const result = await pool.request().input("mo", sql.NVarChar(50), mo).query(`
      WITH npl AS (
        SELECT sheet_no AS mo, req_qty, ISNULL(out_qty, 0) AS out_qty
        FROM [RDS].erp_t8_GI.dbo.v_sfc_mo_ctrl_sum_def01_GC
        WHERE sheet_no = @mo AND req_qty > 0
      ),
      material_status AS (
        SELECT mo, COUNT(*) AS totalMaterials,
               SUM(CASE WHEN out_qty >= req_qty THEN 1 ELSE 0 END) AS completedMaterials,
               SUM(CASE WHEN out_qty < req_qty THEN 1 ELSE 0 END) AS missingMaterials,
               MIN(CASE WHEN out_qty >= req_qty THEN 1 ELSE 0 END) AS processDone
        FROM npl GROUP BY mo
      ),
      issue_dates AS (
        SELECT d.mo_no AS mo,
               MIN(h.check_date) AS firstIssueDate,
               MAX(h.check_date) AS lastIssueDate
        FROM [RDS].erp_t8_GI.dbo.scm_out2 d
        JOIN [RDS].erp_t8_GI.dbo.scm_out1 h ON h.sheet_no = d.sheet_no
        WHERE d.mo_no = @mo AND d.sheet_sta = 1
          AND d.add_flag = 1 AND h.sheet_type = 'WLAGI'
          AND h.check_date IS NOT NULL
        GROUP BY d.mo_no
      )
      SELECT m.*,
             CONVERT(varchar(10), i.firstIssueDate, 23) AS startDate,
             CONVERT(varchar(10), i.lastIssueDate, 23) AS lastIssueDate,
             CASE WHEN m.processDone = 1
                  THEN CONVERT(varchar(10), i.lastIssueDate, 23)
             END AS endDate
      FROM material_status m
      LEFT JOIN issue_dates i ON i.mo = m.mo;
    `);

  return result.recordset[0] ?? null;
}

function buildFlow(current, timeline, history = [], asOf) {
  const issueLogs = history.filter((h) => h.process === "Material Issue");
  const issueLog = issueLogs[0] ?? null;
  const issueDone = Boolean(current.issueDate);

  const nodes = [
    {
      key: "issue",
      kind: "issue",
      isCurrent: false,
      processDone: issueDone,
      label: current.isPackingOnly
        ? "Packing Material Issue"
        : "Material issue",

      date: current.issueDate,
      firstSwipeDate: null,
      lastSwipeDate: null,
      endDate: null,
      rawEndDate: null,

      gapDays: null,
      idleDays: 0,
      blockedDays: null,
      maxIdle: 0,

      reason: issueLog?.remark ?? null,
      remarkIdleDays: issueLog?.idleDays ?? null,
      remarkDate: issueLog?.createdAt ?? null,
      remarkBy: issueLog?.createdBy ?? null,
      note: issueLog?.remark ?? null,
      stepName: null,
      history: issueLogs,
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
    const isPackingWaiting = Boolean(
      current.isPackingOnly &&
      current.issueDate &&
      row.process.trim().toUpperCase() === "PACKING" &&
      !row.firstDate &&
      !row.lastDate &&
      !row.processDone,
    );

    const isCurrent = Boolean(row.isCurrent) || isPackingWaiting;
    const woQty = nullableNumber(current.qty);
    const completedQty = nullableNumber(row.completedQty);

    const idleDays = isPackingWaiting
      ? Math.max(dayDiff(current.issueDate, asOf) ?? 0, 0)
      : nullableNumber(row.idleDays);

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
          (row.remainingQty > 0 || isPackingWaiting),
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
      rawEndDate: row.endDate ?? null,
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

      idleDays,
      maxIdle: nullableNumber(row.maxIdle),
      idleFrom: row.idleFrom ?? null,
      idleTo: row.idleTo ?? null,

      blockedDays:
        !row.processDone &&
        (row.remainingQty > 0 || isPackingWaiting) &&
        idleDays > WIP_BLOCK_MIN_DAYS
          ? idleDays
          : null,
      reason: displayLog?.remark ?? null,
      remarkIdleDays: nullableNumber(displayLog?.idleDays),
      remarkDate: displayLog?.createdAt ?? null,
      remarkBy: displayLog?.createdBy ?? null,

      history: logs,
    });
  });

  return nodes;
}

function updateFlowConnections(flow, asOf) {
  flow.forEach((node) => {
    node.gapDays = null;
    node.waitingDays = null;
    node.waitingStatus = null;
  });

  for (let i = 1; i < flow.length; i++) {
    const prev = flow[i - 1];
    const node = flow[i];

    const prevEnd =
      prev.kind === "issue"
        ? prev.date
        : prev.processDone
          ? prev.endDate
          : null;

    const start = node.date;

    node.gapDays = prevEnd
      ? start
        ? dayDiff(prevEnd, start)
        : !node.processDone
          ? dayDiff(prevEnd, asOf)
          : null
      : null;

    if (prev.kind === "issue" && node.gapDays < 0) {
      node.gapDays = null;
    }
  }

  const cut = flow.find((node) => node.key.toUpperCase() === "CUT");
  const sew = flow.find((node) => node.key.toUpperCase() === "SEW");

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
}
