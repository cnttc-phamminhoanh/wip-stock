import React from "react";
import { Layers, Hourglass, Timer, TriangleAlert } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import type { WipLot, WipStageSummary } from "@/types/api";
import { WIP_BLOCK_MIN_DAYS } from "@/types/api";
import { dmy, formatProcessName, LEVELS, money, num } from "@/constants/wip";
import { T } from "@/constants/wipLabels";
import { toast } from "sonner";
import { useSaveRemark } from "../hooks/useWipDashboard";
import RemarkCell from "./RemarkCell";
import StageIcon from "./StageIcon";

interface StageBlockProps {
  stage: WipStageSummary;
  lots: WipLot[];
  page: number;
  pageSize: number;
  asOf: string;
  selectedAge: number | null;
  onSelectAge: (level: number | null) => void;
  onPage: (page: number) => void;
  onOpenDetail: () => void;
}

const Chevron = ({ dir = "right" }: { dir?: "left" | "right" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ transform: dir === "left" ? "rotate(180deg)" : "none" }}
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
);

const ageIcons = [Layers, Hourglass, Timer, TriangleAlert];
const ageColors = ["#059669", "#a16207", "#ea580c", "#e11d48"];
const ageBackgrounds = ["#ecfdf5", "#fffbeb", "#fff7ed", "#fff1f2"];

const getBlockedDays = (lot: WipLot) => {
  if (lot.isOutsourced) return null;

  if (lot.deptId === "Material Issue") {
    return (lot.idleDays ?? 0) > WIP_BLOCK_MIN_DAYS ? lot.idleDays : null;
  }

  const isBlocked =
    !lot.processDone &&
    (lot.pendingQty ?? 0) > 0 &&
    (lot.idleDays ?? 0) > WIP_BLOCK_MIN_DAYS;

  const hasHistory = (lot.maxIdle ?? 0) > WIP_BLOCK_MIN_DAYS;

  return isBlocked ? lot.idleDays : hasHistory ? (lot.maxIdle ?? null) : null;
};

const IdleDays = ({ lot }: { lot: WipLot }) => {
  const days = getBlockedDays(lot);

  if (days === null) {
    return <span className="idle-none">-</span>;
  }

  const tone = days >= 7 ? " is-stuck" : " is-slow";

  return (
    <span className={`idle-val${tone}`} data-tooltip={T.idleHeadTip}>
      {days}
      <em>d</em>
    </span>
  );
};

