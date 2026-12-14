import React, { useState } from 'react';
import type { Member, SkillCategory } from '../types/skillswap';

export const CATEGORY_IMAGE_MAP: Record<SkillCategory, string> = {
  Programming: `${import.meta.env.BASE_URL}src/assets/images/skill_programming_1797242531054.jpg`,
  Design: `${import.meta.env.BASE_URL}src/assets/images/skill_design_1797242550087.jpg`,
  'Data & Math': `${import.meta.env.BASE_URL}src/assets/images/skill_data_math_1797242533207.jpg`,
  Music: `${import.meta.env.BASE_URL}src/assets/images/skill_music_1797242532376.jpg`,
  Languages: `${import.meta.env.BASE_URL}src/assets/images/skill_languages_1797242536970.jpg`,
  'Career & Writing': `${import.meta.env.BASE_URL}src/assets/images/skill_career_writing_1797242538901.jpg`,
};

export const CATEGORY_FALLBACK_THEME: Record<
  SkillCategory,
  { accent: string; from: string; to: string }
> = {
  Programming: { accent: '#B7FF35', from: '#161D29', to: '#0D1017' },
  Design: { accent: '#A78BFA', from: '#1C162B', to: '#0E0D17' },
  'Data & Math': { accent: '#38BDF8', from: '#121E2B', to: '#0B1018' },
  Music: { accent: '#FBBF24', from: '#241B11', to: '#110E0B' },
  Languages: { accent: '#34D399', from: '#10211B', to: '#0A100F' },
  'Career & Writing': { accent: '#C4B5FD', from: '#1B1829', to: '#0D0E16' },
};

interface CategoryVisualProps {
  category: SkillCategory;
  alt?: string;
  className?: string;
  aspectClass?: string;
  hoverZoom?: boolean;
  scrim?: boolean;
}

/**
 * Editorial photograph for each skill category with resilient CSS fallback
 * and measured dark scrim so foreground overlays stay legible in both light and dark modes.
 */
