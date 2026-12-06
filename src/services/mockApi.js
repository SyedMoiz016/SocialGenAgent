export const metrics = [
  { label: "Total Campaigns", value: "48", change: "+12.4%", trend: "up" },
  { label: "Generated Content", value: "1,284", change: "+28.7%", trend: "up" },
  { label: "Scheduled Posts", value: "326", change: "+9.1%", trend: "up" },
  { label: "Engagement Rate", value: "7.8%", change: "+2.3%", trend: "up" },
];

export const aiUsage = [
  { name: "Posts", value: 620 },
  { name: "Captions", value: 410 },
  { name: "Ads", value: 230 },
  { name: "Blogs", value: 124 },
];

export const performanceData = [
  { month: "Jan", engagement: 3200, reach: 18500, impressions: 42000 },
  { month: "Feb", engagement: 4100, reach: 22100, impressions: 51500 },
  { month: "Mar", engagement: 3900, reach: 24700, impressions: 56000 },
  { month: "Apr", engagement: 5200, reach: 29800, impressions: 67300 },
  { month: "May", engagement: 6900, reach: 35200, impressions: 81400 },
  { month: "Jun", engagement: 7600, reach: 42100, impressions: 96500 },
];

export const campaigns = [
  { id: 1, name: "Summer Product Launch", status: "Active", audience: "Young professionals", progress: 82, posts: 34 },
  { id: 2, name: "AI Awareness Series", status: "Draft", audience: "SMEs and founders", progress: 48, posts: 18 },
  { id: 3, name: "University FYP Showcase", status: "Scheduled", audience: "Faculty and evaluators", progress: 64, posts: 22 },
  { id: 4, name: "Brand Trust Campaign", status: "Active", audience: "Enterprise buyers", progress: 76, posts: 29 },
];

export const activities = [
  "Generated 12 LinkedIn post variants for Product Launch",
  "Scheduled campaign content for Friday 10:30 AM",
  "AI score improved caption clarity by 18%",
  "Saved influencer shortlist for technology category",
  "Exported monthly campaign performance report",
];

export const influencers = [
  { name: "Ayesha Khan", category: "Technology", audience: "128K", engagement: "8.4%", match: 96 },
  { name: "Hamza Malik", category: "Business", audience: "92K", engagement: "7.6%", match: 91 },
  { name: "Sara Ahmed", category: "Lifestyle", audience: "210K", engagement: "6.9%", match: 88 },
  { name: "Bilal Raza", category: "Education", audience: "74K", engagement: "9.2%", match: 94 },
];

export const scheduledPosts = [
  { title: "Launch teaser caption", date: "Mon, 09:00", status: "Queued" },
  { title: "Customer story carousel", date: "Tue, 13:30", status: "Approved" },
  { title: "Newsletter promo copy", date: "Wed, 11:00", status: "Auto Publish On" },
  { title: "Weekly performance recap", date: "Fri, 16:00", status: "Draft" },
];

export function generateContent(form) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(
        `Introducing ${form.brandName || "your brand"} with a ${form.tone.toLowerCase()} campaign crafted for ${form.targetAudience || "your ideal audience"}.\n\n${form.description || "Share a clear customer problem, position your offer as the intelligent solution, and close with a confident call to action."}\n\nRecommended ${form.contentType}: Build trust with a concise hook, one proof point, and an action-oriented final line.`
      );
    }, 900);
  });
}
