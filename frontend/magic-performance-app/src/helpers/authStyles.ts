export const AUTH_TEXT_FIELD_SX = {
  '& .MuiOutlinedInput-root': {
    backgroundColor: 'var(--surface-secondary)',
    borderRadius: '12px',
    '& fieldset': {
      borderColor: 'var(--border-primary)',
      borderRadius: '12px',
    },
    '&:hover fieldset': {
      borderColor: 'var(--border-accent)',
    },
    '&.Mui-focused fieldset': {
      borderColor: 'var(--color-primary)',
    },
    '& input': {
      color: 'var(--text-primary)',
    },
  },
  '& .MuiFormLabel-root': {
    color: 'var(--text-secondary)',
  },
  '& .MuiFormHelperText-root': {
    color: 'var(--color-error)',
  },
} as const;