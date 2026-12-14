# SkillSwap — Peer Skill Exchange & Time-Credit Platform

**Roll Number:** `2601040082`

SkillSwap is a responsive peer-to-peer student skill exchange web application where learners and mentors trade 1-on-1 sessions using time credits instead of money. Every new member starts with 10 credits, and all wallet balances strictly reconcile with an immutable credit transaction ledger persisted in `localStorage`.

---

## Completed Features

### Core Modules
1. **Skill Marketplace**
   - 14 pre-seeded peer skill offers across Programming, Design, Music, Languages, Data & AI, and Productivity.
   - Combined live search (by skill title or mentor name), category filter, difficulty level filter (`Beginner`, `Intermediate`, `Advanced`), and sorting (by rating, credit cost, or open slots).
   - Clear **Fully Booked** handling (blocks booking) and **Your Offer** self-booking prevention.
   - Interactive offer details modal showing slot availability, ratings, and direct booking entry.

2. **Credit Wallet & Ledger**
   - Every member starts with **10 credits**.
   - Single-source-of-truth balance reconciliation: `Balance = Starting Credits + Sum(Ledger Transactions)`.
   - Complete chronological ledger recording `Booking` deductions, `Refund` credits, and `Earning` payouts with date, amount, and booking reference.
   - One-click RFC-4180 **CSV Ledger Export** and expandable reconciliation breakdown.

3. **Session Booking & Strict Validation**
   - Single-learner time slots within a 7-day scheduling window with date-tile and time-slot selectors clearly distinguishing `Available`, `Selected`, `Booked`, and `Past` slots.
   - Immediate learner credit deduction and unique Booking ID confirmation (`BK-YYYY-NNNN`).
   - Enforces all mandatory booking blocks with clear inline and toast messages:
     - Insufficient credits
     - Slot already taken
     - Slot in the past
     - Maximum 3 active bookings per learner
     - Overlapping session times (interval check using actual session duration)
     - Self-booking own offer

4. **My Sessions, Cancellation Refunds & Ratings**
   - Segmented `Upcoming`, `Completed`, and `Cancelled` tabs plus an interactive **Timeline / Calendar** view for upcoming sessions.
   - **2-Hour Cancellation Rule** checked against live real-time clock:
     - `>= 2 hours` before start: **100% full credit refund**
     - `< 2 hours` before start: **50% refund rounded down** (`Math.floor(credits * 0.5)`)
   - Cancelling frees the time slot immediately and records an idempotent refund entry in the ledger.
   - One-time `1–5` star rating and optional comment on completed sessions that recalculates the offer's average rating and blocks duplicate ratings.

5. **Mentor Desk**
   - Separate active **Incoming Sessions** (`Booked`, sorted chronologically by start time), muted **Cancelled Bookings** list (cannot be marked completed), **My Skill Offers**, **Create New Offer** with live marketplace preview, and **Completed Sessions** history.
   - Strict offer creation validation: requires non-empty title, valid category, level, duration (`30` or `60` min), integer credit cost (`1–5`), and at least one unique future time slot within the next 7 days.
   - Mentors can mark a `Booked` session `Completed` strictly after its start time; credits transfer to the mentor's wallet with an idempotent ledger entry only on completion.

### Differentiators & Optional Enhancements
- **Demo Member Switcher** across 5 fictional students with instant cross-module state synchronization and local view state reset on switch.
- **Reset Demo Data** control with confirmation modal restoring all starting offers, slots, bookings, and balances.
- **Personalized Recommendations** based on categories previously booked by the active learner.
- **Top Mentors Leaderboard** ranked by completed sessions and earned credits.
- **Light Mode & Dark Mode** toggle in the top navigation bar (dark default) persisted via `localStorage`.
- **Consistent Left-Side Navigation Sidebar** across all pages (responsive left-side slide-over drawer on mobile) and live 15-second clock ticker keeping time-sensitive badges and refund previews accurate.

---

## Tech Stack & AI Tools Used

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons, Three.js (interactive hero 3D visual)
- **Persistence:** Browser `localStorage` (`skillswap_platform_state_v2` & `skillswap_theme_v1`)
- **AI Tools Used:** Google AI Studio (Gemini)

---

## Local Development & Build

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Type-check codebase
npm run lint

# Build for production
npm run build
```
