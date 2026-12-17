import React, { useSyncExternalStore } from 'react';
import { getLanguage, subscribeLanguage } from '@/constants/wipLabels';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';

import StyleDetailPage from '@/pages/StyleDetail/StyleDetailPage';
import WipDashboard from '@/pages/WipDashboard/WipDashboard';
import Tooltip from '@/components/Tooltip';

const App = () => {
  useSyncExternalStore(subscribeLanguage, getLanguage);
  return (
  <>
    <Routes>
      <Route path="/" element={<WipDashboard />} />
      <Route path="/style/:style" element={<StyleDetailPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <Toaster position="bottom-right" richColors />
    <Tooltip />
  </>
  );
};

export default App;
