import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Plus,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';
import type { SessionDuration, SkillCategory, SkillLevel } from '../types/skillswap';
import { SKILL_CATEGORIES } from '../lib/seedData';
import {
  formatDateTimeReadable,
  formatTimeShort,
  getOfferAverageRating,
  getOpenSlots,
  MAX_SLOT_WINDOW_MS,
} from '../lib/skillswapEngine';
import { CategoryVisual, EmptyStateIllustration, MemberAvatar } from './CategoryVisual';

type MentorTab = 'incoming' | 'offers' | 'create' | 'completed';

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const MentorDeskView: React.FC = () => {
  const { state, now, currentMember, createOffer, completeBooking } = useSkillSwap();

  const [activeTab, setActiveTab] = useState<MentorTab>('incoming');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Programming');
  const [level, setLevel] = useState<SkillLevel>('Intermediate');
  const [duration, setDuration] = useState<SessionDuration>(60);
  const [creditCost, setCreditCost] = useState<number>(3);
  const [slotInput, setSlotInput] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(15, 0, 0, 0);
    return toLocalDateTimeInputValue(d);
  });
  const [slots, setSlots] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
    setFormSuccess(null);
    setCompletionError(null);
    setTitle('');
    setDescription('');
    setSlots([]);
  }, [currentMember.id]);

  const memberById = useMemo(
    () => new Map(state.members.map((m) => [m.id, m])),
    [state.members],
  );
  const offerById = useMemo(
    () => new Map(state.offers.map((o) => [o.id, o])),
    [state.offers],
  );

  const myOffers = useMemo(
    () => state.offers.filter((o) => o.mentorId === currentMember.id),
    [state.offers, currentMember.id],
  );

  const incomingSessions = useMemo(() => {
    return state.bookings
      .filter((b) => b.mentorId === currentMember.id && b.status === 'Booked')
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [state.bookings, currentMember.id]);

  const cancelledMentorSessions = useMemo(() => {
    return state.bookings
      .filter((b) => b.mentorId === currentMember.id && b.status === 'Cancelled')
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }, [state.bookings, currentMember.id]);

  const completedSessions = useMemo(() => {
    return state.bookings
      .filter((b) => b.mentorId === currentMember.id && b.status === 'Completed')
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }, [state.bookings, currentMember.id]);

  const earnedTotal = useMemo(() => {
    return state.transactions
      .filter((tx) => tx.memberId === currentMember.id && tx.type === 'Earning')
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [state.transactions, currentMember.id]);

  const minSlotDateTime = useMemo(() => toLocalDateTimeInputValue(now), [now]);
  const maxSlotDateTime = useMemo(
    () => toLocalDateTimeInputValue(new Date(now.getTime() + MAX_SLOT_WINDOW_MS)),
    [now],
  );

  const handleAddSlot = () => {
    setFormError(null);
    if (!slotInput) {
      setFormError('Choose a date and time before adding a slot.');
      return;
    }
    const parsed = new Date(slotInput);
    const ms = parsed.getTime();
    if (Number.isNaN(ms)) {
      setFormError('Invalid date and time format.');
      return;
    }
    const nowMs = Date.now();
    if (ms <= nowMs) {
      setFormError('Time slots must be scheduled in the future.');
      return;
    }
    if (ms > nowMs + MAX_SLOT_WINDOW_MS) {
      setFormError('Time slots must be scheduled within the next 7 days.');
      return;
    }
    const iso = parsed.toISOString();
    if (slots.includes(iso)) {
      setFormError('That exact time slot is already added.');
      return;
    }
    setSlots((prev) =>
      [...prev, iso].sort((a, b) => new Date(a).getTime() - new Date(b).getTime()),
    );
  };

  const handleQuickAddSlot = (daysAhead: number, hour: number) => {
    setFormError(null);
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    d.setHours(hour, 0, 0, 0);
    const iso = d.toISOString();
    if (!slots.includes(iso)) {
      setSlots((prev) =>
        [...prev, iso].sort((a, b) => new Date(a).getTime() - new Date(b).getTime()),
      );
    }
  };

  const handleCreateOffer = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const res = createOffer({
      title,
      description,
      category,
      level,
      duration,
      creditCost,
      slotStartTimes: slots,
    });

    if (!res.ok) {
      setFormError(res.message);
      return;
    }

    setFormSuccess(res.message);
    setTitle('');
    setDescription('');
    setSlots([]);
  };

  const handleCompleteBooking = (bookingId: string) => {
    setCompletionError(null);
    const res = completeBooking(bookingId);
    if (!res.ok) {
      setCompletionError(res.message);
    }
  };

  const studioTabs: Array<{ id: MentorTab; label: string; count?: number }> = [
    { id: 'incoming', label: 'Incoming Sessions', count: incomingSessions.length },
    { id: 'offers', label: 'My Skill Offers', count: myOffers.length },
    { id: 'create', label: 'Create New Offer' },
    { id: 'completed', label: 'Completed Sessions', count: completedSessions.length },
  ];

  return (
    <div className="space-y-8">
      {/* Studio Header */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Mentor Studio
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Manage teaching sessions and publish offers for{' '}
            <span className="font-medium text-[var(--text-primary)]">{currentMember.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Offers</p>
            <p className="font-display text-xl font-bold text-[var(--text-primary)] tabular-nums">
              {myOffers.length}
            </p>
          </div>
          <div className="h-8 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Completed</p>
            <p className="font-display text-xl font-bold text-[var(--text-primary)] tabular-nums">
              {completedSessions.length}
            </p>
          </div>
          <div className="h-8 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Earned Teaching</p>
            <p className="font-mono text-xl font-bold text-[var(--accent-lime-ink)] tabular-nums">
              +{earnedTotal} cr
            </p>
          </div>
        </div>
      </div>

      {/* 4-Section Mentor Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-[var(--border-subtle)] pb-3">
        {studioTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setCompletionError(null);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[var(--accent-lime)] text-[#090B10]'
                  : 'bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`font-mono tabular-nums ${
                    active ? 'text-[#090B10]/75' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
        >
          {/* TAB 1: INCOMING SESSIONS */}
          {activeTab === 'incoming' && (
            <div className="space-y-4">
              {completionError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-[#241318] ring-1 ring-rose-500/35 p-4 text-xs text-rose-900 dark:text-rose-100"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                  <p>{completionError}</p>
                </div>
              )}

              {incomingSessions.length === 0 ? (
                <div className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] px-6 py-16 text-center">
                  <EmptyStateIllustration variant="sessions" />
                  <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
                    No incoming sessions right now
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                    Bookings on {currentMember.name}&apos;s offers appear here sorted by start time.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="mt-6 rounded-xl bg-[var(--accent-lime)] px-5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                  >
                    Create a New Skill Offer
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Sorted chronologically by start time · Credits transfer to your wallet only
                    after you mark a started session completed.
                  </p>

                  {incomingSessions.map((booking) => {
                    const learner = memberById.get(booking.learnerId);
                    const offer = offerById.get(booking.offerId);
                    const hasStarted = new Date(booking.startTime).getTime() <= now.getTime();

                    return (
                      <article
                        key={booking.id}
                        className="flex flex-col gap-5 rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          {learner && <MemberAvatar member={learner} size="lg" />}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                              <span className="font-mono text-[var(--text-primary)] tabular-nums">
                                {formatDateTimeReadable(booking.startTime)} –{' '}
                                {formatTimeShort(booking.endTime)}
                              </span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{booking.id}</span>
                            </div>

                            <h3 className="font-display text-lg font-bold text-[var(--text-primary)] truncate">
                              {offer?.title ?? 'Skill Session'}
                            </h3>

                            <p className="text-xs text-[var(--text-secondary)]">
                              Learner:{' '}
                              <span className="text-[var(--text-primary)] font-medium">
                                {learner?.name ?? 'Student'}
                              </span>
                              <span className="mx-2">·</span>
                              <span className="font-mono text-[var(--accent-lime-ink)] font-semibold tabular-nums">
                                +{booking.credits} cr on completion
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCompleteBooking(booking.id)}
                            className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              hasStarted
                                ? 'bg-[var(--accent-lime)] text-[#090B10] hover:bg-[var(--accent-lime-hover)]'
                                : 'bg-[var(--bg-muted)] text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)]'
                            }`}
                          >
                            {hasStarted
                              ? `Mark Completed (+${booking.credits} cr)`
                              : 'Mark Completed'}
                          </button>
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                            <Clock className="h-3 w-3" />
                            {hasStarted
                              ? 'Start time passed · Ready'
                              : 'Starts in the future'}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {cancelledMentorSessions.length > 0 && (
                <div className="pt-6 border-t border-[var(--border-subtle)] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Cancelled Bookings ({cancelledMentorSessions.length})
                    </h2>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      Slots reopened · Cannot be marked completed
                    </span>
                  </div>

                  {cancelledMentorSessions.map((booking) => {
                    const learner = memberById.get(booking.learnerId);
                    const offer = offerById.get(booking.offerId);
                    return (
                      <article
                        key={booking.id}
                        className="flex flex-col gap-4 rounded-3xl bg-[var(--bg-surface)]/65 ring-1 ring-[var(--border-subtle)] p-5 opacity-80 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          {learner && <MemberAvatar member={learner} size="md" />}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                              <span className="font-mono tabular-nums">
                                {formatDateTimeReadable(booking.startTime)} –{' '}
                                {formatTimeShort(booking.endTime)}
                              </span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{booking.id}</span>
                            </div>
                            <h3 className="font-display text-base font-bold text-[var(--text-primary)] truncate">
                              {offer?.title ?? 'Skill Session'}
                            </h3>
                            <p className="text-xs text-[var(--text-secondary)]">
                              Learner: {learner?.name ?? 'Student'} · {booking.credits}{' '}
                              {booking.credits === 1 ? 'credit' : 'credits'}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-500 dark:text-rose-400">
                            <XCircle className="h-4 w-4" />
                            <span>Cancelled · Cannot complete</span>
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MY SKILL OFFERS */}
          {activeTab === 'offers' && (
            <div className="space-y-6">
              {myOffers.length === 0 ? (
                <div className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] px-6 py-16 text-center">
                  <EmptyStateIllustration variant="offers" />
                  <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
                    You haven&apos;t published any offers yet
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                    Share a skill you know to start earning time credits from peers.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="mt-6 rounded-xl bg-[var(--accent-lime)] px-5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                  >
                    Create Your First Offer
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {myOffers.map((offer) => {
                    const openCount = getOpenSlots(offer, now, state.bookings).length;
                    const avg = getOfferAverageRating(offer);

                    return (
                      <article
                        key={offer.id}
                        className="group overflow-hidden rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] flex flex-col"
                      >
                        <div className="relative">
                          <CategoryVisual category={offer.category} alt={offer.title} />
                          <span className="absolute right-3.5 top-3.5 rounded-lg bg-[#090B10]/85 px-2.5 py-1 font-mono text-xs font-semibold text-[#B7FF35] tabular-nums">
                            {offer.creditCost} cr
                          </span>
                        </div>
                        <div className="flex flex-1 flex-col p-5">
                          <p className="text-xs text-[var(--text-secondary)]">
                            {offer.category} · {offer.level} · {offer.duration}m
                          </p>
                          <h3 className="mt-1.5 font-display text-lg font-bold text-[var(--text-primary)]">
                            {offer.title}
                          </h3>
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {offer.description}
                          </p>

                          <div className="mt-auto pt-4 flex items-center justify-between text-xs font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {avg > 0 ? avg.toFixed(1) : 'New'} ({offer.ratings.length})
                            </span>
                            <span
                              className={
                                openCount === 0
                                  ? 'text-rose-500 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }
                            >
                              {openCount === 0 ? 'Fully Booked' : `${openCount} open slots`}
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CREATE NEW OFFER */}
          {activeTab === 'create' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              <form
                onSubmit={handleCreateOffer}
                noValidate
                className="lg:col-span-7 rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] p-6 lg:p-8 space-y-5"
              >
                <div>
                  <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    Publish a new skill offer
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Add at least one future time slot so peers can book right away.
                  </p>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-[#241318] ring-1 ring-rose-500/35 p-4 text-xs text-rose-900 dark:text-rose-100"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                    <p>{formError}</p>
                  </div>
                )}

                {formSuccess && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-2xl bg-[#F2FBE6] dark:bg-[#131D16] ring-1 ring-[#91E51C]/50 dark:ring-[#B7FF35]/30 p-4 text-xs text-[var(--text-primary)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#477A00] dark:text-[#B7FF35]" />
                    <p>{formSuccess}</p>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="offer-title"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Skill Title
                  </label>
                  <input
                    id="offer-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Rust Ownership & Lifetimes Clinic"
                    className="mt-1.5 w-full rounded-xl bg-[var(--bg-input)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="offer-description"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    What learners will cover
                  </label>
                  <textarea
                    id="offer-description"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short overview of exercises, feedback, or outcomes..."
                    className="mt-1.5 w-full rounded-xl bg-[var(--bg-input)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="offer-category"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Category
                    </label>
                    <select
                      id="offer-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SkillCategory)}
                      className="mt-1.5 w-full rounded-xl bg-[var(--bg-input)] px-3.5 py-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] transition-colors"
                    >
                      {SKILL_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="offer-level"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Level
                    </label>
                    <select
                      id="offer-level"
                      value={level}
                      onChange={(e) => setLevel(e.target.value as SkillLevel)}
                      className="mt-1.5 w-full rounded-xl bg-[var(--bg-input)] px-3.5 py-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] transition-colors"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="offer-duration"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Duration
                    </label>
                    <select
                      id="offer-duration"
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value) as SessionDuration)}
                      className="mt-1.5 w-full rounded-xl bg-[var(--bg-input)] px-3.5 py-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] transition-colors"
                    >
                      <option value={30}>30 minutes</option>
                      <option value={60}>60 minutes</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="offer-credits"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      Credit Cost (1–5)
                    </label>
                    <input
                      id="offer-credits"
                      type="number"
                      min={1}
                      max={5}
                      step={1}
                      value={creditCost}
                      onChange={(e) => setCreditCost(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl bg-[var(--bg-input)] px-4 py-3 font-mono text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] tabular-nums transition-colors"
                    />
                  </div>
                </div>

                {/* Slot Builder */}
                <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
                  <label
                    htmlFor="offer-slot-picker"
                    className="block text-xs font-medium text-[var(--text-primary)]"
                  >
                    Available Future Time Slots
                  </label>

                  <div className="flex gap-2">
                    <input
                      id="offer-slot-picker"
                      type="datetime-local"
                      min={minSlotDateTime}
                      max={maxSlotDateTime}
                      value={slotInput}
                      onChange={(e) => setSlotInput(e.target.value)}
                      className="w-full flex-1 rounded-xl bg-[var(--bg-input)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={handleAddSlot}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-muted)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 text-[var(--accent-lime-ink)]" />
                      <span>Add Slot</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickAddSlot(1, 15)}
                      className="rounded-lg bg-[var(--bg-input)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      + Tomorrow 15:00
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickAddSlot(2, 11)}
                      className="rounded-lg bg-[var(--bg-input)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      + In 2 Days 11:00
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickAddSlot(3, 17)}
                      className="rounded-lg bg-[var(--bg-input)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      + In 3 Days 17:00
                    </button>
                  </div>

                  {slots.length > 0 ? (
                    <ul className="space-y-2 pt-1">
                      {slots.map((iso) => (
                        <li
                          key={iso}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-input)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)] tabular-nums"
                        >
                          <span>{formatDateTimeReadable(iso)}</span>
                          <button
                            type="button"
                            onClick={() => setSlots((prev) => prev.filter((s) => s !== iso))}
                            className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-rose-500/20 hover:text-rose-500 dark:hover:text-rose-300 transition-colors cursor-pointer"
                            aria-label={`Remove slot ${formatDateTimeReadable(iso)}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Add at least one future time slot before publishing.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full rounded-2xl bg-[var(--accent-lime)] py-3.5 text-sm font-bold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                >
                  Publish Skill Offer
                </button>
              </form>

              {/* Live Marketplace Preview */}
              <aside className="lg:col-span-5 space-y-3 lg:sticky lg:top-24">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Live Marketplace Preview
                </p>
                <div className="overflow-hidden rounded-2xl surface-card ring-1 ring-[var(--border-subtle)]">
                  <div className="relative">
                    <CategoryVisual
                      category={category}
                      alt={title || category}
                      hoverZoom={false}
                    />
                    <span className="absolute right-3.5 top-3.5 rounded-lg bg-[#090B10]/85 px-2.5 py-1 font-mono text-xs font-semibold text-[#B7FF35] tabular-nums">
                      {creditCost} cr
                    </span>
                    <span className="absolute left-3.5 bottom-3 text-xs font-medium text-white/95">
                      {category} · {level}
                    </span>
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                      {title.trim() || 'Your Skill Title'}
                    </h3>
                    <div className="mt-3.5 flex items-center gap-2.5">
                      <MemberAvatar member={currentMember} size="sm" />
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {currentMember.name}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {currentMember.major}
                        </p>
                      </div>
                    </div>
                    <div className="mt-5 flex items-center justify-between text-xs font-mono text-[var(--text-secondary)] tabular-nums">
                      <span>{duration}m · New</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {slots.length} open {slots.length === 1 ? 'slot' : 'slots'}
                      </span>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* TAB 4: COMPLETED SESSIONS */}
          {activeTab === 'completed' && (
            <div className="space-y-4">
              {completedSessions.length === 0 ? (
                <div className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] px-6 py-16 text-center">
                  <EmptyStateIllustration variant="sessions" />
                  <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
                    No completed teaching sessions yet
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                    Mark a started booking completed from Incoming Sessions to earn your time
                    credits.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('incoming')}
                    className="mt-6 rounded-xl bg-[var(--bg-muted)] px-5 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors cursor-pointer"
                  >
                    View Incoming Sessions
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {completedSessions.map((booking) => {
                    const learner = memberById.get(booking.learnerId);
                    const offer = offerById.get(booking.offerId);
                    return (
                      <article
                        key={booking.id}
                        className="flex flex-col gap-4 rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          {learner && <MemberAvatar member={learner} size="md" />}
                          <div className="min-w-0">
                            <p className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                              {formatDateTimeReadable(booking.startTime)} · {booking.id}
                            </p>
                            <h3 className="mt-0.5 font-display text-base font-bold text-[var(--text-primary)] truncate">
                              {offer?.title ?? 'Skill Session'}
                            </h3>
                            <p className="text-xs text-[var(--text-secondary)]">
                              Taught to{' '}
                              <span className="text-[var(--text-primary)]">{learner?.name}</span>
                              {booking.rating !== null && (
                                <span className="ml-2 text-amber-600 dark:text-amber-300 font-mono">
                                  · Rated {booking.rating}/5★
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 font-mono text-sm font-bold text-[var(--accent-lime-ink)] tabular-nums">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <span>+{booking.credits} cr earned</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
