import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronDown, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings, Sun, UserCircle } from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import { useTheme } from "../context/ThemeContext";
import { appRoutes } from "../routes/routes";
import { clearAuthSession, getStoredUser } from "../services/authApi";
import { classNames } from "../utils/formatters";

export default function DashboardLayout() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState(getStoredUser());
  const displayName = user?.fullName || "Moiz FYP";
  const displayRole = user?.role || "Admin";
  const avatarLetter = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser());
    window.addEventListener("socialgen-auth-updated", syncUser);
    return () => window.removeEventListener("socialgen-auth-updated", syncUser);
  }, []);

  const logout = () => {
    clearAuthSession();
    setProfileOpen(false);
    navigate("/login");
  };

  return (
    <div className="min-h-screen overflow-hidden bg-navy text-slate-100">
      <div className="fixed inset-0 bg-subtle-grid bg-[size:44px_44px] opacity-40" />
      <div className="fixed -left-32 top-24 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
      <div className="fixed right-0 top-0 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className={classNames("relative z-10 min-h-screen transition-[padding] duration-500 ease-out", collapsed ? "lg:pl-24" : "lg:pl-72")}>
        <header className="sticky top-0 z-20 border-b border-white/10 bg-navy/70 backdrop-blur-2xl">
          <div className="flex h-20 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button className="btn-secondary px-3 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                <Menu size={19} />
              </button>
              <button className="hidden rounded-xl border border-white/10 bg-white/[0.06] p-3 text-slate-300 transition hover:text-white lg:inline-flex" onClick={() => setCollapsed((value) => !value)} aria-label="Toggle sidebar">
                {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
              </button>
              <div className="hidden h-12 w-72 max-w-[28vw] items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 text-slate-400 md:flex">
                <Search size={18} />
                <span className="truncate text-sm">Search campaigns, content, reports</span>
              </div>
            </div>
            <nav className="hidden min-w-0 items-center gap-1 2xl:flex">
              {appRoutes.slice(0, 6).map((route) => (
                <NavLink key={route.path} to={route.path} className="whitespace-nowrap rounded-xl px-3 py-2 text-sm text-slate-400 transition hover:bg-white/[0.06] hover:text-white">
                  {route.label}
                </NavLink>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <button className="rounded-xl border border-white/10 bg-white/[0.06] p-3 text-slate-300 transition hover:text-white" onClick={toggleTheme} aria-label="Toggle dark mode">
                {isDark ? <Moon size={18} className="text-fuchsia-200" /> : <Sun size={18} className="text-amber-500" />}
              </button>
              <button className="relative rounded-xl border border-white/10 bg-white/[0.06] p-3 text-slate-300 transition hover:text-white" aria-label="Notifications">
                <Bell size={18} />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-fuchsia-400" />
              </button>
              <div className="relative">
                <button
                  onClick={() => setProfileOpen((value) => !value)}
                  className="flex h-12 items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-2.5 pr-3 transition hover:bg-white/[0.1]"
                  aria-label="Open profile menu"
                  aria-expanded={profileOpen}
                >
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent-gradient text-sm font-bold text-white shadow-glow">
                    {user?.profileImage ? <img src={user.profileImage} alt="" className="h-full w-full rounded-xl object-cover" /> : avatarLetter}
                  </div>
                  <div className="hidden min-w-0 text-left xl:block">
                    <p className="max-w-24 truncate text-sm font-semibold leading-5 text-white">{displayName}</p>
                    <p className="text-xs leading-4 text-slate-400">{displayRole}</p>
                  </div>
                  <ChevronDown size={16} className={classNames("hidden text-slate-400 transition sm:block", profileOpen && "rotate-180")} />
                </button>
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: "easeOut" }}
                      className="absolute right-0 top-14 z-40 w-56 overflow-hidden rounded-2xl border border-white/10 bg-ink/95 p-2 shadow-soft backdrop-blur-2xl"
                    >
                      <div className="border-b border-white/10 px-3 py-3">
                        <p className="text-sm font-semibold text-white">{displayName}</p>
                        <p className="text-xs text-slate-400">{user?.email || "Project Admin"}</p>
                      </div>
                      <Link
                        to="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.07] hover:text-white"
                      >
                        <UserCircle size={17} /> View Profile
                      </Link>
                      <Link
                        to="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.07] hover:text-white"
                      >
                        <Settings size={17} /> Settings
                      </Link>
                      <button
                        type="button"
                        onClick={logout}
                        className="mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-400/10 hover:text-rose-100"
                      >
                        <LogOut size={17} /> Logout
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>
        <main className="px-4 py-8 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}

function Sidebar({ collapsed, mobileOpen, onClose }) {
  const content = (isCollapsed = collapsed) => (
    <motion.aside
      animate={{ width: isCollapsed ? 96 : 288 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full flex-col overflow-hidden border-r border-white/10 bg-ink/80 p-4 backdrop-blur-2xl"
    >
      <div className="mb-8 flex h-14 items-center">
        <Logo compact={isCollapsed} />
      </div>
      <div className="space-y-2">
        {appRoutes.map((route) => {
          const Icon = route.icon;
          return (
            <NavLink
              key={route.path}
              to={route.path}
              onClick={onClose}
              className={({ isActive }) =>
                classNames(
                  "group flex h-12 items-center gap-3 rounded-2xl px-4 text-sm font-semibold transition-colors duration-200",
                  isActive ? "bg-accent-gradient text-white shadow-glow" : "text-slate-400 hover:bg-white/[0.07] hover:text-white",
                  isCollapsed && "justify-center px-0"
                )
              }
            >
              <Icon size={20} className="shrink-0" />
              <motion.span
                animate={{
                  opacity: isCollapsed ? 0 : 1,
                  width: isCollapsed ? 0 : 150,
                  x: isCollapsed ? -8 : 0,
                }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="overflow-hidden whitespace-nowrap"
              >
                {route.label}
              </motion.span>
            </NavLink>
          );
        })}
      </div>
      <motion.div
        animate={{
          opacity: isCollapsed ? 0 : 1,
          y: isCollapsed ? 12 : 0,
          height: isCollapsed ? 0 : "auto",
        }}
        style={{ marginTop: "auto" }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        className="overflow-hidden rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10"
      >
        <div className="p-4">
          <p className="whitespace-nowrap text-sm font-semibold text-white">AI Agent Status</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">Content generation, scheduling, and analytics services are online.</p>
        </div>
      </motion.div>
    </motion.aside>
  );

  return (
    <>
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">{content(collapsed)}</div>
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-slate-950/70 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.div className="fixed inset-y-0 left-0 z-50 lg:hidden" initial={{ x: -320 }} animate={{ x: 0 }} exit={{ x: -320 }}>
              {content(false)}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
