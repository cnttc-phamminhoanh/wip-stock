/**
 * Shared contract for the WIP Stock Analysis app.
 * Every number the UI shows is produced by the server from the snapshot date,
 * so client and server can never disagree about age / idle / level.
 */

/** Age band cut-offs in days: green <=14, yellow 15-21, orange 22-28, red 29+. */
export const WIP_AGE_CUTS = [15, 22, 29] as const;

/** Minimum swipe silence in days for an idle warning. */
export const WIP_BLOCK_MIN_DAYS = 2;
export const WIP_TRANSFER_WARN_DAYS = 5;

/** Max characters accepted in a blockage remark. */
export const WIP_REMARK_MAX = 120;

export const WIP_LEVEL_KEYS = ["green", "yellow", "orange", "red"] as const;
export type WipLevelKey = (typeof WIP_LEVEL_KEYS)[number];

export const WIP_LEVEL_LABELS: Record<WipLevelKey, string> = {
  green: "≤ 14 days",
  yellow: "15–21 days",
  orange: "22–28 days",
  red: "29+ days",
};

export const WIP_LEVEL_LEGENDS: Record<WipLevelKey, string> = {
  green: "Green · 0–14 days in WIP",
  yellow: "Yellow · 15–21 days in WIP",
  orange: "Orange · 22–28 days in WIP",
  red: "Red · 29 days or more in WIP",
};

/** One age bucket aggregated across every stage. */
export interface WipBucket {
  level: number;
  key: WipLevelKey;
  styles: number;
  qty: number;
  usd: number;
  stageCount: number;
}

export interface WipStageSummary {
  id: string;
  seq: number;
  nameEn: string;
  steps: string[];
  styles: number;
  qty: number;
  usd: number | null;
  levels: number[];
  dupCount: number;
  maxLevel: number;
}

export interface WipSummary {
  asOf: string;
  syncedAt: string | null;
  buckets: WipBucket[];
  stages: WipStageSummary[];
  dupCount: number;
  totalStyles: number;
  totalUsd: number;
}

export interface WipLot {
  stageHistory?: { name: string; start?: string; finish?: string; done?: boolean }[];
  stockId: number | null;
  mo: string;
  deptId: string;
  deptName: string;
  seq: number | null;

  style: string | null;
  customerStyle: string | null;
  wo: string | null;
  po: string | null;
  buyer: string | null;
  familyCode: string | null;
  productType: string | null;

  qty: number;
  unit: string | null;
  smv: number | null;
  stepNo: number | null;
  stepName: string | null;
  stepSMV: number | null;

  issueDate: string | null;
  stageStartDate: string | null;
  lastSwipeDate: string | null;
  lastestDate: string | null;
  syncedAt: string | null;
  shipDate: string | null;
  crd: string | null;

  ageDays: number | null;
  idleDays: number | null;
  lateDays: number | null;
  level: number | null;
  maxIdle?: number | null;

  usd: number | null;
  moWipValue: number | null;
  isOutsourced?: boolean;
  processDone?: boolean;

  inputQty: number | null;
  outputQty: number | null;
  pendingQty: number | null;
  stepPendingQty: number | null;

  isDuplicate: boolean;
  remark: string | null;
  remarkDate: string | null;
  remarkBy: string | null;
}

export interface WipLotsResponse {
  asOf: string;
  rows: WipLot[];
}

export interface WipRemarkHistory {
  id: number;
  process: string;
  stepNo: number | null;
  idleDays: number | null;
  lastSwipeDate: string | null;
  remark: string;
  createdBy: string;
  createdAt: string;
  resolvedDate?: string | null;
}

export type WipFlowKind = "issue" | "done" | "started" | "now" | "todo";

export interface WipFlowNode {
  processDone?: boolean;
  isCurrent?: boolean;
  isOutsourced?: boolean;
  outsourcingQty?: number | null;
  outsourcingQuantities?: { qty: number | null; unit: string | null }[];
  outsourcingCompleted?: boolean;
  outsourcingCodes?: string[];
  key: string;
  kind: WipFlowKind;
  label: string;
  date: string | null;
  firstSwipeDate?: string | null;
  lastSwipeDate: string | null;
  endDate?: string | null;
  transferQty?: number | null;
  transferDate?: string | null;
  gapDays: number | null;
  waitingDays?: number | null;
  waitingStatus?: "Waiting for Transfer" | "Waiting for Sewing" | null;

  inputQty?: number | null;
  completedQty?: number | null;
  remainingQty?: number | null;
  plannedRemainingQty?: number | null;
  woQty?: number | null;
  idleDays?: number | null;

  maxIdle?: number | null;
  idleFrom?: string | null;
  idleTo?: string | null;

  blockedDays: number | null;
  reason: string | null;
  remarkIdleDays?: number | null;
  remarkDate?: string | null;
  remarkBy?: string | null;

  note: string | null;
  stepName: string | null;
  history?: WipRemarkHistory[];
}

export interface NplLine {
  seq: number;
  category: string;
  itemCode: string;
  itemName: string;
  lotNo: string | null;
  unit: string;
  qty: number;
  amount: number;
}

export interface NplSheet {
  mo: string;
  scope: "MO";
  style: string | null;
  orderQty: number;
  lines: NplLine[];
  totalAmount: number;
  categoryCount: number;
}

export interface WipStyleDetail {
  asOf: string;
  lot: WipLot;
  sittingIn: string;
  flow: WipFlowNode[];
  npl: NplSheet;
}

export interface UpdateRemarkRequest {
  wo: string;
  process: string;
  remark: string;
  user: string;
}

export interface UpdateRemarkResponse {
  stockId: number;
  id: number;
  wo: string;
  process: string;
  remark: string;
  remarkBy: string;
  remarkDate: string;
}
