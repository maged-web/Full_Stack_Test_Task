// Mirrored from backend/src/common/validation.ts — keep these in sync with that file.
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 64
export const NAME_MIN = 3
export const NAME_MAX = 50
export const EMAIL_MAX = 254
