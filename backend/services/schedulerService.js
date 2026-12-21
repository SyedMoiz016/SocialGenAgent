import ScheduledPost from "../models/ScheduledPost.js";
import { publishScheduledPost } from "./social/socialPublisher.js";

let schedulerStarted = false;
const STALE_PUBLISHING_MS = 15 * 60 * 1000;
const DEFAULT_RETRY_DELAY_MS = 5 * 60 * 1000;

export function startScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const interval = setInterval(processDueScheduledPosts, Number(process.env.SCHEDULER_INTERVAL_MS) || 60000);
  interval.unref?.();
  processDueScheduledPosts().catch((error) => console.error("Scheduler startup tick failed:", error.message));
}

export async function processDueScheduledPosts() {
  const now = new Date();

  await ScheduledPost.updateMany(
    {
      status: "publishing",
      lastAttemptAt: { $lte: new Date(now.getTime() - STALE_PUBLISHING_MS) },
    },
    {
      $set: {
        status: "scheduled",
        nextAttemptAt: now,
        errorMessage: "Recovered after an interrupted publishing attempt.",
      },
    }
  );

  for (let processed = 0; processed < 20; processed += 1) {
    const duePost = await ScheduledPost.findOneAndUpdate(
      {
        status: "scheduled",
        scheduledAt: { $lte: now },
        $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: now } }],
      },
      {
        $set: {
          status: "publishing",
          lastAttemptAt: now,
          errorMessage: "",
        },
      },
      {
        new: true,
        sort: { scheduledAt: 1 },
      }
    );

    if (!duePost) return;

    try {
      const result = await publishScheduledPost(duePost);

      await ScheduledPost.updateOne(
        { _id: duePost._id, status: "publishing" },
        {
          $set: {
            status: "published",
            platformPostId: result.platformPostId || "",
            publishedAt: new Date(),
            nextAttemptAt: null,
            errorMessage: "",
          },
        }
      );
    } catch (error) {
      const retryable = Number(error.statusCode || 0) === 429 || Number(error.statusCode || 0) >= 500 || !error.statusCode;
      const nextRetryCount = Number(duePost.retryCount || 0) + 1;
      const shouldRetry = retryable && nextRetryCount <= Number(duePost.maxRetries || 3);
      const update = shouldRetry
        ? {
          status: "scheduled",
          retryCount: nextRetryCount,
          nextAttemptAt: new Date(Date.now() + DEFAULT_RETRY_DELAY_MS * nextRetryCount),
          errorMessage: `Temporary publishing failure. Retry ${nextRetryCount} scheduled.`,
        }
        : {
          status: "failed",
          retryCount: nextRetryCount,
          nextAttemptAt: null,
          errorMessage: error.message || "Failed to publish scheduled post.",
        };

      await ScheduledPost.updateOne(
        { _id: duePost._id, status: "publishing" },
        { $set: update }
      );
    }
  }
}
