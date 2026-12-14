import type {
  ActionResult,
  Booking,
  CreateOfferInput,
  LedgerIntegrityIssue,
  LedgerIntegrityReport,
  MarketplaceFilter,
  Member,
  SessionDuration,
  SkillCategory,
  SkillLevel,
  SkillOffer,
  SkillSwapState,
  TimeSlot,
  Transaction,
} from '../types/skillswap';
import { SKILL_CATEGORIES, STORAGE_VERSION } from './seedData';

export const MAX_ACTIVE_BOOKINGS = 3;
export const FULL_REFUND_HOURS_THRESHOLD = 2;
export const FULL_REFUND_THRESHOLD_MS = FULL_REFUND_HOURS_THRESHOLD * 60 * 60 * 1000;
export const MAX_SLOT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const VALID_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const VALID_DURATIONS: SessionDuration[] = [30, 60];
const VALID_BOOKING_STATUSES = new Set(['Booked', 'Completed', 'Cancelled']);
const VALID_TRANSACTION_TYPES = new Set(['Booking', 'Refund', 'Earning']);

/**
 * Single Source of Truth for Wallet Balance:
 * Balance = Starting Credits + Sum of All Ledger Transactions for that Member.
 */
export function getMemberBalance(member: Member, transactions: Transaction[]): number {
  const ledgerSum = transactions
    .filter((tx) => tx.memberId === member.id)
    .reduce((acc, tx) => acc + tx.amount, 0);
  return member.startingCredits + ledgerSum;
}

export function getMemberBalanceById(state: SkillSwapState, memberId: string): number {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return 0;
  return getMemberBalance(member, state.transactions);
}

function getExpectedRefundForCancelledBooking(booking: Booking): number {
  if (typeof booking.refundAmount === 'number' && Number.isInteger(booking.refundAmount)) {
    return booking.refundAmount;
  }
  if (booking.cancelledAt) {
    return calculateCancellationRefund(booking, new Date(booking.cancelledAt)).refundAmount;
  }
  return booking.credits;
}

/**
 * Independently verifies financial ledger integrity by cross-checking every booking,
 * cancellation refund, completion earning, transaction ownership, amount, and member balance.
 */
