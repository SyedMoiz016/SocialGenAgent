import Campaign from "../models/Campaign.js";
import Content from "../models/Content.js";
import ScheduledPost from "../models/ScheduledPost.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function formatChange(current, previous) {
  if (!previous && !current) return "0.0%";
  if (!previous) return current > 0 ? "New" : "0.0%";
  const change = ((current - previous) / previous) * 100;
  return `${change >= 0 ? "+" : ""}${change.toFixed(1)}%`;
}

function createDailySeries(days, totals) {
  const today = startOfDay(new Date());
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(today.getTime() - (days - index - 1) * DAY_MS);
    const isLatestDay = index === days - 1;

    return {
      month: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      engagement: isLatestDay ? totals.engagements : 0,
      reach: isLatestDay ? totals.reach : 0,
      impressions: isLatestDay ? totals.impressions : 0,
    };
  });
}

export async function getAnalyticsOverview(req, res, next) {
  try {
    const userId = req.user._id;
    const now = new Date();
    const currentStart = new Date(now.getTime() - 30 * DAY_MS);
    const previousStart = new Date(now.getTime() - 60 * DAY_MS);

    const [campaigns, contents, scheduledPosts, totalCampaigns, totalContents, totalScheduled, currentCampaigns, previousCampaigns, currentContents, previousContents, currentScheduled, previousScheduled, metricTotals] = await Promise.all([
      Campaign.find({ userId }).sort({ updatedAt: -1 }).limit(6),
      Content.find({ userId }).sort({ createdAt: -1 }).limit(1000),
      ScheduledPost.find({ userId }).sort({ createdAt: -1 }).limit(1000),
      Campaign.countDocuments({ userId }),
      Content.countDocuments({ userId }),
      ScheduledPost.countDocuments({ userId, status: { $in: ["scheduled", "publishing"] } }),
      Campaign.countDocuments({ userId, createdAt: { $gte: currentStart } }),
      Campaign.countDocuments({ userId, createdAt: { $gte: previousStart, $lt: currentStart } }),
      Content.countDocuments({ userId, createdAt: { $gte: currentStart } }),
      Content.countDocuments({ userId, createdAt: { $gte: previousStart, $lt: currentStart } }),
      ScheduledPost.countDocuments({ userId, status: { $in: ["scheduled", "publishing"] }, createdAt: { $gte: currentStart } }),
      ScheduledPost.countDocuments({ userId, status: { $in: ["scheduled", "publishing"] }, createdAt: { $gte: previousStart, $lt: currentStart } }),
      Campaign.aggregate([
        { $match: { userId } },
        { $group: { _id: null, reach: { $sum: "$metrics.reach" }, impressions: { $sum: "$metrics.impressions" }, engagements: { $sum: "$metrics.engagements" } } },
      ]),
    ]);

    const totals = metricTotals[0] || { reach: 0, impressions: 0, engagements: 0 };
    const engagementRate = totals.impressions > 0 ? (totals.engagements / totals.impressions) * 100 : 0;
    const dailySeries = createDailySeries(7, totals);
    const platformCounts = contents.reduce((result, content) => {
      result[content.platform] = (result[content.platform] || 0) + 1;
      return result;
    }, {});

    const activities = [
      ...contents.slice(0, 4).map((content) => ({
        id: `content-${content._id}`,
        text: `Generated ${content.platform} content for ${content.productName}`,
        createdAt: content.createdAt,
      })),
      ...campaigns.slice(0, 4).map((campaign) => ({
        id: `campaign-${campaign._id}`,
        text: `Campaign ${campaign.name} is ${campaign.status.toLowerCase()}`,
        createdAt: campaign.updatedAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);

    res.status(200).json({
      success: true,
      data: {
        metrics: [
          { label: "Total Campaigns", value: totalCampaigns, change: formatChange(currentCampaigns, previousCampaigns), trend: currentCampaigns >= previousCampaigns ? "up" : "down" },
          { label: "Generated Content", value: totalContents, change: formatChange(currentContents, previousContents), trend: currentContents >= previousContents ? "up" : "down" },
          { label: "Scheduled Posts", value: totalScheduled, change: formatChange(currentScheduled, previousScheduled), trend: currentScheduled >= previousScheduled ? "up" : "down" },
          { label: "Engagement Rate", value: `${engagementRate.toFixed(1)}%`, change: "Live", trend: "up" },
        ],
        performanceData: dailySeries,
        aiUsage: Object.entries(platformCounts).map(([name, value]) => ({ name, value })),
        contentPerformance: Object.entries(platformCounts).map(([name, value]) => ({ name, value })),
        campaigns,
        activities,
        totals,
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}
