import React from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { levelVars, processDisplayName } from "@/constants/wip";
import { processTheme } from '@/constants/processColors';
import { T } from "@/constants/wipLabels";
import AppHeader from '@/components/AppHeader';
import { apiErrorMessage } from "@/utils/apiError";

import DataLoader from '@/components/DataLoader';
import NplPanel from "./components/NplPanel";
import RouteFlow from "./components/RouteFlow";
import StyleSummary from "./components/StyleSummary";
import { useStyleDetail } from "./hooks/useStyleDetail";

const StyleDetailPage = () => {
  const { style } = useParams<{ style: string }>();
  const [searchParams] = useSearchParams();
  const wo = searchParams.get("wo") ?? undefined;
  const navigate = useNavigate();
  const detailQuery = useStyleDetail(style, wo);
  const data = detailQuery.data;

  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate("/");
  };

  return (
    <div className="app">
      <AppHeader updatedAt={detailQuery.dataUpdatedAt} />

      <main className="main detail-main">
        {detailQuery.isLoading ? <DataLoader /> : null}

        {!detailQuery.isLoading && (detailQuery.isError || !data) ? (
          <div className="style-detail">
            <div className="sd-bar">
              <button
                type="button"
                className="sd-back"
                onClick={goBack}
                title={T.sdBackTip}
              >
                <span className="sd-back-ico" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </span>
                {T.sdBack}
              </button>
            </div>
            <section className="sd-card">
              <div className="table-empty">
                <b>{T.loadError}</b>
                <span>
                  {!wo
                    ? "Please select a WO from the Overview."
                    : apiErrorMessage(
                        detailQuery.error,
                        `Style ${style ?? ""} - WO ${wo} is not in WIP.`,
                      )}
                </span>
                <button
                  type="button"
                  className="scope-reset"
                  onClick={() => void detailQuery.refetch()}
                >
                  {T.retry}
                </button>
              </div>
            </section>
          </div>
        ) : null}

        {data ? (
          <div className="style-detail" style={levelVars(data.lot.level)}>
            <div className="sd-bar">
              <button
                type="button"
                className="sd-back"
                onClick={goBack}
                title={T.sdBackTip}
              >
                <span className="sd-back-ico" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </span>
                {T.sdBack}
              </button>
              <span className="sd-crumb">
                <i className="sd-crumb-dot" style={{ background: processTheme(data.lot.deptId).start }} />
                {processDisplayName(data.sittingIn)}
              </span>
            </div>

            <StyleSummary
              lot={data.lot}
              sittingIn={processDisplayName(data.sittingIn)}
              tone={levelVars(data.lot.level)}
            />
            <RouteFlow nodes={data.flow} unit={data.lot.unit} />
            <NplPanel sheet={data.npl} />
          </div>
        ) : null}
      </main>
    </div>
  );
};

export default StyleDetailPage;
