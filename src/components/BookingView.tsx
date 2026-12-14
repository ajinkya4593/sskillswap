import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Star,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';
import type { Booking, TimeSlot } from '../types/skillswap';
import {
  formatDateTimeReadable,
  formatTimeShort,
  getActiveLearnerBookings,
  getOfferAverageRating,
  getOpenSlots,
  isSlotBookable,
  isSlotOccupied,
  MAX_ACTIVE_BOOKINGS,
  MAX_SLOT_WINDOW_MS,
} from '../lib/skillswapEngine';
import { CategoryVisual, MemberAvatar } from './CategoryVisual';

function getDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDayTile(iso: string): { weekday: string; dayNum: string; month: string } {
  const d = new Date(iso);
  return {
    weekday: d.toLocaleDateString([], { weekday: 'short' }),
    dayNum: String(d.getDate()),
    month: d.toLocaleDateString([], { month: 'short' }),
  };
}

export const BookingView: React.FC = () => {
  const {
    state,
    now,
    currentMember,
    currentBalance,
    selectedBookingOfferId,
    bookSession,
    setActiveModule,
  } = useSkillSwap();

  const [selectedOfferId, setSelectedOfferId] = useState<string>(() => {
    if (selectedBookingOfferId) return selectedBookingOfferId;
    const otherOffers = state.offers.filter((o) => o.mentorId !== currentMember.id);
    const preferred =
      otherOffers.find((o) => getOpenSlots(o, now, state.bookings).length > 0) ??
      otherOffers[0] ??
      state.offers[0];
    return preferred?.id ?? '';
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string>('ALL');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [showUnavailableSlots, setShowUnavailableSlots] = useState<boolean>(true);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const selectedOfferIdRef = useRef(selectedOfferId);
  selectedOfferIdRef.current = selectedOfferId;
  const prevMemberIdRef = useRef(currentMember.id);

  useEffect(() => {
    if (selectedBookingOfferId) {
      setSelectedOfferId(selectedBookingOfferId);
      setSelectedDayKey('ALL');
      setSelectedSlotId('');
      setValidationError(null);
      setConfirmedBooking(null);
    }
  }, [selectedBookingOfferId]);

  useEffect(() => {
    const memberChanged = prevMemberIdRef.current !== currentMember.id;
    prevMemberIdRef.current = currentMember.id;

    const currentOffer = state.offers.find((o) => o.id === selectedOfferIdRef.current);
    const offerMissing = !currentOffer;
    const ownedByNewMember = Boolean(currentOffer && currentOffer.mentorId === currentMember.id);

    if (memberChanged || offerMissing) {
      if (offerMissing || ownedByNewMember) {
        const nowTime = new Date();
        const otherOffers = state.offers.filter((o) => o.mentorId !== currentMember.id);
        const preferred =
          otherOffers.find((o) => getOpenSlots(o, nowTime, state.bookings).length > 0) ??
          otherOffers[0] ??
          state.offers[0];
        if (preferred) {
          setSelectedOfferId(preferred.id);
          setSelectedDayKey('ALL');
        }
      }
      setSelectedSlotId('');
      setValidationError(null);
      setConfirmedBooking(null);
    }
  }, [currentMember.id, state.offers, state.bookings]);

  const memberById = useMemo(
    () => new Map(state.members.map((m) => [m.id, m])),
    [state.members],
  );

  const selectedOffer = useMemo(
    () => state.offers.find((o) => o.id === selectedOfferId) ?? state.offers[0],
    [state.offers, selectedOfferId],
  );

  const activeBookings = useMemo(
    () => getActiveLearnerBookings(state, currentMember.id),
    [state, currentMember.id],
  );

  const allSortedSlots = useMemo(() => {
    if (!selectedOffer) return [];
    const list = [...selectedOffer.slots].sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );
    if (showUnavailableSlots) return list;
    return list.filter((s) => isSlotBookable(s, now, state.bookings));
  }, [selectedOffer, showUnavailableSlots, now, state.bookings]);

  const dayGroups = useMemo(() => {
    const map = new Map<string, TimeSlot[]>();
    for (const slot of allSortedSlots) {
      const key = getDayKey(slot.startTime);
      const arr = map.get(key) ?? [];
      arr.push(slot);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([key, slots]) => ({
      key,
      slots,
      meta: formatDayTile(slots[0].startTime),
      openCount: slots.filter((s) => isSlotBookable(s, now, state.bookings)).length,
    }));
  }, [allSortedSlots, now, state.bookings]);

  const visibleSlots = useMemo(() => {
    if (selectedDayKey === 'ALL') return allSortedSlots;
    return allSortedSlots.filter((s) => getDayKey(s.startTime) === selectedDayKey);
  }, [allSortedSlots, selectedDayKey]);

  useEffect(() => {
    if (!selectedOffer) return;
    const stillExists = selectedOffer.slots.some((s) => s.id === selectedSlotId);
    if (!stillExists) {
      const open = getOpenSlots(selectedOffer, now, state.bookings);
      setSelectedSlotId(open[0]?.id ?? selectedOffer.slots[0]?.id ?? '');
    }
  }, [selectedOffer, selectedSlotId, now, state.bookings]);

  const selectedSlot = useMemo(
    () => selectedOffer?.slots.find((s) => s.id === selectedSlotId) ?? null,
    [selectedOffer, selectedSlotId],
  );

  const handleConfirmBooking = () => {
    if (!selectedOffer) return;
    setValidationError(null);
    setConfirmedBooking(null);

    const result = bookSession(selectedOffer.id, selectedSlotId);
    if (!result.ok) {
      setValidationError(result.message);
      return;
    }

    if (result.data) {
      setConfirmedBooking(result.data.booking);
      const nextOpen = getOpenSlots(selectedOffer, new Date(), state.bookings).filter(
        (s) => s.id !== selectedSlotId,
      );
      setSelectedSlotId(nextOpen[0]?.id ?? '');
    }
  };

  if (!selectedOffer) {
    return (
      <div className="rounded-3xl surface-card p-12 text-center text-sm text-[var(--text-secondary)]">
        No skill offers available.
      </div>
    );
  }

  const mentor = memberById.get(selectedOffer.mentorId);
  const avgRating = getOfferAverageRating(selectedOffer);
  const openCount = getOpenSlots(selectedOffer, now, state.bookings).length;
  const remainingAfter = currentBalance - selectedOffer.creditCost;

  return (
    <div className="space-y-8">
      {/* Header + Compact Skill Switcher */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Book a session
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Pick a date and time slot that works for you. Credits deduct once confirmed.
          </p>
        </div>

        <div className="w-full md:w-80">
          <label
            htmlFor="booking-offer-select"
            className="block text-xs text-[var(--text-secondary)] mb-1.5"
          >
            Selected Skill Offer
          </label>
          <select
            id="booking-offer-select"
            value={selectedOffer.id}
            onChange={(e) => {
              setSelectedOfferId(e.target.value);
              setSelectedDayKey('ALL');
              setSelectedSlotId('');
              setValidationError(null);
              setConfirmedBooking(null);
            }}
            className="w-full rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] cursor-pointer transition-colors"
          >
            {state.offers.map((offer) => {
              const m = memberById.get(offer.mentorId);
              const open = getOpenSlots(offer, now, state.bookings).length;
              const suffix =
                offer.mentorId === currentMember.id
                  ? 'Your Offer'
                  : open === 0
                    ? 'Fully Booked'
                    : `${offer.creditCost} cr`;
              return (
                <option key={offer.id} value={offer.id}>
                  {offer.title} — {m?.name} ({suffix})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Confirmation Card */}
      <AnimatePresence>
        {confirmedBooking && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-3xl bg-[#F2FBE6] dark:bg-[#131D16] ring-1 ring-[#91E51C]/50 dark:ring-[#B7FF35]/30 p-6"
            role="status"
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#91E51C]/25 dark:bg-[#B7FF35]/15 text-[#477A00] dark:text-[#B7FF35]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-mono font-semibold text-[#477A00] dark:text-[#B7FF35] tabular-nums">
                    Booking ID: {confirmedBooking.id}
                  </p>
                  <h2 className="mt-0.5 font-display text-xl font-bold text-[var(--text-primary)]">
                    You&apos;re booked for {selectedOffer.title}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    With {mentor?.name} on{' '}
                    <span className="text-[var(--text-primary)] font-medium">
                      {formatDateTimeReadable(confirmedBooking.startTime)}
                    </span>{' '}
                    · {confirmedBooking.credits} credits deducted
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveModule('sessions')}
                  className="rounded-xl bg-[var(--accent-lime)] px-4 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  View My Sessions
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('wallet')}
                  className="rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Wallet
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Appointment Studio Split */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7 space-y-7">
          {/* Compact Selected Offer Banner */}
          <div className="flex flex-col sm:flex-row gap-4 rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] p-4">
            <div className="h-32 sm:h-28 sm:w-40 shrink-0 overflow-hidden rounded-2xl">
              <CategoryVisual
                category={selectedOffer.category}
                alt={selectedOffer.title}
                aspectClass="h-full w-full"
                hoverZoom={false}
                scrim={false}
              />
            </div>

            <div className="flex flex-1 flex-col justify-between min-w-0 py-0.5">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedOffer.category} · {selectedOffer.level} · {selectedOffer.duration} min
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
                  {selectedOffer.title}
                </h2>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {mentor && (
                  <div className="flex items-center gap-2">
                    <MemberAvatar member={mentor} size="xs" />
                    <span className="text-sm text-[var(--text-primary)]">{mentor.name}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {avgRating > 0 ? avgRating.toFixed(1) : 'New'}
                  </span>
                  <span>·</span>
                  <span
                    className={
                      openCount === 0
                        ? 'text-rose-500 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }
                  >
                    {openCount === 0 ? 'Fully Booked' : `${openCount} open`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Calendar Day Selector */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[var(--accent-lime-ink)]" />
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Select a date
                </h3>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showUnavailableSlots}
                  onChange={(e) => setShowUnavailableSlots(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#91E51C] dark:accent-[#B7FF35]"
                />
                <span>Include booked &amp; past slots</span>
              </label>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedDayKey('ALL')}
                className={`flex flex-col items-center justify-center rounded-2xl px-4 py-3 min-w-[78px] transition-colors cursor-pointer shrink-0 ${
                  selectedDayKey === 'ALL'
                    ? 'bg-[var(--accent-lime)] text-[#090B10]'
                    : 'bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                <span
                  className={`text-[11px] font-medium ${
                    selectedDayKey === 'ALL' ? 'text-[#090B10]/70' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Week
                </span>
                <span className="mt-0.5 font-display text-base font-extrabold">All</span>
              </button>

              {dayGroups.map((day) => {
                const active = selectedDayKey === day.key;
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setSelectedDayKey(day.key)}
                    className={`flex flex-col items-center justify-center rounded-2xl px-4 py-3 min-w-[78px] transition-colors cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[var(--accent-lime)] text-[#090B10]'
                        : 'bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-medium ${
                        active ? 'text-[#090B10]/75' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {day.meta.weekday}
                    </span>
                    <span className="mt-0.5 font-display text-lg font-extrabold tabular-nums">
                      {day.meta.dayNum}
                    </span>
                    <span
                      className={`text-[10px] ${
                        active ? 'text-[#090B10]/75' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {day.meta.month}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selectable Time Slot Buttons */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[var(--accent-lime-ink)]" />
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Choose a time slot
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                <span className="text-[var(--text-primary)]">Available</span>
                <span>·</span>
                <span className="text-[var(--accent-lime-ink)] font-medium">Selected</span>
                <span>·</span>
                <span className="text-rose-500 dark:text-rose-400">Booked</span>
                <span>·</span>
                <span className="text-amber-600 dark:text-amber-400">Past</span>
              </div>
            </div>

            {visibleSlots.length === 0 ? (
              <div className="rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-secondary)]">
                No open slots match this filter. Try switching to All days or another offer.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {visibleSlots.map((slot) => {
                  const startMs = new Date(slot.startTime).getTime();
                  const endIso = new Date(
                    startMs + selectedOffer.duration * 60_000,
                  ).toISOString();
                  const isPast = startMs <= now.getTime();
                  const isOutOfWindow = startMs > now.getTime() + MAX_SLOT_WINDOW_MS;
                  const isBooked = isSlotOccupied(slot, state.bookings);
                  const isSelected = selectedSlotId === slot.id;

                  return (
                    <motion.button
                      key={slot.id}
                      type="button"
                      whileTap={{ scale: 0.985 }}
                      onClick={() => {
                        setSelectedSlotId(slot.id);
                        setValidationError(null);
                      }}
                      className={`relative rounded-2xl p-4 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-lime)] text-[#090B10] shadow-md'
                          : isBooked
                            ? 'bg-[var(--bg-input)] text-[var(--text-secondary)] opacity-80 hover:opacity-100 ring-1 ring-rose-500/25'
                            : isPast || isOutOfWindow
                              ? 'bg-[var(--bg-input)] text-[var(--text-secondary)] opacity-80 hover:opacity-100 ring-1 ring-amber-500/25'
                              : 'bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-medium ${
                            isSelected
                              ? 'text-[#090B10]/80'
                              : isBooked
                                ? 'text-rose-500 dark:text-rose-400'
                                : isPast || isOutOfWindow
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isSelected
                            ? 'Selected'
                            : isBooked
                              ? 'Booked'
                              : isPast
                                ? 'Past Slot'
                                : isOutOfWindow
                                  ? '> 7d Window'
                                  : 'Available'}
                        </span>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            isSelected ? 'text-[#090B10]/70' : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {selectedOffer.duration}m
                        </span>
                      </div>

                      <p className="mt-2 font-display text-base font-bold tabular-nums">
                        {formatTimeShort(slot.startTime)} – {formatTimeShort(endIso)}
                      </p>
                      <p
                        className={`mt-0.5 text-xs ${
                          isSelected ? 'text-[#090B10]/75' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {new Date(slot.startTime).toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Sticky Booking Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] p-6 space-y-6">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Booking Summary
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Booking as <span className="text-[var(--text-primary)]">{currentMember.name}</span>{' '}
                · {activeBookings.length}/{MAX_ACTIVE_BOOKINGS} active bookings
              </p>
            </div>

            <div className="space-y-3.5 text-sm">
              <div className="flex items-start justify-between gap-4">
                <span className="text-[var(--text-secondary)]">Session</span>
                <span className="text-right font-medium text-[var(--text-primary)]">
                  {selectedOffer.title}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[var(--text-secondary)]">Mentor</span>
                <span className="text-[var(--text-primary)]">{mentor?.name}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[var(--text-secondary)]">Time</span>
                <span className="font-mono text-xs text-[var(--text-primary)] tabular-nums">
                  {selectedSlot
                    ? formatDateTimeReadable(selectedSlot.startTime)
                    : 'Choose a slot'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[var(--text-secondary)]">Duration</span>
                <span className="font-mono text-xs text-[var(--text-primary)] tabular-nums">
                  {selectedOffer.duration} minutes
                </span>
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Wallet balance</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">
                  {currentBalance} cr
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Session cost</span>
                <span className="font-mono font-semibold text-[var(--accent-lime-ink)] tabular-nums">
                  −{selectedOffer.creditCost} cr
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                <span className="font-medium text-[var(--text-primary)]">
                  Balance after booking
                </span>
                <span
                  className={`font-mono text-base font-bold tabular-nums ${
                    remainingAfter < 0
                      ? 'text-rose-500 dark:text-rose-400'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {remainingAfter} cr
                </span>
              </div>
            </div>

            <AnimatePresence>
              {validationError && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-[#241318] ring-1 ring-rose-500/35 p-4 text-xs text-rose-900 dark:text-rose-100"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                  <div>
                    <p className="font-semibold text-rose-800 dark:text-rose-200">
                      Unable to complete booking
                    </p>
                    <p className="mt-0.5 leading-relaxed opacity-90">{validationError}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={handleConfirmBooking}
              disabled={!selectedSlotId}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-lime)] px-6 py-4 text-sm font-bold text-[#090B10] hover:bg-[var(--accent-lime-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <span>Confirm Booking ({selectedOffer.creditCost} cr)</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="text-center text-xs text-[var(--text-secondary)]">
              Free full refund if cancelled 2+ hours before start.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
