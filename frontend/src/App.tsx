import { useEffect } from 'react';
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import { Analytics } from './components/Analytics/Analytics';
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css'; // don't forget this, classic gotcha
import { Home } from './components/Home/Home';
import { Players } from './components/Players/Players';
import { Teams } from './components/Teams/Teams';
import { Predictions } from './components/Predictions/Predictions';
import { ViewDataPage } from './components/ViewData/ViewDataPage';
import { cssVariablesResolver, theme } from './theme';
import { NbaAi } from './components/NbaAi/NbaAi';
import { AuthPage } from './components/Auth/AuthPage';
import { clearSession, isAccessTokenExpired } from './lib/api';
import { ViewDataFiltersProvider } from './components/ViewData/ViewDataFiltersContext';
import { TeamColoursProvider } from './context/TeamColoursProvider';
import { PredictionHistoryProvider } from './context/PredictionHistoryProvider';
import { Masthead } from './components/Shell/Masthead';
import { ScoresStrip } from './components/Shell/ScoresStrip';
import classes from './App.module.css';


function AppContent() {
  const location = useLocation();
  const accessToken = sessionStorage.getItem('access_token');
  const isExpired = accessToken ? isAccessTokenExpired(accessToken) : false;
  const isAuthenticated = Boolean(accessToken && !isExpired);

  useEffect(() => {
    if (isExpired) clearSession();
  }, [isExpired]);

  const routes = (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/" element={<Home />} />
      <Route path="/teams" element={<Teams />} />
      <Route path="/players" element={<Players />} />
      <Route path="/view" element={<ViewDataPage />}/>
      <Route path="/predictions" element={<Predictions />} />
      <Route path="/analytics" element={<Analytics />} />
      <Route path="/nbai" element={<NbaAi />} />
    </Routes>
  );

  if (!isAuthenticated && location.pathname !== '/auth') {
    return <Navigate to="/auth" replace />;
  }

  if (isAuthenticated && location.pathname === '/auth') {
    return <Navigate to="/" replace />;
  }

  if (location.pathname === '/auth') {
    return routes;
  }

  return (
    <TeamColoursProvider>
      <PredictionHistoryProvider>
        <ScoresStrip />
        <Masthead />
        <main className={classes.main}>{routes}</main>
      </PredictionHistoryProvider>
    </TeamColoursProvider>
  );
}

function App() {
  return (
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="auto">
      <Router>
        <ViewDataFiltersProvider>
          <AppContent />
        </ViewDataFiltersProvider>
      </Router>
    </MantineProvider>
  )
}

export default App
