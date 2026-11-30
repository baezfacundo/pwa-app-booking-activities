import { isValidEmail } from './emailValidation';
import { VALIDATION_MESSAGES } from './constants';
import { calculateAge } from './dayUtils';

export interface LoginValidationResult {
  emailError: string;
  passwordError: string;
}

export interface RegisterFormData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  birthDate: string;
}

export interface RegisterValidationResult {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  birthDate: string;
}

export function getEmailValidationError(email: string): string {
  if (!email) {
    return VALIDATION_MESSAGES.EMAIL_REQUIRED;
  }

  if (!isValidEmail(email)) {
    return VALIDATION_MESSAGES.EMAIL_INVALID;
  }

  return '';
}

export function getOptionalEmailValidationError(email: string): string {
  if (!email) {
    return '';
  }

  return isValidEmail(email) ? '' : VALIDATION_MESSAGES.EMAIL_INVALID;
}

export function getPasswordMinLengthValidationError(password: string, minLength: number): string {
  if (!password) {
    return VALIDATION_MESSAGES.PASSWORD_REQUIRED;
  }

  if (password.length < minLength) {
    return minLength === 8
      ? VALIDATION_MESSAGES.PASSWORD_MIN_LENGTH_8
      : VALIDATION_MESSAGES.PASSWORD_MIN_LENGTH_6;
  }

  return '';
}

export function validateLoginForm(email: string, password: string): LoginValidationResult {
  return {
    emailError: getEmailValidationError(email),
    passwordError: getPasswordMinLengthValidationError(password, 6),
  };
}

export function validateRegisterForm(formData: RegisterFormData): RegisterValidationResult {
  const errors: RegisterValidationResult = {
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    birthDate: '',
  };

  if (!formData.firstName.trim()) {
    errors.firstName = VALIDATION_MESSAGES.FIRST_NAME_REQUIRED;
  }

  if (!formData.lastName.trim()) {
    errors.lastName = VALIDATION_MESSAGES.LAST_NAME_REQUIRED;
  }

  errors.email = getEmailValidationError(formData.email);
  errors.password = getPasswordMinLengthValidationError(formData.password, 8);

  if (!formData.confirmPassword) {
    errors.confirmPassword = VALIDATION_MESSAGES.PASSWORD_CONFIRM;
  } else if (formData.password !== formData.confirmPassword) {
    errors.confirmPassword = VALIDATION_MESSAGES.PASSWORD_MISMATCH;
  }

  if (!formData.birthDate) {
    errors.birthDate = VALIDATION_MESSAGES.BIRTH_DATE_REQUIRED;
  } else if (calculateAge(formData.birthDate) < 13) {
    errors.birthDate = VALIDATION_MESSAGES.MIN_AGE_REGISTER;
  }

  return errors;
}