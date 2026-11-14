import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser } from "../auth/authService";
import { buttonStyle, inputStyle, linkButtonStyle } from "./styles";
import { countUnread, useInbox } from "../messages/useInbox";
import { getCurrentUserId as currentUserId } from "../auth/authService";
import { blockMember, reportContent, type ReportTarget } from "../../services/forum";
import "./community.css";

type Active = "discover" | "community" | "jobs" | "chats" | "profile";

const navItem = (active: boolean) => `scene-nav__item${active ? " scene-nav__item--active" : ""}`;

export function BottomNav({ active, onError }: { active?: Active; onError?: (message: string) => void }) {
  const navigate = useNavigate();
  const inbox = useInbox();
  const unread = countUnread(inbox, currentUserId());

  const logout = async () => {
    try {
      await logoutUser();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
      onError?.("We couldn't sign you out. Please try again.");
    }
  };

  return (
    <nav className="scene-nav" aria-label="Main navigation">
      <div className="scene-nav__inner">
        <Link className="scene-brand" to="/discover" aria-label="The Scene home">
          <span className="scene-brand__mark" aria-hidden="true">S</span>
          <span className="scene-brand__wordmark">THE SCENE<span>CREATIVE NETWORK</span></span>
        </Link>
        <div className="scene-nav__links">
          <button type="button" className={navItem(active === "discover")} aria-current={active === "discover" ? "page" : undefined} onClick={() => navigate("/discover")}>Discover</button>
          <button type="button" className={navItem(active === "community")} aria-current={active === "community" ? "page" : undefined} onClick={() => navigate("/forum")} aria-label="Community">
            <span className="scene-nav__desktop">Community</span><span className="scene-nav__mobile">Forum</span>
          </button>
          <button type="button" className={navItem(active === "jobs")} aria-current={active === "jobs" ? "page" : undefined} onClick={() => navigate("/opportunities")} aria-label="Opportunities">
            <span className="scene-nav__desktop">Opportunities</span><span className="scene-nav__mobile">Work</span>
          </button>
          <button type="button" className={`${navItem(active === "chats")} scene-nav__item--messages`} aria-current={active === "chats" ? "page" : undefined} onClick={() => navigate("/matches")} aria-label="Messages">
            <span className="scene-nav__desktop">Messages</span><span className="scene-nav__mobile">Chat</span>
            {unread > 0 ? <span className="scene-nav__badge" aria-label={`${unread} unread`}>{unread}</span> : null}
          </button>
          <button type="button" className={navItem(active === "profile")} aria-current={active === "profile" ? "page" : undefined} onClick={() => navigate("/profile")} aria-label="My profile">
            <span className="scene-nav__desktop">My profile</span><span className="scene-nav__mobile">Profile</span>
          </button>
          <button type="button" className={`${navItem(false)} scene-nav__logout`} onClick={() => void logout()} aria-label="Sign out">Sign out</button>
        </div>
      </div>
    </nav>
  );
}

export function Shell({ title, active, children }: { title: string; active: Active; children: ReactNode }) {
  return (
    <div className="scene-shell">
      <BottomNav active={active} />
      <header className="scene-page-header">
        <div className="scene-page-header__inner">
          <div>
            <p className="scene-eyebrow">THE SCENE <span>/</span> YOUR CREATIVE COMMUNITY</p>
            <h1>{title}</h1>
          </div>
          <span className="scene-page-header__note"><span aria-hidden="true" /> Made for the people behind the work</span>
        </div>
      </header>
      <main className="scene-main">
        {children}
      </main>
    </div>
  );
}

export function ReportButton({ targetType, targetPath }: { targetType: ReportTarget; targetPath: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (status === "sent") return <span style={{ fontSize: 13 }}>Thanks, we'll review this.</span>;
  if (!open) {
    return (
      <button type="button" style={linkButtonStyle} onClick={() => setOpen(true)}>
        Report
      </button>
    );
  }

  const send = async () => {
    if (!reason.trim()) return;
    setStatus("sending");
    try {
      await reportContent(targetType, targetPath, reason);
      setStatus("sent");
    } catch (error) {
      console.error("Report error:", error);
      setStatus("error");
    }
  };

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <textarea
        aria-label="Reason for report"
        value={reason}
        maxLength={500}
        onChange={(event) => setReason(event.target.value)}
        placeholder="What's wrong with this?"
        style={{ ...inputStyle, minHeight: 60 }}
      />
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button type="button" style={buttonStyle} disabled={status === "sending"} onClick={() => void send()}>
          Send report
        </button>
        <button type="button" style={linkButtonStyle} onClick={() => setOpen(false)}>
          Cancel
        </button>
        {status === "error" ? <span role="alert" style={{ fontSize: 13 }}>Couldn't send. Try again.</span> : null}
      </div>
    </div>
  );
}

export function BlockButton({ memberId, onBlocked }: { memberId: string; onBlocked?: () => void }) {
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");

  if (status === "done") return <span style={{ fontSize: 13 }}>Blocked.</span>;

  const block = async () => {
    setStatus("sending");
    try {
      await blockMember(memberId);
      setStatus("done");
      onBlocked?.();
    } catch (error) {
      console.error("Block error:", error);
      setStatus("error");
    }
  };

  return (
    <>
      <button type="button" style={linkButtonStyle} disabled={status === "sending"} onClick={() => void block()}>
        Block
      </button>
      {status === "error" ? <span role="alert" style={{ fontSize: 13 }}> Couldn't block. Try again.</span> : null}
    </>
  );
}