export function verifyLedgerIntegrity(
  state: SkillSwapState,
  memberId?: string,
): LedgerIntegrityReport {
  const issues: LedgerIntegrityIssue[] = [];
  const memberIds = new Set(state.members.map((m) => m.id));
  const bookingById = new Map(state.bookings.map((b) => [b.id, b]));
  const seenTxIds = new Set<string>();

  const relevantBookings = memberId
    ? state.bookings.filter((b) => b.learnerId === memberId || b.mentorId === memberId)
    : state.bookings;
  const relevantBookingIds = new Set(relevantBookings.map((b) => b.id));

  const relevantTransactions = memberId
    ? state.transactions.filter(
        (tx) => tx.memberId === memberId || relevantBookingIds.has(tx.bookingId),
      )
    : state.transactions;

  // Group all transactions by bookingId for exact 1-to-1 cross-checks
  const txsByBooking = new Map<string, Transaction[]>();

  for (const tx of state.transactions) {
    const isRelevant =
      !memberId || tx.memberId === memberId || relevantBookingIds.has(tx.bookingId);

    if (seenTxIds.has(tx.id)) {
      if (isRelevant) {
        issues.push({
          code: 'DUPLICATE_TX_ID',
          message: `Duplicate transaction ID detected: ${tx.id}.`,
          transactionId: tx.id,
          bookingId: tx.bookingId,
          memberId: tx.memberId,
        });
      }
    } else {
      seenTxIds.add(tx.id);
    }

    const booking = bookingById.get(tx.bookingId);
    if (!booking) {
      if (isRelevant) {
        issues.push({
          code: 'ORPHAN_TX',
          message: `Orphan transaction ${tx.id} references unknown booking ${tx.bookingId}.`,
          transactionId: tx.id,
          bookingId: tx.bookingId,
          memberId: tx.memberId,
        });
      }
      continue;
    }

    const list = txsByBooking.get(tx.bookingId) ?? [];
    list.push(tx);
    txsByBooking.set(tx.bookingId, list);

    if (!memberIds.has(tx.memberId)) {
      if (isRelevant) {
        issues.push({
          code: 'INVALID_TX_MEMBER',
          message: `Transaction ${tx.id} belongs to unknown member ${tx.memberId}.`,
          transactionId: tx.id,
          bookingId: tx.bookingId,
          memberId: tx.memberId,
        });
      }
    } else if (isRelevant) {
      const expectedOwner =
        tx.type === 'Earning' ? booking.mentorId : booking.learnerId;
      if (tx.memberId !== expectedOwner) {
        issues.push({
          code: 'INVALID_TX_MEMBER',
          message: `${tx.type} transaction ${tx.id} belongs to ${tx.memberId}, expected ${expectedOwner} for booking ${booking.id}.`,
          transactionId: tx.id,
          bookingId: booking.id,
          memberId: tx.memberId,
        });
      }
    }
  }

  for (const booking of relevantBookings) {
    const txs = txsByBooking.get(booking.id) ?? [];
    const bookingTxs = txs.filter((tx) => tx.type === 'Booking');
    const refundTxs = txs.filter((tx) => tx.type === 'Refund');
    const earningTxs = txs.filter((tx) => tx.type === 'Earning');

    // 1. Every booking must have exactly one Booking deduction matching -booking.credits
    if (bookingTxs.length === 0) {
      issues.push({
        code: 'MISSING_BOOKING_TX',
        message: `Booking ${booking.id} is missing its learner deduction transaction.`,
        bookingId: booking.id,
        memberId: booking.learnerId,
      });
    } else if (bookingTxs.length > 1) {
      issues.push({
        code: 'DUPLICATE_BOOKING_TX',
        message: `Booking ${booking.id} has ${bookingTxs.length} deduction transactions (expected 1).`,
        bookingId: booking.id,
        memberId: booking.learnerId,
      });
    } else if (bookingTxs[0].amount !== -booking.credits) {
      issues.push({
        code: 'INVALID_BOOKING_TX_AMOUNT',
        message: `Booking ${booking.id} deduction is ${bookingTxs[0].amount}, expected -${booking.credits}.`,
        bookingId: booking.id,
        transactionId: bookingTxs[0].id,
        memberId: bookingTxs[0].memberId,
      });
    }

    // 2. Refunds: strictly 1 for Cancelled bookings, 0 for Booked/Completed
    if (booking.status === 'Cancelled') {
      const fullRefund = booking.credits;
      const partialRefund = Math.floor(booking.credits * 0.5);
      const expectedRefund = booking.cancelledAt
        ? calculateCancellationRefund(booking, new Date(booking.cancelledAt)).refundAmount
        : getExpectedRefundForCancelledBooking(booking);

      if (refundTxs.length === 0) {
        issues.push({
          code: 'MISSING_REFUND_TX',
          message: `Cancelled booking ${booking.id} is missing its refund transaction.`,
          bookingId: booking.id,
          memberId: booking.learnerId,
        });
      } else if (refundTxs.length > 1) {
        issues.push({
          code: 'DUPLICATE_REFUND_TX',
          message: `Cancelled booking ${booking.id} has ${refundTxs.length} refund transactions (expected 1).`,
          bookingId: booking.id,
          memberId: booking.learnerId,
        });
      } else {
        const tx = refundTxs[0];
        const matchesRule =
          booking.cancelledAt !== undefined
            ? tx.amount === expectedRefund
            : tx.amount === fullRefund || tx.amount === partialRefund;
        const matchesRecorded =
          booking.refundAmount === undefined || tx.amount === booking.refundAmount;
        if (!matchesRule || !matchesRecorded || tx.amount < 0) {
          issues.push({
            code: 'INVALID_REFUND_TX_AMOUNT',
            message: `Refund transaction ${tx.id} for booking ${booking.id} has invalid amount ${tx.amount} (expected ${expectedRefund}).`,
            bookingId: booking.id,
            transactionId: tx.id,
            memberId: tx.memberId,
          });
        }
      }
    } else if (refundTxs.length > 0) {
      issues.push({
        code: 'UNEXPECTED_REFUND_TX',
        message: `${booking.status} booking ${booking.id} must not have a refund transaction.`,
        bookingId: booking.id,
        transactionId: refundTxs[0].id,
        memberId: refundTxs[0].memberId,
      });
    }

    // 3. Mentor Earnings: strictly 1 for Completed bookings, 0 for Booked/Cancelled
    if (booking.status === 'Completed') {
      if (earningTxs.length === 0) {
        issues.push({
          code: 'MISSING_EARNING_TX',
          message: `Completed booking ${booking.id} is missing its mentor earning transaction.`,
          bookingId: booking.id,
          memberId: booking.mentorId,
        });
      } else if (earningTxs.length > 1) {
        issues.push({
          code: 'DUPLICATE_EARNING_TX',
          message: `Completed booking ${booking.id} has ${earningTxs.length} earning transactions (expected 1).`,
          bookingId: booking.id,
          memberId: booking.mentorId,
        });
      } else if (earningTxs[0].amount !== booking.credits) {
        issues.push({
          code: 'INVALID_EARNING_TX_AMOUNT',
          message: `Earning transaction ${earningTxs[0].id} for booking ${booking.id} is +${earningTxs[0].amount}, expected +${booking.credits}.`,
          bookingId: booking.id,
          transactionId: earningTxs[0].id,
          memberId: earningTxs[0].memberId,
        });
      }
    } else if (earningTxs.length > 0) {
      issues.push({
        code: 'UNEXPECTED_EARNING_TX',
        message: `${booking.status} booking ${booking.id} must not generate mentor earnings.`,
        bookingId: booking.id,
        transactionId: earningTxs[0].id,
        memberId: earningTxs[0].memberId,
      });
    }
  }

  // 4. Independent balance reconciliation: Starting + Bookings-derived net === Starting + Ledger sum
  const membersToCheck = memberId
    ? state.members.filter((m) => m.id === memberId)
    : state.members;

  let singleExpectedBalance: number | undefined;
  let singleLedgerBalance: number | undefined;

  for (const member of membersToCheck) {
    let expectedFromBookings = member.startingCredits;
    for (const booking of state.bookings) {
      if (booking.learnerId === member.id) {
        expectedFromBookings -= booking.credits;
        if (booking.status === 'Cancelled') {
          expectedFromBookings += getExpectedRefundForCancelledBooking(booking);
        }
      }
      if (booking.mentorId === member.id && booking.status === 'Completed') {
        expectedFromBookings += booking.credits;
      }
    }

    const ledgerBalance = getMemberBalance(member, state.transactions);
    if (memberId) {
      singleExpectedBalance = expectedFromBookings;
      singleLedgerBalance = ledgerBalance;
    }

    if (expectedFromBookings !== ledgerBalance) {
      issues.push({
        code: 'BALANCE_MISMATCH',
        message: `Wallet balance mismatch for ${member.name}: ledger shows ${ledgerBalance} cr, but booking records derive ${expectedFromBookings} cr.`,
        memberId: member.id,
      });
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
    checkedBookings: relevantBookings.length,
    checkedTransactions: relevantTransactions.length,
    expectedBalance: singleExpectedBalance,
    ledgerBalance: singleLedgerBalance,
  };
}

export function getMemberLedgerSummary(
  member: Member,
  transactions: Transaction[],
  state?: SkillSwapState,
) {
  const memberTxs = transactions
    .filter((tx) => tx.memberId === member.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  let totalSpent = 0;
  let totalRefunded = 0;
  let totalEarned = 0;

  for (const tx of memberTxs) {
    if (tx.type === 'Booking') totalSpent += Math.abs(tx.amount);
    if (tx.type === 'Refund') totalRefunded += tx.amount;
    if (tx.type === 'Earning') totalEarned += tx.amount;
  }

  const ledgerNet = memberTxs.reduce((sum, tx) => sum + tx.amount, 0);
  const currentBalance = member.startingCredits + ledgerNet;
  const integrity = state ? verifyLedgerIntegrity(state, member.id) : null;

  return {
    startingCredits: member.startingCredits,
    ledgerNet,
    currentBalance,
    totalSpent,
    totalRefunded,
    totalEarned,
    transactions: memberTxs,
    isReconciled: integrity ? integrity.isValid : currentBalance === member.startingCredits + ledgerNet,
    expectedBalance: integrity?.expectedBalance ?? currentBalance,
    integrityIssues: integrity?.issues ?? [],
  };
}

export function getOfferAverageRating(offer: SkillOffer): number {
  if (offer.ratings.length === 0) return 0;
  const total = offer.ratings.reduce((sum, r) => sum + r, 0);
  return Math.round((total / offer.ratings.length) * 10) / 10;
}

/**
 * Single Source of Truth for Slot Occupancy:
 * A slot is occupied if its flag isBooked is true OR any Booked/Completed booking references it.
 * Cancelled bookings do not occupy a slot.
 */
export function isSlotOccupied(slot: TimeSlot, bookings?: Booking[]): boolean {
  if (!bookings) {
    return slot.isBooked;
  }
  const occupiedByBooking = bookings.some(
    (b) => b.slotId === slot.id && (b.status === 'Booked' || b.status === 'Completed'),
  );
  return slot.isBooked || occupiedByBooking;
}

/**
 * Single Source of Truth for Slot Bookability:
 * Unoccupied AND strictly in the future AND within the 7-day booking window.
 */
export function isSlotBookable(
  slot: TimeSlot,
  now: Date = new Date(),
  bookings?: Booking[],
): boolean {
  if (isSlotOccupied(slot, bookings)) return false;
  const startMs = new Date(slot.startTime).getTime();
  const nowMs = now.getTime();
  if (Number.isNaN(startMs)) return false;
  return startMs > nowMs && startMs <= nowMs + MAX_SLOT_WINDOW_MS;
}

/**
 * Returns slots that are unoccupied, strictly in the future, and within the 7-day booking window.
 */
export function getOpenSlots(
  offer: SkillOffer,
  now: Date = new Date(),
  bookings?: Booking[],
): TimeSlot[] {
  return offer.slots
    .filter((slot) => isSlotBookable(slot, now, bookings))
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}

export function isOfferFullyBooked(
  offer: SkillOffer,
  now: Date = new Date(),
  bookings?: Booking[],
): boolean {
  return getOpenSlots(offer, now, bookings).length === 0;
}

export function getActiveLearnerBookings(state: SkillSwapState, learnerId: string): Booking[] {
  return state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'Booked',
  );
}

/**
 * Checks whether two intervals [startA, endA) and [startB, endB) overlap.
 */
export function doIntervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTimeReadable(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function generateUniqueBookingId(state: SkillSwapState, now: Date): { id: string; nextSeq: number } {
  const existing = new Set(state.bookings.map((b) => b.id));
  const year = now.getFullYear();
  let seq = state.bookingSequence;
  let candidate = `BK-${year}-${String(seq).padStart(4, '0')}`;
  while (existing.has(candidate)) {
    seq += 1;
    candidate = `BK-${year}-${String(seq).padStart(4, '0')}`;
  }
  return { id: candidate, nextSeq: seq + 1 };
}

/**
 * Calculate expected cancellation refund based on the 2-hour rule:
 * - >= 2 hours before start: 100% refund
 * - < 2 hours before start: 50% refund rounded down to nearest whole credit
 */
export function calculateCancellationRefund(
  booking: Booking,
  now: Date = new Date(),
): { refundAmount: number; isFullRefund: boolean; hoursUntilStart: number } {
  const startMs = new Date(booking.startTime).getTime();
  const msUntilStart = startMs - now.getTime();
  const hoursUntilStart = msUntilStart / (1000 * 60 * 60);
  if (msUntilStart >= FULL_REFUND_THRESHOLD_MS) {
    return {
      refundAmount: booking.credits,
      isFullRefund: true,
      hoursUntilStart,
    };
  }
  return {
    refundAmount: Math.floor(booking.credits * 0.5),
    isFullRefund: false,
    hoursUntilStart,
  };
}

/**
 * MODULE C — SESSION BOOKING WITH ALL 6 MANDATORY VALIDATIONS
 * Pure function returning either { ok: false, errorCode, message } with zero mutation,
 * or { ok: true, data: { nextState, booking } }.
 */
export function bookSession(
  state: SkillSwapState,
  learnerId: string,
  offerId: string,
  slotId: string,
  now: Date = new Date(),
): ActionResult<{ nextState: SkillSwapState; booking: Booking }> {
  const learner = state.members.find((m) => m.id === learnerId);
  const offer = state.offers.find((o) => o.id === offerId);

  if (!learner || !offer) {
    return {
      ok: false,
      errorCode: 'NOT_FOUND',
      message: 'Selected skill offer or member could not be found.',
    };
  }

  // 1. Block self-booking
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      errorCode: 'OWN_OFFER',
      message: 'You cannot book your own skill offer. Switch to another member to book this session.',
    };
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return {
      ok: false,
      errorCode: 'NOT_FOUND',
      message: 'Please select a valid time slot before booking.',
    };
  }

  // 2. Block already-taken slot (single source of truth: slot flag + Booked/Completed bookings)
  if (isSlotOccupied(slot, state.bookings)) {
    return {
      ok: false,
      errorCode: 'SLOT_TAKEN',
      message: 'This time slot is already taken by another learner. Please choose an open slot.',
    };
  }

  // 3. Block past slot or invalid date, AND enforce 7-day booking window independently
  const slotStartMs = new Date(slot.startTime).getTime();
  const nowMs = now.getTime();
  if (Number.isNaN(slotStartMs) || slotStartMs <= nowMs) {
    return {
      ok: false,
      errorCode: 'SLOT_PAST',
      message: 'This time slot is in the past and cannot be booked.',
    };
  }
  if (slotStartMs > nowMs + MAX_SLOT_WINDOW_MS) {
    return {
      ok: false,
      errorCode: 'SLOT_OUT_OF_WINDOW',
      message: 'This time slot is outside the 7-day booking window and cannot be booked.',
    };
  }

  // 4. Block insufficient credits
  const learnerBalance = getMemberBalance(learner, state.transactions);
  if (learnerBalance < offer.creditCost) {
    return {
      ok: false,
      errorCode: 'INSUFFICIENT_CREDITS',
      message: `Insufficient credits: you have ${learnerBalance} ${learnerBalance === 1 ? 'credit' : 'credits'}, but "${offer.title}" costs ${offer.creditCost} ${offer.creditCost === 1 ? 'credit' : 'credits'}.`,
    };
  }

  // 5. Block exceeding 3 active bookings
  const activeBookings = getActiveLearnerBookings(state, learnerId);
  if (activeBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      errorCode: 'MAX_ACTIVE_BOOKINGS',
      message: `Booking limit reached: learners can hold a maximum of ${MAX_ACTIVE_BOOKINGS} active bookings at a time. Cancel or complete an existing session first.`,
    };
  }

  // 6. Block overlapping session times using actual [startTime, endTime] with offer duration
  const slotEndMs = slotStartMs + offer.duration * 60_000;
  const overlapping = activeBookings.find((b) => {
    const bStart = new Date(b.startTime).getTime();
    const bEnd = new Date(b.endTime).getTime();
    return doIntervalsOverlap(slotStartMs, slotEndMs, bStart, bEnd);
  });

  if (overlapping) {
    const existingOffer = state.offers.find((o) => o.id === overlapping.offerId);
    return {
      ok: false,
      errorCode: 'TIME_OVERLAP',
      message: `Time conflict: this slot (${formatTimeShort(slot.startTime)}–${formatTimeShort(new Date(slotEndMs).toISOString())}) overlaps with your active booking ${overlapping.id} ("${existingOffer?.title ?? 'Session'}").`,
    };
  }

  // All checks passed! Commit booking + immediate learner credit deduction + lock slot.
  // Mentor is NOT credited here (credits move to mentor strictly on completion).
  const { id: bookingId, nextSeq } = generateUniqueBookingId(state, now);
  const mentor = state.members.find((m) => m.id === offer.mentorId);

  const newBooking: Booking = {
    id: bookingId,
    offerId: offer.id,
    learnerId: learner.id,
    mentorId: offer.mentorId,
    slotId: slot.id,
    startTime: slot.startTime,
    endTime: new Date(slotEndMs).toISOString(),
    duration: offer.duration,
    credits: offer.creditCost,
    status: 'Booked',
    rating: null,
    createdAt: now.toISOString(),
  };

  const newTransaction: Transaction = {
    id: `TX-${bookingId}-BOOK`,
    memberId: learner.id,
    type: 'Booking',
    amount: -offer.creditCost,
    bookingId,
    skillTitle: offer.title,
    note: `Booked ${offer.duration}-min session with ${mentor?.name ?? 'Mentor'}`,
    date: now.toISOString(),
  };

  const nextOffers = state.offers.map((o) =>
    o.id !== offer.id
      ? o
      : {
          ...o,
          slots: o.slots.map((s) =>
            s.id === slot.id ? { ...s, isBooked: true, bookingId } : s,
          ),
        },
  );

  const nextState: SkillSwapState = {
    ...state,
    offers: nextOffers,
    bookings: [newBooking, ...state.bookings],
    transactions: [newTransaction, ...state.transactions],
    bookingSequence: nextSeq,
  };

  return {
    ok: true,
    message: `Booking confirmed! ID ${bookingId} — ${offer.creditCost} ${offer.creditCost === 1 ? 'credit' : 'credits'} deducted.`,
    data: { nextState, booking: newBooking },
  };
}

