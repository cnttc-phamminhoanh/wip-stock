import React from 'react';

import { Skeleton } from '@/components/Skeleton';

/** Same card stack as the loaded page: summary, rail, NPL sheet. */
const DetailSkeleton = () => (
  <div className="style-detail">
    <div className="sd-bar">
      <Skeleton style={{ height: 32, width: 112 }} />
      <Skeleton style={{ height: 12, width: 80 }} />
    </div>

    <section className="sd-card sd-summary">
      <div className="sd-ident">
        <Skeleton style={{ height: 24, width: 160 }} />
        <div style={{ marginTop: 8, display: 'flex', gap: 24 }}>
          <Skeleton style={{ height: 12, width: 80 }} />
          <Skeleton style={{ height: 12, width: 64 }} />
          <Skeleton style={{ height: 12, width: 64 }} />
        </div>
      </div>
      <div className="sd-metrics">
        {[0, 1, 2].map((item) => (
          <div key={item} className="sd-metric">
            <Skeleton style={{ height: 12, width: 64 }} />
            <Skeleton style={{ marginTop: 8, height: 24, width: 56 }} />
            <Skeleton style={{ marginTop: 4, height: 12, width: 80 }} />
          </div>
        ))}
      </div>
    </section>

    <section className="sd-card sd-flow">
      <div className="fr-wrap">
        <div className="fr-track">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="fr">
              <Skeleton style={{ marginTop: 24, height: 32, width: 32, borderRadius: '50%' }} />
              <Skeleton style={{ marginTop: 12, height: 12, width: 64 }} />
              <Skeleton style={{ marginTop: 4, height: 12, width: 48 }} />
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="sd-card sd-nplcard">
      <div className="sd-npl-head">
        <Skeleton style={{ height: 16, width: 160 }} />
      </div>
      <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((row) => (
          <Skeleton key={row} style={{ height: 24, width: '100%' }} />
        ))}
      </div>
    </section>
  </div>
);

export default DetailSkeleton;
