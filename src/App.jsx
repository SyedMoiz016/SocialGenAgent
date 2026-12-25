import { useRef, useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import AuthLayout from "./layouts/AuthLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import Analytics from "./pages/Analytics";
import Campaigns from "./pages/Campaigns";
import ContentGenerator from "./pages/ContentGenerator";
import ForgotPassword from "./pages/ForgotPassword";
import Influencers from "./pages/Influencers";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import ReviewSecurity from "./pages/ReviewSecurity";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import VerifyTwoFactor from "./pages/VerifyTwoFactor";
import Scheduler from "./pages/Scheduler";
import SocialAccounts from "./pages/SocialAccounts";
import Signup from "./pages/Signup";
import Welcome from "./pages/Welcome";
import { getAuthToken } from "./services/authApi";

export default function App() {
  const location = useLocation();
  const initialPath = useRef(location.pathname);
  const [showWelcome, setShowWelcome] = useState(() => {
    try { return sessionStorage.getItem("socialgen-welcome-seen") !== "true"; }
    catch { return true; }
  });
  const publicPaths = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/verify-2fa"];
  const destination = initialPath.current === "/"
    ? (getAuthToken() ? "/social-agent" : "/login")
    : (getAuthToken() || publicPaths.includes(initialPath.current) ? initialPath.current : "/login");

  if (showWelcome) {
    return <Welcome destination={destination} onComplete={() => setShowWelcome(false)} />;
  }

  return (
    <>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<Navigate to="/social-agent" replace />} />
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/verify-2fa" element={<VerifyTwoFactor />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
            <Route path="/social-agent" element={<ContentGenerator />} />
            <Route path="/ai-content" element={<Navigate to="/social-agent" replace />} />
            <Route path="/campaigns" element={<Campaigns />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/influencers" element={<Influencers />} />
            <Route path="/scheduler" element={<Scheduler />} />
            <Route path="/settings/social-accounts" element={<SocialAccounts />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/review-security" element={<ReviewSecurity />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </>
  );
}

function ProtectedRoute() {
  return getAuthToken() ? <Outlet /> : <Navigate to="/login" replace />;
}