/**
 * MODULE D — SESSION CANCELLATION WITH 2-HOUR REFUND RULE & SLOT RELEASE
 */
export function cancelBooking(
  state: SkillSwapState,
  learnerId: string,
  bookingId: string,
  now: Date = new Date(),
): ActionResult<{ nextState: SkillSwapState; refundAmount: number; isFullRefund: boolean }> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.learnerId !== learnerId) {
    return {
      ok: false,
      errorCode: 'NOT_FOUND',
      message: 'Booking not found for the current learner.',
    };
  }

  if (booking.status === 'Completed') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'Completed sessions cannot be cancelled.',
    };
  }

  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'This session has already been cancelled.',
    };
  }

  const startMs = new Date(booking.startTime).getTime();
  if (Number.isNaN(startMs) || now.getTime() >= startMs) {
    return {
      ok: false,
      errorCode: 'SESSION_ALREADY_STARTED',
      message:
        'This session has already started and can no longer be cancelled. Only upcoming Booked sessions before their start time can be cancelled.',
    };
  }

  const { refundAmount, isFullRefund } = calculateCancellationRefund(booking, now);
  const offer = state.offers.find((o) => o.id === booking.offerId);

  const nextBookings: Booking[] = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Cancelled',
          refundAmount,
          cancelledAt: now.toISOString(),
        }
      : b,
  );

  // Release the slot so another learner can book it again
  const nextOffers = state.offers.map((o) =>
    o.id !== booking.offerId
      ? o
      : {
          ...o,
          slots: o.slots.map((s) =>
            s.id === booking.slotId
              ? { ...s, isBooked: false, bookingId: null }
              : s,
          ),
        },
  );

  const refundTx: Transaction = {
    id: `TX-${booking.id}-REFUND`,
    memberId: booking.learnerId,
    type: 'Refund',
    amount: refundAmount,
    bookingId: booking.id,
    skillTitle: offer?.title ?? 'Skill Session',
    note: isFullRefund
      ? `Full 100% refund (cancelled 2+ hours before start)`
      : `Late cancellation 50% refund rounded down (< 2 hours before start)`,
    date: now.toISOString(),
  };

  const nextTransactions = state.transactions.some((tx) => tx.id === refundTx.id)
    ? state.transactions
    : [refundTx, ...state.transactions];

  const nextState: SkillSwapState = {
    ...state,
    offers: nextOffers,
    bookings: nextBookings,
    transactions: nextTransactions,
  };

  return {
    ok: true,
    message: isFullRefund
      ? `Session ${booking.id} cancelled. Full refund of ${refundAmount} ${refundAmount === 1 ? 'credit' : 'credits'} returned and slot reopened.`
      : `Session ${booking.id} cancelled (< 2h notice). 50% refund rounded down: ${refundAmount} ${refundAmount === 1 ? 'credit' : 'credits'} returned and slot reopened.`,
    data: { nextState, refundAmount, isFullRefund },
  };
}

