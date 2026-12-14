import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  ActionResult,
  AppModule,
  Booking,
  CreateOfferInput,
  Member,
  SkillOffer,
  SkillSwapState,
  ToastMessage,
} from '../types/skillswap';
import { createInitialSeedState, STORAGE_KEY } from '../lib/seedData';
import {
  bookSession as engineBookSession,
  cancelBooking as engineCancelBooking,
  completeBooking as engineCompleteBooking,
  createOffer as engineCreateOffer,
  getMemberBalance,
  rateBooking as engineRateBooking,
  validatePersistedState,
} from '../lib/skillswapEngine';

interface SkillSwapContextValue {
  state: SkillSwapState;
  now: Date;
  currentMember: Member;
  currentBalance: number;
  activeModule: AppModule;
  setActiveModule: (mod: AppModule) => void;
  selectedBookingOfferId: string | null;
  openOfferForBooking: (offerId: string) => void;
  switchMember: (memberId: string) => void;
  bookSession: (offerId: string, slotId: string) => ActionResult<{ booking: Booking }>;
  cancelBooking: (bookingId: string) => ActionResult<{ refundAmount: number; isFullRefund: boolean }>;
  completeBooking: (bookingId: string) => ActionResult<{ earnedCredits: number }>;
  rateBooking: (bookingId: string, rating: number, comment?: string) => ActionResult<{ newAverage: number }>;
  createOffer: (input: CreateOfferInput) => ActionResult<{ offer: SkillOffer }>;
  resetDemo: () => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (kind: ToastMessage['kind'], title: string, detail?: string) => void;
}

export function useNow(intervalMs = 15000): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return now;
}

const SkillSwapContext = createContext<SkillSwapContextValue | null>(null);

function persistStateSafely(nextState: SkillSwapState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Ignore storage quota or restricted-storage errors gracefully
  }
}

export function loadPersistedState(): SkillSwapState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialSeedState();
      persistStateSafely(seed);
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    const validated = validatePersistedState(parsed);
    if (!validated) {
      const seed = createInitialSeedState();
      persistStateSafely(seed);
      return seed;
    }
    return validated;
  } catch {
    const seed = createInitialSeedState();
    persistStateSafely(seed);
    return seed;
  }
}

