import type { AvatarId } from '../../core/game/types';
import type { DifficultyId } from '../../core/math/difficulty';

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatShortSec(ms: number): string {
  const sec = Math.max(0.1, ms / 1000);
  return `${sec.toFixed(1)}秒`;
}

export function formatPokerLabel(n: number): string | null {
  if (n === 1) return 'A';
  if (n === 11) return 'J';
  if (n === 12) return 'Q';
  if (n === 13) return 'K';
  return null;
}

export function renderBrandLogoSvg(): string {
  return `
    <svg class="brand-logo" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="logoPlanet" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="55%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#7c3aed"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="36" rx="28" ry="10" fill="none" stroke="#38bdf8" stroke-width="3.5" transform="rotate(-18 32 36)"/>
      <circle cx="32" cy="32" r="19" fill="url(#logoPlanet)"/>
      <text x="32" y="39" text-anchor="middle" font-family="Trebuchet MS, sans-serif" font-weight="900" font-size="18" fill="#ffffff">24</text>
      <circle cx="54" cy="14" r="3" fill="#fde047"/>
      <circle cx="11" cy="17" r="2.2" fill="#7dd3fc"/>
    </svg>
  `;
}

export function renderPlanetSvg(difficulty: DifficultyId): string {
  switch (difficulty) {
    case 'starter':
      return `
        <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
          <defs>
            <radialGradient id="pStarter" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#a7f3d0"/>
              <stop offset="55%" stop-color="#34d399"/>
              <stop offset="100%" stop-color="#047857"/>
            </radialGradient>
          </defs>
          <circle cx="40" cy="42" r="24" fill="url(#pStarter)"/>
          <circle cx="31" cy="34" r="4.5" fill="rgba(255,255,255,0.28)"/>
          <circle cx="49" cy="48" r="6" fill="rgba(4,120,87,0.35)"/>
          <path d="M40 18 Q40 8 49 9 Q46 18 40 18 Z" fill="#bef264"/>
          <path d="M40 18 Q39 10 31 11 Q34 19 40 18 Z" fill="#4ade80"/>
          <circle cx="33" cy="42" r="2.3" fill="#064e3b"/>
          <circle cx="47" cy="42" r="2.3" fill="#064e3b"/>
          <path d="M36 47 Q40 51 44 47" stroke="#064e3b" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        </svg>
      `;
    case 'easy':
      return `
        <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
          <defs>
            <radialGradient id="pEasy" cx="30%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#e0f2fe"/>
              <stop offset="50%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#1d4ed8"/>
            </radialGradient>
          </defs>
          <circle cx="40" cy="40" r="25" fill="url(#pEasy)"/>
          <circle cx="28" cy="30" r="5" fill="rgba(255,255,255,0.32)"/>
          <circle cx="52" cy="32" r="3.5" fill="rgba(255,255,255,0.25)"/>
          <circle cx="50" cy="52" r="5.5" fill="rgba(29,78,216,0.35)"/>
          <circle cx="33" cy="41" r="2.4" fill="#0f172a"/>
          <circle cx="47" cy="41" r="2.4" fill="#0f172a"/>
          <path d="M35 47 Q40 52 45 47" stroke="#0f172a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
          <circle cx="64" cy="20" r="3.5" fill="#fde047"/>
        </svg>
      `;
    case 'medium':
      return `
        <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
          <defs>
            <radialGradient id="pMed" cx="30%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="52%" stop-color="#fb923c"/>
              <stop offset="100%" stop-color="#c2410c"/>
            </radialGradient>
          </defs>
          <circle cx="40" cy="40" r="25" fill="url(#pMed)"/>
          <path d="M18 33 Q40 28 62 34" stroke="rgba(255,255,255,0.28)" stroke-width="4" fill="none"/>
          <path d="M17 48 Q40 54 63 47" stroke="rgba(154,52,18,0.32)" stroke-width="4" fill="none"/>
          <circle cx="33" cy="40" r="2.5" fill="#431407"/>
          <circle cx="47" cy="40" r="2.5" fill="#431407"/>
          <path d="M36 46 Q40 49 44 46" stroke="#431407" stroke-width="2.3" fill="none" stroke-linecap="round"/>
        </svg>
      `;
    case 'hard':
      return `
        <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
          <defs>
            <radialGradient id="pHard" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#fbcfe8"/>
              <stop offset="52%" stop-color="#f472b6"/>
              <stop offset="100%" stop-color="#9d174d"/>
            </radialGradient>
          </defs>
          <ellipse cx="40" cy="42" rx="35" ry="11" fill="none" stroke="#fde047" stroke-width="4.5" transform="rotate(-18 40 42)"/>
          <circle cx="40" cy="40" r="21" fill="url(#pHard)"/>
          <path d="M11 50 Q40 60 69 34" fill="none" stroke="#fde047" stroke-width="4.5" stroke-linecap="round"/>
          <circle cx="34" cy="38" r="2.3" fill="#500724"/>
          <circle cx="46" cy="38" r="2.3" fill="#500724"/>
          <path d="M36 44 Q40 47 44 44" stroke="#500724" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        </svg>
      `;
    case 'pro':
      return `
        <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true">
          <defs>
            <radialGradient id="pProHalo" cx="50%" cy="50%" r="50%">
              <stop offset="35%" stop-color="#090d24"/>
              <stop offset="68%" stop-color="#7c3aed"/>
              <stop offset="88%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="rgba(56,189,248,0)"/>
            </radialGradient>
          </defs>
          <circle cx="40" cy="40" r="34" fill="url(#pProHalo)"/>
          <ellipse cx="40" cy="40" rx="34" ry="10" fill="none" stroke="#c4b5fd" stroke-width="3" transform="rotate(-20 40 40)"/>
          <circle cx="40" cy="40" r="16" fill="#0b0f29" stroke="#a78bfa" stroke-width="2.5"/>
          <circle cx="35" cy="38" r="2.4" fill="#fde047"/>
          <circle cx="45" cy="38" r="2.4" fill="#fde047"/>
          <path d="M36 44 Q40 47 44 44" stroke="#38bdf8" stroke-width="2" fill="none" stroke-linecap="round"/>
        </svg>
      `;
  }
}