/**
 * MODULE E — MENTOR COMPLETION & EARNING PAYOUT
 */
export function completeBooking(
  state: SkillSwapState,
  mentorId: string,
  bookingId: string,
  now: Date = new Date(),
): ActionResult<{ nextState: SkillSwapState; earnedCredits: number }> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.mentorId !== mentorId) {
    return {
      ok: false,
      errorCode: 'NOT_FOUND',
      message: 'Booking not found on your mentor desk.',
    };
  }

  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'Cancelled sessions cannot be marked as completed.',
    };
  }

  if (booking.status === 'Completed') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'This session has already been marked as completed.',
    };
  }

  const startMs = new Date(booking.startTime).getTime();
  if (now.getTime() < startMs) {
    return {
      ok: false,
      errorCode: 'BEFORE_START_TIME',
      message: `Cannot complete before start time. This session starts on ${formatDateTimeReadable(booking.startTime)}.`,
    };
  }

  const offer = state.offers.find((o) => o.id === booking.offerId);
  const learner = state.members.find((m) => m.id === booking.learnerId);

  const nextBookings: Booking[] = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Completed',
          completedAt: now.toISOString(),
        }
      : b,
  );

  const earningTx: Transaction = {
    id: `TX-${booking.id}-EARN`,
    memberId: booking.mentorId,
    type: 'Earning',
    amount: booking.credits,
    bookingId: booking.id,
    skillTitle: offer?.title ?? 'Skill Session',
    note: `Earned after completing session with ${learner?.name ?? 'Learner'}`,
    date: now.toISOString(),
  };

  const nextTransactions = state.transactions.some((tx) => tx.id === earningTx.id)
    ? state.transactions
    : [earningTx, ...state.transactions];

  const nextState: SkillSwapState = {
    ...state,
    bookings: nextBookings,
    transactions: nextTransactions,
  };

  return {
    ok: true,
    message: `Session ${booking.id} marked Completed! +${booking.credits} ${booking.credits === 1 ? 'credit' : 'credits'} added to your wallet.`,
    data: { nextState, earnedCredits: booking.credits },
  };
}

