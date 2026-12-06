import {
  BarChart3,
  Bot,
  CalendarClock,
  Link2,
  Megaphone,
  Sparkles,
  User,
  Users,
} from "lucide-react";

export const appRoutes = [
  { path: "/social-agent", label: "Social Agent", icon: Bot },
  { path: "/campaigns", label: "Campaigns", icon: Megaphone },
  { path: "/analytics", label: "Analytics", icon: BarChart3 },
  { path: "/influencers", label: "Influencers", icon: Users },
  { path: "/scheduler", label: "Scheduler", icon: CalendarClock },
  { path: "/settings/social-accounts", label: "Accounts", icon: Link2 },
  { path: "/profile", label: "Profile", icon: User },
];

export const authRoutes = [
  { path: "/login", label: "Login", icon: Sparkles },
  { path: "/signup", label: "Signup", icon: Sparkles },
  { path: "/forgot-password", label: "Forgot Password", icon: Sparkles },
];
