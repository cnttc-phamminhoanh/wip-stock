import React from "react";
import { Factory } from "lucide-react";

import type { WipFlowNode } from "@/types/api";
import { WIP_BLOCK_MIN_DAYS, WIP_TRANSFER_WARN_DAYS } from "@/types/api";
import { ymd } from "@/constants/wip";
import { T } from "@/constants/wipLabels";

const CheckIcon = () => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2.3 6.4 4.9 9 9.7 3.3" />
  </svg>
);

const BoxIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 2 13 5v6l-5 3-5-3V5l5-3Z" />
    <path d="m3 5 5 3 5-3M8 8v6" />
  </svg>
);

const ClockIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="8" cy="8" r="6" />
    <path d="M8 4.5V8l2.5 1.5" />
  </svg>
);

const AlertIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 2 15 14H1L8 2Z" />
    <path d="M8 6v3M8 11.5v.2" />
  </svg>
);

const formatQty = (qty: number) =>
  qty.toLocaleString("en-US", {
    maximumFractionDigits: 3,
  });

interface FlowStepProps {
  issueActive: boolean;
  unit: string | null;
  node: WipFlowNode;
  index: number;
  next: WipFlowNode | undefined;
}

const isCompleted = (node: WipFlowNode) =>
  node.processDone ??
  (node.kind === "done" ||
    (node.kind !== "issue" &&
      (node.inputQty ?? 0) > 0 &&
      node.completedQty != null &&
      node.completedQty >= (node.inputQty ?? 0) &&
      node.remainingQty === 0));

const isActiveProduction = (node: WipFlowNode) =>
  node.kind !== "issue" &&
  !isCompleted(node) &&
  (node.kind === "now" || node.kind === "started");