/**
 * MODULE D — RATE A COMPLETED SESSION (ONCE ONLY, 1..5)
 */
export function rateBooking(
  state: SkillSwapState,
  learnerId: string,
  bookingId: string,
  rating: number,
  comment = '',
): ActionResult<{ nextState: SkillSwapState; newAverage: number }> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.learnerId !== learnerId) {
    return {
      ok: false,
      errorCode: 'NOT_FOUND',
      message: 'Session not found for the current learner.',
    };
  }

  if (booking.status !== 'Completed') {
    return {
      ok: false,
      errorCode: 'INVALID_STATUS',
      message: 'Only completed sessions can be rated.',
    };
  }

  if (booking.rating !== null) {
    return {
      ok: false,
      errorCode: 'ALREADY_RATED',
      message: 'You have already submitted a rating for this session. Duplicate ratings are blocked.',
    };
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return {
      ok: false,
      errorCode: 'INVALID_RATING',
      message: 'Rating must be a whole number between 1 and 5.',
    };
  }

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? { ...b, rating, reviewComment: comment.trim() }
      : b,
  );

  let updatedAvg = rating;
  const nextOffers = state.offers.map((o) => {
    if (o.id !== booking.offerId) return o;
    const nextRatings = [...o.ratings, rating];
    updatedAvg = Math.round((nextRatings.reduce((s, r) => s + r, 0) / nextRatings.length) * 10) / 10;
    return { ...o, ratings: nextRatings };
  });

  const nextState: SkillSwapState = {
    ...state,
    bookings: nextBookings,
    offers: nextOffers,
  };

  return {
    ok: true,
    message: `Rating of ${rating}/5 saved! Offer average rating is now ${updatedAvg.toFixed(1)}.`,
    data: { nextState, newAverage: updatedAvg },
  };
}

