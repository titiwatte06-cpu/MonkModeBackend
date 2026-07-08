const toDateKey = (value) => {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return String(value).slice(0, 10);
};

const shiftDateKey = (dateKey, days) => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const getTodayKey = () => new Date().toISOString().slice(0, 10);

export const calculateStreak = (activityId, logs = [], options = {}) => {
  const todayKey = options.todayKey || getTodayKey();
  const normalizedActivityId = String(activityId);

  const globalLogDates = new Set();
  const activityLogDates = new Set();

  logs.forEach((log) => {
    const logDate = toDateKey(log.log_date);

    globalLogDates.add(logDate);

    if (String(log.activity_id) === normalizedActivityId) {
      activityLogDates.add(logDate);
    }
  });

  const startDateKey = options.endDateKey
    || (globalLogDates.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1));

  let streak = 0;
  let cursorDateKey = startDateKey;

  while (activityLogDates.has(cursorDateKey)) {
    streak += 1;
    cursorDateKey = shiftDateKey(cursorDateKey, -1);
  }

  return streak;
};
