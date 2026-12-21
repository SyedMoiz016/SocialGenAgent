import assert from "node:assert/strict";
import test from "node:test";
import ScheduledPost from "../models/ScheduledPost.js";
import { getPeakHours } from "../services/peakHoursService.js";

const originalFind = ScheduledPost.find;

test("peak hours return clearly labelled suggestions without historical data", async () => {
  ScheduledPost.find = () => ({
    select() {
      return this;
    },
    async lean() {
      return [];
    },
  });

  try {
    const result = await getPeakHours({ userId: "user-1", platform: "instagram" });
    assert.equal(result.historicalPostCount, 0);
    assert.equal(result.platforms.instagram.dataAvailable, false);
    assert.equal(result.platforms.instagram.days.length, 7);
    assert.equal(result.platforms.instagram.days.every((day) => day.estimated), true);
    assert.equal(result.platforms.instagram.days[0].sampleCount, 0);
  } finally {
    ScheduledPost.find = originalFind;
  }
});

test("peak hours use real published engagement data when available", async () => {
  ScheduledPost.find = () => ({
    select() {
      return this;
    },
    async lean() {
      return [{
        platform: "instagram",
        publishedAt: new Date("2026-06-01T14:00:00.000Z"),
        engagement: { hasData: true, likes: 50, comments: 5, shares: 2, reach: 500 },
      }];
    },
  });

  try {
    const result = await getPeakHours({ userId: "user-1", platform: "instagram" });
    assert.equal(result.historicalPostCount, 1);
    assert.equal(result.platforms.instagram.dataAvailable, true);
    assert.equal(result.platforms.instagram.days.some((day) => day.estimated === false && day.sampleCount === 1), true);
  } finally {
    ScheduledPost.find = originalFind;
  }
});
