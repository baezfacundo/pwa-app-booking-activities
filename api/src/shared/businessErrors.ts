export const BusinessErrors = {
    EMAIL_ALREADY_EXISTS: { code: 'EMAIL_ALREADY_EXISTS', message: 'Email already exists' },
    WEEKLY_LIMIT_NOT_DEFINED: { code: 'WEEKLY_LIMIT_NOT_DEFINED', message: 'User weekly limit is not defined' },
    WEEKLY_BOOKING_LIMIT_REACHED: { code: 'WEEKLY_BOOKING_LIMIT_REACHED', message: 'Weekly booking limit reached' },
    DAILY_BOOKING_LIMIT_REACHED: { code: 'DAILY_BOOKING_LIMIT_REACHED', message: 'Daily booking limit reached' },
    BOOKING_ALREADY_EXISTS: { code: 'BOOKING_ALREADY_EXISTS', message: 'Booking already exists' },
    SLOT_FULL: { code: 'SLOT_FULL', message: 'Selected slot is full' },
    SLOT_NOT_AVAILABLE: { code: 'SLOT_NOT_AVAILABLE', message: 'Selected slot is not available' },
    INVALID_SLOT_FORMAT: { code: 'INVALID_SLOT_FORMAT', message: "fromSlot must be in format 'YYYY-MM-DD|HH:MM'" }
}
