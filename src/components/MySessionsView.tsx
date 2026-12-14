import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  List,
  Star,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';
import type { Booking } from '../types/skillswap';
import {
  calculateCancellationRefund,
  formatDateOnly,
  formatDateTimeReadable,
  formatTimeShort,
  MAX_ACTIVE_BOOKINGS,
} from '../lib/skillswapEngine';
import { CategoryVisual, EmptyStateIllustration, MemberAvatar } from './CategoryVisual';

type SessionTab = 'upcoming' | 'completed' | 'cancelled';

export const MySessionsView: React.FC = () => {
  const {
    state,
    now,
    currentMember,
    cancelBooking,
    rateBooking,
    setActiveModule,
  } = useSkillSwap();

  const [activeTab, setActiveTab] = useState<SessionTab>('upcoming');
  const [scheduleMode, setScheduleMode] = useState<boolean>(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [ratingDrafts, setRatingDrafts] = useState<
    Record<string, { stars: number; comment: string }>
  >({});
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmCancelId(null);
    setRatingDrafts({});
    setInlineError(null);
  }, [currentMember.id]);

  const offerById = useMemo(
    () => new Map(state.offers.map((o) => [o.id, o])),
    [state.offers],
  );
  const memberById = useMemo(
    () => new Map(state.members.map((m) => [m.id, m])),
    [state.members],
  );

  const { upcoming, completed, cancelled } = useMemo(() => {
    const mine = state.bookings.filter((b) => b.learnerId === currentMember.id);
    return {
      upcoming: mine
        .filter((b) => b.status === 'Booked')
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()),
      completed: mine
        .filter((b) => b.status === 'Completed')
        .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()),
      cancelled: mine
        .filter((b) => b.status === 'Cancelled')
        .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()),
    };
  }, [state.bookings, currentMember.id]);

  const currentList =
    activeTab === 'upcoming' ? upcoming : activeTab === 'completed' ? completed : cancelled;

  const upcomingGroupedByDay = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of upcoming) {
      const day = formatDateOnly(b.startTime);
      const arr = map.get(day) ?? [];
      arr.push(b);
      map.set(day, arr);
    }
    return Array.from(map.entries());
  }, [upcoming]);

  const handleConfirmCancel = (bookingId: string) => {
    setInlineError(null);
    const res = cancelBooking(bookingId);
    if (!res.ok) {
      setInlineError(res.message);
    }
    setConfirmCancelId(null);
  };

  const handleSubmitRating = (bookingId: string) => {
    setInlineError(null);
    const draft = ratingDrafts[bookingId] ?? { stars: 5, comment: '' };
    const res = rateBooking(bookingId, draft.stars, draft.comment);
    if (!res.ok) {
      setInlineError(res.message);
    }
  };

  const tabs: Array<{ id: SessionTab; label: string; count: number }> = [
    { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
    { id: 'completed', label: 'Completed', count: completed.length },
    { id: 'cancelled', label: 'Cancelled', count: cancelled.length },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            My Sessions
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Manage upcoming bookings, cancellation refunds, and reviews for{' '}
            <span className="text-[var(--text-primary)] font-medium">{currentMember.name}</span>.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
          <span className="font-mono tabular-nums">
            Active limit:{' '}
            <strong className="text-[var(--text-primary)]">
              {upcoming.length}/{MAX_ACTIVE_BOOKINGS}
            </strong>
          </span>
          {activeTab === 'upcoming' && upcoming.length > 0 && (
            <div className="flex items-center rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] p-1">
              <button
                type="button"
                onClick={() => setScheduleMode(false)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  !scheduleMode
                    ? 'bg-[var(--accent-lime)] text-[#090B10] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setScheduleMode(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  scheduleMode
                    ? 'bg-[var(--accent-lime)] text-[#090B10] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Timeline</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Segmented Session Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2" role="tablist" aria-label="Session status">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setConfirmCancelId(null);
                  setInlineError(null);
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-lime)] text-[#090B10]'
                    : 'bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums ${
                    active ? 'text-[#090B10]/75' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'upcoming' && (
          <p className="text-xs text-[var(--text-secondary)]">
            Cancel 2+ hrs ahead for 100% refund · &lt; 2 hrs for 50% rounded down
          </p>
        )}
      </div>

      {inlineError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-[#241318] ring-1 ring-rose-500/35 p-4 text-xs text-rose-900 dark:text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
          <p>{inlineError}</p>
        </div>
      )}

      {/* Session List / Timeline */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeTab}-${scheduleMode}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
        >
          {currentList.length === 0 ? (
            <div className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] px-6 py-16 text-center">
              <EmptyStateIllustration variant="sessions" />
              <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
                {activeTab === 'upcoming'
                  ? 'No upcoming sessions booked'
                  : activeTab === 'completed'
                    ? 'No completed sessions yet'
                    : 'No cancelled sessions'}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
                {activeTab === 'upcoming'
                  ? 'Explore peer-led sessions across programming, design, music, and languages to reserve your next time slot.'
                  : activeTab === 'completed'
                    ? 'Once a mentor marks your session completed, it appears here so you can leave a 1–5 rating.'
                    : 'Cancelled sessions and their credit refunds appear here for your records.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveModule('marketplace')}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-lime)] px-5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
              >
                <span>Explore Marketplace</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : activeTab === 'upcoming' && scheduleMode ? (
            <div className="space-y-6">
              {upcomingGroupedByDay.map(([dayLabel, items]) => (
                <div key={dayLabel} className="space-y-3">
                  <p className="font-mono text-xs font-semibold text-[var(--accent-lime-ink)]">
                    {dayLabel}
                  </p>
                  <div className="space-y-3 border-l border-[var(--border-subtle)] pl-5">
                    {items.map((b) => {
                      const offer = offerById.get(b.offerId);
                      const mentor = memberById.get(b.mentorId);
                      return (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] p-5"
                        >
                          <div className="space-y-1">
                            <p className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                              {formatTimeShort(b.startTime)} – {formatTimeShort(b.endTime)} · {b.id}
                            </p>
                            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                              {offer?.title ?? 'Skill Session'}
                            </h3>
                            <p className="text-xs text-[var(--text-secondary)]">
                              with {mentor?.name}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-mono text-sm font-semibold text-[var(--accent-lime-ink)] tabular-nums">
                              {b.credits} cr
                            </span>
                            <button
                              type="button"
                              onClick={() => setScheduleMode(false)}
                              className="rounded-xl bg-[var(--bg-muted)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] cursor-pointer"
                            >
                              Manage
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {currentList.map((booking) => {
                const offer = offerById.get(booking.offerId);
                const mentor = memberById.get(booking.mentorId);
                const hasStarted = new Date(booking.startTime).getTime() <= now.getTime();
                const refundPreview = calculateCancellationRefund(booking, now);
                const isConfirming = confirmCancelId === booking.id;
                const draft = ratingDrafts[booking.id] ?? { stars: 5, comment: '' };

                return (
                  <article
                    key={booking.id}
                    className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] p-5 lg:p-6 space-y-5"
                  >
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                      {offer && (
                        <div className="h-32 sm:h-24 sm:w-32 shrink-0 overflow-hidden rounded-2xl">
                          <CategoryVisual
                            category={offer.category}
                            alt={offer.title}
                            aspectClass="h-full w-full"
                            hoverZoom={false}
                            scrim={false}
                          />
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                          <span className="font-mono text-[var(--text-primary)] tabular-nums">
                            {formatDateTimeReadable(booking.startTime)} –{' '}
                            {formatTimeShort(booking.endTime)}
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{booking.duration} min</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{booking.id}</span>
                        </div>

                        <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                          {offer?.title ?? 'Skill Session'}
                        </h3>

                        <div className="flex flex-wrap items-center gap-4">
                          {mentor && (
                            <div className="flex items-center gap-2">
                              <MemberAvatar member={mentor} size="xs" />
                              <span className="text-sm text-[var(--text-secondary)]">
                                {mentor.name}
                              </span>
                            </div>
                          )}
                          <span className="font-mono text-xs font-semibold text-[var(--accent-lime-ink)] tabular-nums">
                            {booking.credits} {booking.credits === 1 ? 'credit' : 'credits'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                        {booking.status === 'Booked' && !isConfirming && (
                          hasStarted ? (
                            <div className="sm:text-right space-y-1">
                              <span className="inline-flex items-center rounded-xl bg-[var(--bg-muted)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)]">
                                Started · Awaiting completion
                              </span>
                              <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                                Cancellation closes at start time
                              </p>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setInlineError(null);
                                  setConfirmCancelId(booking.id);
                                }}
                                className="rounded-xl bg-rose-500/12 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Cancel Session
                              </button>
                              <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                                {refundPreview.isFullRefund
                                  ? `Full refund (${refundPreview.refundAmount} cr)`
                                  : `50% refund (${refundPreview.refundAmount} cr)`}
                              </span>
                            </>
                          )
                        )}

                        {booking.status === 'Completed' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Completed</span>
                          </span>
                        )}

                        {booking.status === 'Cancelled' && (
                          <div className="sm:text-right">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-500 dark:text-rose-400">
                              <XCircle className="h-4 w-4" />
                              <span>Cancelled</span>
                            </span>
                            {booking.refundAmount !== undefined && (
                              <p className="mt-1 font-mono text-xs text-sky-600 dark:text-sky-400 tabular-nums">
                                +{booking.refundAmount} cr refunded · Slot reopened
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Inline Cancellation Refund Confirmation */}
                    {booking.status === 'Booked' && isConfirming && (
                      <div className="rounded-2xl bg-rose-50 dark:bg-[#1F1317] ring-1 ring-rose-500/30 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-xs leading-relaxed text-[var(--text-primary)]">
                          <p className="font-semibold">Cancel {booking.id}?</p>
                          <p className="mt-0.5 text-[var(--text-secondary)]">
                            {refundPreview.isFullRefund
                              ? `More than 2 hours before start — you will receive a 100% refund of ${refundPreview.refundAmount} ${refundPreview.refundAmount === 1 ? 'credit' : 'credits'} and the slot will reopen.`
                              : `Less than 2 hours before start — 50% rounded down refunds ${refundPreview.refundAmount} ${refundPreview.refundAmount === 1 ? 'credit' : 'credits'} and the slot will reopen.`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmCancel(booking.id)}
                            className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400 transition-colors cursor-pointer"
                          >
                            Confirm (+{refundPreview.refundAmount} cr)
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Completed Session One-Time Rating Panel */}
                    {booking.status === 'Completed' && (
                      <div className="border-t border-[var(--border-subtle)] pt-4">
                        {booking.rating !== null ? (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <div
                                className="flex items-center gap-0.5"
                                aria-label={`Rated ${booking.rating} out of 5`}
                              >
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`h-4 w-4 ${
                                      star <= (booking.rating ?? 0)
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-300 dark:text-white/15'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                                {booking.rating}/5
                              </span>
                              {booking.reviewComment && (
                                <span className="text-xs text-[var(--text-secondary)]">
                                  &ldquo;{booking.reviewComment}&rdquo;
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-[var(--text-secondary)]">
                              Review submitted
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="text-xs font-semibold text-[var(--text-primary)]">
                                How was this session?
                              </span>
                              <div
                                className="flex items-center gap-1"
                                role="radiogroup"
                                aria-label="Rate session from 1 to 5"
                              >
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    type="button"
                                    onClick={() =>
                                      setRatingDrafts((prev) => ({
                                        ...prev,
                                        [booking.id]: { ...draft, stars: star },
                                      }))
                                    }
                                    className="rounded-lg p-1 hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                                    aria-label={`Rate ${star} out of 5`}
                                  >
                                    <Star
                                      className={`h-5 w-5 ${
                                        star <= draft.stars
                                          ? 'fill-amber-400 text-amber-400'
                                          : 'text-slate-300 dark:text-white/20'
                                      }`}
                                    />
                                  </button>
                                ))}
                              </div>
                              <span className="font-mono text-xs text-amber-600 dark:text-amber-300 tabular-nums">
                                {draft.stars}/5
                              </span>
                            </div>

                            <div className="flex flex-1 sm:max-w-md items-center gap-2">
                              <input
                                type="text"
                                value={draft.comment}
                                onChange={(e) =>
                                  setRatingDrafts((prev) => ({
                                    ...prev,
                                    [booking.id]: { ...draft, comment: e.target.value },
                                  }))
                                }
                                placeholder="Add a short note (optional)..."
                                className="w-full rounded-xl bg-[var(--bg-input)] px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)]"
                              />
                              <button
                                type="button"
                                onClick={() => handleSubmitRating(booking.id)}
                                className="rounded-xl bg-[var(--accent-lime)] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Submit Rating
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
