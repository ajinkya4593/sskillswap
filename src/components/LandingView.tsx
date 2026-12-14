import React, { useMemo } from 'react';
import { ArrowRight, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';
import {
  getActiveLearnerBookings,
  getMemberBalance,
  getMentorLeaderboard,
  getOfferAverageRating,
  getOpenSlots,
} from '../lib/skillswapEngine';
import { SkillSwapOrb3D } from './SkillSwapOrb3D';
import { CategoryVisual, MemberAvatar } from './CategoryVisual';

export const LandingView: React.FC = () => {
  const {
    state,
    now,
    currentMember,
    currentBalance,
    setActiveModule,
    openOfferForBooking,
    switchMember,
  } = useSkillSwap();

  const stats = useMemo(() => {
    const totalOffers = state.offers.length;
    const totalOpenSlots = state.offers.reduce(
      (sum, offer) => sum + getOpenSlots(offer, now, state.bookings).length,
      0,
    );
    const completedSessions = state.bookings.filter((b) => b.status === 'Completed').length;
    return { totalOffers, totalOpenSlots, completedSessions };
  }, [state.offers, state.bookings, now]);

  const featuredOffers = useMemo(() => {
    return [...state.offers]
      .filter((o) => getOpenSlots(o, now, state.bookings).length > 0)
      .sort((a, b) => getOfferAverageRating(b) - getOfferAverageRating(a))
      .slice(0, 3);
  }, [state.offers, state.bookings, now]);

  const leaderboard = useMemo(() => getMentorLeaderboard(state), [state]);
  const memberById = useMemo(
    () => new Map(state.members.map((m) => [m.id, m])),
    [state.members],
  );
  const activeCount = getActiveLearnerBookings(state, currentMember.id).length;

  return (
    <div className="space-y-16 pb-10">
      {/* Hero Split — Roll Number removed from hero (now in top-right nav bar across all pages) */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch pt-2">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-between lg:col-span-6 lg:pr-4"
        >
          <div>
            <p className="mb-5 text-sm font-medium text-[var(--text-secondary)]">
              Peer Skill Exchange &amp; Time-Credit Platform
            </p>

            <h1 className="balance-text font-display text-[clamp(2.5rem,4.2vw,4rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--text-primary)]">
              Teach what you know. Learn what you{' '}
              <span className="text-[var(--accent-lime-ink)] dark:text-[#B7FF35]">need.</span>
            </h1>

            <p className="mt-6 max-w-lg text-base leading-relaxed text-[var(--text-secondary)]">
              A student community where time replaces tuition. Start with 10 credits, book 1-on-1
              peer sessions with zero schedule clashes, and earn credits when you teach.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveModule('marketplace')}
                className="inline-flex items-center gap-2.5 rounded-xl bg-[var(--accent-lime)] px-6 py-3.5 text-sm font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Browse Marketplace</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('booking')}
                className="inline-flex items-center gap-2 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-lime-ink)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Book a Session</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Streamlined Demo Member Switcher */}
          <div className="mt-10 rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <MemberAvatar member={currentMember} size="md" />
                <div className="min-w-0">
                  <label
                    htmlFor="landing-member-select"
                    className="block text-xs text-[var(--text-secondary)]"
                  >
                    Viewing as demo member
                  </label>
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {currentMember.name}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-lg font-semibold text-[var(--accent-lime-ink)] tabular-nums">
                  {currentBalance} cr
                </p>
                <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {activeCount}/3 booked
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <select
                id="landing-member-select"
                value={currentMember.id}
                onChange={(e) => switchMember(e.target.value)}
                className="w-full flex-1 rounded-xl bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)]/60 cursor-pointer transition-colors"
              >
                {state.members.map((m) => {
                  const bal = getMemberBalance(m, state.transactions);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} — {bal} credits
                    </option>
                  );
                })}
              </select>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveModule('wallet')}
                  className="rounded-xl bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors cursor-pointer"
                >
                  Wallet
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('mentor')}
                  className="rounded-xl bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors cursor-pointer"
                >
                  Mentor Desk
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* 3D Interactive Visual */}
        <motion.div
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6"
        >
          <SkillSwapOrb3D />
        </motion.div>
      </section>

      {/* Quiet Typographic Community Metrics */}
      <section className="grid grid-cols-2 gap-y-6 border-y border-[var(--border-subtle)] py-8 md:grid-cols-4 md:divide-x md:divide-[var(--border-subtle)]">
        <div className="md:pr-6">
          <p className="font-display text-3xl font-bold text-[var(--text-primary)] tabular-nums">
            {stats.totalOffers}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Peer-taught skill offers</p>
        </div>
        <div className="md:px-6">
          <p className="font-display text-3xl font-bold text-[var(--accent-lime-ink)] tabular-nums">
            {stats.totalOpenSlots}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Open slots this week</p>
        </div>
        <div className="md:px-6">
          <p className="font-display text-3xl font-bold text-[var(--text-primary)] tabular-nums">
            10 cr
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Starting balance per student</p>
        </div>
        <div className="md:pl-6">
          <p className="font-display text-3xl font-bold text-[var(--text-primary)] tabular-nums">
            {stats.completedSessions}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Verified completed swaps</p>
        </div>
      </section>

      {/* Photo-Led Featured Skills */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Popular sessions this week
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Learn directly from fellow students across engineering, design, music, and languages.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('marketplace')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span>See all {state.offers.length} skills</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {featuredOffers.map((offer) => {
            const mentor = memberById.get(offer.mentorId);
            const avg = getOfferAverageRating(offer);
            const openCount = getOpenSlots(offer, now, state.bookings).length;
            const isOwnOffer = offer.mentorId === currentMember.id;
            return (
              <article
                key={offer.id}
                onClick={() =>
                  isOwnOffer ? setActiveModule('mentor') : openOfferForBooking(offer.id)
                }
                className="group cursor-pointer overflow-hidden rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="relative">
                  <CategoryVisual category={offer.category} alt={offer.title} />
                  <span className="absolute right-3.5 top-3.5 rounded-lg bg-[#090B10]/85 px-2.5 py-1 font-mono text-xs font-semibold text-[#B7FF35] tabular-nums">
                    {offer.creditCost} cr
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="font-display text-lg font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-lime-ink)] transition-colors">
                    {offer.title}
                  </h3>

                  {mentor && (
                    <div className="mt-3.5 flex items-center gap-2.5">
                      <MemberAvatar member={mentor} size="xs" />
                      <span
                        className={`text-sm ${
                          isOwnOffer
                            ? 'font-medium text-[var(--accent-lime-ink)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {isOwnOffer ? 'Your offer' : mentor.name}
                      </span>
                    </div>
                  )}

                  <div className="mt-5 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>
                      {offer.duration} min · {offer.level}
                    </span>
                    <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {avg > 0 ? avg.toFixed(1) : 'New'}
                      </span>
                      <span>·</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {openCount} open
                      </span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* How SkillSwap Works + Top Mentors */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-8">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Fair time-credit rules, enforced automatically
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Every credit movement is backed by an immutable ledger and clear scheduling policies.
            </p>
          </div>

          <div className="space-y-6">
            <div className="flex gap-5">
              <span className="font-mono text-sm font-semibold text-[var(--accent-lime-ink)] pt-0.5">
                01
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Book with zero schedule conflicts
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Each slot hosts one learner only. Bookings automatically prevent time overlaps,
                  past slots, self-booking, insufficient balances, and more than 3 active sessions.
                </p>
              </div>
            </div>

            <div className="flex gap-5">
              <span className="font-mono text-sm font-semibold text-[var(--accent-lime-ink)] pt-0.5">
                02
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Honest 2-hour cancellation refunds
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Cancel at least 2 hours before start for a full 100% credit refund, or within 2
                  hours for 50% rounded down. Cancelled slots immediately reopen for peers.
                </p>
              </div>
            </div>

            <div className="flex gap-5">
              <span className="font-mono text-sm font-semibold text-[var(--accent-lime-ink)] pt-0.5">
                03
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Earn credits when you actually teach
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Mentors receive credits strictly after a session starts and is marked completed,
                  unlocking a verified one-time rating from the learner.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Top Mentors */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] p-6">
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Top Mentors
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Ranked by completed sessions &amp; earnings
            </p>

            <div className="mt-5 divide-y divide-[var(--border-subtle)]">
              {leaderboard.map((entry, idx) => (
                <div
                  key={entry.member.id}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-[var(--text-secondary)] w-4 tabular-nums">
                      {idx + 1}
                    </span>
                    <MemberAvatar member={entry.member} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {entry.member.name}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {entry.offerCount} offers ·{' '}
                        {entry.avgRating > 0 ? `${entry.avgRating.toFixed(1)}★` : 'New'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono text-xs tabular-nums">
                    <p className="font-semibold text-[var(--accent-lime-ink)]">
                      {entry.completedCount} done
                    </p>
                    <p className="text-[var(--text-secondary)]">+{entry.creditsEarned} cr</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--border-subtle)] pt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display font-bold text-[var(--text-primary)]">
            Skill<span className="text-[var(--accent-lime-ink)] dark:text-[#B7FF35]">Swap</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Teach one hour. Learn one hour. Keep every credit honest.</span>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => setActiveModule('marketplace')}
            className="hover:text-[var(--text-primary)] cursor-pointer"
          >
            Marketplace
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('booking')}
            className="hover:text-[var(--text-primary)] cursor-pointer"
          >
            Booking
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('wallet')}
            className="hover:text-[var(--text-primary)] cursor-pointer"
          >
            Wallet
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('sessions')}
            className="hover:text-[var(--text-primary)] cursor-pointer"
          >
            My Sessions
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('mentor')}
            className="hover:text-[var(--text-primary)] cursor-pointer"
          >
            Mentor Desk
          </button>
        </div>
      </footer>
    </div>
  );
};