export const AVATAR_OPTIONS: readonly { id: AvatarId; label: string }[] = [
  { id: 'astronaut', label: '小宇航员' },
  { id: 'bunny', label: '太空兔' },
  { id: 'cat', label: '星际喵' },
  { id: 'bear', label: '火箭熊' },
];

export function renderAvatarSvg(avatarId: AvatarId, size = 36): string {
  const s = `${size}`;
  switch (avatarId) {
    case 'astronaut':
      return `
        <svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="#1e3a8a"/>
          <circle cx="32" cy="32" r="21" fill="#f8fafc"/>
          <rect x="16" y="21" width="32" height="22" rx="11" fill="#0f172a"/>
          <path d="M21 25 Q26 23 30 25" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" fill="none"/>
          <circle cx="26" cy="33" r="2.6" fill="#38bdf8"/>
          <circle cx="38" cy="33" r="2.6" fill="#38bdf8"/>
          <path d="M29 38 Q32 41 35 38" stroke="#fde047" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        </svg>
      `;
    case 'bunny':
      return `
        <svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="#4c1d95"/>
          <ellipse cx="23" cy="18" rx="5.5" ry="13" fill="#fdf2f8" transform="rotate(-10 23 18)"/>
          <ellipse cx="41" cy="18" rx="5.5" ry="13" fill="#fdf2f8" transform="rotate(10 41 18)"/>
          <ellipse cx="23" cy="18" rx="2.8" ry="8" fill="#f472b6" transform="rotate(-10 23 18)"/>
          <ellipse cx="41" cy="18" rx="2.8" ry="8" fill="#f472b6" transform="rotate(10 41 18)"/>
          <circle cx="32" cy="38" r="17" fill="#fdf2f8"/>
          <circle cx="26" cy="36" r="2.5" fill="#1e1b4b"/>
          <circle cx="38" cy="36" r="2.5" fill="#1e1b4b"/>
          <circle cx="32" cy="40" r="2" fill="#f472b6"/>
          <path d="M29 43 Q32 46 35 43" stroke="#1e1b4b" stroke-width="2" fill="none" stroke-linecap="round"/>
        </svg>
      `;
    case 'cat':
      return `
        <svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="#0f766e"/>
          <polygon points="15,32 19,14 31,24" fill="#fde68a"/>
          <polygon points="49,32 45,14 33,24" fill="#fde68a"/>
          <circle cx="32" cy="37" r="18" fill="#fde68a"/>
          <circle cx="25" cy="35" r="2.6" fill="#1c1917"/>
          <circle cx="39" cy="35" r="2.6" fill="#1c1917"/>
          <polygon points="30,39 34,39 32,42" fill="#fb7185"/>
          <path d="M28 44 Q32 47 36 44" stroke="#1c1917" stroke-width="2" fill="none" stroke-linecap="round"/>
        </svg>
      `;
    case 'bear':
      return `
        <svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="#9a3412"/>
          <circle cx="19" cy="21" r="7" fill="#d97706"/>
          <circle cx="45" cy="21" r="7" fill="#d97706"/>
          <circle cx="32" cy="37" r="18" fill="#f59e0b"/>
          <ellipse cx="32" cy="42" rx="8" ry="6" fill="#fef3c7"/>
          <circle cx="25" cy="34" r="2.6" fill="#291300"/>
          <circle cx="39" cy="34" r="2.6" fill="#291300"/>
          <circle cx="32" cy="40" r="2.4" fill="#291300"/>
          <path d="M29 44 Q32 47 35 44" stroke="#291300" stroke-width="2" fill="none" stroke-linecap="round"/>
        </svg>
      `;
  }
}
