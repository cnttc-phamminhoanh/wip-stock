/* CHECK UI DATA - SQL Server / SSMS
Run in the database configured by SQLSERVER_DATABASE, using the app login.
Read-only for business tables; uses session-local temporary tables.
Run SETUP first, then any Q block in the SAME query window/session.
Current backend hardcodes MO MOGIB261030006 and WO 1X539210C#689-1-T8.
These checks intentionally retain those filters to match the UI.
To check another order, replace ALL occurrences of those identifiers;
the app will still use the hardcoded order until its backend is changed.
*/
SET NOCOUNT ON;
DECLARE @asOf date = CAST(GETDATE() AS date);
SELECT @asOf AS asOf;

-- SETUP: build the same source rows as the backend.

            SET NOCOUNT ON;

            DROP TABLE IF EXISTS #Overview, #WIP_MO, #IssueData, #WOData, #RoutingData, #ScanData, #StepData;

            -- 1. WIP Value
            SELECT mo_no, SUM(end_usd) AS WIPValue
            INTO #WIP_MO
            FROM (
                SELECT mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip,
                       SUM(end_qty) AS end_qty, SUM(end_usd) AS end_usd
                FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
                WHERE mo_no = 'MOGIB261030006'
                GROUP BY mo_no, goods_type_desc, goods_no, goods_name, effect_no, unit_no, goods_no_cip
                HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
            ) d
            GROUP BY mo_no;

            -- 2. Material Issue Date
            SELECT d.mo_no, CAST(MIN(h.check_date) AS DATE) AS IssueDate
            INTO #IssueData
            FROM [RDS].erp_t8_GI.dbo.scm_out2 d
            JOIN [RDS].erp_t8_GI.dbo.scm_out1 h ON h.sheet_no = d.sheet_no
            WHERE h.sheet_type = 'WLAGI' AND h.check_date IS NOT NULL AND d.mo_no = 'MOGIB261030006'
            GROUP BY d.mo_no;

            -- 3. Work Order
            SELECT * INTO #WOData
            FROM OPENQUERY(IGARMENT, '
                SELECT WrkOrderID, TRIM(ExtField07) AS MO, TRIM(WrkOrder) AS WrkOrder, TRIM(Style) AS Style,
                TRIM(ExtField10) AS CustomerStyle, OrderNo AS PO, Buyer, ExtField01 AS ProductType,
                ExtField09 AS ItemCode, Qty AS OrderQty, ShipDate
                FROM pywrkord
                WHERE ExtField07 = ''MOGIB261030006''
            ');

            -- 4. Production Routing
            SELECT * INTO #RoutingData
            FROM OPENQUERY(IGARMENT, '
                SELECT TRIM(WrkOrder) AS WrkOrder, TRIM(Process) AS Process, StepNo, NextStep,
                       Description AS StepName, FirstStep, LastStep, StepTime AS SMV
                FROM pywrkstp
                WHERE WrkOrder = ''1X539210C#689-1-T8''
            ');

            -- 5. Scan Data
            SELECT TRIM(WrkOrder) AS WrkOrder, StepNo,
                   CAST(MIN(RegDate) AS DATE) AS FirstDate, CAST(MAX(RegDate) AS DATE) AS LastDate,
                   SUM(Qty) AS ScanQty
            INTO #ScanData
            FROM OPENQUERY(IGARMENT, '
                SELECT WrkOrder, StepNo, RegDate, Qty
                FROM pyregsum
                WHERE WrkOrder = ''1X539210C#689-1-T8''
            ')
            GROUP BY TRIM(WrkOrder), StepNo;

            -- 6. Combine WO, Routing and Scan Data
            SELECT w.WrkOrderID, w.MO, w.WrkOrder, w.Style, w.CustomerStyle, w.PO, w.Buyer,
                   w.ProductType, w.ItemCode, w.OrderQty, w.ShipDate,
                   s.Process, s.StepNo, s.NextStep, s.StepName, s.FirstStep, s.LastStep, s.SMV,
                   r.FirstDate, r.LastDate, ISNULL(r.ScanQty, 0) AS ScanQty
            INTO #StepData
            FROM #WOData w
            LEFT JOIN #RoutingData s ON w.WrkOrder COLLATE DATABASE_DEFAULT = s.WrkOrder COLLATE DATABASE_DEFAULT
            LEFT JOIN #ScanData r ON s.WrkOrder COLLATE DATABASE_DEFAULT = r.WrkOrder COLLATE DATABASE_DEFAULT
                AND s.StepNo = r.StepNo;

            -- 7. Calculate Process and Bottleneck Step
            ;WITH ProcessData AS (
                SELECT WrkOrder, Process, OrderQty, MIN(FirstDate) AS FirstDate, MAX(LastDate) AS LastDate,
                       SUM(SMV) AS StageSMV,
                       SUM(CASE WHEN FirstStep = 1 THEN ScanQty ELSE 0 END) AS InputQty,
                       SUM(CASE WHEN LastStep = 1 THEN ScanQty ELSE 0 END) AS OutputQty,
                       SUM(CASE WHEN FirstStep = 1 THEN 1 ELSE 0 END) AS FirstStepCount,
                       SUM(CASE WHEN LastStep = 1 THEN 1 ELSE 0 END) AS LastStepCount
                FROM #StepData
                WHERE Process IS NOT NULL
                GROUP BY WrkOrder, Process, OrderQty
            ),
            StageRanked AS (
                SELECT *, InputQty - OutputQty AS PendingQty, DATEDIFF(day, LastDate, @asOf) AS IdleDays,
                       ROW_NUMBER() OVER (PARTITION BY WrkOrder ORDER BY InputQty - OutputQty DESC,
                           DATEDIFF(day, LastDate, @asOf) DESC, FirstDate, Process) AS rn
                FROM ProcessData
                WHERE FirstDate IS NOT NULL AND FirstStepCount = 1 AND LastStepCount = 1
                  AND OrderQty > 0 AND OutputQty < OrderQty AND InputQty > OutputQty
                  AND Process NOT LIKE 'WAREHOUSE%'
            ),
            StepRanked AS (
                SELECT c.WrkOrder, c.Process, c.StepNo, c.StepName, c.SMV AS StepSMV,
                       p.ScanQty - c.ScanQty AS StepPendingQty,
                       ROW_NUMBER() OVER (PARTITION BY c.WrkOrder, c.Process ORDER BY p.ScanQty - c.ScanQty DESC,
                           DATEDIFF(day, c.LastDate, @asOf) DESC, c.StepNo) AS rn
                FROM #StepData c
                JOIN #StepData p ON p.WrkOrder = c.WrkOrder AND p.Process = c.Process AND p.NextStep = c.StepNo
                WHERE p.ScanQty > c.ScanQty
            )

            -- 8. Final Overview
            SELECT w.WrkOrderID AS stockId, m.mo_no AS mo, w.Style AS style, w.CustomerStyle AS customerStyle,
                   w.WrkOrder AS wo, w.PO AS po, w.Buyer AS buyer, w.ProductType AS productType,
                   w.ItemCode AS itemCode, w.OrderQty AS qty, 'PCS' AS unit,
                   COALESCE(s.Process, 'UNCLASSIFIED') AS process, s.StageSMV AS smv,
                   b.StepNo AS stepNo, b.StepName AS stepName, b.StepSMV AS stepSMV,
                   CONVERT(char(10), i.IssueDate, 23) AS issueDate,
                   CONVERT(char(10), CASE WHEN s.Process IN ('CUT','CUT#CUT') THEN i.IssueDate ELSE s.FirstDate END, 23) AS stageStartDate,
                   CONVERT(char(10), s.LastDate, 23) AS lastSwipeDate, CONVERT(char(10), w.ShipDate, 23) AS shipDate,
                   DATEDIFF(day, i.IssueDate, @asOf) AS ageDays, s.IdleDays AS idleDays,
                   s.InputQty AS inputQty, s.OutputQty AS outputQty, s.PendingQty AS pendingQty,
                   b.StepPendingQty AS stepPendingQty, m.WIPValue AS moWipValue,
                   h.remark AS remark, h.created_at AS remarkDate, h.created_by AS remarkBy,
                   CASE WHEN i.IssueDate IS NULL OR i.IssueDate > @asOf THEN NULL
                        WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 29 THEN 3
                        WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 22 THEN 2
                        WHEN DATEDIFF(day, i.IssueDate, @asOf) >= 15 THEN 1
                        ELSE 0 END AS ageLevel
            INTO #Overview
            FROM #WIP_MO m
            LEFT JOIN #WOData w ON m.mo_no COLLATE DATABASE_DEFAULT = w.MO COLLATE DATABASE_DEFAULT
            LEFT JOIN #IssueData i ON m.mo_no = i.mo_no
            LEFT JOIN StageRanked s ON w.WrkOrder = s.WrkOrder AND s.rn = 1
            LEFT JOIN StepRanked b ON s.WrkOrder = b.WrkOrder AND s.Process = b.Process AND b.rn = 1
            OUTER APPLY (
                SELECT TOP 1 h.remark, h.created_at, h.created_by
                FROM dbo.bi_wip_bottleneck_history h
                WHERE h.wrk_order = w.WrkOrder COLLATE DATABASE_DEFAULT AND h.process = s.Process COLLATE DATABASE_DEFAULT
                ORDER BY h.created_at DESC, h.id DESC
            ) h
            ORDER BY ageDays DESC, idleDays DESC;

            
-- Q1: Dashboard rows + detail header.
-- process = current stage; smv = total SMV of that stage.
-- stepName = bottleneck step; stepSMV = SMV of that step.
-- lastSwipeDate is also returned as lastestDate by the backend.
SELECT * FROM #Overview ORDER BY ageDays DESC, idleDays DESC;

-- Q2: Four age cards: green <=14, yellow 15-21, orange 22-28, red >=29.
-- Future/missing issue dates have NULL ageLevel and are excluded from cards.
;WITH Levels AS (
 SELECT 0 AS level, 'green' AS color UNION ALL SELECT 1,'yellow'
 UNION ALL SELECT 2,'orange' UNION ALL SELECT 3,'red'
)
SELECT l.level, l.color,
 (SELECT COUNT(DISTINCT style) FROM #Overview WHERE ageLevel=l.level AND style <> '') AS styles,
 (SELECT COALESCE(SUM(qty),0) FROM #Overview WHERE ageLevel=l.level) AS qty,
 (SELECT COALESCE(SUM(v),0) FROM (
   SELECT mo, MAX(moWipValue) v FROM #Overview WHERE ageLevel=l.level GROUP BY mo
 ) d) AS usd,
 (SELECT COUNT(DISTINCT process) FROM #Overview WHERE ageLevel=l.level) AS stageCount
FROM Levels l ORDER BY l.level;

-- Q3: Stage totals. levels counts ROWS, while styles counts DISTINCT styles.
SELECT process, COUNT(DISTINCT NULLIF(style,'')) AS styles, SUM(qty) AS qty,
 SUM(CASE WHEN ageLevel=0 THEN 1 ELSE 0 END) AS green,
 SUM(CASE WHEN ageLevel=1 THEN 1 ELSE 0 END) AS yellow,
 SUM(CASE WHEN ageLevel=2 THEN 1 ELSE 0 END) AS orange,
 SUM(CASE WHEN ageLevel=3 THEN 1 ELSE 0 END) AS red
FROM #Overview GROUP BY process;

-- Q4: Overall totals. MO value is counted once per MO, not once per WO.
SELECT COUNT(DISTINCT NULLIF(style,'')) AS totalStyles FROM #Overview;
SELECT COALESCE(SUM(v),0) AS totalUsd FROM (
 SELECT mo,MAX(moWipValue) AS v FROM #Overview GROUP BY mo
) d;

-- Q5: Material issue source and age calculation.
SELECT d.mo_no, MIN(h.check_date) AS firstIssueTimestamp,
 CAST(MIN(h.check_date) AS date) AS issueDate,
 DATEDIFF(day,CAST(MIN(h.check_date) AS date),CAST(GETDATE() AS date)) AS ageDays
FROM [RDS].erp_t8_GI.dbo.scm_out2 d
JOIN [RDS].erp_t8_GI.dbo.scm_out1 h ON h.sheet_no=d.sheet_no
WHERE h.sheet_type='WLAGI' AND h.check_date IS NOT NULL
 AND d.mo_no='MOGIB261030006'
GROUP BY d.mo_no;

-- Q6: WO, style, buyer, PO, type, quantity, ship date.
SELECT * FROM #WOData;

-- Q7: Routing + scans per step (source of SMV and bottleneck).
SELECT * FROM #StepData ORDER BY WrkOrder, Process, StepNo;

-- Q8: Stage selection candidates, including excluded stages.
-- Backend picks the eligible stage with largest pendingQty, then idleDays,
-- then earliest firstDate, then process name.
;WITH P AS (
 SELECT WrkOrder,Process,OrderQty, MIN(FirstDate) AS firstDate,
 MAX(LastDate) AS lastSwipeDate, SUM(SMV) AS smv,
 SUM(CASE WHEN FirstStep=1 THEN ScanQty ELSE 0 END) AS inputQty,
 SUM(CASE WHEN LastStep=1 THEN ScanQty ELSE 0 END) AS outputQty,
 SUM(CASE WHEN FirstStep=1 THEN 1 ELSE 0 END) AS firstStepCount,
 SUM(CASE WHEN LastStep=1 THEN 1 ELSE 0 END) AS lastStepCount
 FROM #StepData WHERE Process IS NOT NULL GROUP BY WrkOrder,Process,OrderQty
)
SELECT *,inputQty-outputQty AS pendingQty,
 DATEDIFF(day,lastSwipeDate,CAST(GETDATE() AS date)) AS idleDays,
 CASE WHEN firstDate IS NOT NULL AND firstStepCount=1 AND lastStepCount=1
 AND OrderQty>0 AND outputQty<OrderQty AND inputQty>outputQty
 AND Process NOT LIKE 'WAREHOUSE%' THEN 1 ELSE 0 END AS eligible
FROM P ORDER BY pendingQty DESC,idleDays DESC,firstDate,Process;

-- Q9: Bottleneck step candidates; compare the first row per WO/process.
SELECT c.WrkOrder,c.Process,c.StepNo,c.StepName,c.SMV AS stepSMV,
 p.ScanQty AS previousScanQty,c.ScanQty,
 p.ScanQty-c.ScanQty AS stepPendingQty,
 ROW_NUMBER() OVER(PARTITION BY c.WrkOrder,c.Process
 ORDER BY p.ScanQty-c.ScanQty DESC,
 DATEDIFF(day,c.LastDate,CAST(GETDATE() AS date)) DESC,c.StepNo) AS ranking
FROM #StepData c JOIN #StepData p
 ON p.WrkOrder=c.WrkOrder AND p.Process=c.Process AND p.NextStep=c.StepNo
WHERE p.ScanQty>c.ScanQty
ORDER BY c.WrkOrder,c.Process,ranking;

-- Q10: Timeline dates and largest gap BETWEEN scan dates.
-- This maxIdle differs from current idleDays = today minus latest scan.
-- UI highlights maxIdle >= 2 days. CUT/CUT#CUT displays issueDate as start.
DECLARE @wo varchar(100)='1X539210C#689-1-T8';

      ;WITH Routing AS (
        SELECT * FROM OPENQUERY(IGARMENT, '
          SELECT WrkOrder, SeqNo, StepNo, TRIM(Process) AS Process,
                 Description AS StepName, StepTime AS SMV
          FROM pywrkstp
          WHERE WrkOrder = ''1X539210C#689-1-T8''
        ')
      ),
      Swipe AS (
        SELECT * FROM OPENQUERY(IGARMENT, '
          SELECT DISTINCT WrkOrder, StepNo, DATE(RegDate) AS SwipeDate
          FROM pyregsum
          WHERE WrkOrder = ''1X539210C#689-1-T8''
        ')
      ),
      ProcessDate AS (
        SELECT r.WrkOrder, r.Process, MIN(r.SeqNo) AS seq,
               MIN(s.SwipeDate) AS firstDate, MAX(s.SwipeDate) AS lastDate
        FROM Routing r
        LEFT JOIN Swipe s ON r.WrkOrder = s.WrkOrder AND r.StepNo = s.StepNo
        GROUP BY r.WrkOrder, r.Process
      ),
      Daily AS (
        SELECT DISTINCT r.WrkOrder, r.Process, s.SwipeDate
        FROM Routing r
        JOIN Swipe s ON r.WrkOrder = s.WrkOrder AND r.StepNo = s.StepNo
      ),
      GapData AS (
        SELECT *, LAG(SwipeDate) OVER (
          PARTITION BY WrkOrder, Process ORDER BY SwipeDate
        ) AS previousDate
        FROM Daily
      ),
      GapRanked AS (
        SELECT *, DATEDIFF(day, previousDate, SwipeDate) AS maxIdle,
               ROW_NUMBER() OVER (PARTITION BY WrkOrder, Process
                 ORDER BY DATEDIFF(day, previousDate, SwipeDate) DESC,
                          SwipeDate DESC) AS rn
        FROM GapData WHERE previousDate IS NOT NULL
      )
      SELECT p.Process AS process, p.seq,
             CONVERT(char(10), p.firstDate, 23) AS firstDate,
             CONVERT(char(10), p.lastDate, 23) AS lastDate,
             g.maxIdle,
             CONVERT(char(10), g.previousDate, 23) AS idleFrom,
             CONVERT(char(10), g.SwipeDate, 23) AS idleTo
      FROM ProcessDate p
      LEFT JOIN GapRanked g ON p.WrkOrder = g.WrkOrder
        AND p.Process = g.Process AND g.rn = 1
      WHERE p.WrkOrder = @wo
      ORDER BY p.seq
    
-- Q11: NPL lines, scope = entire MO. lotNo is deliberately NULL in backend.
DECLARE @mo varchar(50)='MOGIB261030006';

      SELECT goods_type_desc AS category, goods_no AS itemCode,
             goods_name AS itemName, NULL AS lotNo, unit_no AS unit,
             SUM(end_qty) AS qty, SUM(end_usd) AS amount
      FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
      WHERE mo_no = @mo
      GROUP BY goods_type_desc, goods_no, goods_name,
               effect_no, unit_no, mo_no, goods_no_cip
      HAVING SUM(end_qty) > 0 AND SUM(end_usd) > 0
      ORDER BY goods_type_desc, goods_no
    
-- Q12: NPL total and category count (same grouping and positive filters).
SELECT ROUND(SUM(amount),2) AS totalAmount, COUNT(DISTINCT category) AS categoryCount
FROM (
 SELECT goods_type_desc AS category,SUM(end_usd) AS amount
 FROM [RDS].erp_t8_GI.dbo.sfc_mo_ctrl_WIP_IT
 WHERE mo_no='MOGIB261030006'
 GROUP BY goods_type_desc,goods_no,goods_name,effect_no,unit_no,mo_no,goods_no_cip
 HAVING SUM(end_qty)>0 AND SUM(end_usd)>0
) d;

-- Q13: Remark history. Latest per process is used by overview/timeline.

      SELECT id, process, step_no AS stepNo, idle_days AS idleDays,
             remark, created_by AS createdBy, created_at AS createdAt,
             CONVERT(char(10), last_swipe_date, 23) AS lastSwipeDate
      FROM dbo.bi_wip_bottleneck_history
      WHERE wrk_order = '1X539210C#689-1-T8'
      ORDER BY created_at DESC, id DESC
    
-- Q14: Features currently hardcoded by backend (not calculated from DB).
SELECT CAST(0 AS bit) AS isDuplicate,0 AS dupCount,
 CAST(NULL AS decimal(18,2)) AS lotUsd,CAST(NULL AS int) AS lateDays;

-- Optional cleanup after all checks:
-- DROP TABLE IF EXISTS #Overview,#StepData,#ScanData,#RoutingData,#WOData,#IssueData,#WIP_MO;