export const CategoryVisual: React.FC<CategoryVisualProps> = ({
  category,
  alt,
  className = '',
  aspectClass = 'aspect-[16/10]',
  hoverZoom = true,
  scrim = true,
}) => {
  const [failed, setFailed] = useState(false);
  const src = CATEGORY_IMAGE_MAP[category];
  const fallback = CATEGORY_FALLBACK_THEME[category];

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#10131C] ${aspectClass} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${fallback.from} 0%, ${fallback.to} 100%)`,
      }}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt ?? `${category} peer mentoring studio`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover ${
            hoverZoom
              ? 'transition-transform duration-500 ease-out group-hover:scale-[1.04]'
              : ''
          }`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-6">
          <span
            className="font-display text-sm font-semibold tracking-tight opacity-70"
            style={{ color: fallback.accent }}
          >
            {category}
          </span>
        </div>
      )}

      {scrim && (
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
          aria-hidden="true"
        />
      )}
    </div>
  );
};

interface MemberAvatarProps {
  member: Member;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const AVATAR_GRADIENTS: Record<string, [string, string]> = {
  'mem-aarav': ['#84CC16', '#1F2E14'],
  'mem-maya': ['#8B5CF6', '#2A1D47'],
  'mem-devon': ['#0EA5E9', '#152B3C'],
  'mem-priya': ['#3B82F6', '#182544'],
  'mem-lucas': ['#F59E0B', '#332512'],
};

export const MemberAvatar: React.FC<MemberAvatarProps> = ({ member, size = 'md' }) => {
  const [ring, bg] = AVATAR_GRADIENTS[member.id] ?? [member.accentColor, '#1F2433'];

  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'sm'
        ? 'h-8 w-8 text-xs'
        : size === 'lg'
          ? 'h-12 w-12 text-sm'
          : 'h-9 w-9 text-xs';

  return (
    <div
      className={`${sizeClass} relative shrink-0 rounded-full flex items-center justify-center font-display font-bold tracking-tight select-none text-white`}
      style={{
        background: `radial-gradient(circle at 28% 22%, ${ring}85 0%, ${bg} 78%)`,
        boxShadow: `inset 0 0 0 1px ${ring}65`,
      }}
      aria-hidden="true"
    >
      {member.initials}
    </div>
  );
};

/**
 * Minimalist custom editorial SVG illustrations styled cleanly for both light and dark modes.
 */
export const EmptyStateIllustration: React.FC<{
  variant: 'sessions' | 'wallet' | 'offers' | 'search';
}> = ({ variant }) => {
  return (
    <svg
      viewBox="0 0 180 120"
      className="mx-auto h-24 w-36 text-[#E2E7F0] dark:text-[#1B1F2C]"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="90" cy="102" rx="58" ry="8" className="fill-black/10 dark:fill-black/50" />
      {variant === 'sessions' && (
        <g>
          <rect x="44" y="22" width="92" height="68" rx="14" className="fill-[#E7ECF4] dark:fill-[#1B1F2C]" />
          <rect x="44" y="22" width="92" height="22" rx="14" className="fill-[#D9E0EC] dark:fill-[#23283A]" />
          <circle cx="62" cy="33" r="3" className="fill-[#7CC810] dark:fill-[#B7FF35]" />
          <circle cx="74" cy="33" r="3" className="fill-[#94A3B8] dark:fill-[#475069]" />
          <rect x="58" y="56" width="44" height="6" rx="3" className="fill-[#CBD5E1] dark:fill-[#3B4256]" />
          <rect x="58" y="69" width="28" height="6" rx="3" className="fill-[#CBD5E1]/70 dark:fill-[#2B3142]" />
          <circle
            cx="122"
            cy="68"
            r="14"
            className="fill-white dark:fill-[#151821] stroke-[#7CC810] dark:stroke-[#B7FF35]"
            strokeWidth="2"
          />
          <path
            d="M122 61V68L127 71"
            className="stroke-[#7CC810] dark:stroke-[#B7FF35]"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}
      {variant === 'wallet' && (
        <g>
          <rect x="38" y="28" width="104" height="64" rx="16" className="fill-[#E7ECF4] dark:fill-[#1B1F2C]" />
          <rect x="52" y="44" width="32" height="10" rx="5" className="fill-[#91E51C]/35 dark:fill-[#B7FF35]/25" />
          <circle cx="124" cy="60" r="14" className="fill-[#D9E0EC] dark:fill-[#23283A]" />
          <circle cx="124" cy="60" r="6" className="fill-[#7CC810] dark:fill-[#B7FF35]" />
          <rect x="52" y="66" width="46" height="6" rx="3" className="fill-[#CBD5E1] dark:fill-[#32394D]" />
        </g>
      )}
      {variant === 'offers' && (
        <g>
          <rect x="42" y="24" width="76" height="58" rx="12" className="fill-[#E7ECF4] dark:fill-[#1B1F2C]" />
          <rect x="62" y="36" width="76" height="58" rx="12" className="fill-[#D9E0EC] dark:fill-[#222738]" />
          <circle cx="80" cy="54" r="7" className="fill-[#91E51C]/45 dark:fill-[#B7FF35]/30" />
          <rect x="94" y="51" width="32" height="5" rx="2.5" className="fill-[#94A3B8] dark:fill-[#464F68]" />
          <rect x="74" y="70" width="48" height="5" rx="2.5" className="fill-[#CBD5E1] dark:fill-[#32394D]" />
        </g>
      )}
      {variant === 'search' && (
        <g>
          <circle
            cx="82"
            cy="54"
            r="24"
            className="fill-[#E7ECF4] dark:fill-[#1B1F2C] stroke-[#94A3B8] dark:stroke-[#3B4256]"
            strokeWidth="2.5"
          />
          <circle cx="82" cy="54" r="12" className="fill-white dark:fill-[#151821]" />
          <path
            d="M100 72L122 92"
            className="stroke-[#7CC810] dark:stroke-[#B7FF35]"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
};
