import React, { useState } from 'react';
import type { NavPage } from './types/earthguard';
import { EarthGuardProvider } from './context/EarthGuardContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { SafetyBanner } from './components/layout/SafetyBanner';
import { OverviewPage } from './pages/OverviewPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { ConnectivityPage } from './pages/ConnectivityPage';
import { AlertsPage } from './pages/AlertsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage onNavigate={setActivePage} />;
      case 'live':
        return <LiveMonitoringPage />;
      case 'connectivity':
        return <ConnectivityPage />;
      case 'alerts':
        return <AlertsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <OverviewPage onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-lightgrey text-ink">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <SafetyBanner />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {renderPage()}
        </main>

        <footer className="border-t border-line bg-pearl px-4 py-3 text-center text-[11px] text-ink-muted sm:px-6">
          EARTHGUARD · Smart Earthing System Health Monitoring Hackathon Prototype · Simulated ADC
          inputs only — not an electrical safety certification instrument.
        </footer>
      </div>
    </div>
  );
};

export function App() {
  return (
    <EarthGuardProvider>
      <AppShell />
    </EarthGuardProvider>
  );
}

export default App;
