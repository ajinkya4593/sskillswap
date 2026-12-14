import React, { useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CalendarPlus,
  Compass,
  GraduationCap,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';
import { useTheme } from '../context/ThemeContext';
import type { AppModule } from '../types/skillswap';
import { getActiveLearnerBookings, getMemberBalance } from '../lib/skillswapEngine';
import { MemberAvatar } from './CategoryVisual';

interface NavItem {
  id: AppModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'marketplace', label: 'Marketplace', icon: BookOpen },
  { id: 'booking', label: 'Book Session', icon: CalendarPlus },
  { id: 'wallet', label: 'Credit Wallet', icon: Wallet },
  { id: 'sessions', label: 'My Sessions', icon: CalendarCheck },
  { id: 'mentor', label: 'Mentor Desk', icon: GraduationCap },
];

const MODULE_TITLES: Record<AppModule, string> = {
  overview: 'Overview',
  marketplace: 'Skill Marketplace',
  booking: 'Session Booking',
  wallet: 'Credit Wallet',
  sessions: 'My Sessions',
  mentor: 'Mentor Desk',
};

export const WorkspaceShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    now,
    currentMember,
    currentBalance,
    activeModule,
    setActiveModule,
    switchMember,
    resetDemo,
  } = useSkillSwap();

  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const activeBookingsCount = getActiveLearnerBookings(state, currentMember.id).length;
  const readyMentorCompletions = state.bookings.filter(
    (b) =>
      b.mentorId === currentMember.id &&
      b.status === 'Booked' &&
      new Date(b.startTime).getTime() <= now.getTime(),
  ).length;

  const handleNavClick = (mod: AppModule) => {
    setActiveModule(mod);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] transition-colors duration-200">
      <div className="p-5 space-y-7 overflow-y-auto">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)]">
            Navigation
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Demo Member Switcher */}
        <div className="rounded-2xl bg-[var(--bg-surface)] dark:bg-[#151821] ring-1 ring-[var(--border-subtle)] p-4 space-y-3.5 transition-colors duration-200">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <MemberAvatar member={currentMember} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {currentMember.name}
                </p>
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {currentMember.major}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleNavClick('wallet')}
              className="shrink-0 font-mono text-sm font-semibold text-[var(--accent-lime-ink)] hover:opacity-80 tabular-nums cursor-pointer"
              title="Open Credit Wallet"
            >
              {currentBalance} cr
            </button>
          </div>

          <div>
            <label htmlFor="sidebar-member-switch" className="sr-only">
              Switch demo member
            </label>
            <select
              id="sidebar-member-switch"
              value={currentMember.id}
              onChange={(e) => switchMember(e.target.value)}
              className="w-full rounded-xl bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)]/60 cursor-pointer transition-colors"
            >
              {state.members.map((m) => {
                const bal = getMemberBalance(m, state.transactions);
                return (
                  <option key={m.id} value={m.id}>
                    {m.name} ({bal} cr)
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Navigation Links (Consistent across Landing + all internal pages) */}
        <nav aria-label="Primary sidebar navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            const countHint =
              item.id === 'sessions' && activeBookingsCount > 0
                ? `${activeBookingsCount}`
                : item.id === 'mentor' && readyMentorCompletions > 0
                  ? `${readyMentorCompletions}`
                  : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#91E51C]/20 dark:bg-[#191E2A] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]/60 hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[var(--accent-lime-ink)]' : 'text-[var(--text-secondary)]'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {countHint && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-[var(--accent-lime-ink)] font-semibold' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {countHint}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls */}
      <div className="border-t border-[var(--border-subtle)] p-5">
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Demo Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex transition-colors duration-200">
      {/* Persistent Sticky Navigation Sidebar on the LEFT (Desktop) */}
      <aside className="hidden lg:block w-[268px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Main Content Area on the RIGHT */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Main Top Navigation Bar — Consistent across ALL pages */}
        <header className="sticky top-0 z-20 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] px-5 py-3.5 lg:px-10 transition-colors duration-200">
          <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4">
            {/* Left: Mobile Drawer Trigger + Brand Wordmark + Active Page Indicator */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('overview')}
                className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Skill<span className="text-[var(--accent-lime-ink)] dark:text-[#B7FF35]">Swap</span>
              </button>
              <span className="hidden sm:inline text-[var(--text-secondary)]/40" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline truncate text-sm font-medium text-[var(--text-secondary)]">
                {MODULE_TITLES[activeModule]}
              </span>
            </div>

            {/* Right: Balance, Theme Toggle, Roll Number */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
              {/* Quick Wallet Link */}
              <button
                type="button"
                onClick={() => handleNavClick('wallet')}
                className="hidden md:inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{currentMember.name}</span>
                <span className="opacity-40">·</span>
                <span className="font-mono text-xs font-semibold text-[var(--accent-lime-ink)] tabular-nums">
                  {currentBalance} cr
                </span>
              </button>

              {/* Theme Toggle (Sun / Moon) */}
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer shrink-0"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-[#B7FF35]" />
                ) : (
                  <Moon className="h-4 w-4 text-[#17191F]" />
                )}
              </button>

              {/* Roll Number — Top-Right Corner across ALL pages */}
              <span className="inline-flex items-center rounded-lg bg-[#91E51C]/15 dark:bg-[#B7FF35]/10 px-2.5 py-1.5 font-mono text-[11px] sm:text-xs font-semibold text-[#477A00] dark:text-[#B7FF35] tabular-nums whitespace-nowrap shrink-0">
                Roll No: 2601040082
              </span>
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-5 py-8 lg:px-10 lg:py-10">
          <motion.div
            key={activeModule}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-[1160px]"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Slide-Over Navigation Drawer from the LEFT */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex justify-start">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-50 w-[280px] max-w-[85vw] h-full"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reset Demo Modal */}
      <AnimatePresence>
        {confirmResetOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="w-full max-w-md rounded-2xl surface-elevated ring-1 ring-[var(--border-subtle)] p-6"
            >
              <h2
                id="reset-dialog-title"
                className="font-display text-lg font-bold text-[var(--text-primary)]"
              >
                Reset demo data?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                All 5 demo members, 14 original skill offers, time slots, bookings, and credit
                ledgers will be restored to their starting values.
              </p>
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="rounded-xl bg-[var(--bg-muted)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetDemo();
                    setConfirmResetOpen(false);
                  }}
                  className="rounded-xl bg-[var(--accent-lime)] px-4 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                >
                  Restore Starting Data
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
