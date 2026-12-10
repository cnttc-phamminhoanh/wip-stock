/* ============================================================================
   WIP Stock Analysis — database model
   Target: SQL Server 2019+ (the WIP system already lives in dbo.bi_stock)

   Three small schemas instead of one flat dbo:
     dim  master data (departments, product families, route per family)
     wip  the fact tables the screens read (stock rows, swipe timeline, block log)
     mat  bill of materials behind the NPL sheet

   Everything the UI shows is derived — no screen-specific columns are stored
   twice, so a number can never disagree with its source.
   ========================================================================== */

IF SCHEMA_ID('dim') IS NULL EXEC('CREATE SCHEMA dim');
IF SCHEMA_ID('wip') IS NULL EXEC('CREATE SCHEMA wip');
IF SCHEMA_ID('mat') IS NULL EXEC('CREATE SCHEMA mat');
GO

/* ---------------------------------------------------------------- dim ----- */

/* One row per production stage. Seq is the rail order (01..08). */
CREATE TABLE dim.department (
    DeptID      varchar(16)  NOT NULL CONSTRAINT PK_department PRIMARY KEY,
    Seq         tinyint      NOT NULL,
    NameVN      nvarchar(64) NOT NULL,
    NameEN      nvarchar(64) NOT NULL,
    NameZH      nvarchar(64) NULL,
    CONSTRAINT UQ_department_seq UNIQUE (Seq)
);

/* Product family is read off the style code (AW26-JK-114 -> JK). */
CREATE TABLE dim.product_type (
    FamilyCode  varchar(4)   NOT NULL CONSTRAINT PK_product_type PRIMARY KEY,
    ProductType nvarchar(32) NOT NULL
);

/* The route is data, not code: TS/PL/JK/NN/BL/TT/HD each walk their own stages.
   This is what used to be a hard-coded ROUTE map in the front end. */
CREATE TABLE dim.route (
    FamilyCode  varchar(4)  NOT NULL REFERENCES dim.product_type (FamilyCode),
    StepNo      tinyint     NOT NULL,
    DeptID      varchar(16) NOT NULL REFERENCES dim.department (DeptID),
    CONSTRAINT PK_route PRIMARY KEY (FamilyCode, StepNo)
);

/* ---------------------------------------------------------------- wip ----- */

/* Snapshot date the whole app is measured against (age = AsOf - IssueDate). */
CREATE TABLE wip.setting (
    SettingKey  varchar(32) NOT NULL CONSTRAINT PK_setting PRIMARY KEY,
    AsOfDate    date        NULL
);

/* One row = one style sitting in one stage. This is the WIP itself:
   a style leaves the table when the stage closes (ClosedAt is set), so "open
   row" == "in WIP" — the same rule the screens apply. */
CREATE TABLE wip.bi_stock (
    StockID       int IDENTITY(1,1) NOT NULL CONSTRAINT PK_bi_stock PRIMARY KEY,
    DeptID        varchar(16)  NOT NULL REFERENCES dim.department (DeptID),
    Style         varchar(16)  NOT NULL,
    WO            varchar(16)  NOT NULL,
    PO            varchar(16)  NULL,
    Buyer         varchar(32)  NULL,
    FamilyCode    varchar(4)   NOT NULL REFERENCES dim.product_type (FamilyCode),
    Qty           int          NOT NULL,
    Unit          varchar(8)   NOT NULL,
    IssueDate     date         NOT NULL,   -- fabric released
    StageStartDate date        NOT NULL,   -- first swipe in this stage
    LastSwipeDate date         NULL,
    LastestDate   date         NULL,       -- customer required date (business term)
    ClosedAt      date         NULL,       -- set when the stage is finished
    StepName      nvarchar(64) NULL,       -- the actual operation running
    SMV           decimal(6,2) NULL,
    UnitPrice     money        NULL,       -- USD per pcs
    Remark        nvarchar(256) NULL,      -- the ONE free-text reason, see 03_queries Q8
    IsDuplicate   bit          NOT NULL DEFAULT 0  -- received into semi-finished WH
                                              -- (must not show in WIP unless audit)
);
CREATE INDEX IX_bi_stock_dept_open ON wip.bi_stock (DeptID, ClosedAt) INCLUDE (Qty, UnitPrice);
CREATE INDEX IX_bi_stock_style     ON wip.bi_stock (Style);

/* Individual swipes of a style inside a stage. Blockage is measured here:
   the widest silence between two consecutive swipes is the Max Idle days. */
CREATE TABLE wip.stage_swipe (
    StockID    int     NOT NULL REFERENCES wip.bi_stock (StockID),
    SeqNo      smallint NOT NULL,
    SwipeDate  date    NOT NULL,
    CONSTRAINT PK_stage_swipe PRIMARY KEY (StockID, SeqNo)
);

/* Bottleneck history (the old dbo.bi_block_log in the data.js comment).
   Only past stages keep a reason here — the stage the style sits in today
   carries its reason in bi_stock.Remark, which is what the list renders. */
CREATE TABLE wip.block_log (
    BlockID   int IDENTITY(1,1) NOT NULL CONSTRAINT PK_block_log PRIMARY KEY,
    Style     varchar(16) NOT NULL,
    DeptID    varchar(16) NOT NULL REFERENCES dim.department (DeptID),
    FromDate  date        NULL,
    ToDate    date        NULL,
    BlockDays smallint    NOT NULL,
    Reason    nvarchar(256) NOT NULL
);
CREATE INDEX IX_block_log_style ON wip.block_log (Style, DeptID);

/* ---------------------------------------------------------------- mat ----- */

/* BOM recipe per product family: consumption and unit price per pcs.
   The NPL sheet = this recipe × the order qty of one style. */
CREATE TABLE mat.bom_recipe (
    FamilyCode varchar(4)   NOT NULL REFERENCES dim.product_type (FamilyCode),
    SeqNo      tinyint      NOT NULL,
    Category   varchar(16)  NOT NULL,   -- Fabric / Trim / Label / Service / Packing
    ItemCode   varchar(16)  NOT NULL,
    ItemName   nvarchar(96) NOT NULL,
    Unit       varchar(8)   NOT NULL,
    QtyPerPcs  decimal(9,4) NOT NULL,
    UnitPrice  money        NOT NULL,
    CONSTRAINT PK_bom_recipe PRIMARY KEY (FamilyCode, SeqNo)
);
GO
