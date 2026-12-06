import { AnimatePresence, motion } from "framer-motion";
import { Hand, X } from "lucide-react";
import { useState } from "react";
import logo from "../assets/logo.png";

const welcomeMessage =
  "Welcome to SocialGen AI! Your intelligent social media marketing assistant is ready to help you grow your brand.";

export default function FloatingWelcomeAgent({ aboveIntro = false, welcomePage = false }) {
  const [open, setOpen] = useState(true);

  if (welcomePage) {
    return (
      <div className="pointer-events-none fixed inset-0 z-[1010] grid place-items-center px-5">
        <div className="relative mt-24">
          <AnimatePresence>
            {open && (
              <div className="pointer-events-auto absolute bottom-[calc(100%+22px)] left-1/2 w-[calc(100vw-2rem)] max-w-[19rem] -translate-x-1/2">
                <motion.section
                  initial={{ opacity: 0, y: 22, scale: 0.88 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.94 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="welcome-agent-bubble relative rounded-2xl border border-fuchsia-300/25 bg-ink/95 px-5 py-4 text-center shadow-soft backdrop-blur-2xl"
                  role="status"
                  aria-live="polite"
                >
                  <motion.span
                    animate={{ rotate: [0, 16, -8, 14, 0] }}
                    transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 2.8, ease: "easeInOut" }}
                    className="mb-2 inline-flex text-fuchsia-200"
                    aria-hidden="true"
                  >
                    <Hand size={20} />
                  </motion.span>
                  <p className="text-base font-semibold text-white">Welcome to SocialGen Agent</p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="absolute right-2 top-2 rounded-lg p-1 text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
                    aria-label="Close welcome message"
                  >
                    <X size={15} />
                  </button>
                </motion.section>
              </div>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            onClick={() => setOpen(true)}
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-auto grid h-28 w-28 place-items-center rounded-[2rem] border border-fuchsia-300/35 bg-ink/90 p-3 shadow-glow backdrop-blur-xl transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-fuchsia-300/70 sm:h-32 sm:w-32"
            aria-label="Open SocialGen Agent welcome message"
            aria-expanded={open}
          >
            <img src={logo} alt="SocialGen AI logo" className="h-full w-full rounded-2xl object-contain" />
          </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div className={`pointer-events-none fixed bottom-5 right-5 sm:bottom-7 sm:right-7 ${aboveIntro ? "z-[1010]" : "z-50"}`}>
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.24, ease: "easeOut" }}
            className="pointer-events-auto absolute bottom-[calc(100%+14px)] right-0 w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-fuchsia-300/25 bg-ink/95 p-4 text-left shadow-soft backdrop-blur-2xl"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-3">
              <motion.span
                animate={{ rotate: [0, 16, -8, 14, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 2.8, ease: "easeInOut" }}
                className="mt-0.5 shrink-0 text-fuchsia-200"
                aria-hidden="true"
              >
                <Hand size={19} />
              </motion.span>
              <p className="pr-5 text-sm leading-6 text-slate-200">{welcomeMessage}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
                aria-label="Close welcome message"
              >
                <X size={16} />
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-auto grid h-16 w-16 place-items-center rounded-[1.35rem] border border-fuchsia-300/35 bg-ink/90 p-2 shadow-glow backdrop-blur-xl transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-fuchsia-300/70"
        aria-label="Open SocialGen AI welcome assistant"
        aria-expanded={open}
      >
        <img src={logo} alt="SocialGen AI assistant" className="h-full w-full rounded-xl object-contain" />
      </motion.button>
    </div>
  );
}
