/* ============================================================================
   WIP Stock Analysis — the queries behind every screen
   Each block is self-contained: DECLARE the parameters at the top, run it.
   Q1 list · Q2 age cards · Q3 stage totals · Q4 style header · Q5 rail
   Q6 max idle · Q7 reason (single source) · Q8 data check · Q9 NPL
   ========================================================================== */

/* ---- Q1 · Danh sách style trong một công đoạn ---- */
DECLARE @DeptID varchar(16) = 'print';
DECLARE @IncludeDup bit = 0;          -- audit mode: show rows already in the semi-finished WH
DECLARE @AsOf date = (SELECT AsOfDate FROM wip.setting WHERE SettingKey = 'asOf');

SELECT  s.Style,
        s.WO,
        s.Buyer,
        pt.ProductType,
        s.Qty,
        s.IssueDate,
        s.LastestDate,
        s.StepName,
        s.LastSwipeDate,
        DATEDIFF(day, s.IssueDate, @AsOf)                        AS AgeDays,
        DATEDIFF(day, s.LastestDate, @AsOf)                      AS LateDays,
        CAST(s.Qty * s.UnitPrice AS money)                       AS ValueUSD,
        CASE WHEN DATEDIFF(day, s.IssueDate, @AsOf) <= 14 THEN 'green'
             WHEN DATEDIFF(day, s.IssueDate, @AsOf) <= 21 THEN 'yellow'
             WHEN DATEDIFF(day, s.IssueDate, @AsOf) <= 28 THEN 'orange'
             ELSE 'red' END                                      AS AgeLevel,
        NULLIF(LTRIM(RTRIM(s.Remark)), '')                       AS Remark
FROM    wip.bi_stock s
JOIN    dim.product_type pt ON pt.FamilyCode = s.FamilyCode
WHERE   s.DeptID = @DeptID
  AND   s.ClosedAt IS NULL                       -- still in this stage = in WIP
  AND   (@IncludeDup = 1 OR s.IsDuplicate = 0)
ORDER BY AgeDays DESC, ValueUSD DESC;
GO

/* ---- Q2 · Bốn thẻ = bốn nhóm tuổi tồn ---- */
DECLARE @AsOf date = (SELECT AsOfDate FROM wip.setting WHERE SettingKey = 'asOf');

WITH wip AS (
    SELECT  s.DeptID, s.Qty, s.UnitPrice, s.IsDuplicate,
            DATEDIFF(day, s.IssueDate, @AsOf) AS AgeDays
    FROM    wip.bi_stock s
    WHERE   s.ClosedAt IS NULL
)
SELECT  CASE WHEN AgeDays <= 14 THEN 0
             WHEN AgeDays <= 21 THEN 1
             WHEN AgeDays <= 28 THEN 2
             ELSE 3 END                         AS LevelNo,
        COUNT(*)                                AS Styles,
        SUM(Qty)                                AS Pcs,
        SUM(CAST(Qty * UnitPrice AS money))     AS ValueUSD
FROM    wip
WHERE   IsDuplicate = 0
GROUP BY CASE WHEN AgeDays <= 14 THEN 0
              WHEN AgeDays <= 21 THEN 1
              WHEN AgeDays <= 28 THEN 2
              ELSE 3 END
ORDER BY LevelNo;
GO

/* ---- Q3 · Tổng theo công đoạn (card head) ---- */
DECLARE @AsOf date = (SELECT AsOfDate FROM wip.setting WHERE SettingKey = 'asOf');

SELECT  d.Seq, d.DeptID, d.NameEN,
        COUNT(*)                                                AS Styles,
        SUM(s.Qty)                                              AS Pcs,
        SUM(CAST(s.Qty * s.UnitPrice AS money))                 AS ValueUSD,
        SUM(CASE WHEN s.LastestDate < @AsOf THEN 1 ELSE 0 END)  AS LateStyles
FROM    wip.bi_stock s
JOIN    dim.department d ON d.DeptID = s.DeptID
WHERE   s.ClosedAt IS NULL AND s.IsDuplicate = 0
GROUP BY d.Seq, d.DeptID, d.NameEN
ORDER BY d.Seq;
GO

/* ---- Q4 · Header trang chi tiết style ---- */
DECLARE @Style varchar(16) = 'SP26-TT-113';
DECLARE @AsOf date = (SELECT AsOfDate FROM wip.setting WHERE SettingKey = 'asOf');

SELECT  s.Style, s.WO, s.PO, s.Buyer, s.Qty, s.Unit,
        CAST(s.Qty * s.UnitPrice AS money)      AS ValueUSD,
        d.NameEN                                AS SittingIn,
        s.StageStartDate,
        s.LastSwipeDate,
        s.LastestDate,
        DATEDIFF(day, s.IssueDate, @AsOf)       AS AgeDays,
        DATEDIFF(day, s.LastSwipeDate, @AsOf)   AS IdleDays,
        DATEDIFF(day, s.LastestDate, @AsOf)     AS LateDays
FROM    wip.bi_stock s
JOIN    dim.department d ON d.DeptID = s.DeptID
WHERE   s.Style = @Style AND s.ClosedAt IS NULL;
GO

/* ---- Q5 · Thanh tiến trình: công đoạn + số ngày bàn giao ---- */
DECLARE @Style varchar(16) = 'SP26-TT-113';

