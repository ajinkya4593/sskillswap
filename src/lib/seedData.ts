import type { Member, SkillCategory, SkillOffer, SkillSwapState, Booking, Transaction } from '../types/skillswap';

export const STORAGE_KEY = 'skillswap_platform_state_v2';
export const STORAGE_VERSION = 2;

export const SKILL_CATEGORIES: SkillCategory[] = [
  'Programming',
  'Design',
  'Data & Math',
  'Music',
  'Languages',
  'Career & Writing',
];

function addMinutes(base: Date, minutes: number): string {
  return new Date(base.getTime() + minutes * 60_000).toISOString();
}

function futureDayAtHour(base: Date, daysAhead: number, hour: number, minute = 0): string {
  const d = new Date(base);
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  // Ensure strictly in the future even if daysAhead === 0
  if (daysAhead > 0 && d.getTime() <= base.getTime()) {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString();
}

export function createInitialSeedState(referenceNow: Date = new Date()): SkillSwapState {
  const now = new Date(referenceNow);
  // Round base to nearest minute for crisp display
  now.setSeconds(0, 0);

  const members: Member[] = [
    {
      id: 'mem-aarav',
      name: 'Aarav Mehta',
      role: 'Systems & TypeScript Peer Mentor',
      major: 'Computer Science · Year 3',
      initials: 'AM',
      accentColor: '#C4FF33',
      startingCredits: 10,
    },
    {
      id: 'mem-maya',
      name: 'Maya Lin',
      role: 'Product Systems & Motion Mentor',
      major: 'Interaction Design · Year 4',
      initials: 'ML',
      accentColor: '#8B5CF6',
      startingCredits: 10,
    },
    {
      id: 'mem-devon',
      name: 'Devon Brooks',
      role: 'Audio & Acoustic Performance Mentor',
      major: 'Music Technology · Year 3',
      initials: 'DB',
      accentColor: '#22D3EE',
      startingCredits: 10,
    },
    {
      id: 'mem-priya',
      name: 'Priya Nair',
      role: 'Quantitative Python & SQL Mentor',
      major: 'Data Science · Year 4',
      initials: 'PN',
      accentColor: '#3B82F6',
      startingCredits: 10,
    },
    {
      id: 'mem-lucas',
      name: 'Lucas Ortiz',
      role: 'Languages & Technical Writing Mentor',
      major: 'Economics & Linguistics · Year 3',
      initials: 'LO',
      accentColor: '#F59E0B',
      startingCredits: 10,
    },
  ];

  // Key timestamps aligned across offers so all official test scenarios are effortless:
  const past45Min = addMinutes(now, -45); // Already started -> ready for Mentor Completion test
  const past3Hours = addMinutes(now, -180); // Past unbooked slot -> ready for Past-Slot rejection test
  const yesterdayAfternoon = futureDayAtHour(now, -1, 15, 0); // Yesterday completed session
  const soon65Min = addMinutes(now, 65); // < 2 hours away -> ready for 50% refund test
  const soon80Min = addMinutes(now, 80); // < 2 hours away -> ready for learner booking + <2h cancel test
  const in5Hours = addMinutes(now, 300); // > 2 hours away -> ready for 100% refund test
  const tomorrow1400 = futureDayAtHour(now, 1, 14, 0); // Shared across 2 offers -> ready for Overlap test
  const tomorrow1630 = futureDayAtHour(now, 1, 16, 30);
  const day2_1000 = futureDayAtHour(now, 2, 10, 0);
  const day2_1500 = futureDayAtHour(now, 2, 15, 0);
  const day3_1100 = futureDayAtHour(now, 3, 11, 0);
  const day3_1700 = futureDayAtHour(now, 3, 17, 0);
  const day4_1300 = futureDayAtHour(now, 4, 13, 0);
  const day4_1800 = futureDayAtHour(now, 4, 18, 0);
  const day5_1030 = futureDayAtHour(now, 5, 10, 30);
  const day5_1600 = futureDayAtHour(now, 5, 16, 0);
  const day6_1400 = futureDayAtHour(now, 6, 14, 0);
  const day6_1900 = futureDayAtHour(now, 6, 19, 0);

  const offers: SkillOffer[] = [
    {
      id: 'OFR-101',
      mentorId: 'mem-aarav',
      title: 'TypeScript Architecture & Generics',
      description:
        'Build type-safe domain engines, discriminated unions, and reusable hooks without resorting to any.',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      ratings: [5, 5, 4, 5],
      createdAt: addMinutes(now, -7200),
      slots: [
        { id: 'SLT-101-A', startTime: past45Min, isBooked: true, bookingId: 'BK-2026-0001' },
        { id: 'SLT-101-B', startTime: day2_1000, isBooked: false, bookingId: null },
        { id: 'SLT-101-C', startTime: day4_1300, isBooked: false, bookingId: null },
        { id: 'SLT-101-D', startTime: day6_1400, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-102',
      mentorId: 'mem-maya',
      title: 'Figma Auto-Layout & Design Systems',
      description:
        'Structure responsive component libraries, design tokens, and variable modes ready for engineering handoff.',
      category: 'Design',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      ratings: [5, 5, 5, 4],
      createdAt: addMinutes(now, -6800),
      slots: [
        { id: 'SLT-102-PAST', startTime: past3Hours, isBooked: false, bookingId: null },
        { id: 'SLT-102-SOON', startTime: soon80Min, isBooked: false, bookingId: null },
        { id: 'SLT-102-OVL', startTime: tomorrow1400, isBooked: false, bookingId: null },
        { id: 'SLT-102-D', startTime: in5Hours, isBooked: false, bookingId: null },
        { id: 'SLT-102-E', startTime: day3_1700, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-103',
      mentorId: 'mem-priya',
      title: 'Python for Quantitative Analysis',
      description:
        'Vectorized NumPy & Pandas pipelines, statistical backtesting fundamentals, and clean notebook hygiene.',
      category: 'Data & Math',
      level: 'Advanced',
      duration: 60,
      creditCost: 3,
      ratings: [5, 4, 5, 5, 4],
      createdAt: addMinutes(now, -6400),
      slots: [
        { id: 'SLT-103-TAKEN', startTime: soon65Min, isBooked: true, bookingId: 'BK-2026-0002' },
        { id: 'SLT-103-OVL', startTime: tomorrow1400, isBooked: false, bookingId: null },
        { id: 'SLT-103-C', startTime: day2_1500, isBooked: false, bookingId: null },
        { id: 'SLT-103-D', startTime: day5_1030, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-104',
      mentorId: 'mem-devon',
      title: 'Acoustic Guitar Fingerpicking Essentials',
      description:
        'Learn Travis picking patterns, clean chord voicings, and right-hand rhythmic independence.',
      category: 'Music',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      ratings: [5, 4, 5],
      createdAt: addMinutes(now, -6100),
      slots: [
        { id: 'SLT-104-DONE', startTime: yesterdayAfternoon, isBooked: true, bookingId: 'BK-2026-0003' },
        { id: 'SLT-104-B', startTime: tomorrow1630, isBooked: false, bookingId: null },
        { id: 'SLT-104-C', startTime: day3_1100, isBooked: false, bookingId: null },
        { id: 'SLT-104-D', startTime: day5_1600, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-105',
      mentorId: 'mem-lucas',
      title: 'Conversational Spanish Sprint',
      description:
        'Structured 30-minute speaking drill focused on natural idioms, listening fluency, and everyday travel scenarios.',
      category: 'Languages',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      ratings: [4, 5, 4, 5],
      createdAt: addMinutes(now, -5900),
      slots: [
        { id: 'SLT-105-A', startTime: in5Hours, isBooked: false, bookingId: null },
        { id: 'SLT-105-B', startTime: day2_1000, isBooked: false, bookingId: null },
        { id: 'SLT-105-C', startTime: day4_1800, isBooked: false, bookingId: null },
        { id: 'SLT-105-D', startTime: day6_1900, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-106',
      mentorId: 'mem-aarav',
      title: 'React Performance & Render Profiling',
      description:
        'Diagnose wasted re-renders with React DevTools, stabilize references, and optimize state topology.',
      category: 'Programming',
      level: 'Advanced',
      duration: 30,
      creditCost: 2,
      ratings: [5, 5, 4],
      createdAt: addMinutes(now, -5500),
      slots: [
        { id: 'SLT-106-A', startTime: day2_1500, isBooked: true, bookingId: 'BK-2026-0004' },
        { id: 'SLT-106-B', startTime: day3_1700, isBooked: false, bookingId: null },
        { id: 'SLT-106-C', startTime: day5_1600, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-107',
      mentorId: 'mem-maya',
      title: 'UI Motion & Micro-Interaction Craft',
      description:
        'Design responsive spring physics, meaningful state transitions, and compositor-friendly motion patterns.',
      category: 'Design',
      level: 'Advanced',
      duration: 60,
      creditCost: 4,
      ratings: [5, 5, 5],
      createdAt: addMinutes(now, -5100),
      slots: [
        { id: 'SLT-107-A', startTime: tomorrow1630, isBooked: false, bookingId: null },
        { id: 'SLT-107-B', startTime: day4_1300, isBooked: false, bookingId: null },
        { id: 'SLT-107-C', startTime: day6_1400, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-108',
      mentorId: 'mem-priya',
      title: 'SQL Query Optimization & Indexing Lab',
      description:
        'Read EXPLAIN ANALYZE execution plans, design composite indexes, and refactor slow multi-join queries.',
      category: 'Data & Math',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      ratings: [5, 5, 4, 5],
      createdAt: addMinutes(now, -4800),
      slots: [
        { id: 'SLT-108-A', startTime: day2_1000, isBooked: false, bookingId: null },
        { id: 'SLT-108-B', startTime: day4_1800, isBooked: false, bookingId: null },
        { id: 'SLT-108-C', startTime: day6_1900, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-109',
      mentorId: 'mem-devon',
      title: 'Ableton Live Beat & Synth Production',
      description:
        'Drum groove programming, sidechain compression, and warm analog-style synth layering from scratch.',
      category: 'Music',
      level: 'Intermediate',
      duration: 60,
      creditCost: 4,
      ratings: [4, 5, 5],
      createdAt: addMinutes(now, -4400),
      slots: [
        { id: 'SLT-109-A', startTime: day3_1100, isBooked: false, bookingId: null },
        { id: 'SLT-109-B', startTime: day5_1030, isBooked: false, bookingId: null },
        { id: 'SLT-109-C', startTime: day6_1400, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-110',
      mentorId: 'mem-lucas',
      title: 'Technical Resume & Portfolio Critique',
      description:
        'Line-by-line review of engineering resumes, quantifiable impact bullets, and project case-study clarity.',
      category: 'Career & Writing',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      ratings: [5, 5, 4, 5, 5],
      createdAt: addMinutes(now, -4100),
      // All slots booked -> demonstrates Fully Booked state immediately!
      slots: [
        { id: 'SLT-110-A', startTime: day2_1000, isBooked: true, bookingId: 'BK-2026-0005' },
        { id: 'SLT-110-B', startTime: day3_1100, isBooked: true, bookingId: 'BK-2026-0006' },
      ],
    },
    {
      id: 'OFR-111',
      mentorId: 'mem-priya',
      title: 'Linear Algebra Intuition for Machine Learning',
      description:
        'Geometric intuition behind eigenvalues, SVD, projections, and matrix gradients used in neural networks.',
      category: 'Data & Math',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      ratings: [4, 4, 5],
      createdAt: addMinutes(now, -3700),
      slots: [
        { id: 'SLT-111-A', startTime: tomorrow1630, isBooked: false, bookingId: null },
        { id: 'SLT-111-B', startTime: day4_1300, isBooked: false, bookingId: null },
        { id: 'SLT-111-C', startTime: day6_1400, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-112',
      mentorId: 'mem-lucas',
      title: 'French Pronunciation & Practical Dialogue',
      description:
        'Master nasal vowels, liaisons, and confident everyday conversation rhythms for beginners.',
      category: 'Languages',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      ratings: [4, 5, 4],
      createdAt: addMinutes(now, -3300),
      slots: [
        { id: 'SLT-112-A', startTime: day2_1500, isBooked: false, bookingId: null },
        { id: 'SLT-112-B', startTime: day4_1800, isBooked: false, bookingId: null },
        { id: 'SLT-112-C', startTime: day5_1600, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-113',
      mentorId: 'mem-maya',
      title: 'Editorial Typography & Visual Hierarchy',
      description:
        'Pair display and body typefaces, dial optical tracking, and establish crisp modular type scales.',
      category: 'Design',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      ratings: [5, 4, 5, 5],
      createdAt: addMinutes(now, -2900),
      slots: [
        { id: 'SLT-113-A', startTime: day3_1100, isBooked: false, bookingId: null },
        { id: 'SLT-113-B', startTime: day5_1030, isBooked: false, bookingId: null },
        { id: 'SLT-113-C', startTime: day6_1900, isBooked: false, bookingId: null },
      ],
    },
    {
      id: 'OFR-114',
      mentorId: 'mem-devon',
      title: 'Vocal Harmony & Functional Ear Training',
      description:
        'Identify intervals, triads, and chord progressions by ear while building tighter pitch control.',
      category: 'Music',
      level: 'Intermediate',
      duration: 30,
      creditCost: 2,
      ratings: [4, 4, 5],
      createdAt: addMinutes(now, -2500),
      slots: [
        { id: 'SLT-114-A', startTime: in5Hours, isBooked: false, bookingId: null },
        { id: 'SLT-114-B', startTime: day3_1700, isBooked: false, bookingId: null },
        { id: 'SLT-114-C', startTime: day5_1600, isBooked: false, bookingId: null },
      ],
    },
  ];

  // Seeded bookings — 100% consistent with slots and ledger transactions!
  // Note: Aarav Mehta starts with 10 credits & 0 learner bookings so official Scenario #1 works immediately.
  const bookings: Booking[] = [
    {
      // Started 45 mins ago -> Aarav (mentor) can mark Completed in Mentor Desk to earn +3 credits
      id: 'BK-2026-0001',
      offerId: 'OFR-101',
      learnerId: 'mem-maya',
      mentorId: 'mem-aarav',
      slotId: 'SLT-101-A',
      startTime: past45Min,
      endTime: addMinutes(new Date(past45Min), 60),
      duration: 60,
      credits: 3,
      status: 'Booked',
      rating: null,
      createdAt: addMinutes(now, -1440),
    },
    {
      // Starts in 65 mins (< 2 hours) -> Maya can test < 2h cancellation (cost 3 -> refund 1)
      id: 'BK-2026-0002',
      offerId: 'OFR-103',
      learnerId: 'mem-maya',
      mentorId: 'mem-priya',
      slotId: 'SLT-103-TAKEN',
      startTime: soon65Min,
      endTime: addMinutes(new Date(soon65Min), 60),
      duration: 60,
      credits: 3,
      status: 'Booked',
      rating: null,
      createdAt: addMinutes(now, -900),
    },
    {
      // Completed yesterday, unrated -> Maya can rate it once (1-5) & test blocking duplicate ratings / cancelling completed
      id: 'BK-2026-0003',
      offerId: 'OFR-104',
      learnerId: 'mem-maya',
      mentorId: 'mem-devon',
      slotId: 'SLT-104-DONE',
      startTime: yesterdayAfternoon,
      endTime: addMinutes(new Date(yesterdayAfternoon), 30),
      duration: 30,
      credits: 2,
      status: 'Completed',
      rating: null,
      createdAt: addMinutes(now, -2800),
      completedAt: addMinutes(new Date(yesterdayAfternoon), 35),
    },
    {
      // Future session on Aarav's offer -> Aarav can test trying to complete BEFORE start time (Rejected)
      id: 'BK-2026-0004',
      offerId: 'OFR-106',
      learnerId: 'mem-priya',
      mentorId: 'mem-aarav',
      slotId: 'SLT-106-A',
      startTime: day2_1500,
      endTime: addMinutes(new Date(day2_1500), 30),
      duration: 30,
      credits: 2,
      status: 'Booked',
      rating: null,
      createdAt: addMinutes(now, -600),
    },
    {
      // Booked slot 1 of OFR-110 (making OFR-110 Fully Booked)
      id: 'BK-2026-0005',
      offerId: 'OFR-110',
      learnerId: 'mem-devon',
      mentorId: 'mem-lucas',
      slotId: 'SLT-110-A',
      startTime: day2_1000,
      endTime: addMinutes(new Date(day2_1000), 30),
      duration: 30,
      credits: 2,
      status: 'Booked',
      rating: null,
      createdAt: addMinutes(now, -520),
    },
    {
      // Booked slot 2 of OFR-110 (making OFR-110 Fully Booked)
      id: 'BK-2026-0006',
      offerId: 'OFR-110',
      learnerId: 'mem-priya',
      mentorId: 'mem-lucas',
      slotId: 'SLT-110-B',
      startTime: day3_1100,
      endTime: addMinutes(new Date(day3_1100), 30),
      duration: 30,
      credits: 2,
      status: 'Booked',
      rating: null,
      createdAt: addMinutes(now, -410),
    },
  ];

  // Complete ledger — every booking deducts learner credits; ONLY completed session credits mentor!
  const transactions: Transaction[] = [
    {
      id: 'TX-INIT-001',
      memberId: 'mem-maya',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-2026-0003',
      skillTitle: 'Acoustic Guitar Fingerpicking Essentials',
      note: 'Booked 30-min session with Devon Brooks',
      date: addMinutes(now, -2800),
    },
    {
      id: 'TX-INIT-002',
      memberId: 'mem-devon',
      type: 'Earning',
      amount: 2,
      bookingId: 'BK-2026-0003',
      skillTitle: 'Acoustic Guitar Fingerpicking Essentials',
      note: 'Earned after completing session with Maya Lin',
      date: addMinutes(new Date(yesterdayAfternoon), 35),
    },
    {
      id: 'TX-INIT-003',
      memberId: 'mem-maya',
      type: 'Booking',
      amount: -3,
      bookingId: 'BK-2026-0001',
      skillTitle: 'TypeScript Architecture & Generics',
      note: 'Booked 60-min session with Aarav Mehta',
      date: addMinutes(now, -1440),
    },
    {
      id: 'TX-INIT-004',
      memberId: 'mem-maya',
      type: 'Booking',
      amount: -3,
      bookingId: 'BK-2026-0002',
      skillTitle: 'Python for Quantitative Analysis',
      note: 'Booked 60-min session with Priya Nair',
      date: addMinutes(now, -900),
    },
    {
      id: 'TX-INIT-005',
      memberId: 'mem-priya',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-2026-0004',
      skillTitle: 'React Performance & Render Profiling',
      note: 'Booked 30-min session with Aarav Mehta',
      date: addMinutes(now, -600),
    },
    {
      id: 'TX-INIT-006',
      memberId: 'mem-devon',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-2026-0005',
      skillTitle: 'Technical Resume & Portfolio Critique',
      note: 'Booked 30-min session with Lucas Ortiz',
      date: addMinutes(now, -520),
    },
    {
      id: 'TX-INIT-007',
      memberId: 'mem-priya',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-2026-0006',
      skillTitle: 'Technical Resume & Portfolio Critique',
      note: 'Booked 30-min session with Lucas Ortiz',
      date: addMinutes(now, -410),
    },
  ];

  return {
    version: STORAGE_VERSION,
    members,
    offers,
    bookings,
    transactions,
    currentMemberId: 'mem-aarav',
    bookingSequence: 7,
  };
}
