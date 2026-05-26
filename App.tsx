import React from 'react';
import { AppView } from './views/AppView';
import { useAppViewModel } from './viewmodels/useAppViewModel';

const App: React.FC = () => {
  const viewModel = useAppViewModel();
  return <AppView viewModel={viewModel} />;
};

export default App;
