import React from 'react';
import { T } from '@/constants/wipLabels';

import { Skeleton } from '@/components/Skeleton';

/** Layout-isomorphic placeholder: four age cards + the stage table card. */
const DashboardSkeleton = () => (
  <>
    <div className="color-grid">
      {[0, 1, 2, 3].map((level) => (
        <div key={level} className="color-card">
          <Skeleton style={{ height: 12, width: 96 }} />
          <Skeleton style={{ marginTop: 4, height: 28, width: 112 }} />
          <Skeleton style={{ marginTop: 4, height: 12, width: 144 }} />
        </div>
      ))}
    </div>
    <section className="detail is-on">
      <div className="detail-card">
        <div className="detail-head">
          <Skeleton style={{ height: 16, width: 144 }} />
          <Skeleton style={{ height: 32, width: 256 }} />
        </div>
        <div className="detail-body">
          <div className="stage-groups">
            {[0, 1].map((block) => (
              <section key={block} className="stage-block">
                <div className="stage-block-head">
                  <Skeleton style={{ height: 24, width: 28 }} />
                  <Skeleton style={{ height: 16, width: 160 }} />
                  <Skeleton style={{ marginLeft: 'auto', height: 12, width: 192 }} />
                </div>
                <table className="dept">
                  <thead>
                    <tr>
                      <th>{T.cols.style}</th>
                      <th>{T.cols.po}</th>
                      <th>{T.cols.buyer}</th>
                      <th>{T.cols.type}</th>
                      <th>CRD</th>
                      <th className="r">{T.cols.qty}</th>
                      <th>{T.cols.start}</th>
                      <th>{T.cols.latest}</th>
                      <th>{T.cols.step}</th>
                      <th className="r">{T.cols.idle}</th>
                      <th className="r">{T.cols.smv}</th>
                      <th>{T.cols.remark}</th>
                      <th>{T.cols.alert}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 1, 2, 3, 4].map((row) => (
                      <tr key={row}>
                        <td><Skeleton style={{ height: 16, width: 96 }} /></td>
                        <td><Skeleton style={{ height: 12, width: 64 }} /></td>
                        <td><Skeleton style={{ height: 12, width: 64 }} /></td>
                        <td><Skeleton style={{ height: 12, width: 64 }} /></td>
                        <td><Skeleton style={{ height: 12, width: 48 }} /></td>
                        <td><Skeleton style={{ marginLeft: 'auto', height: 12, width: 48 }} /></td>
                        <td><Skeleton style={{ height: 12, width: 48 }} /></td>
                        <td><Skeleton style={{ height: 12, width: 48 }} /></td>
                        <td><Skeleton style={{ height: 12, width: 80 }} /></td>
                        <td><Skeleton style={{ marginLeft: 'auto', height: 12, width: 32 }} /></td>
                        <td><Skeleton style={{ marginLeft: 'auto', height: 12, width: 32 }} /></td>
                        <td><Skeleton style={{ height: 16, width: '100%' }} /></td>
                        <td><Skeleton style={{ height: 16, width: 64 }} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
        </div>
      </div>
    </section>
  </>
);

export default DashboardSkeleton;
