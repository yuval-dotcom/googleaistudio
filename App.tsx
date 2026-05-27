import React from 'react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AppView } from './views/AppView';
import { useAppViewModel } from './viewmodels/useAppViewModel';

const App: React.FC = () => {
  const viewModel = useAppViewModel();
  return (
    <>
      <AppView viewModel={viewModel} />
      <SpeedInsights />
    </>
  );
};

export default App;
