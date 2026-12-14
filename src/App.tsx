import React from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { SkillSwapProvider, useSkillSwap } from './context/SkillSwapContext';
import { LandingView } from './components/LandingView';
import { WorkspaceShell } from './components/WorkspaceShell';
import { MarketplaceView } from './components/MarketplaceView';
import { BookingView } from './components/BookingView';
import { WalletView } from './components/WalletView';
import { MySessionsView } from './components/MySessionsView';
import { MentorDeskView } from './components/MentorDeskView';
import { ToastStack } from './components/ToastStack';

const SkillSwapRouter: React.FC = () => {
  const { activeModule } = useSkillSwap();

  return (
    <>
      <WorkspaceShell>
        {activeModule === 'overview' && <LandingView />}
        {activeModule === 'marketplace' && <MarketplaceView />}
        {activeModule === 'booking' && <BookingView />}
        {activeModule === 'wallet' && <WalletView />}
        {activeModule === 'sessions' && <MySessionsView />}
        {activeModule === 'mentor' && <MentorDeskView />}
      </WorkspaceShell>
      <ToastStack />
    </>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <SkillSwapProvider>
        <SkillSwapRouter />
      </SkillSwapProvider>
    </ThemeProvider>
  );
}