const StageBlock = ({
  stage,
  lots,
  page,
  pageSize,
  asOf,
  selectedAge,
  onSelectAge,
  onPage,
  onOpenDetail,
}: StageBlockProps) => {
  const navigate = useNavigate();
  const remarkMutation = useSaveRemark();
  const saveRemark = (lot: WipLot, remark: string) => {
    remarkMutation.mutate(
      {
        stockId: lot.stockId,
        wo: lot.wo!,
        process: lot.deptName,
        remark,
        user: "LocalUser",
      },
      {
        onSuccess: () => toast.success(T.remarkSaved),
        onError: () => toast.error(T.remarkError),
      },
    );
  };
  const filteredLots = selectedAge === null ? lots : lots.filter(lot => lot.level === selectedAge);
  const pages = Math.max(1, Math.ceil(filteredLots.length / pageSize));
  const safePage = Math.min(page, pages);
  const from = (safePage - 1) * pageSize;
  const visible = filteredLots.slice(from, from + pageSize);

  const usd = lots.every((lot) => lot.usd !== null)
    ? lots.reduce((sum, lot) => sum + (lot.usd ?? 0), 0)
    : null;

  const styleCount = new Set(lots.map((lot) => lot.style).filter(Boolean)).size;
  const woCount = new Set(lots.map((lot) => lot.wo).filter(Boolean)).size;

  const detailUrl = (lot: WipLot) => {
    if (!lot.style || !lot.wo) return null;
    return `/style/${encodeURIComponent(lot.style)}?wo=${encodeURIComponent(lot.wo)}`;
  };

  const open = (lot: WipLot) => {
    const url = detailUrl(lot);
    if (!url) return;
    onOpenDetail();
    navigate(url);
  };

  return (
    <section className="stage-block">
      <div className="stage-block-head">
        <div className="stage-identity">
        <StageIcon process={stage.id} />
        <h3 lang="en">
          {formatProcessName(stage.nameEn)}
        </h3>
        <div className="sb-meta">
          <span className="sb-stat">
            <b>{num(styleCount)}</b> {T.styleUnit(styleCount)}
            {" · "}
            <b>{num(woCount)}</b> WO
          </span>
          {usd !== null ? (
            <span className="sb-stat">
              <b>{money(usd)}</b>
            </span>
          ) : null}
        </div>
        </div>
        <div className="stage-actions">
        <div className="stage-age-buttons" role="group" aria-label={T.cols.alert}>
          {[3, 2, 1, 0].map(index => {
            const tone = LEVELS[index];
            const Icon = ageIcons[index];
            const count = new Set(lots.filter(lot => lot.level === index).map(lot => lot.wo).filter(Boolean)).size;
            return (
              <button
                key={tone.key}
                type="button"
                className={`stage-age-button${selectedAge === index ? ' is-selected' : ''}`}
                style={{ '--age-color': ageColors[index], '--age-bg': ageBackgrounds[index] } as React.CSSProperties}
                aria-pressed={selectedAge === index}
                aria-label={`${tone.label}: ${num(count)} WO`}
                data-tooltip={`${tone.label}: ${num(count)} WO`}
                onClick={() => {
                  onSelectAge(selectedAge === index ? null : index);
                  onPage(1);
                }}
              >
                <Icon className={index === 3 ? 'stage-age-icon-red' : undefined} size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{num(count)}</span>
              </button>
            );
          })}
        </div>
          <div className="pager sb-pager">
            <button
              type="button"
              className="pager-btn"
              aria-label={T.prevPage}
              disabled={safePage === 1}
              onClick={() => onPage(safePage - 1)}
            >
              <Chevron dir="left" />
            </button>
            <span className="pager-label">
              <b>{safePage}</b> {T.pageOfText(pages)}
            </span>
            <button
              type="button"
              className="pager-btn"
              aria-label={T.nextPage}
              disabled={safePage === pages}
              onClick={() => onPage(safePage + 1)}
            >
              <Chevron dir="right" />
            </button>
          </div>
        </div>
      </div>

      <div className="stage-table-scroll" role="region" aria-label={`${formatProcessName(stage.nameEn)} — WO`} tabIndex={0}>
      <table className="dept">
        <colgroup>
          <col style={{ width: "14%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "5%" }} />
          <col style={{ width: "5%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "6%" }} />
        </colgroup>
        <thead>
          <tr>
            <th>{T.cols.style}</th>
            <th>{T.cols.po}</th>
            <th>{T.cols.buyer}</th>
            <th>{T.cols.type}</th>
            <th>CRD</th>
            <th className="r">{T.cols.qty}</th>
            <th className="r completed-qty-heading">{T.cols.completedQty}</th>
            <th>{T.cols.start}</th>
            <th className="sd-th-swipe" data-tooltip={T.latestHeadTip}>
              {T.cols.latest}
            </th>
            <th>{T.cols.step}</th>
            <th className="r" data-tooltip={T.idleHeadTip}>
              {T.cols.idle}
            </th>
            <th className="r smv-heading">{T.cols.smv}</th>
            <th>{T.cols.remark}</th>
            <th data-tooltip={T.ageHeadTip}>{T.cols.alert}</th>
          </tr>
        </thead>
        <tbody key={`${stage.id}-p${safePage}`}>
          {visible.length === 0 ? <tr><td colSpan={14} className="stage-age-empty">{T.emptyTitle}</td></tr> : null}
          {visible.map((lot, index) => (
            <tr
              key={`${lot.mo}|${lot.wo ?? "NO-WO"}|${lot.deptId}`}
              className={`is-clickable${lot.isDuplicate ? " is-dup" : ""}`}
              style={{ animationDelay: `${Math.min(index, 9) * 22}ms` }}
              onClick={() => open(lot)}
            >
              <td>
                {lot.style && lot.wo ? (
                  <Link
                    to={detailUrl(lot)!}
                    className="cell-style"
                    aria-label={`Open ${lot.style} - ${lot.wo}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (
                        !event.metaKey &&
                        !event.ctrlKey &&
                        !event.altKey &&
                        !event.shiftKey
                      ) {
                        onOpenDetail();
                      }
                    }}
                  >
                    <b>
                      {lot.style}
                      {lot.isDuplicate ? (
                        <span className="dup-tag">{T.dupTag}</span>
                      ) : null}
                    </b>
                    <span>{lot.wo}</span>
                  </Link>
                ) : (
                  <div className="cell-style">
                    <b>{lot.style ?? lot.customerStyle ?? "—"}</b>
                    <span>{lot.wo || "—"}</span>
                  </div>
                )}
              </td>
              <td className="po">{lot.po ?? "—"}</td>
              <td>{lot.buyer ?? "—"}</td>
              <td className="c-type">{lot.productType || "—"}</td>
              <td className="date">{dmy(lot.crd)}</td>
              <td className="r qty">
                {num(lot.qty)}
                <em>{lot.unit || "—"}</em>
              </td>
              <td className="r qty">
                {lot.outputQty == null ? "—" : num(lot.outputQty)}
                <em>{lot.unit || "—"}</em>
              </td>
              <td className="date">{dmy(lot.stageStartDate)}</td>
              <td
                className={`date${getBlockedDays(lot) !== null ? " is-idle" : ""}`}
                data-tooltip={T.swipeTitle}
              >
                {dmy(lot.lastSwipeDate)}
              </td>
              <td>
                <span className="step-cell">
                  <i />
                  {getBlockedDays(lot) !== null ? lot.stepName || "-" : "-"}
                </span>
              </td>
              <td className="r">
                <IdleDays lot={lot} />
              </td>
              <td className="smv">
                {lot.smv === null ? "—" : lot.smv.toFixed(1)}
              </td>
              <td
                className="c-remark"
                onClick={(event) => event.stopPropagation()}
              >
                {lot.wo && lot.deptId !== "UNCLASSIFIED" ? (
                  <RemarkCell
                    value={lot.remark ?? ""}
                    saving={remarkMutation.isPending}
                    onSave={(next) => saveRemark(lot, next)}
                  />
                ) : (
                  <span>—</span>
                )}
              </td>
              <td>
                {lot.level !== null && lot.ageDays !== null ? (
                  <span
                    className={`alert-cell lv-${lot.level}`}
                    data-tooltip={T.ageTitle(
                      lot.ageDays,
                      dmy(lot.issueDate),
                      dmy(asOf),
                    )}
                  >
                    {T.ageCell(lot.ageDays)}
                  </span>
                ) : (
                  <span className="idle-none">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
};

export default StageBlock;
