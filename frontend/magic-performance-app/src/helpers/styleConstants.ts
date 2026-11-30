/**
 * Shared style constants for MUI `sx` props.
 * Centralises the CSS-variable strings and common spacing/border values
 * that are repeated across multiple components and pages.
 */

// ── CSS variable strings ──────────────────────────────────────────────────

export const TRANSITION_THEME = 'var(--transition-theme)';

export const BORDER_PRIMARY = '1px solid var(--border-primary)';
export const BORDER_PRIMARY_REM = '0.0625rem solid var(--border-primary)';

export const SHADOW_SOFT = 'var(--shadow-soft)';
export const SHADOW_STRONG = 'var(--shadow-strong)';

export const ACCENT_GRADIENT = 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)';

// ── Border radius tokens ──────────────────────────────────────────────────

export const BORDER_RADIUS_CARD = '12px';
export const BORDER_RADIUS_DIALOG = '20px';
export const BORDER_RADIUS_SECTION = '1.5rem';

// ── Common accent colours (same values as STATUS_COLORS but semantic names) ─

export const COLOR_ACCENT_BLUE = '#60a5fa';
export const COLOR_ACCENT_BLUE_HOVER = '#3b82f6';
export const COLOR_ACCENT_GREEN = '#4ade80';
export const COLOR_ACCENT_RED = '#f87171';

// ── Reusable dialog-section sx objects ───────────────────────────────────

/** Standard page Container spacing */
export const PAGE_CONTAINER_SX = {
  backgroundColor: 'var(--bg-primary)',
  transition: TRANSITION_THEME,
  pt: { xs: 2, sm: 3, md: 4 },
  pb: { xs: 2, sm: 3, md: 4 },
} as const;

/** Card / paper within a page (spread and add padding per page) */
export const PAGE_CARD_SX = {
  borderRadius: BORDER_RADIUS_SECTION,
  margin: { xs: 0.5, sm: 2 },
  backgroundColor: 'var(--surface-primary)',
  border: BORDER_PRIMARY_REM,
  boxShadow: SHADOW_SOFT,
  transition: TRANSITION_THEME,
} as const;

/** Dialog Paper override (used via `PaperProps`) */
export const DIALOG_PAPER_SX = {
  '& .MuiDialog-paper': {
    backgroundColor: 'var(--surface-primary)',
    border: BORDER_PRIMARY,
    borderRadius: 'var(--radius-xl)',
    boxShadow: SHADOW_STRONG,
  },
} as const;

/** Gradient header bar inside dialogs */
export const DIALOG_TITLE_SX = {
  background: ACCENT_GRADIENT,
  borderBottom: BORDER_PRIMARY_REM,
  py: 2.5,
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
} as const;

/** Standard DialogContent spacing */
export const DIALOG_CONTENT_SX = { px: 3, pt: 3, pb: 1 } as const;

/** Standard DialogActions spacing */
export const DIALOG_ACTIONS_SX = { px: 3, py: 2.5, gap: 1.5 } as const;

/** Primary action button (save / confirm) */
export const PRIMARY_BUTTON_SX = {
  backgroundColor: COLOR_ACCENT_BLUE,
  color: '#000',
  fontWeight: 600,
  textTransform: 'none',
  borderRadius: '10px',
  px: 3,
  '&:hover': { backgroundColor: COLOR_ACCENT_BLUE_HOVER },
} as const;

/** Outlined text-field / select theming */
export const FIELD_SX = {
  '& .MuiOutlinedInput-root': {
    backgroundColor: 'var(--surface-secondary)',
    borderRadius: '12px',
    '& fieldset': { borderColor: 'var(--border-primary)' },
    '&:hover fieldset': { borderColor: 'var(--accent-primary)' },
    '&.Mui-focused fieldset': { borderColor: 'var(--accent-primary)' },
  },
  '& .MuiOutlinedInput-input': { color: 'var(--text-primary)' },
  '& .MuiInputLabel-root': { color: 'var(--text-secondary)' },
  '& .MuiSelect-icon': { color: 'var(--text-secondary)' },
} as const;
