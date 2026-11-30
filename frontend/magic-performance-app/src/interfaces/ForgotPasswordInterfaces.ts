export interface ForgotPasswordPageProps {
  onBackToLogin: () => void;
}

export interface ForgotPasswordForm {
  email: string;
}

export interface FormErrors {
  email?: string;
  general?: string;
}