WITH r AS (
    SELECT  rt.StepNo,
            rt.DeptID,
            LAG(rt.DeptID) OVER (ORDER BY rt.StepNo) AS PrevDeptID
    FROM    dim.route rt
    WHERE   rt.FamilyCode = SUBSTRING(@Style, 7, 2)      -- AW26-TT-113 -> TT
)
SELECT  r.StepNo,
        r.DeptID,
        d.NameEN,
        s.StageStartDate,
        CASE WHEN s.StockID IS NULL          THEN 'todo'
             WHEN s.ClosedAt IS NOT NULL     THEN 'done'
             ELSE                                 'now' END AS StageState,
        DATEDIFF(day,
                 LAG(s.StageStartDate) OVER (ORDER BY r.StepNo),
                 s.StageStartDate)                   AS HandoverDays
FROM    r
JOIN    dim.department d ON d.DeptID = r.DeptID
LEFT JOIN wip.bi_stock s ON s.DeptID = r.DeptID AND s.Style = @Style
ORDER BY r.StepNo;
GO

/* ---- Q6 · Nghẽn: số ngày im lặng dài nhất của từng công đoạn ---- */
DECLARE @Style varchar(16) = 'SP26-TT-113';
DECLARE @BlockMin int = 2;      -- a stage silent this long is on the block history

WITH g AS (
    SELECT  s.Style, s.DeptID, sw.SwipeDate,
            LEAD(sw.SwipeDate) OVER (PARTITION BY sw.StockID ORDER BY sw.SeqNo) AS NextSwipe,
            sw.SeqNo
    FROM    wip.stage_swipe sw
    JOIN    wip.bi_stock  s ON s.StockID = sw.StockID
    WHERE   s.Style = @Style
)
SELECT  DeptID,
        MAX(DATEDIFF(day, SwipeDate, NextSwipe))                AS MaxIdleDays,
        CASE WHEN MAX(DATEDIFF(day, SwipeDate, NextSwipe)) >= @BlockMin
             THEN 1 ELSE 0 END                                  AS IsBlocked
FROM    g
WHERE   NextSwipe IS NOT NULL
GROUP BY DeptID
ORDER BY MaxIdleDays DESC;
GO

/* ---- Q7 · Lý do nghẽn: một nguồn duy nhất ---- */
DECLARE @Style varchar(16) = 'SP26-TT-113';
DECLARE @AsOf  date = (SELECT AsOfDate FROM wip.setting WHERE SettingKey = 'asOf');

WITH g AS (
    SELECT  s.DeptID, s.Remark, s.ClosedAt,
            MAX(DATEDIFF(day, sw.SwipeDate, nxt.SwipeDate)) AS MaxIdleDays
    FROM    wip.bi_stock s
    JOIN    wip.stage_swipe sw  ON sw.StockID = s.StockID
    OUTER APPLY (
        SELECT TOP 1 sw2.SwipeDate
        FROM   wip.stage_swipe sw2
        WHERE  sw2.StockID = sw.StockID AND sw2.SeqNo > sw.SeqNo
        ORDER BY sw2.SeqNo
    ) nxt
    WHERE   s.Style = @Style
    GROUP BY s.DeptID, s.Remark, s.ClosedAt
)
SELECT  g.DeptID,
        d.Seq,
        g.MaxIdleDays,
        COALESCE(
            NULLIF(LTRIM(RTRIM(g.Remark)), ''),           -- live stage: the list's own text
            (SELECT TOP 1 b.Reason                        -- past stage: stored history
             FROM   wip.block_log b
             WHERE  b.Style = @Style AND b.DeptID = g.DeptID
             ORDER BY b.BlockDays DESC)
        ) AS Reason
FROM    g
JOIN    dim.department d ON d.DeptID = g.DeptID
WHERE   g.MaxIdleDays >= 2
ORDER BY d.Seq;
GO

/* ---- Q8 · Kiểm tra: Remark và block_log có lệch nhau? ---- */
SELECT  s.Style,
        s.DeptID,
        s.Remark                AS RemarkInStock,
        b.Reason                AS ReasonInBlockLog,
        b.BlockDays
FROM    wip.bi_stock s
JOIN    wip.block_log b ON b.Style = s.Style AND b.DeptID = s.DeptID
WHERE   s.ClosedAt IS NULL
  AND   NULLIF(LTRIM(RTRIM(s.Remark)), '') IS NOT NULL
  AND   NULLIF(LTRIM(RTRIM(s.Remark)), '') <> b.Reason;
GO

/* ---- Q9 · NPL: định mức × số lượng đơn ---- */
DECLARE @Style varchar(16) = 'SP26-TT-113';

SELECT  r.SeqNo, r.Category, r.ItemCode, r.ItemName,
        CAST(r.QtyPerPcs * s.Qty AS decimal(12,1))              AS Qty,
        r.Unit,
        CAST(r.QtyPerPcs * s.Qty * r.UnitPrice AS money)        AS Amount,
        SUM(CAST(r.QtyPerPcs * s.Qty * r.UnitPrice AS money))
            OVER (PARTITION BY r.Category)                      AS CategoryTotal
FROM    wip.bi_stock s
JOIN    mat.bom_recipe r ON r.FamilyCode = s.FamilyCode
WHERE   s.Style = @Style AND s.ClosedAt IS NULL
ORDER BY r.SeqNo;
GO
