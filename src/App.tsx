import React from 'react';
import { AuthModal } from './components/AuthModal';
import { ShellLayout } from './components/ShellLayout';
import { Watch24ClerkProvider } from './context/ClerkBridge';
import { Watch24Provider, useWatch24 } from './context/Watch24Context';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { CountryExplorerPage } from './pages/CountryExplorerPage';
import { DashboardPage } from './pages/DashboardPage';
import { DisastersPage } from './pages/DisastersPage';
import { EventExplorerPage } from './pages/EventExplorerPage';
import { FutureOutlookPage } from './pages/FutureOutlookPage';
import { HeadlinesPage } from './pages/HeadlinesPage';
import { SavedNewsPage } from './pages/SavedNewsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SocialPulsePage } from './pages/SocialPulsePage';
import { SourcesMonitorPage } from './pages/SourcesMonitorPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { WeatherPage } from './pages/WeatherPage';
import { WorldMapPage } from './pages/WorldMapPage';

const ActivePageRouter: React.FC = () => {
  const { activePage } = useWatch24();

  switch (activePage) {
    case 'dashboard':
      return <DashboardPage />;
    case 'world-map':
      return <WorldMapPage />;
    case 'headlines':
      return <HeadlinesPage />;
    case 'social':
      return <SocialPulsePage />;
    case 'countries':
      return <CountryExplorerPage />;
    case 'events':
      return <EventExplorerPage />;
    case 'disasters':
      return <DisastersPage />;
    case 'weather':
      return <WeatherPage />;
    case 'statistics':
      return <StatisticsPage />;
    case 'sources':
      return <SourcesMonitorPage />;
    case 'future-outlook':
      return <FutureOutlookPage />;
    case 'ai-assistant':
      return <AiAssistantPage />;
    case 'saved':
      return <SavedNewsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'admin':
      return <AdminDashboardPage />;
    default:
      return <DashboardPage />;
  }
};

export default function App() {
  return (
    <Watch24Provider>
      <Watch24ClerkProvider>
        <ShellLayout>
          <ActivePageRouter />
        </ShellLayout>
        <AuthModal />
      </Watch24ClerkProvider>
    </Watch24Provider>
  );
}
