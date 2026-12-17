import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { useSearchParams } from "react-router-dom";

import type { WipLot } from "@/types/api";
import { formatProcessName, LEVELS, money } from "@/constants/wip";
import AppHeader from '@/components/AppHeader';
import { T } from "@/constants/wipLabels";
import { apiErrorMessage } from "@/utils/apiError";
import { quantityTotals } from '@/utils/quantity';

import AgeCards from "./components/AgeCards";
import DataLoader from '@/components/DataLoader';
import StageBlock from "./components/StageBlock";
import ProcessSelect from './components/ProcessSelect';
import {
  useWipLots,
  useWipSummary,
} from "./hooks/useWipDashboard";

const PAGE_SIZES = [5, 10, 12, 20, 999];

type DashboardView = {
  scrollTop: number;
  perStage: number;
  pages: Record<string, number>;
  stageAges?: Record<string, number>;
};

const SearchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </svg>
);

const CloseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const WipDashboard = () => {
  const [params, setParams] = useSearchParams();

  const levelParam = params.get("level");
  const level =
    levelParam !== null && /^[0-3]$/.test(levelParam)
      ? Number(levelParam)
      : null;
  const audit = params.get("audit") === "1";
  const query = params.get("q") ?? "";
  const process = params.get('process') ?? '';

  const [draft, setDraft] = useState(query);
  const [exporting, setExporting] = useState(false);
  const [savedView] = useState<DashboardView | undefined>(
    () => window.history.state?.wipDashboardView,
  );
  const [perStage, setPerStage] = useState(savedView?.perStage ?? (process ? 12 : 5));
  const [pages, setPages] = useState<Record<string, number>>(savedView?.pages ?? {});
  const [stageAges, setStageAges] = useState<Record<string, number>>(savedView?.stageAges ?? {});
  const stageGroupsRef = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef(savedView?.scrollTop);
  const previousProcess = useRef(process);
  const pageScope = JSON.stringify([level, query, process, audit, perStage]);
  const previousPageScope = useRef(pageScope);

  useEffect(() => {
    setDraft(query);
  }, [query]);

  // A single department has more room; users can still choose another page size.
  useEffect(() => {
    if (previousProcess.current === process) return;
    previousProcess.current = process;
    setPerStage(process ? 12 : 5);
  }, [process]);

  useEffect(() => {
    const nextQuery = draft.trim();
    if (nextQuery === query) return;

    const timeout = window.setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextQuery) next.set("q", nextQuery);
          else next.delete("q");
          return next;
        },
        { replace: true },
      );
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [draft, query, setParams]);

  useEffect(() => {
    if (previousPageScope.current === pageScope) return;
    previousPageScope.current = pageScope;
    setPages({});
  }, [pageScope]);

  const summaryQuery = useWipSummary(audit);
  const lotsQuery = useWipLots({
    level: level ?? undefined,
    q: query || undefined,
    audit,
  });

  const summary = summaryQuery.data;
  const asOf = summary?.asOf ?? lotsQuery.data?.asOf ?? "";
  const orderedStages = useMemo(() => {
    const stages = [...(summary?.stages ?? [])];
    const isSock = (id: string) => id.trim().toUpperCase().startsWith('SOC');
    const socks = stages.filter(stage => isSock(stage.id));
    const others = stages.filter(stage => !isSock(stage.id));
    const sewIndex = others.findIndex(stage => stage.id.trim().toUpperCase().startsWith('SEW'));
    if (sewIndex < 0) return stages;
    others.splice(sewIndex + 1, 0, ...socks);
    return others.map((stage, index) => ({ ...stage, seq: index + 1 }));
  }, [summary]);

  const groups = useMemo(() => {
    const rows: WipLot[] = lotsQuery.data?.rows ?? [];
    const byDept = new Map<string, WipLot[]>();
    rows.forEach((row: WipLot) => {
      const list = byDept.get(row.deptId) ?? [];
      list.push(row);
      byDept.set(row.deptId, list);
    });

    return orderedStages
      .filter(stage => !process || stage.id === process)
      .filter((stage) => (byDept.get(stage.id)?.length ?? 0) > 0)
      .map((stage) => {
        const lots = (byDept.get(stage.id) ?? [])
          .slice()
          .sort(
            (a: WipLot, b: WipLot) =>
              (b.level ?? -1) - (a.level ?? -1) ||
              (b.ageDays ?? -1) - (a.ageDays ?? -1) ||
              (b.idleDays ?? -1) - (a.idleDays ?? -1),
          );
        return { stage, lots };
      });
  }, [lotsQuery.data, orderedStages, process]);

  const rows = useMemo(
    () =>
      groups.reduce(
        (all: WipLot[], group) => all.concat(group.lots),
        [] as WipLot[],
      ),
    [groups],
  );
  const selectedGroups = groups.filter(group => stageAges[group.stage.id] !== undefined);
  const exportRows = selectedGroups.length > 0
    ? selectedGroups.flatMap(group => group.lots.filter(lot => lot.level === stageAges[group.stage.id]))
    : rows;
  const rowsStyleCount = new Set(rows.map((lot) => lot.style).filter(Boolean))
    .size;

  const rowsUsd = rows.every((lot) => lot.usd !== null)
    ? rows.reduce((sum, lot) => sum + (lot.usd ?? 0), 0)
    : null;

  const totalStages = summary?.stages.length ?? 0;
  const activeTone = level === null ? null : LEVELS[level];
  const activeLabel = level === null ? T.allAges : LEVELS[level].label;

  const setLevel = (next: number | null) => {
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (next === null) copy.delete("level");
        else copy.set("level", String(next));
        return copy;
      },
      { replace: true },
    );
  };

  const clearSearch = () => {
    setDraft("");
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        copy.delete("q");
        return copy;
      },
      { replace: true },
    );
  };

  const setProcess = (nextProcess: string) => {
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (nextProcess) copy.set("process", nextProcess);
        else copy.delete("process");
        return copy;
      },
      { replace: true },
    );
  };

  const isLoading = summaryQuery.isLoading || lotsQuery.isLoading;
  const isError = summaryQuery.isError || lotsQuery.isError;

  useLayoutEffect(() => {
    if (pendingScroll.current === undefined || !stageGroupsRef.current) return;
    stageGroupsRef.current.scrollTop = pendingScroll.current;
    pendingScroll.current = undefined;
  }, [isLoading, isError]);

  const saveDashboardView = () => {
    if (!stageGroupsRef.current) return;
    const wipDashboardView: DashboardView = {
      scrollTop: stageGroupsRef.current.scrollTop,
      perStage,
      pages,
      stageAges,
    };
    window.history.replaceState({ ...window.history.state, wipDashboardView }, "");
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const { downloadWipExcel } = await import('@/utils/exportWip');
      const stageFilters = selectedGroups.map(group =>
        `${formatProcessName(group.stage.nameEn)}: ${LEVELS[stageAges[group.stage.id]].label}`,
      ).join('; ');
      await downloadWipExcel(exportRows, asOf,
        `${activeLabel}; ${process ? formatProcessName(process) : T.sdBack}; ${query || '—'}; audit=${audit}${stageFilters ? `; ${stageFilters}` : ''}`);
    } catch {
      toast.error(T.exportError);
    } finally { setExporting(false); }
  };

  return (
    <div className="app">
      <AppHeader syncedAt={summary?.syncedAt} />

      <main className="main dashboard-main">
        {isLoading ? (
          <DataLoader />
        ) : isError ? (
          <section className="detail is-on">
            <div className="detail-card">
              <div className="detail-body">
                <div className="table-empty">
                  <b>{T.loadError}</b>
                  <span>
                    {apiErrorMessage(
                      summaryQuery.error ?? lotsQuery.error,
                      T.retry,
                    )}
                  </span>
                  <button
                    type="button"
                    className="scope-reset"
                    onClick={() => {
                      void summaryQuery.refetch();
                      void lotsQuery.refetch();
                    }}
                  >
                    {T.retry}
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            <AgeCards
              buckets={summary?.buckets ?? []}
              activeLevel={level}
              onSelect={(next) => setLevel(level === next ? null : next)}
            />

            <section className="detail is-on">
              <div className="detail-card">
                <div className="detail-head">
                  <div className="detail-title">
                    <h2>
                      <i
                        className="detail-dot"
                        style={{
                          background: activeTone
                            ? activeTone.color
                            : "var(--ink-3)",
                        }}
                        aria-hidden="true"
                      />
                      {activeLabel}
                      <span className="detail-scope">
                        · {T.stagesCount(groups.length, totalStages)}
                      </span>
                    </h2>
                  </div>

                  <div className="search-form" role="search">
                    <ProcessSelect value={process} stages={orderedStages} onChange={setProcess} />
                    <div className={`search${draft ? " is-filled" : ""}`}>
                      <span className="search-ico" aria-hidden="true">
                        <SearchIcon />
                      </span>
                      <input
                        type="text"
                        className="search-input"
                        value={draft}
                        placeholder={T.searchPlaceholder}
                        aria-label={T.searchAria}
                        spellCheck={false}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") clearSearch();
                        }}
                      />
                      {draft ? (
                        <button
                          type="button"
                          className="search-clear"
                          aria-label={T.searchClear}
                          onClick={clearSearch}
                        >
                          <CloseIcon />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="detail-head-right">
                    <button type="button" className="export-excel" onClick={exportExcel}
                      aria-label={exporting ? T.exporting : T.exportExcel}
                      disabled={exporting || lotsQuery.isFetching || exportRows.length === 0}>
                      <Download size={14} aria-hidden="true" />
                      <span className="export-label-full">{exporting ? T.exporting : T.exportExcel}</span>
                      <span className="export-label-short" aria-hidden="true">{exporting ? 'Excel…' : 'Excel'}</span>
                    </button>
                  </div>
                </div>

                {audit ? (
                  <div className="audit-banner">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 9v4" />
                      <path d="M12 17h.01" />
                      <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                    </svg>
                    {T.auditBanner(summary?.dupCount ?? 0)}
                  </div>
                ) : null}

                <div className="detail-body">
                  <div className="stage-groups" ref={stageGroupsRef}>
                    {groups.length === 0 ? (
                      <div className="table-empty">
                        <b>{T.emptyTitle}</b>
                        <span>
                          {query
                            ? T.emptySearch(query)
                            : T.emptyBody(activeLabel)}
                        </span>
                      </div>
                    ) : (
                      groups.map((group) => (
                        <StageBlock
                          key={group.stage.id}
                          stage={group.stage}
                          lots={group.lots}
                          page={pages[group.stage.id] ?? 1}
                          pageSize={perStage}
                          asOf={asOf}
                          selectedAge={stageAges[group.stage.id] ?? null}
                          onSelectAge={(next) => setStageAges(prev => {
                            const updated = { ...prev };
                            if (next === null) delete updated[group.stage.id];
                            else updated[group.stage.id] = next;
                            return updated;
                          })}
                          onOpenDetail={saveDashboardView}
                          onPage={(next) =>
                            setPages((prev) => ({
                              ...prev,
                              [group.stage.id]: Math.max(1, next),
                            }))
                          }
                        />
                      ))
                    )}
                  </div>

                  <div className="table-total">
                    <span className="total-lbl">{T.total}</span>
                    <span className="total-main">
                      {T.stagesCount(groups.length, totalStages)} ·{" "}
                      {rowsStyleCount} {T.styleUnit(rowsStyleCount)} ·{" "}
                      {quantityTotals(rows)}
                      {rowsUsd !== null ? ` · ${money(rowsUsd)}` : ""}
                    </span>
                    <label className="total-size">
                      {T.rowsPerStage}
                      <select
                        value={perStage}
                        aria-label={T.rowsPerStage}
                        onChange={(event) =>
                          setPerStage(Number(event.target.value))
                        }
                      >
                        {PAGE_SIZES.map((size) => (
                          <option key={size} value={size}>
                            {size === 999 ? T.rowsAll : size}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default WipDashboard;