/**
 * MODULE E — CREATE A NEW MENTOR SKILL OFFER WITH STRICT VALIDATION
 */
export function createOffer(
  state: SkillSwapState,
  mentorId: string,
  input: CreateOfferInput,
  now: Date = new Date(),
): ActionResult<{ nextState: SkillSwapState; offer: SkillOffer }> {
  const title = input.title.trim();
  const description =
    input.description.trim() ||
    'Hands-on peer mentoring session tailored to your goals and current skill level.';
  const category = input.category.trim();

  if (!title) {
    return {
      ok: false,
      errorCode: 'INVALID_OFFER_INPUT',
      message: 'Skill title cannot be empty.',
    };
  }

  if (!category || !SKILL_CATEGORIES.includes(category as SkillCategory)) {
    return {
      ok: false,
      errorCode: 'INVALID_OFFER_INPUT',
      message: 'Please choose a valid skill category.',
    };
  }

  if (!VALID_LEVELS.includes(input.level as SkillLevel)) {
    return {
      ok: false,
      errorCode: 'INVALID_OFFER_INPUT',
      message: 'Level must be Beginner, Intermediate, or Advanced.',
    };
  }

  if (!VALID_DURATIONS.includes(input.duration as SessionDuration)) {
    return {
      ok: false,
      errorCode: 'INVALID_OFFER_INPUT',
      message: 'Duration must be either 30 or 60 minutes.',
    };
  }

  if (!Number.isInteger(input.creditCost) || input.creditCost < 1 || input.creditCost > 5) {
    return {
      ok: false,
      errorCode: 'INVALID_OFFER_INPUT',
      message: 'Credit cost must be a whole number between 1 and 5.',
    };
  }

  if (!input.slotStartTimes || input.slotStartTimes.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_OFFER_INPUT',
      message: 'Please add at least one future time slot for your skill offer.',
    };
  }

  const nowMs = now.getTime();
  const seenTimes = new Set<number>();
  const validatedSlots: TimeSlot[] = [];

  const existingOfferIds = new Set(state.offers.map((o) => o.id));
  let offerNum = 101 + state.offers.length;
  let offerId = `OFR-${offerNum}`;
  while (existingOfferIds.has(offerId)) {
    offerNum += 1;
    offerId = `OFR-${offerNum}`;
  }

  for (let i = 0; i < input.slotStartTimes.length; i++) {
    const raw = input.slotStartTimes[i];
    const parsed = new Date(raw);
    const ms = parsed.getTime();
    if (Number.isNaN(ms)) {
      return {
        ok: false,
        errorCode: 'INVALID_OFFER_INPUT',
        message: `Time slot #${i + 1} is not a valid date and time.`,
      };
    }
    if (ms <= nowMs) {
      return {
        ok: false,
        errorCode: 'SLOT_PAST',
        message: `Time slot #${i + 1} (${formatDateTimeReadable(parsed.toISOString())}) is in the past. Only future slots are allowed.`,
      };
    }
    if (ms > nowMs + MAX_SLOT_WINDOW_MS) {
      return {
        ok: false,
        errorCode: 'SLOT_OUT_OF_WINDOW',
        message: 'Time slots must be scheduled within the next 7 days.',
      };
    }
    if (seenTimes.has(ms)) {
      return {
        ok: false,
        errorCode: 'INVALID_OFFER_INPUT',
        message: 'Duplicate time slots are not allowed within the same offer.',
      };
    }
    seenTimes.add(ms);
    validatedSlots.push({
      id: `SLT-${offerNum}-${i + 1}`,
      startTime: parsed.toISOString(),
      isBooked: false,
      bookingId: null,
    });
  }

  validatedSlots.sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
  );

  const newOffer: SkillOffer = {
    id: offerId,
    mentorId,
    title,
    description,
    category: category as SkillCategory,
    level: input.level as SkillLevel,
    duration: input.duration as SessionDuration,
    creditCost: input.creditCost,
    slots: validatedSlots,
    ratings: [],
    createdAt: now.toISOString(),
  };

  const nextState: SkillSwapState = {
    ...state,
    offers: [newOffer, ...state.offers],
  };

  return {
    ok: true,
    message: `Published "${title}" (${offerId}) with ${validatedSlots.length} open ${validatedSlots.length === 1 ? 'slot' : 'slots'}.`,
    data: { nextState, offer: newOffer },
  };
}

/**
 * MODULE A — MARKETPLACE SEARCH + DUAL FILTERS + SORTING WORKING TOGETHER
 */