export const SkillSwapProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SkillSwapState>(() => loadPersistedState());
  const stateRef = useRef<SkillSwapState>(state);
  stateRef.current = state;

  const now = useNow(15000);
  const [activeModule, setActiveModule] = useState<AppModule>('overview');
  const [selectedBookingOfferId, setSelectedBookingOfferId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Commit state atomically: synchronously update stateRef + localStorage before queuing React state update
  // so rapid consecutive operations never operate on a stale snapshot or overwrite prior operations.
  const commitNextState = useCallback((nextState: SkillSwapState) => {
    stateRef.current = nextState;
    persistStateSafely(nextState);
    setState(() => nextState);
  }, []);

  // Keep localStorage synced if state ever changes via initialization
  useEffect(() => {
    persistStateSafely(state);
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((kind: ToastMessage['kind'], title: string, detail?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, title, detail }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const currentMember = useMemo(() => {
    return (
      state.members.find((m) => m.id === state.currentMemberId) ?? state.members[0]
    );
  }, [state.members, state.currentMemberId]);

  const currentBalance = useMemo(() => {
    return getMemberBalance(currentMember, state.transactions);
  }, [currentMember, state.transactions]);

  const switchMember = useCallback(
    (memberId: string) => {
      const latest = stateRef.current;
      const target = latest.members.find((m) => m.id === memberId);
      if (!target) return;
      const nextState: SkillSwapState = { ...latest, currentMemberId: memberId };
      commitNextState(nextState);
      const nextBalance = getMemberBalance(target, nextState.transactions);
      pushToast(
        'info',
        `Switched to ${target.name}`,
        `Active balance: ${nextBalance} ${nextBalance === 1 ? 'credit' : 'credits'}`,
      );
    },
    [commitNextState, pushToast],
  );

  const openOfferForBooking = useCallback((offerId: string) => {
    setSelectedBookingOfferId(offerId);
    setActiveModule('booking');
  }, []);

  const bookSession = useCallback(
    (offerId: string, slotId: string): ActionResult<{ booking: Booking }> => {
      const latest = stateRef.current;
      const activeMemberId =
        latest.members.find((m) => m.id === latest.currentMemberId)?.id ??
        latest.members[0].id;
      const result = engineBookSession(latest, activeMemberId, offerId, slotId, new Date());
      if (!result.ok || !result.data) {
        pushToast('error', 'Booking Blocked', result.message);
        return { ok: false, message: result.message, errorCode: result.errorCode };
      }
      commitNextState(result.data.nextState);
      pushToast('success', 'Session Booked', result.message);
      return {
        ok: true,
        message: result.message,
        data: { booking: result.data.booking },
      };
    },
    [commitNextState, pushToast],
  );

  const cancelBooking = useCallback(
    (bookingId: string): ActionResult<{ refundAmount: number; isFullRefund: boolean }> => {
      const latest = stateRef.current;
      const activeMemberId =
        latest.members.find((m) => m.id === latest.currentMemberId)?.id ??
        latest.members[0].id;
      const result = engineCancelBooking(latest, activeMemberId, bookingId, new Date());
      if (!result.ok || !result.data) {
        pushToast('error', 'Cancellation Rejected', result.message);
        return { ok: false, message: result.message, errorCode: result.errorCode };
      }
      commitNextState(result.data.nextState);
      pushToast('success', 'Session Cancelled', result.message);
      return {
        ok: true,
        message: result.message,
        data: {
          refundAmount: result.data.refundAmount,
          isFullRefund: result.data.isFullRefund,
        },
      };
    },
    [commitNextState, pushToast],
  );

  const completeBooking = useCallback(
    (bookingId: string): ActionResult<{ earnedCredits: number }> => {
      const latest = stateRef.current;
      const activeMemberId =
        latest.members.find((m) => m.id === latest.currentMemberId)?.id ??
        latest.members[0].id;
      const result = engineCompleteBooking(latest, activeMemberId, bookingId, new Date());
      if (!result.ok || !result.data) {
        pushToast('error', 'Cannot Complete Session', result.message);
        return { ok: false, message: result.message, errorCode: result.errorCode };
      }
      commitNextState(result.data.nextState);
      pushToast('success', 'Session Completed', result.message);
      return {
        ok: true,
        message: result.message,
        data: { earnedCredits: result.data.earnedCredits },
      };
    },
    [commitNextState, pushToast],
  );

  const rateBooking = useCallback(
    (
      bookingId: string,
      rating: number,
      comment?: string,
    ): ActionResult<{ newAverage: number }> => {
      const latest = stateRef.current;
      const activeMemberId =
        latest.members.find((m) => m.id === latest.currentMemberId)?.id ??
        latest.members[0].id;
      const result = engineRateBooking(latest, activeMemberId, bookingId, rating, comment);
      if (!result.ok || !result.data) {
        pushToast('error', 'Rating Rejected', result.message);
        return { ok: false, message: result.message, errorCode: result.errorCode };
      }
      commitNextState(result.data.nextState);
      pushToast('success', 'Rating Submitted', result.message);
      return {
        ok: true,
        message: result.message,
        data: { newAverage: result.data.newAverage },
      };
    },
    [commitNextState, pushToast],
  );

  const createOffer = useCallback(
    (input: CreateOfferInput): ActionResult<{ offer: SkillOffer }> => {
      const latest = stateRef.current;
      const activeMemberId =
        latest.members.find((m) => m.id === latest.currentMemberId)?.id ??
        latest.members[0].id;
      const result = engineCreateOffer(latest, activeMemberId, input, new Date());
      if (!result.ok || !result.data) {
        pushToast('error', 'Offer Validation Failed', result.message);
        return { ok: false, message: result.message, errorCode: result.errorCode };
      }
      commitNextState(result.data.nextState);
      pushToast('success', 'Offer Published', result.message);
      return {
        ok: true,
        message: result.message,
        data: { offer: result.data.offer },
      };
    },
    [commitNextState, pushToast],
  );

  const resetDemo = useCallback(() => {
    const fresh = createInitialSeedState(new Date());
    commitNextState(fresh);
    setSelectedBookingOfferId(null);
    pushToast(
      'info',
      'Demo Dataset Restored',
      'All 5 members, 14 offers, slots, and ledger balances have been reset to starting values.',
    );
  }, [commitNextState, pushToast]);

  const value: SkillSwapContextValue = {
    state,
    now,
    currentMember,
    currentBalance,
    activeModule,
    setActiveModule,
    selectedBookingOfferId,
    openOfferForBooking,
    switchMember,
    bookSession,
    cancelBooking,
    completeBooking,
    rateBooking,
    createOffer,
    resetDemo,
    toasts,
    dismissToast,
    pushToast,
  };

  return <SkillSwapContext.Provider value={value}>{children}</SkillSwapContext.Provider>;
};

export function useSkillSwap(): SkillSwapContextValue {
  const ctx = useContext(SkillSwapContext);
  if (!ctx) {
    throw new Error('useSkillSwap must be used within SkillSwapProvider');
  }
  return ctx;
}
