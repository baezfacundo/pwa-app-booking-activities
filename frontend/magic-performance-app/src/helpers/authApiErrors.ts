type ApiErrorResponse = {
  error?: string;
  message?: string;
  details?: string[] | string;
};

type HttpError = {
  message?: string;
  response?: {
    status?: number;
    data?: ApiErrorResponse;
  };
};

export function getLoginErrorMessage(error: unknown): string {
  const httpError = error as HttpError;
  const status = httpError.response?.status;
  const responseData = httpError.response?.data;
  const apiErrorMessage = responseData?.error || responseData?.message;

  if (status === 401) {
    return apiErrorMessage || 'Credenciales inválidas. Por favor verifica tu email y contraseña.';
  }

  if (status === 400) {
    return apiErrorMessage || 'Datos de inicio de sesión inválidos.';
  }

  return apiErrorMessage || httpError.message || 'Error al iniciar sesión. Por favor intenta nuevamente.';
}

export function getRegistrationErrorMessage(error: unknown): string {
  const httpError = error as HttpError;
  const responseData = httpError.response?.data;
  const details = Array.isArray(responseData?.details)
    ? responseData.details.join(' ')
    : responseData?.details;
  const rawError = details || responseData?.error || responseData?.message;
  const businessErrorMessages: Record<string, string> = {
    EMAIL_ALREADY_EXISTS: 'El email ya está registrado. Intentá iniciar sesión o usar otro email.',
  };

  if (rawError && businessErrorMessages[rawError]) {
    return businessErrorMessages[rawError];
  }

  return rawError || 'Hubo un problema al crear tu cuenta. Por favor, inténtalo nuevamente.';
}