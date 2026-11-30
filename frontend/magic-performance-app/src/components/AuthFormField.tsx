import { TextField, InputAdornment } from '@mui/material';
import type { ReactNode } from 'react';
import type { TextFieldProps } from '@mui/material/TextField';
import { AUTH_TEXT_FIELD_SX } from '../helpers/authStyles';

interface AuthFormFieldProps extends Omit<TextFieldProps, 'variant'> {
  startIcon?: ReactNode;
  endAdornment?: ReactNode;
}

function AuthFormField({
  startIcon,
  endAdornment,
  sx,
  InputProps,
  className = 'themed-input',
  ...rest
}: AuthFormFieldProps) {
  return (
    <TextField
      fullWidth
      variant="outlined"
      className={className}
      InputProps={{
        ...InputProps,
        startAdornment: startIcon ? (
          <InputAdornment position="start">{startIcon}</InputAdornment>
        ) : InputProps?.startAdornment,
        endAdornment: endAdornment ?? InputProps?.endAdornment,
      }}
      sx={{ ...AUTH_TEXT_FIELD_SX, ...sx }}
      {...rest}
    />
  );
}

export default AuthFormField;