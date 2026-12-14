import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSkillSwap } from '../context/SkillSwapContext';
import type {
  MarketplaceFilter,
  SkillCategory,
  SkillLevel,
  SkillOffer,
  SortOption,
} from '../types/skillswap';
import { SKILL_CATEGORIES } from '../lib/seedData';
import {
  filterAndSortOffers,
  formatDateTimeReadable,
  getOfferAverageRating,
  getOpenSlots,
  getRecommendedOffers,
  isOfferFullyBooked,
} from '../lib/skillswapEngine';
import { CategoryVisual, EmptyStateIllustration, MemberAvatar } from './CategoryVisual';

const LEVELS: Array<SkillLevel | 'All'> = ['All', 'Beginner', 'Intermediate', 'Advanced'];

export const MarketplaceView: React.FC = () => {
  const { state, now, currentMember, openOfferForBooking, setActiveModule } = useSkillSwap();

  const [filter, setFilter] = useState<MarketplaceFilter>({
    search: '',
    category: 'All',
    level: 'All',
    sort: 'rating-desc',
  });

  const [selectedDetailOffer, setSelectedDetailOffer] = useState<SkillOffer | null>(null);

  const memberById = useMemo(
    () => new Map(state.members.map((m) => [m.id, m])),
    [state.members],
  );

  const filteredOffers = useMemo(
    () => filterAndSortOffers(state.offers, state.members, filter, now, state.bookings),
    [state.offers, state.members, state.bookings, filter, now],
  );

  const recommendations = useMemo(
    () => getRecommendedOffers(state, currentMember.id, now),
    [state, currentMember.id, now],
  );

  const hasActiveFilters =
    filter.search.trim() !== '' || filter.category !== 'All' || filter.level !== 'All';

  const resetFilters = () => {
    setFilter({
      search: '',
      category: 'All',
      level: 'All',
      sort: 'rating-desc',
    });
  };

  const liveDetailOffer = useMemo(() => {
    if (!selectedDetailOffer) return null;
    return state.offers.find((o) => o.id === selectedDetailOffer.id) ?? null;
  }, [selectedDetailOffer, state.offers]);

  return (
    <div className="space-y-10">
      {/* Discovery Hero Header */}
      <div className="max-w-2xl">
        <h1 className="balance-text font-display text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Discover something new. Teach what you know.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          Browse {state.offers.length} peer-led sessions across programming, design, data, music,
          languages, and writing.
        </p>
      </div>

      {/* Streamlined Search + Category Strip + Inline Sort/Level */}
      <section aria-label="Search and filter skills" className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <label htmlFor="marketplace-search" className="sr-only">
              Search by skill title or mentor name
            </label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              id="marketplace-search"
              type="search"
              value={filter.search}
              onChange={(e) => setFilter((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Search skills or mentors..."
              className="w-full rounded-2xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] py-3.5 pl-11 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label htmlFor="marketplace-level" className="sr-only">
              Filter by level
            </label>
            <select
              id="marketplace-level"
              value={filter.level}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  level: e.target.value as SkillLevel | 'All',
                }))
              }
              className="rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] px-3.5 py-3 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] cursor-pointer transition-colors"
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl === 'All' ? 'All Levels' : lvl}
                </option>
              ))}
            </select>

            <label htmlFor="marketplace-sort" className="sr-only">
              Sort skill offers
            </label>
            <select
              id="marketplace-sort"
              value={filter.sort}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, sort: e.target.value as SortOption }))
              }
              className="rounded-xl bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] px-3.5 py-3 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lime)] cursor-pointer transition-colors"
            >
              <option value="rating-desc">Highest Rated</option>
              <option value="cost-asc">Lowest Credits</option>
              <option value="cost-desc">Highest Credits</option>
              <option value="slots-desc">Most Open Slots</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center justify-between gap-4">
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            role="group"
            aria-label="Filter by category"
          >
            {(['All', ...SKILL_CATEGORIES] as const).map((cat) => {
              const active = filter.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setFilter((prev) => ({
                      ...prev,
                      category: cat as SkillCategory | 'All',
                    }))
                  }
                  className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-lime)] text-[#090B10] font-semibold'
                      : 'bg-[var(--bg-surface)] ring-1 ring-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-lime-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Personalized Picks Strip */}
      {recommendations.offers.length > 0 && !hasActiveFilters && (
        <section aria-label="Recommended for you" className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-lime-ink)]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Picked for {currentMember.name.split(' ')[0]}
              </h2>
            </div>
            <span className="text-xs text-[var(--text-secondary)]">
              {recommendations.basedOnCategories.length > 0
                ? `Inspired by your sessions in ${recommendations.basedOnCategories.join(', ')}`
                : 'Top-rated open sessions'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {recommendations.offers.map((offer) => {
              const mentor = memberById.get(offer.mentorId);
              const openCount = getOpenSlots(offer, now, state.bookings).length;
              return (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => setSelectedDetailOffer(offer)}
                  className="group flex items-center gap-3.5 rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] p-2.5 text-left hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                >
                  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl">
                    <CategoryVisual
                      category={offer.category}
                      alt={offer.title}
                      aspectClass="h-full w-full"
                      scrim={false}
                    />
                  </div>
                  <div className="min-w-0 flex-1 pr-1">
                    <p className="truncate font-display text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-lime-ink)] transition-colors">
                      {offer.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                      {mentor?.name}
                    </p>
                    <p className="mt-1 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                      <span className="text-[var(--accent-lime-ink)] font-semibold">
                        {offer.creditCost} cr
                      </span>{' '}
                      · {openCount} open
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Visual Gallery Grid of Skill Offers */}
      {filteredOffers.length === 0 ? (
        <div className="rounded-3xl surface-card ring-1 ring-[var(--border-subtle)] px-6 py-16 text-center">
          <EmptyStateIllustration variant="search" />
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            No matching skill offers
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Try a different keyword or clear your category and level filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 rounded-xl bg-[var(--accent-lime)] px-5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
          >
            Show All Offers
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              Showing <strong className="text-[var(--text-primary)]">{filteredOffers.length}</strong>{' '}
              of {state.offers.length} offers
            </span>
            <span>Click any skill for full details &amp; time slots</span>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filteredOffers.map((offer, index) => {
              const mentor = memberById.get(offer.mentorId);
              const openSlots = getOpenSlots(offer, now, state.bookings);
              const fullyBooked = isOfferFullyBooked(offer, now, state.bookings);
              const isOwnOffer = offer.mentorId === currentMember.id;
              const avgRating = getOfferAverageRating(offer);

              return (
                <motion.article
                  key={offer.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: Math.min(index * 0.03, 0.22) }}
                  onClick={() => setSelectedDetailOffer(offer)}
                  className="group flex flex-col overflow-hidden rounded-2xl surface-card ring-1 ring-[var(--border-subtle)] cursor-pointer transition-all duration-300 hover:-translate-y-1"
                >
                  <div className="relative">
                    <CategoryVisual
                      category={offer.category}
                      alt={offer.title}
                      aspectClass="aspect-[16/10]"
                    />
                    <div className="absolute left-3.5 bottom-3 flex items-center gap-2 text-xs font-medium text-white/95">
                      <span>{offer.category}</span>
                      <span className="opacity-60">·</span>
                      <span>{offer.level}</span>
                    </div>
                    <div className="absolute right-3.5 top-3.5 rounded-lg bg-[#090B10]/85 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums">
                      {fullyBooked ? (
                        <span className="text-rose-400">Fully Booked</span>
                      ) : (
                        <span className="text-[#B7FF35]">{offer.creditCost} cr</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-lg font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-lime-ink)] transition-colors">
                      {offer.title}
                    </h3>

                    {mentor && (
                      <div className="mt-3.5 flex items-center gap-2.5">
                        <MemberAvatar member={mentor} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {mentor.name}
                          </p>
                          <p className="truncate text-xs text-[var(--text-secondary)]">
                            {isOwnOffer ? 'Your offer' : mentor.major}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="mt-auto pt-5 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {offer.duration}m
                        </span>
                        <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                          <Star
                            className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                            aria-hidden="true"
                          />
                          {avgRating > 0 ? avgRating.toFixed(1) : 'New'}
                        </span>
                      </div>

                      {fullyBooked ? (
                        <span className="font-medium text-rose-500 dark:text-rose-400">
                          Fully Booked
                        </span>
                      ) : (
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {openSlots.length} open {openSlots.length === 1 ? 'slot' : 'slots'}
                        </span>
                      )}
                    </div>

                    <div
                      className="mt-4 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedDetailOffer(offer)}
                        className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        View details
                      </button>

                      {fullyBooked ? (
                        <button
                          type="button"
                          disabled
                          className="rounded-xl bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-300/80 cursor-not-allowed"
                        >
                          Fully Booked
                        </button>
                      ) : isOwnOffer ? (
                        <button
                          type="button"
                          onClick={() => setActiveModule('mentor')}
                          className="rounded-xl bg-[var(--bg-muted)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors cursor-pointer"
                        >
                          Manage Offer
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openOfferForBooking(offer.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-lime)] px-3.5 py-2 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                        >
                          <span>Book</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      )}

      {/* Offer Details Modal */}
      <AnimatePresence>
        {liveDetailOffer && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="offer-detail-title"
            onClick={() => setSelectedDetailOffer(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl overflow-hidden rounded-3xl surface-elevated ring-1 ring-[var(--border-subtle)] max-h-[90vh] flex flex-col"
            >
              <div className="relative shrink-0">
                <CategoryVisual
                  category={liveDetailOffer.category}
                  alt={liveDetailOffer.title}
                  aspectClass="h-52 sm:h-60"
                  hoverZoom={false}
                />
                <button
                  type="button"
                  onClick={() => setSelectedDetailOffer(null)}
                  className="absolute right-4 top-4 rounded-full bg-[#090B10]/80 p-2 text-white hover:bg-[#090B10] transition-colors cursor-pointer"
                  aria-label="Close offer details"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-white/90">
                      {liveDetailOffer.category} · {liveDetailOffer.level} ·{' '}
                      <span className="font-mono">{liveDetailOffer.id}</span>
                    </p>
                    <h2
                      id="offer-detail-title"
                      className="mt-1 font-display text-2xl font-extrabold text-white"
                    >
                      {liveDetailOffer.title}
                    </h2>
                  </div>
                  <span className="shrink-0 rounded-xl bg-[#090B10]/90 px-3.5 py-1.5 font-mono text-sm font-bold text-[#B7FF35] tabular-nums">
                    {liveDetailOffer.creditCost} cr
                  </span>
                </div>
              </div>

              <div className="overflow-y-auto p-6 space-y-6">
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {liveDetailOffer.description}
                </p>

                {(() => {
                  const mentor = memberById.get(liveDetailOffer.mentorId);
                  const avg = getOfferAverageRating(liveDetailOffer);
                  const openSlots = getOpenSlots(liveDetailOffer, now, state.bookings);
                  const fullyBooked = openSlots.length === 0;
                  const isOwn = liveDetailOffer.mentorId === currentMember.id;

                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[var(--bg-input)] p-4">
                        {mentor && (
                          <div className="flex items-center gap-3">
                            <MemberAvatar member={mentor} size="md" />
                            <div>
                              <p className="text-sm font-semibold text-[var(--text-primary)]">
                                {mentor.name}
                                {isOwn && (
                                  <span className="ml-2 text-xs font-medium text-[var(--accent-lime-ink)]">
                                    (Your Offer)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)]">{mentor.role}</p>
                            </div>
                          </div>
                        )}
                        <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                          <span>{liveDetailOffer.duration} min</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {avg > 0 ? avg.toFixed(1) : 'New'} ({liveDetailOffer.ratings.length})
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                            <Calendar className="h-3.5 w-3.5 text-[var(--accent-lime-ink)]" />
                            <span>Upcoming Open Slots</span>
                          </span>
                          <span
                            className={`font-mono tabular-nums ${
                              fullyBooked
                                ? 'text-rose-500 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {fullyBooked ? 'Fully Booked' : `${openSlots.length} available`}
                          </span>
                        </div>

                        {fullyBooked ? (
                          <p className="mt-2.5 text-sm text-[var(--text-secondary)]">
                            Every scheduled slot for this offer is currently booked. Check back if
                            another student cancels.
                          </p>
                        ) : (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {openSlots.slice(0, 6).map((slot) => (
                              <span
                                key={slot.id}
                                className="rounded-xl bg-[var(--bg-input)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] tabular-nums"
                              >
                                {formatDateTimeReadable(slot.startTime)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[var(--border-subtle)]">
                        <button
                          type="button"
                          onClick={() => setSelectedDetailOffer(null)}
                          className="rounded-xl bg-[var(--bg-muted)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted-hover)] transition-colors cursor-pointer"
                        >
                          Close
                        </button>

                        {fullyBooked ? (
                          <button
                            type="button"
                            disabled
                            className="rounded-xl bg-rose-500/10 px-5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300 cursor-not-allowed"
                          >
                            Fully Booked
                          </button>
                        ) : isOwn ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDetailOffer(null);
                              setActiveModule('mentor');
                            }}
                            className="rounded-xl bg-[var(--accent-lime)] px-5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                          >
                            Manage in Mentor Desk
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const id = liveDetailOffer.id;
                              setSelectedDetailOffer(null);
                              openOfferForBooking(id);
                            }}
                            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-lime)] px-5 py-2.5 text-xs font-semibold text-[#090B10] hover:bg-[var(--accent-lime-hover)] transition-colors cursor-pointer"
                          >
                            <span>Choose Time Slot ({liveDetailOffer.creditCost} cr)</span>
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