export function filterAndSortOffers(
  offers: SkillOffer[],
  members: Member[],
  filter: MarketplaceFilter,
  now: Date = new Date(),
  bookings?: Booking[],
): SkillOffer[] {
  const memberById = new Map(members.map((m) => [m.id, m]));
  const query = filter.search.trim().toLowerCase();

  const filtered = offers.filter((offer) => {
    if (filter.category !== 'All' && offer.category !== filter.category) {
      return false;
    }
    if (filter.level !== 'All' && offer.level !== filter.level) {
      return false;
    }
    if (query) {
      const mentorName = memberById.get(offer.mentorId)?.name.toLowerCase() ?? '';
      const titleMatch = offer.title.toLowerCase().includes(query);
      const mentorMatch = mentorName.includes(query);
      if (!titleMatch && !mentorMatch) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filter.sort) {
      case 'cost-asc':
        return a.creditCost - b.creditCost || getOfferAverageRating(b) - getOfferAverageRating(a);
      case 'cost-desc':
        return b.creditCost - a.creditCost || getOfferAverageRating(b) - getOfferAverageRating(a);
      case 'slots-desc':
        return (
          getOpenSlots(b, now, bookings).length - getOpenSlots(a, now, bookings).length ||
          getOfferAverageRating(b) - getOfferAverageRating(a)
        );
      case 'rating-desc':
      default:
        return getOfferAverageRating(b) - getOfferAverageRating(a) || a.creditCost - b.creditCost;
    }
  });
}

/**
 * OPTIONAL ENHANCEMENT — Personalized Recommendations based on categories a member booked before
 */
export function getRecommendedOffers(
  state: SkillSwapState,
  memberId: string,
  now: Date = new Date(),
): { offers: SkillOffer[]; basedOnCategories: SkillCategory[] } {
  const bookedOfferIds = new Set(
    state.bookings.filter((b) => b.learnerId === memberId).map((b) => b.offerId),
  );
  const categories = new Set<SkillCategory>();
  for (const offer of state.offers) {
    if (bookedOfferIds.has(offer.id)) {
      categories.add(offer.category);
    }
  }

  const eligible = state.offers.filter(
    (o) =>
      o.mentorId !== memberId &&
      !bookedOfferIds.has(o.id) &&
      getOpenSlots(o, now, state.bookings).length > 0,
  );

  if (categories.size === 0) {
    // Fallback to top-rated open offers from other mentors
    return {
      offers: [...eligible]
        .sort((a, b) => getOfferAverageRating(b) - getOfferAverageRating(a))
        .slice(0, 3),
      basedOnCategories: [],
    };
  }

  const matched = eligible
    .filter((o) => categories.has(o.category))
    .sort((a, b) => getOfferAverageRating(b) - getOfferAverageRating(a));

  return {
    offers: matched.slice(0, 3),
    basedOnCategories: Array.from(categories),
  };
}

/**
 * OPTIONAL ENHANCEMENT — Mentor Leaderboard by Completed Sessions & Earned Credits
 */
export function getMentorLeaderboard(state: SkillSwapState) {
  return state.members
    .map((member) => {
      const completed = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'Completed',
      );
      const mentorOffers = state.offers.filter((o) => o.mentorId === member.id);
      const allRatings = mentorOffers.flatMap((o) => o.ratings);
      const avgRating =
        allRatings.length > 0
          ? Math.round((allRatings.reduce((s, r) => s + r, 0) / allRatings.length) * 10) / 10
          : 0;
      const creditsEarned = state.transactions
        .filter((tx) => tx.memberId === member.id && tx.type === 'Earning')
        .reduce((s, tx) => s + tx.amount, 0);

      return {
        member,
        completedCount: completed.length,
        offerCount: mentorOffers.length,
        creditsEarned,
        avgRating,
      };
    })
    .sort(
      (a, b) =>
        b.completedCount - a.completedCount ||
        b.creditsEarned - a.creditsEarned ||
        b.avgRating - a.avgRating,
    );
}

/**
 * OPTIONAL ENHANCEMENT — Export member's ledger as RFC-4180 CSV
 */
export function buildLedgerCsv(member: Member, transactions: Transaction[]): string {
  const summary = getMemberLedgerSummary(member, transactions);
  const escape = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows: (string | number)[][] = [
    ['Transaction ID', 'Date', 'Type', 'Amount (Credits)', 'Booking ID', 'Skill', 'Note'],
    ...summary.transactions.map((tx) => [
      tx.id,
      new Date(tx.date).toISOString(),
      tx.type,
      tx.amount > 0 ? `+${tx.amount}` : `${tx.amount}`,
      tx.bookingId,
      tx.skillTitle,
      tx.note,
    ]),
    [],
    ['Starting Credits', summary.startingCredits],
    ['Ledger Net Change', summary.ledgerNet],
    ['Reconciled Current Balance', summary.currentBalance],
  ];

  return rows.map((row) => row.map(escape).join(',')).join('\n');
}

/**
 * Validates persisted SkillSwapState structural schema, slot-to-booking consistency,
 * and full financial ledger integrity before hydrating from localStorage.
 * Returns null if any structural or business-rule corruption is detected.
 */
