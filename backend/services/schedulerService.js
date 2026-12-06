import ScheduledPost from "../models/ScheduledPost.js";
import { publishScheduledPost } from "./social/socialPublisher.js";

let schedulerStarted = false;

export function startScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  setInterval(processDueScheduledPosts, Number(process.env.SCHEDULER_INTERVAL_MS) || 60000);
}

export async function processDueScheduledPosts() {
  const now = new Date();

  const duePost = await ScheduledPost.findOneAndUpdate(
    {
      status: "scheduled",
      scheduledAt: { $lte: now },
    },
    {
      $set: {
        status: "publishing",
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

    duePost.status = "published";
    duePost.platformPostId = result.platformPostId || "";
    duePost.publishedAt = new Date();
    await duePost.save();
  } catch (error) {
    duePost.status = "failed";
    duePost.errorMessage = error.message || "Failed to publish scheduled post.";
    await duePost.save();
  }
}
