export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type SessionDuration = 30 | 60;

export type SkillCategory =
  | 'Programming'
  | 'Design'
  | 'Data & Math'
  | 'Music'
  | 'Languages'
  | 'Career & Writing';

export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';

export type TransactionType = 'Booking' | 'Refund' | 'Earning';

export type AppModule =
  | 'overview'
  | 'marketplace'
  | 'booking'
  | 'wallet'
  | 'sessions'
  | 'mentor';

export interface Member {
  id: string;
  name: string;
  role: string;
  major: string;
  initials: string;
  accentColor: string;
  startingCredits: number;
}

export interface TimeSlot {
  id: string;
  startTime: string; // ISO string
  isBooked: boolean;
  bookingId: string | null;
}

export interface SkillOffer {
  id: string;
  mentorId: string;
  title: string;
  description: string;
  category: SkillCategory;
  level: SkillLevel;
  duration: SessionDuration;
  creditCost: number; // integer 1..5
  slots: TimeSlot[];
  ratings: number[]; // list of ratings 1..5
  createdAt: string;
}

export interface Booking {
  id: string;
  offerId: string;
  learnerId: string;
  mentorId: string;
  slotId: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
  duration: SessionDuration;
  credits: number;
  status: BookingStatus;
  rating: number | null;
  reviewComment?: string;
  refundAmount?: number;
  createdAt: string;
  cancelledAt?: string;
  completedAt?: string;
}

export interface Transaction {
  id: string;
  memberId: string;
  type: TransactionType;
  amount: number; // negative for Booking, positive for Refund/Earning
  bookingId: string;
  skillTitle: string;
  note: string;
  date: string; // ISO string
}

export interface SkillSwapState {
  version: number;
  members: Member[];
  offers: SkillOffer[];
  bookings: Booking[];
  transactions: Transaction[];
  currentMemberId: string;
  bookingSequence: number;
}

export type SortOption = 'rating-desc' | 'cost-asc' | 'cost-desc' | 'slots-desc';

export interface MarketplaceFilter {
  search: string;
  category: SkillCategory | 'All';
  level: SkillLevel | 'All';
  sort: SortOption;
}

export type ValidationErrorCode =
  | 'OWN_OFFER'
  | 'SLOT_TAKEN'
  | 'SLOT_PAST'
  | 'SLOT_OUT_OF_WINDOW'
  | 'INSUFFICIENT_CREDITS'
  | 'MAX_ACTIVE_BOOKINGS'
  | 'TIME_OVERLAP'
  | 'NOT_FOUND'
  | 'INVALID_STATUS'
  | 'SESSION_ALREADY_STARTED'
  | 'BEFORE_START_TIME'
  | 'ALREADY_RATED'
  | 'INVALID_RATING'
  | 'INVALID_OFFER_INPUT';

export type LedgerIntegrityIssueCode =
  | 'DUPLICATE_TX_ID'
  | 'ORPHAN_TX'
  | 'INVALID_TX_MEMBER'
  | 'MISSING_BOOKING_TX'
  | 'DUPLICATE_BOOKING_TX'
  | 'INVALID_BOOKING_TX_AMOUNT'
  | 'MISSING_REFUND_TX'
  | 'DUPLICATE_REFUND_TX'
  | 'UNEXPECTED_REFUND_TX'
  | 'INVALID_REFUND_TX_AMOUNT'
  | 'MISSING_EARNING_TX'
  | 'DUPLICATE_EARNING_TX'
  | 'UNEXPECTED_EARNING_TX'
  | 'INVALID_EARNING_TX_AMOUNT'
  | 'BALANCE_MISMATCH';

export interface LedgerIntegrityIssue {
  code: LedgerIntegrityIssueCode;
  message: string;
  bookingId?: string;
  transactionId?: string;
  memberId?: string;
}

export interface LedgerIntegrityReport {
  isValid: boolean;
  issues: LedgerIntegrityIssue[];
  checkedBookings: number;
  checkedTransactions: number;
  expectedBalance?: number;
  ledgerBalance?: number;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  errorCode?: ValidationErrorCode;
  data?: T;
}

export interface CreateOfferInput {
  title: string;
  description: string;
  category: string;
  level: string;
  duration: number;
  creditCost: number;
  slotStartTimes: string[]; // ISO strings
}

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}