export function validatePersistedState(raw: unknown): SkillSwapState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<SkillSwapState>;

  if (
    candidate.version !== STORAGE_VERSION ||
    !Array.isArray(candidate.members) ||
    !Array.isArray(candidate.offers) ||
    !Array.isArray(candidate.bookings) ||
    !Array.isArray(candidate.transactions) ||
    typeof candidate.currentMemberId !== 'string' ||
    !Number.isInteger(candidate.bookingSequence) ||
    (candidate.bookingSequence ?? 0) < 1 ||
    candidate.members.length === 0
  ) {
    return null;
  }

  // 1. Validate members
  const memberIds = new Set<string>();
  for (const m of candidate.members) {
    if (
      !m ||
      typeof m !== 'object' ||
      typeof m.id !== 'string' ||
      !m.id.trim() ||
      memberIds.has(m.id) ||
      typeof m.name !== 'string' ||
      !m.name.trim() ||
      !Number.isInteger(m.startingCredits) ||
      m.startingCredits !== 10
    ) {
      return null;
    }
    memberIds.add(m.id);
  }
  if (!memberIds.has(candidate.currentMemberId)) return null;

  // 2. Validate offers and slots
  const offerById = new Map<string, SkillOffer>();
  const slotOwnerById = new Map<string, { offerId: string; slot: TimeSlot }>();

  for (const o of candidate.offers) {
    if (
      !o ||
      typeof o !== 'object' ||
      typeof o.id !== 'string' ||
      !o.id.trim() ||
      offerById.has(o.id) ||
      typeof o.mentorId !== 'string' ||
      !memberIds.has(o.mentorId) ||
      typeof o.title !== 'string' ||
      !o.title.trim() ||
      !SKILL_CATEGORIES.includes(o.category) ||
      !VALID_LEVELS.includes(o.level) ||
      !VALID_DURATIONS.includes(o.duration) ||
      !Number.isInteger(o.creditCost) ||
      o.creditCost < 1 ||
      o.creditCost > 5 ||
      !Array.isArray(o.ratings) ||
      !Array.isArray(o.slots)
    ) {
      return null;
    }
    for (const r of o.ratings) {
      if (!Number.isInteger(r) || r < 1 || r > 5) return null;
    }
    for (const s of o.slots) {
      if (
        !s ||
        typeof s !== 'object' ||
        typeof s.id !== 'string' ||
        !s.id.trim() ||
        slotOwnerById.has(s.id) ||
        typeof s.startTime !== 'string' ||
        Number.isNaN(new Date(s.startTime).getTime()) ||
        typeof s.isBooked !== 'boolean'
      ) {
        return null;
      }
      slotOwnerById.set(s.id, { offerId: o.id, slot: s });
    }
    offerById.set(o.id, o);
  }

  // 3. Validate bookings and slot-to-booking consistency
  const bookingIds = new Set<string>();
  const occupyingBookingBySlotId = new Map<string, Booking>();

  for (const b of candidate.bookings) {
    if (
      !b ||
      typeof b !== 'object' ||
      typeof b.id !== 'string' ||
      !b.id.trim() ||
      bookingIds.has(b.id) ||
      typeof b.offerId !== 'string' ||
      !offerById.has(b.offerId) ||
      typeof b.learnerId !== 'string' ||
      !memberIds.has(b.learnerId) ||
      typeof b.mentorId !== 'string' ||
      !memberIds.has(b.mentorId) ||
      b.learnerId === b.mentorId ||
      typeof b.slotId !== 'string' ||
      typeof b.startTime !== 'string' ||
      typeof b.endTime !== 'string' ||
      !VALID_DURATIONS.includes(b.duration) ||
      !Number.isInteger(b.credits) ||
      b.credits < 1 ||
      b.credits > 5 ||
      !VALID_BOOKING_STATUSES.has(b.status)
    ) {
      return null;
    }

    const startMs = new Date(b.startTime).getTime();
    const endMs = new Date(b.endTime).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return null;
    }

    const offer = offerById.get(b.offerId)!;
    if (offer.mentorId !== b.mentorId) return null;

    const slotEntry = slotOwnerById.get(b.slotId);
    if (!slotEntry || slotEntry.offerId !== b.offerId) return null;

    if (b.rating !== null) {
      if (b.status !== 'Completed' || !Number.isInteger(b.rating) || b.rating < 1 || b.rating > 5) {
        return null;
      }
    }

    if (b.status === 'Booked' || b.status === 'Completed') {
      // Only one active/completed booking may occupy a given slot
      if (occupyingBookingBySlotId.has(b.slotId)) return null;
      if (!slotEntry.slot.isBooked || slotEntry.slot.bookingId !== b.id) return null;
      occupyingBookingBySlotId.set(b.slotId, b);
    }

    bookingIds.add(b.id);
  }

  // Ensure no offer slot is marked isBooked without a matching Booked/Completed booking
  for (const [slotId, { slot }] of slotOwnerById.entries()) {
    const occupying = occupyingBookingBySlotId.get(slotId);
    if (slot.isBooked && !occupying) {
      return null;
    }
    if (!slot.isBooked && occupying) {
      return null;
    }
  }

  // 4. Validate transaction schemas
  for (const tx of candidate.transactions) {
    if (
      !tx ||
      typeof tx !== 'object' ||
      typeof tx.id !== 'string' ||
      !tx.id.trim() ||
      typeof tx.memberId !== 'string' ||
      !memberIds.has(tx.memberId) ||
      !VALID_TRANSACTION_TYPES.has(tx.type) ||
      !Number.isInteger(tx.amount) ||
      typeof tx.bookingId !== 'string' ||
      !tx.bookingId.trim() ||
      typeof tx.date !== 'string' ||
      Number.isNaN(new Date(tx.date).getTime())
    ) {
      return null;
    }
  }

  const verifiedState = candidate as SkillSwapState;

  // 5. Full financial ledger integrity audit across all members, bookings, and transactions
  const integrity = verifyLedgerIntegrity(verifiedState);
  if (!integrity.isValid) {
    return null;
  }

  return verifiedState;
}
