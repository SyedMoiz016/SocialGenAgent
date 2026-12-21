import ScheduledPost from "../models/ScheduledPost.js";

export const SCHEDULER_TIMEZONE = "Asia/Karachi";

const PLATFORMS = ["facebook", "instagram", "linkedin", "twitter"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// These are explicitly suggestions, not claimed historical results. They are
// used only until the workspace has published posts with real metrics.
const SUGGESTED_WINDOWS = {
  facebook: { weekday: 19, weekend: 14 },
  instagram: { weekday: 20, weekend: 12 },
  linkedin: { weekday: 10, weekend: 11 },
  twitter: { weekday: 18, weekend: 13 },
};

function getLocalParts(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHEDULER_TIMEZONE,
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const dayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(values.weekday);
  return {
    dayIndex: dayIndex === -1 ? 0 : dayIndex,
    hour: Number(values.hour),
  };
}

function formatHour(hour) {
  const normalized = ((hour % 24) + 24) % 24;
  const suffix = normalized >= 12 ? "PM" : "AM";
  const display = normalized % 12 || 12;
  return `${display}:00 ${suffix}`;
}

function formatWindow(startHour) {
  return `${formatHour(startHour)} - ${formatHour(startHour + 2)}`;
}

function normalizePlatform(platform) {
  return platform === "x" ? "twitter" : String(platform || "").toLowerCase();
}

function emptyDay(dayIndex) {
  return {
    dayIndex,
    dayName: DAY_NAMES[dayIndex],
    bestTime: null,
    topTimes: [],
    estimated: true,
    sampleCount: 0,
  };
}

function createSuggestedDay(dayIndex, platform) {
  const base = SUGGESTED_WINDOWS[platform]?.[dayIndex === 0 || dayIndex === 6 ? "weekend" : "weekday"] || 18;
  const topTimes = [base, base - 2, base + 2].map((startHour) => ({
    startHour,
    label: formatWindow(startHour),
    estimated: true,
    sampleCount: 0,
  }));

  return {
    dayIndex,
    dayName: DAY_NAMES[dayIndex],
    bestTime: topTimes[0],
    topTimes,
    estimated: true,
    sampleCount: 0,
  };
}

export async function getPeakHours({ userId, platform = "all" }) {
  const requestedPlatforms = platform === "all" ? PLATFORMS : [normalizePlatform(platform)].filter((item) => PLATFORMS.includes(item));
  const posts = await ScheduledPost.find({
    userId,
    status: "published",
    "engagement.hasData": true,
    platform: { $in: requestedPlatforms },
  }).select("platform publishedAt engagement").lean();

  const groups = new Map();
  posts.forEach((post) => {
    if (!post.publishedAt) return;
    const { dayIndex, hour } = getLocalParts(post.publishedAt);
    const bucketStart = Math.floor(hour / 2) * 2;
    const key = `${normalizePlatform(post.platform)}:${dayIndex}:${bucketStart}`;
    const current = groups.get(key) || {
      platform: normalizePlatform(post.platform),
      dayIndex,
      startHour: bucketStart,
      interactions: 0,
      reach: 0,
      samples: 0,
    };
    const engagement = post.engagement || {};
    current.interactions += Number(engagement.likes || 0)
      + Number(engagement.comments || 0) * 2
      + Number(engagement.shares || 0) * 3;
    current.reach += Number(engagement.reach || 0);
    current.samples += 1;
    groups.set(key, current);
  });

  const grouped = [...groups.values()];
  const maxRate = Math.max(...grouped.map((group) => group.interactions / Math.max(group.reach, 1)), 1);
  const maxReach = Math.max(...grouped.map((group) => group.reach), 1);
  const byPlatform = {};

  requestedPlatforms.forEach((currentPlatform) => {
    const days = Array.from({ length: 7 }, (_, dayIndex) => emptyDay(dayIndex));
    const platformGroups = grouped
      .filter((group) => group.platform === currentPlatform)
      .map((group) => ({
        ...group,
        score: ((group.interactions / Math.max(group.reach, 1)) / maxRate) * 0.7
          + (group.reach / maxReach) * 0.3,
      }));
    let bestHistoricalDay = null;

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const dayGroups = platformGroups
        .filter((group) => group.dayIndex === dayIndex)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      if (!dayGroups.length) {
        days[dayIndex] = createSuggestedDay(dayIndex, currentPlatform);
        continue;
      }

      if (!bestHistoricalDay || dayGroups[0].score > bestHistoricalDay.score) {
        bestHistoricalDay = { dayIndex, dayName: DAY_NAMES[dayIndex], score: dayGroups[0].score };
      }

      const topTimes = dayGroups.map((group) => ({
        startHour: group.startHour,
        label: formatWindow(group.startHour),
        estimated: false,
        sampleCount: group.samples,
      }));
      days[dayIndex] = {
        dayIndex,
        dayName: DAY_NAMES[dayIndex],
        bestTime: topTimes[0],
        topTimes,
        estimated: false,
        sampleCount: dayGroups.reduce((total, group) => total + group.samples, 0),
      };
    }

    byPlatform[currentPlatform] = {
      platform: currentPlatform,
      dataAvailable: platformGroups.length > 0,
      bestDay: bestHistoricalDay ? { dayIndex: bestHistoricalDay.dayIndex, dayName: bestHistoricalDay.dayName } : null,
      days,
    };
  });

  return {
    timezone: SCHEDULER_TIMEZONE,
    historicalPostCount: posts.length,
    platforms: byPlatform,
  };
}

export function getPeakDayForDate(recommendations, date) {
  const localDay = getLocalParts(new Date(date)).dayIndex;
  return recommendations?.days?.[localDay] || createSuggestedDay(localDay, recommendations?.platform || "instagram");
}
