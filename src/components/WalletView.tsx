import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Download,
  RotateCcw,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';
import type { TransactionType } from '../types/skillswap';
import {
  buildLedgerCsv,
  formatDateTimeReadable,
  getMemberLedgerSummary,
} from '../lib/skillswapEngine';
import { EmptyStateIllustration } from './CategoryVisual';

const FILTER_OPTIONS: Array<TransactionType | 'All'> = ['All', 'Booking', 'Refund', 'Earning'];

export const WalletView: React.FC = () => {
  const { state, currentMember, setActiveModule, pushToast } = useSkillSwap();
  const [txFilter, setTxFilter] = useState<TransactionType | 'All'>('All');
  const [auditOpen, setAuditOpen] = useState(false);

  const summary = useMemo(
    () => getMemberLedgerSummary(currentMember, state.transactions, state),
    [currentMember, state],
  );

  const visibleTransactions = useMemo(() => {
    if (txFilter === 'All') return summary.transactions;
    return summary.transactions.filter((tx) => tx.type === txFilter);
  }, [summary.transactions, txFilter]);

  const flowTotal = summary.totalSpent + summary.totalRefunded + summary.totalEarned;
  const spentPct = flowTotal > 0 ? Math.round((summary.totalSpent / flowTotal) * 100) : 0;
  const refundedPct = flowTotal > 0 ? Math.round((summary.totalRefunded / flowTotal) * 100) : 0;
  const earnedPct = flowTotal > 0 ? Math.max(0, 100 - spentPct - refundedPct) : 0;

  const handleExportCsv = () => {
    const csv = buildLedgerCsv(currentMember, state.transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skillswap-ledger-${currentMember.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast('info', 'Statement Exported', `Downloaded CSV ledger for ${currentMember.name}.`);
  };

  return (
    <div className="space-y-8">
      {/* Fintech Hero Wallet Card */}
      <section className="relative overflow-hidden rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] p-7 lg:p-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-100"
          style={{
            background:
              'radial-gradient(circle at 88% 12%, rgba(145, 229, 28, 0.12) 0%, rgba(145, 229, 28, 0) 46%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              Available Time Credits · {currentMember.name}
            </p>
            <motion.div
              key={`${currentMember.id}-${summary.currentBalance}`}
              initial={{ opacity: 0.6, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="mt-3 flex items-baseline gap-3"
            >
              <span className="font-display text-6xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-7xl tabular-nums">
                {summary.currentBalance}
              </span>
              <span className="font-display text-xl font-bold text-[var(--accent-lime-ink)]">
                credits
              </span>
            </motion.div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveModule('marketplace')}
              className="rounded-xl bg-[var(--accent-lime)] px-5 py-3 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              Book a Session
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('mentor')}
              className="rounded-xl bg-[var(--bg-muted)] px-5 py-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              Earn by Teaching
            </button>
          </div>
        </div>

        {/* Compact Inline Flow Summary */}
        <div className="relative z-10 mt-9 grid grid-cols-2 gap-6 border-t border-[var(--border-subtle)] pt-6 sm:grid-cols-4">
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Starting</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {summary.startingCredits} cr
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Spent</p>
            <p className="mt-1 font-mono text-lg font-semibold text-rose-500 dark:text-rose-400 tabular-nums">
              −{summary.totalSpent} cr
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Refunded</p>
            <p className="mt-1 font-mono text-lg font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
              +{summary.totalRefunded} cr
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Earned</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[var(--accent-lime-ink)] tabular-nums">
              +{summary.totalEarned} cr
            </p>
          </div>
        </div>

        {/* Credit Flow Bar */}
        {flowTotal > 0 && (
          <div className="relative z-10 mt-6 space-y-2">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-input)]">
              {spentPct > 0 && (
                <div
                  className="bg-rose-400/90 transition-all duration-300"
                  style={{ width: `${spentPct}%` }}
                  title={`Spent: ${summary.totalSpent} cr`}
                />
              )}
              {refundedPct > 0 && (
                <div
                  className="bg-sky-400/90 transition-all duration-300"
                  style={{ width: `${refundedPct}%` }}
                  title={`Refunded: ${summary.totalRefunded} cr`}
                />
              )}
              {earnedPct > 0 && (
                <div
                  className="bg-[var(--accent-lime)] transition-all duration-300"
                  style={{ width: `${earnedPct}%` }}
                  title={`Earned: ${summary.totalEarned} cr`}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
              <span>Credit activity mix</span>
              <span className="font-mono tabular-nums">
                {spentPct}% spent · {refundedPct}% refunded · {earnedPct}% earned
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Activity Ledger List */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              Recent Activity
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Every booking, refund, and completed teaching payout in chronological order
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] p-1">
            {FILTER_OPTIONS.map((type) => {
              const active = txFilter === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTxFilter(type)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-lime)] text-[#090B10] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] overflow-hidden">
          {visibleTransactions.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <EmptyStateIllustration variant="wallet" />
              <h3 className="mt-4 font-display text-base font-bold text-[var(--text-primary)]">
                No transactions yet
              </h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {txFilter === 'All'
                  ? `${currentMember.name} still holds all 10 starting credits. Book a skill or complete a mentor session to see activity here.`
                  : `No ${txFilter.toLowerCase()} entries recorded yet.`}
              </p>
              {txFilter === 'All' && (
                <button
                  type="button"
                  onClick={() => setActiveModule('marketplace')}
                  className="mt-5 rounded-xl bg-[var(--accent-lime)] px-5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                >
                  Explore Marketplace
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {visibleTransactions.map((tx) => {
                const isBooking = tx.type === 'Booking';
                const isRefund = tx.type === 'Refund';

                return (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                          isBooking
                            ? 'bg-rose-500/12 text-rose-500 dark:text-rose-400'
                            : isRefund
                              ? 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                              : 'bg-[#91E51C]/20 dark:bg-[#B7FF35]/14 text-[#477A00] dark:text-[#B7FF35]'
                        }`}
                      >
                        {isBooking ? (
                          <ArrowUpRight className="h-4 w-4" />
                        ) : isRefund ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : (
                          <ArrowDownLeft className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {tx.skillTitle}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                          {tx.type} · {tx.bookingId} · {formatDateTimeReadable(tx.date)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isBooking
                            ? 'text-rose-500 dark:text-rose-400'
                            : isRefund
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-[var(--accent-lime-ink)]'
                        }`}
                      >
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} cr
                      </p>
                      <p className="mt-0.5 hidden sm:block text-[11px] text-[var(--text-secondary)] max-w-[240px] truncate">
                        {tx.note}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Expandable Technical Ledger Verification & Export */}
      <section className="rounded-2xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] overflow-hidden transition-colors">
        <button
          type="button"
          onClick={() => setAuditOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[var(--bg-surface-hover)]/60 transition-colors cursor-pointer"
          aria-expanded={auditOpen}
        >
          <div className="flex items-center gap-2.5 text-xs">
            {summary.isReconciled ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-500 dark:text-rose-400 shrink-0" />
            )}
            <span className="font-medium text-[var(--text-primary)]">
              Ledger Reconciliation &amp; Export
            </span>
            <span className="hidden sm:inline font-mono text-[var(--text-secondary)] tabular-nums">
              {summary.startingCredits} {summary.ledgerNet >= 0 ? '+' : '−'}{' '}
              {Math.abs(summary.ledgerNet)} = {summary.currentBalance} cr
            </span>
            <span
              className={`hidden md:inline text-[11px] font-medium ${
                summary.isReconciled
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-500 dark:text-rose-400'
              }`}
            >
              · {summary.isReconciled ? 'Verified' : `${summary.integrityIssues.length} issue(s)`}
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-secondary)] transition-transform duration-200 ${
              auditOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {auditOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-[var(--border-subtle)]"
            >
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Formula:{' '}
                      <span className="font-mono text-[var(--text-primary)] tabular-nums">
                        Balance = Starting ({summary.startingCredits}) + Ledger Net (
                        {summary.ledgerNet >= 0 ? `+${summary.ledgerNet}` : summary.ledgerNet}) ={' '}
                        {summary.currentBalance} credits
                      </span>
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        summary.isReconciled
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500 dark:text-rose-400'
                      }`}
                    >
                      {summary.isReconciled
                        ? `Independent Audit Passed · Derived balance (${summary.expectedBalance} cr) matches ledger (${summary.currentBalance} cr) across all bookings, refunds, and completions.`
                        : `Integrity warning: ${summary.integrityIssues.map((i) => i.message).join(' ')}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-muted)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--accent-lime-ink)]" />
                    <span>Export CSV</span>
                  </button>
                </div>

                {summary.transactions.length > 0 && (
                  <div className="overflow-x-auto rounded-xl bg-[var(--bg-input)]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          <th className="px-4 py-2.5 font-medium">Tx ID</th>
                          <th className="px-4 py-2.5 font-medium">Date</th>
                          <th className="px-4 py-2.5 font-medium">Type</th>
                          <th className="px-4 py-2.5 font-medium">Booking</th>
                          <th className="px-4 py-2.5 text-right font-medium">Delta</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                        {summary.transactions.map((tx) => (
                          <tr key={tx.id}>
                            <td className="px-4 py-2.5 text-[var(--text-secondary)]">{tx.id}</td>
                            <td className="px-4 py-2.5 text-[var(--text-primary)]">
                              {formatDateTimeReadable(tx.date)}
                            </td>
                            <td className="px-4 py-2.5 text-[var(--text-primary)]">{tx.type}</td>
                            <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                              {tx.bookingId}
                            </td>
                            <td className="px-4 py-2.5 text-right text-[var(--text-primary)]">
                              {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
};
