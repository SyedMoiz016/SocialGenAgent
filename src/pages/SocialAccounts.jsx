import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Link2, Loader2, PlugZap, RefreshCw, Trash2 } from "lucide-react";
import GlassCard from "../components/GlassCard";
import PageHeader from "../components/PageHeader";
import { disconnectSocialAccount, getConnectedAccounts, startSocialConnect } from "../services/socialApi";

const platformCards = [
  { key: "instagram", name: "Instagram", statusText: "Connect a professional account linked to a Facebook Page" },
  { key: "facebook", name: "Facebook", statusText: "Connect a Facebook Page you manage" },
  { key: "linkedin", name: "LinkedIn", statusText: "Prepared for LinkedIn OAuth" },
  { key: "twitter", name: "X", statusText: "OAuth 2.0 + text posting ready" },
];

const statusLabels = {
  ready_to_publish: "Connected and Ready to Publish",
  connected_missing_permissions: "Connected but Missing Publishing Permissions",
  reconnect_required: "Reconnection Required",
  token_expired: "Token Expired",
};

export default function SocialAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workingPlatform, setWorkingPlatform] = useState("");
  const [message, setMessage] = useState("");

  const accountByPlatform = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.platform, account])),
    [accounts]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const error = params.get("error");

    const cleanOAuthUrl = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("connected");
      url.searchParams.delete("error");
      url.hash = "";
      window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
    };

    const processOAuthReturn = async () => {
      const latestAccounts = await loadAccounts();

      if (connected && latestAccounts) {
        const connectedAccount = latestAccounts.find((account) => account.platform === connected);
        if (connectedAccount) {
          setMessage(
            connected === "facebook"
              ? "Facebook Page connected successfully!"
              : `${connected.toUpperCase()} account connected successfully.`
          );
        } else {
          setMessage("The social account was not verified. Please reconnect and try again.");
        }
      } else if (error) {
        setMessage("Social account connection failed. Please check provider settings and try again.");
      }

      if (connected || error || window.location.hash === "#_=_") cleanOAuthUrl();
    };

    processOAuthReturn();
  }, []);

  const loadAccounts = async () => {
    try {
      setLoading(true);
      const nextAccounts = await getConnectedAccounts();
      setAccounts(nextAccounts);
      return nextAccounts;
    } catch (error) {
      setMessage(error.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const connect = async (platform) => {
    try {
      setWorkingPlatform(platform);
      setMessage("");
      await startSocialConnect(platform);
    } catch (error) {
      setMessage(error.message);
      setWorkingPlatform("");
    }
  };

  const disconnect = async (accountId) => {
    try {
      setWorkingPlatform(accountId);
      setMessage("");
      await disconnectSocialAccount(accountId);
      await loadAccounts();
      setMessage("Social account disconnected.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setWorkingPlatform("");
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="OAuth Connections"
        title="Connected Accounts"
        description="Connect official social accounts through OAuth. Tokens stay encrypted on the backend and are never exposed to the browser."
      />

      {message && (
        <div className="mb-5 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10 p-4 text-sm font-semibold text-fuchsia-100">
          {message}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {platformCards.map((platform) => {
          const account = accountByPlatform[platform.key];
          const connected = Boolean(account);
          const busy = workingPlatform === platform.key || workingPlatform === account?._id;
          const ready = connected && (platform.key === "twitter" || Boolean(account?.publishingReady && account.connectionStatus === "ready_to_publish"));
          const accountStatus = account
            ? (platform.key === "twitter" ? "Connected and Ready to Publish" : (statusLabels[account.connectionStatus] || "Reconnection Required"))
            : "Not Connected";

          return (
            <GlassCard key={platform.key} className="p-5" hover={false}>
              <div className="mb-5 flex items-start justify-between gap-4">
                <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-fuchsia-200">
                  <PlugZap size={22} />
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${connected ? "bg-emerald-400/10 text-emerald-200" : "bg-white/[0.06] text-slate-400"}`}>
                  {connected ? (ready ? "Ready" : "Action required") : "Not Connected"}
                </span>
              </div>

              <h2 className="text-lg font-bold text-white">{platform.name}</h2>
              <p className="mt-1 min-h-10 text-sm leading-5 text-slate-400">
                {connected ? `@${account.username || account.displayName}` : platform.statusText}
              </p>

              {account?.profileImage && (
                <img src={account.profileImage} alt="" className="mt-4 h-12 w-12 rounded-full object-cover" />
              )}

              <div className="mt-6">
                {connected ? (
                  <div className="flex gap-2">
                    {!ready && <button className="btn-primary min-w-0 flex-1 px-3" onClick={() => connect(platform.key)} disabled={busy || loading}>
                      {busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Reconnect
                    </button>}
                    <button className="btn-secondary min-w-0 flex-1 px-3" onClick={() => disconnect(account._id)} disabled={busy || loading}>
                      {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Disconnect
                    </button>
                  </div>
                ) : (
                  <button className="btn-primary w-full" onClick={() => connect(platform.key)} disabled={busy || platform.key === "linkedin"}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />} {platform.key === "linkedin" ? "Coming Soon" : "Connect"}
                  </button>
                )}
              </div>

              {connected && (
                <div className={`mt-4 flex items-start gap-2 text-xs font-semibold ${ready ? "text-emerald-200" : "text-amber-200"}`}>
                  {ready ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" />}
                  <span>{accountStatus}{account?.missingScopes?.length ? `: ${account.missingScopes.join(", ")}` : ""}</span>
                </div>
              )}
            </GlassCard>
          );
        })}
      </div>
    </>
  );
}
