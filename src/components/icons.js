/**
 * RupeeOS Brand Mark, Navigation Icons & Empty-State Illustrations
 * Solid-colour geometric SVGs — zero gradients, restrained fintech clarity.
 */

/**
 * Returns an inline SVG of the standalone RupeeOS geometric orbital + growth + ₹ mark.
 * @param {number} [size=36]
 * @returns {string}
 */
export function getBrandMarkSvg(size = 24) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
  <path d="M12 3v18" />
  <path d="M3 12h18" />
  <path d="M5.64 5.64l12.72 12.72" />
  <path d="M18.36 5.64L5.64 18.36" />
</svg>`;
}

const NAV_ICON_PATHS = {
  dashboard:
    '<rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />',
  transactions:
    '<path d="M7 16V4m0 0L3 8m4-4 4 4" /><path d="M17 8v12m0 0 4-4m-4 4-4-4" />',
  budgets:
    '<circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" />',
  categories:
    '<path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.59-8.59a1 1 0 0 0 0-1.41L12 2Z" /><circle cx="7.5" cy="7.5" r="1.25" />',
  reports:
    '<path d="M3 3v18h18" /><path d="M8 17v-5" /><path d="M13 17V9" /><path d="M18 17V6" />',
  assistant:
    '<path d="M12 3v3" /><path d="M12 18v3" /><path d="M3 12h3" /><path d="M18 12h3" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1.5" />',
  settings:
    '<circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />',
  plus:
    '<path d="M12 5v14" /><path d="M5 12h14" />',
  search:
    '<circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />',
  download:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" />',
  upload:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" />',
  sparkles:
    '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3Z" />',
  bell:
    '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" />',
  wallet:
    '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" /><path d="M3 7h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4a2 2 0 0 1 0-4h4" /><circle cx="15.5" cy="13" r="0.75" />',
  'credit-card':
    '<rect x="2" y="5" width="20" height="14" rx="2.5" /><path d="M2 10h20" /><path d="M6 15h4" />',
  'trending-up':
    '<path d="M22 7 13.5 15.5 8.5 10.5 2 17" /><path d="M16 7h6v6" />',
  'trending-down':
    '<path d="M22 17 13.5 8.5 8.5 13.5 2 7" /><path d="M16 17h6v-6" />',
  'piggy-bank':
    '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5Z" /><path d="M2 9v1c0 1.1.9 2 2 2h1" /><path d="M16 11h.01" />',
  shield:
    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" />',
  calendar:
    '<rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" />',
  print:
    '<path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" rx="1" />',
  refresh:
    '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" /><path d="M16 16h5v5" />',
  trash:
    '<path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M10 11v6" /><path d="M14 11v6" />',
  edit:
    '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z" />',
  send:
    '<path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" />',
  sun:
    '<circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />',
  moon:
    '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />',
  'chevron-down':
    '<path d="m6 9 6 6 6-6" />',
  'log-out':
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />',
  'more-horizontal':
    '<circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />',
  'arrow-up-right':
    '<path d="M7 17 17 7" /><path d="M7 7h10v10" />',
  'arrow-right':
    '<path d="M5 12h14" /><path d="m12 5 7 7-7 7" />',
  'plus-circle':
    '<circle cx="12" cy="12" r="9" /><path d="M12 8v8" /><path d="M8 12h8" />',
  'more-vertical':
    '<circle cx="12" cy="5" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="12" cy="19" r="1.2" />',
  utensils:
    '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" /><path d="M7 2v20" /><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />',
  zap:
    '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />',
  car:
    '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" />',
  'book-open':
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />',
  film:
    '<rect width="18" height="18" x="3" y="3" rx="2" /><path d="M7 3v18" /><path d="M3 7.5h4" /><path d="M3 12h18" /><path d="M3 16.5h4" /><path d="M17 3v18" /><path d="M17 7.5h4" /><path d="M17 16.5h4" />',
  'shopping-bag':
    '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" />',
  heart:
    '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />',
  target:
    '<circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" />',
  tag:
    '<path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.59-8.59a1 1 0 0 0 0-1.41L12 2Z" /><circle cx="7.5" cy="7.5" r="1.25" />',
};

/**
 * Returns a crisp monochrome SVG icon for any RupeeOS category name (replaces OS emojis).
 * @param {string} categoryName
 * @param {number} [size=16]
 * @returns {string}
 */
export function getCategoryIconSvg(categoryName, size = 16) {
  const key = String(categoryName || '').trim().toLowerCase();
  let iconName = 'tag';
  if (key.includes('overall') || key.includes('budget')) iconName = 'target';
  else if (key.includes('food') || key.includes('dining') || key.includes('grocer')) iconName = 'utensils';
  else if (key.includes('bill') || key.includes('utilit') || key.includes('electric')) iconName = 'zap';
  else if (key.includes('travel') || key.includes('transport') || key.includes('commute')) iconName = 'car';
  else if (key.includes('educat') || key.includes('book') || key.includes('course')) iconName = 'book-open';
  else if (key.includes('entertain') || key.includes('movie') || key.includes('media')) iconName = 'film';
  else if (key.includes('shop')) iconName = 'shopping-bag';
  else if (key.includes('health') || key.includes('med')) iconName = 'heart';
  else if (key.includes('salary') || key.includes('income') || key.includes('freelance')) iconName = 'wallet';
  return getNavIcon(iconName, size);
}

/**
 * Returns a crisp 24x24 viewBox stroke SVG icon for UI navigation and actions.
 * @param {string} name
 * @param {number} [size=18]
 * @returns {string}
 */
export function getNavIcon(name, size = 18) {
  const inner = NAV_ICON_PATHS[name] || '<circle cx="12" cy="12" r="7" />';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

/**
 * Returns a solid-colour dark fintech SVG illustration (~160x120) for empty states.
 * @param {'no-transactions' | 'no-budgets' | 'no-search-results' | 'empty-reports'} kind
 * @returns {string}
 */
export function getEmptyStateIllustration(kind) {
  if (kind === 'no-budgets') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="160" height="120" fill="none" aria-hidden="true">
      <ellipse cx="80" cy="62" rx="54" ry="20" transform="rotate(-18 80 62)" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="6 5" />
      <circle cx="80" cy="60" r="34" fill="#141418" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.5" />
      <circle cx="80" cy="60" r="26" stroke="#27272A" stroke-width="5" />
      <path d="M 80 34 A 26 26 0 0 1 106 60" stroke="#FAFAFA" stroke-width="4.5" stroke-linecap="round" />
      <path d="M 102 74 A 26 26 0 0 1 65 81" stroke="#A1A1AA" stroke-width="4" stroke-linecap="round" stroke-opacity="0.85" />
      <path d="M 74 52 H 86 M 74 57 H 85 M 77.5 52 C 81.5 52, 83 54.2, 83 57 C 83 60, 80.5 62.2, 75 62.2 L 84 70" stroke="#FAFAFA" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`;
  }

  if (kind === 'no-search-results') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="160" height="120" fill="none" aria-hidden="true">
      <rect x="34" y="28" width="76" height="58" rx="10" fill="#141418" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.4" />
      <rect x="44" y="40" width="40" height="6" rx="3" fill="#FFFFFF" fill-opacity="0.28" />
      <rect x="44" y="53" width="54" height="5" rx="2.5" fill="#FFFFFF" fill-opacity="0.18" />
      <rect x="44" y="65" width="32" height="5" rx="2.5" fill="#A1A1AA" fill-opacity="0.22" />
      <circle cx="96" cy="64" r="20" fill="#09090B" stroke="#FAFAFA" stroke-width="2.4" />
      <path d="M 110 78 L 125 93" stroke="#FAFAFA" stroke-width="3.2" stroke-linecap="round" />
      <path d="M 90 58 L 102 70 M 102 58 L 90 70" stroke="#A1A1AA" stroke-width="2" stroke-linecap="round" />
    </svg>`;
  }

  if (kind === 'empty-reports') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="160" height="120" fill="none" aria-hidden="true">
      <rect x="28" y="24" width="104" height="72" rx="12" fill="#141418" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.4" />
      <path d="M 40 80 H 120" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.2" />
      <rect x="46" y="62" width="10" height="18" rx="3" fill="#71717A" fill-opacity="0.65" />
      <rect x="64" y="52" width="10" height="28" rx="3" fill="#A1A1AA" fill-opacity="0.7" />
      <rect x="82" y="58" width="10" height="22" rx="3" fill="#D4D4D8" fill-opacity="0.65" />
      <rect x="100" y="42" width="10" height="38" rx="3" fill="#FAFAFA" fill-opacity="0.85" />
      <path d="M 44 60 C 58 58, 68 45, 84 48 C 96 50, 106 38, 118 33" stroke="#FAFAFA" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 4" />
    </svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="160" height="120" fill="none" aria-hidden="true">
    <rect x="34" y="24" width="92" height="72" rx="12" fill="#141418" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.4" />
    <circle cx="52" cy="44" r="9" fill="#FFFFFF" fill-opacity="0.12" stroke="#FAFAFA" stroke-width="1.4" />
    <path d="M 49 40 H 55 M 49 43 H 54.5 M 51 40 C 53 40, 53.8 41.2, 53.8 43 C 53.8 44.5, 52.4 45.6, 49.5 45.6 L 54.2 49.5" stroke="#FAFAFA" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="68" y="39" width="44" height="5" rx="2.5" fill="#FAFAFA" fill-opacity="0.22" />
    <rect x="68" y="48" width="28" height="4" rx="2" fill="#FFFFFF" fill-opacity="0.28" />
    <path d="M 46 66 H 114" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1.2" stroke-dasharray="4 4" />
    <rect x="46" y="75" width="38" height="5" rx="2.5" fill="#A1A1AA" fill-opacity="0.35" />
    <rect x="94" y="75" width="20" height="5" rx="2.5" fill="#FAFAFA" fill-opacity="0.45" />
  </svg>`;
}
