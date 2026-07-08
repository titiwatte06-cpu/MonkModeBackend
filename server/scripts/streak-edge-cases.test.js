import { calculateStreak } from '../src/services/streak.service.js';

const getBangkokTodayKey = () => {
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

const shiftDateKey = (dateKey, days) => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const todayKey = getBangkokTodayKey();
const daysAgo = (days) => shiftDateKey(todayKey, -days);

const activities = [
  { id: 1, name: 'Daily reading' },
  { id: 2, name: 'Workout' },
  { id: 3, name: 'Never logged' },
];

const logs = [
  // Activity 1: logged for 3 consecutive days through yesterday.
  { activity_id: 1, log_date: daysAgo(1) },
  { activity_id: 1, log_date: daysAgo(2) },
  { activity_id: 1, log_date: daysAgo(3) },

  // Duplicate activity/date row simulates a repeated check-in attempt.
  // In the real DB this is prevented by UNIQUE(activity_id, log_date)
  // plus ON CONFLICT DO NOTHING. The streak service should not double-count it.
  { activity_id: 1, log_date: daysAgo(1) },

  // Older logs before a full-miss day should not count toward current streak.
  { activity_id: 1, log_date: daysAgo(5) },
  { activity_id: 1, log_date: daysAgo(6) },

  // Activity 2: logged yesterday and 2 days ago, but missed 3 days ago.
  // Since activity 1 was logged 3 days ago, this is a partial day:
  // activity 2 breaks, activity 1 continues.
  { activity_id: 2, log_date: daysAgo(1) },
  { activity_id: 2, log_date: daysAgo(2) },

  // Older logs before the full-miss day.
  { activity_id: 2, log_date: daysAgo(5) },
  { activity_id: 2, log_date: daysAgo(6) },
];

const expectedStreaks = new Map([
  [1, 3],
  [2, 2],
  [3, 0],
]);

const results = activities.map((activity) => {
  const actual = calculateStreak(activity.id, logs, { todayKey });
  const expected = expectedStreaks.get(activity.id);

  return {
    activity: activity.name,
    expected,
    actual,
    pass: actual === expected,
  };
});

const hasTodayLog = logs.some((log) => log.log_date === todayKey);
const fullMissDate = daysAgo(4);
const partialMissDate = daysAgo(3);

console.log('\nStreak edge case test plan');
console.log('==========================');
console.log(`Bangkok today: ${todayKey}`);
console.log(`Today has no logs: ${hasTodayLog ? 'NO' : 'YES'}`);
console.log(`Partial day: ${partialMissDate} (activity 1 logged, activity 2 missed)`);
console.log(`Full-miss day: ${fullMissDate} (zero logs across all activities)`);

console.table(results);

const failedResults = results.filter((result) => !result.pass);

if (hasTodayLog) {
  console.error('FAIL: This test data should not include any logs for today.');
  process.exitCode = 1;
}

if (failedResults.length > 0) {
  console.error('FAIL: Streak edge case expectations did not match actual results.');
  process.exitCode = 1;
}

if (!hasTodayLog && failedResults.length === 0) {
  console.log('PASS: All streak edge case expectations matched.');
}