const FlowStep = ({ node, index, next, unit }: FlowStepProps) => {
  const parallelWithNext = Boolean(
    next && isActiveProduction(node) && isActiveProduction(next),
  );
  const gapDays = next?.gapDays ?? null;
  const waitingDays = next?.waitingDays ?? null;
  const waitingStatus =
    next?.waitingStatus === "Waiting for Transfer"
      ? T.waitingForTransfer
      : next?.waitingStatus === "Waiting for Sewing"
        ? T.waitingForSewing
        : null;
  const connectorLabel = parallelWithNext
    ? T.parallelProcesses
    : waitingDays !== null
      ? T.waitingDays(waitingDays)
      : gapDays === null
        ? null
        : gapDays < 0
          ? T.parallelProcesses
          : `${gapDays}d`;
  const connectorDays = waitingDays ?? gapDays;
  const isConnectorWarning =
    !parallelWithNext &&
    connectorDays !== null &&
    connectorDays > WIP_TRANSFER_WARN_DAYS;

  const nodeWaitingStatus =
    node.waitingStatus === "Waiting for Transfer"
      ? T.waitingForTransfer
      : node.waitingStatus === "Waiting for Sewing"
        ? T.waitingForSewing
        : null;

  const maxIdle = node.maxIdle ?? null;
  const remainingQty = node.remainingQty ?? null;
  const plannedRemainingQty = node.plannedRemainingQty ?? null;

  const isIssue = node.kind === "issue";
  const isDone = isCompleted(node);
  const visualKind = isIssue
    ? node.processDone
      ? "done"
      : node.date
        ? "now"
        : "todo"
    : isDone
      ? "done"
      : node.kind;
  const isInProgress =
    !isDone &&
    (isIssue
      ? Boolean(node.date)
      : node.kind === "now" || node.kind === "started");

  const hasRemaining =
    !isDone &&
    !isIssue &&
    node.kind !== "todo" &&
    remainingQty !== null &&
    remainingQty > 0;

  const currentBlockedDays = node.idleDays ?? node.blockedDays;
  const isBlocked =
    !isIssue &&
    !isDone &&
    !node.isOutsourced &&
    hasRemaining &&
    currentBlockedDays != null &&
    currentBlockedDays > WIP_BLOCK_MIN_DAYS;

  const hasHistory =
    !isIssue &&
    !node.isOutsourced &&
    maxIdle !== null &&
    maxIdle > WIP_BLOCK_MIN_DAYS;

  const remark = node.reason?.trim() || "";
  const hasRemark = Boolean(remark);
  const hasWarning = isBlocked || hasHistory || hasRemark;

  const className = [
    "fr",
    `is-${visualKind}`,
    index === 0 ? "is-first" : "",
    !next ? "is-last" : "",
    hasRemaining ? "has-remaining" : "",
    isConnectorWarning ? "has-gap-warning" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      {/* Remaining quantity above the timeline */}
      <div className="fr-top">
        {!isDone &&
        isInProgress &&
        plannedRemainingQty !== null &&
        plannedRemainingQty > 0 ? (
          <span className="fr-remaining">
            <BoxIcon />
            {T.remaining(formatQty(plannedRemainingQty), unit || "—")}
          </span>
        ) : null}
      </div>

      {/* Negative source gaps are presented as parallel activity. */}
      {next && connectorLabel !== null ? (
        <span
          className={`fr-gap${isConnectorWarning ? " is-warning" : ""}`}
          data-tooltip={
            parallelWithNext
              ? T.parallelProcesses
              : (waitingStatus ??
                (gapDays !== null && gapDays >= 0
                  ? T.sdArrowTip(gapDays)
                  : undefined))
          }
          aria-label={
            parallelWithNext
              ? T.parallelProcesses
              : `${waitingStatus ?? ""} ${connectorLabel}`.trim()
          }
        >
          {connectorLabel}
        </span>
      ) : null}

      {/* Process node */}
      <span className="fr-dot">
        <span className="fr-no">{String(index + 1).padStart(2, "0")}</span>

        {isDone ? (
          <span className={isIssue ? "fr-badge is-issue" : "fr-badge"}>
            <CheckIcon />
          </span>
        ) : null}
      </span>

      <span className="fr-name">{node.label}</span>

      <div className="fr-date">
        {isIssue ? (
          <span>{node.date ? ymd(node.date) : "—"}</span>
        ) : isDone ? (
          <span>
            {node.date ? ymd(node.date) : "—"}
            {" – "}
            {node.endDate ? ymd(node.endDate) : "—"}
          </span>
        ) : nodeWaitingStatus ? (
          <span className="fr-waiting-status">{nodeWaitingStatus}</span>
        ) : isInProgress ? (
          <span>
            {node.date ? ymd(node.date) : "—"}
            {" – "}
            <span className="fr-in-progress">{T.sdInProgress}</span>
          </span>
        ) : null}
      </div>

      {node.isOutsourced ? (
        <span
          className="fr-outsourced"
          data-tooltip={node.outsourcingCodes?.join(", ")}
        >
          <Factory size={12} strokeWidth={1.8} aria-hidden="true" />
          {T.outsourced}
          {node.outsourcingQuantities?.map((item, index) =>
            item.qty != null ? (
              <b key={`${item.unit ?? ""}-${index}`}>
                {" "}
                · {formatQty(item.qty)}
                {item.unit ? ` ${item.unit}` : ""}
              </b>
            ) : null,
          )}
        </span>
      ) : null}

      {/* Idle and remark are always visible */}
      {hasWarning ? (
        <div className={`fr-block${isBlocked ? " is-current-block" : ""}`}>
          {isBlocked || hasHistory ? (
            <div className="fr-block-days">
              {isBlocked ? <AlertIcon /> : <ClockIcon />}

              <span>
                {isBlocked
                  ? T.blockedDays(currentBlockedDays!)
                  : hasHistory
                    ? T.maxIdle(maxIdle!)
                    : T.cols.remark}
              </span>
            </div>
          ) : null}

          {hasRemark ? (
            <span className="fr-block-why">Rem: {remark}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

const RouteFlow = ({
  nodes,
  unit,
}: {
  nodes: WipFlowNode[];
  unit: string | null;
}) => {
  const issueActive = !nodes.some(
    (node) =>
      node.kind !== "issue" && (node.firstSwipeDate || node.lastSwipeDate),
  );
  return (
    <section className="sd-card sd-flow">
      <div className="fr-wrap">
        <div
          className="fr-track"
          style={{
            minWidth: Math.max(900, nodes.length * 170),
          }}
        >
          {nodes.map((node, index) => (
            <FlowStep
              issueActive={
                issueActive && node.kind === "issue" && Boolean(node.date)
              }
              unit={unit}
              key={node.key}
              node={node}
              index={index}
              next={nodes[index + 1]}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default RouteFlow;
