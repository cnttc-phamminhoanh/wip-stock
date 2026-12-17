import React, { useEffect, useState } from "react";

import type { NplSheet } from "@/types/api";
import { T } from "@/constants/wipLabels";

const PAGE_SIZE = 10;

const Chevron = ({ dir }: { dir: "left" | "right" }) => (
  <svg
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path
      d={dir === "left" ? "M7.4 2.6 4 6l3.4 3.4" : "M4.6 2.6 8 6l-3.4 3.4"}
    />
  </svg>
);

const qtyText = (qty: number): string =>
  qty.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });

const valueText = (value: number): string =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const NplPanel = ({ sheet }: { sheet: NplSheet }) => {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [sheet.mo]);

  const pages = Math.max(1, Math.ceil(sheet.lines.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const from = (current - 1) * PAGE_SIZE;
  const visible = sheet.lines.slice(from, from + PAGE_SIZE);

  return (
    <section className="sd-card sd-nplcard">
      <div className="sd-npl-head">
        <h2 className="sd-hist-title">{T.sdNpl}</h2>
      </div>
      <div
        className="sd-npl-scroll"
        style={
          visible.length >= PAGE_SIZE ? { minHeight: 330 } : { minHeight: 0 }
        }
      >
        <table className="sd-npl">
          <colgroup>
            <col style={{ width: "10%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "32%" }} />
            <col style={{ width: "24%" }} />
            <col style={{ width: "6%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "8%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>{T.nplCols.category}</th>
              <th>{T.nplCols.code}</th>
              <th>{T.nplCols.item}</th>
              <th>{T.nplCols.lotNo}</th>
              <th>{T.nplCols.unit}</th>
              <th className="r">{T.nplCols.qty}</th>
              <th className="r">{T.nplCols.value}</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: 24 }}>
                  No WIP materials found for this MO.
                </td>
              </tr>
            ) : null}
            {visible.map((line, index) => {
              const previous = index > 0 ? visible[index - 1] : null;
              const newGroup = !previous || previous.category !== line.category;

              // let rowSpan = 1;
              // if (newGroup) {
              //   for (let i = index + 1; i < visible.length; i++) {
              //     if (visible[i].category !== line.category) break;
              //     rowSpan++;
              //   }
              // }
              return (
                <tr
                  key={`${sheet.mo}-${line.seq}`}
                  className={newGroup && previous ? "is-group-start" : ""}
                >
                  <td
                    className={`npl-cat${newGroup ? "" : " is-continuation"}`}
                  >
                    {newGroup ? line.category : ""}
                  </td>
                  <td className="npl-code">{line.itemCode}</td>
                  <td className="npl-item">{line.itemName}</td>
                  <td className="npl-lot" data-tooltip={line.lotNo || ""}>
                    {line.lotNo
                      ? line.lotNo
                          .split(",")
                          .map((lot) => lot.trim())
                          .filter(Boolean)
                          .slice(0, 3)
                          .join(", ")
                      : "-"}
                  </td>
                  <td className="npl-unit">{line.unit}</td>
                  <td className="r npl-qty">{qtyText(line.qty)}</td>
                  <td className="r npl-val">{valueText(line.amount)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="sd-npl-foot">
        <div className="sd-npl-tools">
          {pages > 1 ? (
            <div className="pager npl-pager">
              <button
                type="button"
                className="pager-btn"
                aria-label={T.prevPage}
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
              >
                <Chevron dir="left" />
              </button>
              <span className="pager-label">
                <b>{current}</b> {T.pageOfText(pages)}
              </span>
              <button
                type="button"
                className="pager-btn"
                aria-label={T.nextPage}
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
              >
                <Chevron dir="right" />
              </button>
            </div>
          ) : null}
          {/* <span className="sd-npl-total">
            <span>{T.sdNplTotal}</span>
            <b>{valueText(sheet.totalAmount)}</b>
          </span> */}
        </div>
      </div>
    </section>
  );
};

export default NplPanel;
