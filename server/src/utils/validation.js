export const ALLOWED_ACTIVITY_CATEGORIES = [
  'workout',
  'reading',
  'hygiene',
  'other',
];

const MAX_ACTIVITY_NAME_LENGTH = 100;

export const isValidIntegerId = (value) => {
  return (
    /^\d+$/.test(String(value))
    && Number.isSafeInteger(Number(value))
    && Number(value) > 0
  );
};

export const validateActivityName = (name, { required = true } = {}) => {
  if (name === undefined) {
    return required ? 'Activity name is required' : null;
  }

  if (typeof name !== 'string') {
    return 'Activity name must be a string';
  }

  const trimmedName = name.trim();

  if (!trimmedName) {
    return 'Activity name cannot be empty';
  }

  if (trimmedName.length > MAX_ACTIVITY_NAME_LENGTH) {
    return `Activity name must be ${MAX_ACTIVITY_NAME_LENGTH} characters or less`;
  }

  return null;
};

export const validateActivityCategory = (
  category,
  { required = true } = {}
) => {
  if (category === undefined) {
    return required ? 'Activity category is required' : null;
  }

  if (typeof category !== 'string') {
    return 'Activity category must be a string';
  }

  if (!ALLOWED_ACTIVITY_CATEGORIES.includes(category)) {
    return `Activity category must be one of: ${ALLOWED_ACTIVITY_CATEGORIES.join(', ')}`;
  }

  return null;
};

export const isValidIsoDateKey = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
  );
};

export const getTodayDateKey = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const dateParts = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value])
  );

  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
};

export const validateLogDate = (logDate, { required = true } = {}) => {
  if (logDate === undefined) {
    return required ? 'log_date is required' : null;
  }

  if (!isValidIsoDateKey(logDate)) {
    return 'log_date must be a valid date string in YYYY-MM-DD format';
  }

  if (logDate > getTodayDateKey()) {
    return 'log_date cannot be in the future';
  }

  return null;
};
