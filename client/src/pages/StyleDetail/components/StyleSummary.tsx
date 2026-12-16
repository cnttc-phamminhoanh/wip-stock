import React from "react";

import type { WipLot } from "@/types/api";
import { dmy, num, ymd } from "@/constants/wip";
import { T } from "@/constants/wipLabels";
import { processVars } from "@/constants/processColors";

interface StyleSummaryProps {
  lot: WipLot;
  sittingIn: string;
  tone: Record<string, string>;
}

const valueText = (value: number | null): string =>
  value == null
    ? "—"
    : value.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

const StyleSummary = ({ lot, sittingIn, tone }: StyleSummaryProps) => (
  <section
    className="sd-card sd-summary"
    style={processVars(lot.deptId) as React.CSSProperties}
  >
    <div className="sd-ident">
      <div className="sd-title">
        <h2>{lot.style ?? "—"}</h2>
        <span className="sd-wo">{lot.wo ?? "—"}</span>
        {lot.isDuplicate ? <span className="dup-tag">{T.dupTag}</span> : null}
      </div>

      <div className="sd-facts">
        <span className="sd-fact">
          <span>MO</span>
          <b>{lot.mo}</b>
        </span>
        <span className="sd-fact">
          <span>{T.cols.buyer}</span>
          <b>{lot.buyer ?? "—"}</b>
        </span>
        <span className="sd-fact">
          <span>{T.woQty}</span>
          <b>
            {num(lot.qty)} {lot.unit || "—"}
          </b>
        </span>
        <span className="sd-fact">
          <span>{T.moValue}</span>
          <b>{valueText(lot.moWipValue)}</b>
        </span>
      </div>
    </div>

    <div className="sd-metrics">
      <div className="sd-metric">
        <span>{T.sdAge}</span>
        <b className="sd-age" style={tone}>
          {lot.ageDays ?? "—"}
        </b>
        <em>{lot.ageDays !== null ? T.sdDaysWord(lot.ageDays) : "—"}</em>
      </div>

      <div className="sd-metric">
        <span>{T.cols.latest}</span>
        <b>{ymd(lot.lastSwipeDate)}</b>
        <em>{lot.idleDays !== null ? T.sdIdle(lot.idleDays) : "—"}</em>
      </div>

      <div className="sd-metric is-now">
        <span>{T.sdStage}</span>
        <b className="sd-process-name">
          {lot.deptName?.trim().toUpperCase() === "GISF"
            ? lot.deptId
            : lot.deptName?.trim().toUpperCase().startsWith("WAREHOUSE")
              ? "Outsource Receipt"
              : lot.deptName}
        </b>
        <em>{T.sdSince(dmy(lot.stageStartDate))}</em>
      </div>
    </div>
  </section>
);

export default StyleSummary;
