// The built-in Keyring mark: a brass key hanging on a ring, on a teal tile.
// Used as the default favicon and as the in-app logo unless replaced in Settings > Branding.
export const KEYRING_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="kr-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#14A3A8"/>
      <stop offset="1" stop-color="#0B4F5C"/>
    </linearGradient>
    <linearGradient id="kr-brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFD978"/>
      <stop offset="1" stop-color="#D99A1E"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#kr-bg)"/>
  <circle cx="23" cy="23" r="11" fill="none" stroke="#E8F6F6" stroke-width="4.5" opacity="0.95"/>
  <g transform="translate(31.5 31.5) rotate(-45)" fill="url(#kr-brass)">
    <path fill-rule="evenodd" d="M0-8a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM0-3a3 3 0 1 0 0 6a3 3 0 1 0 0-6z"/>
    <rect x="-2.25" y="6" width="4.5" height="22" rx="2"/>
    <rect x="1.5" y="18" width="6" height="3.6" rx="1"/>
    <rect x="1.5" y="23.4" width="4.5" height="3.6" rx="1"/>
  </g>
  <path d="M30.1 25.4a11 11 0 0 1-4.6 6.6" fill="none" stroke="#E8F6F6" stroke-width="4.5" stroke-linecap="round" opacity="0.95"/>
</svg>`;
