import { Route, Routes } from 'react-router-dom';
import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { CustomsPage } from './pages/CustomsPage';
import { ExpenseClaimPage } from './pages/ExpenseClaimPage';
import { HomePage } from './pages/HomePage';
import { ItineraryPage } from './pages/ItineraryPage';
import { RateCardPage } from './pages/RateCardPage';
import { StampPage } from './pages/StampPage';

export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <AppShell immersive>
            <HomePage />
          </AppShell>
        }
      />
      <Route
        path="/stamp"
        element={
          <AppShell>
            <StampPage />
          </AppShell>
        }
      />
      <Route
        path="/customs"
        element={
          <AppShell>
            <CustomsPage />
          </AppShell>
        }
      />
      <Route
        path="/rates"
        element={
          <AppShell>
            <RateCardPage />
          </AppShell>
        }
      />
      <Route
        path="/itinerary"
        element={
          <AppShell>
            <ItineraryPage />
          </AppShell>
        }
      />
      <Route
        path="/claim"
        element={
          <AppShell>
            <ExpenseClaimPage />
          </AppShell>
        }
      />
      <Route
        path="/about"
        element={
          <AppShell>
            <AboutPage />
          </AppShell>
        }
      />
    </Routes>
  );
}
