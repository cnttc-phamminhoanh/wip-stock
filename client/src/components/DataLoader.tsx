import { Layers } from 'lucide-react';
import { T } from '@/constants/wipLabels';

const DataLoader = () => (
  <section className="data-loader" role="status" aria-live="polite" aria-busy="true">
    <div className="data-loader-icon" aria-hidden="true">
      <span className="data-loader-ring" />
      <Layers size={26} strokeWidth={1.8} />
    </div>
    <strong>{T.loadingData}</strong>
    <span>{T.loadingHint}</span>
    <div className="data-loader-dots" aria-hidden="true"><i /><i /><i /></div>
  </section>
);

export default DataLoader;
