import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUserId } from "../authService";
import {
  searchPublicProfiles,
  type DiscoveryCursor,
  type DiscoveryFilters,
} from "../../../services/publicProfiles";
import { fetchBlockedIds } from "../../../services/forum";
import { BottomNav } from "../../community/ui";
import MatchModal from "../../messages/MatchModal";
import { matchIdFor, tryCreateMatch } from "../../../services/messages";
import { fetchSwipedIds, recordSwipe, type SwipeAction } from "../../../services/swipes";
import type { PublicProfile } from "../../../types/profile";
import Filters from "./Filters";
import SwipeCard from "./SwipeCard";

const EXIT_MS = 260;
const TOP_UP_AT = 2;

type SearchRequest = { filters: DiscoveryFilters; cursor: DiscoveryCursor | null; id: number };

export default function Discover() {
  const navigate = useNavigate();
  const [queue, setQueue] = useState<PublicProfile[]>([]);
  const [cursor, setCursor] = useState<DiscoveryCursor | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [matched, setMatched] = useState<{ id: string; name: string } | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [exiting, setExiting] = useState<SwipeAction | null>(null);
  const [request, setRequest] = useState<SearchRequest>({ filters: {}, cursor: null, id: 0 });
  const swiped = useRef<Set<string> | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    const userId = getCurrentUserId();
    if (!userId) {
      navigate("/login", { replace: true });
      return;
    }

    // Ignore results from a superseded request (e.g. filters changed mid-flight).
    let cancelled = false;
    (async () => {
      swiped.current ??= new Set([...(await fetchSwipedIds(userId)), ...(await fetchBlockedIds())]);
      const page = await searchPublicProfiles(request.filters, userId, request.cursor);
      if (cancelled) return;

      const decided = swiped.current;
      setQueue((existing) => {
        const base = request.cursor ? existing : [];
        const seen = new Set(base.map((profile) => profile.userId));
        return [...base, ...page.profiles.filter((p) => !decided.has(p.userId) && !seen.has(p.userId))];
      });
      setCursor(page.cursor);
      setHasMore(page.hasMore);

      const nothingNew = page.profiles.every((profile) => decided.has(profile.userId));
      if (nothingNew && page.hasMore) {
        // Whole page was already seen; keep paging until something new or the end.
        setRequest((current) => ({ filters: current.filters, cursor: page.cursor, id: current.id + 1 }));
        return;
      }
      setLoading(false);
    })().catch((loadError: unknown) => {
      if (cancelled) return;
      console.error("Discovery error:", loadError);
      setError("We couldn't load profiles. Check your connection and try again.");
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [request, navigate]);

  const startSearch = (filters: DiscoveryFilters, nextCursor: DiscoveryCursor | null) => {
    setLoading(true);
    setError("");
    setRequest((current) => ({ filters, cursor: nextCursor, id: current.id + 1 }));
  };

  const top = queue[0];

  const decide = (action: SwipeAction) => {
    const userId = getCurrentUserId();
    if (!top || busy.current || !userId) return;
    busy.current = true;
    setNotice("");
    setExiting(action);

    window.setTimeout(() => {
      recordSwipe(userId, top.userId, action)
        .then(async () => {
          swiped.current?.add(top.userId);
          if (action === "like") {
            try {
              const created = await tryCreateMatch(userId, top.userId);
              if (created) setMatched({ id: matchIdFor(userId, top.userId), name: top.displayName || "this member" });
            } catch (matchError) {
              console.error("Unable to check for a match:", matchError);
              setNotice("Your choice was saved, but we couldn't check for a match. Please try again.");
              return;
            }
          }
          const remaining = queue.length - 1;
          setQueue((current) => current.filter((profile) => profile.userId !== top.userId));
          if (remaining <= TOP_UP_AT && hasMore && !loading) startSearch(request.filters, cursor);
        })
        .catch((saveError: unknown) => {
          console.error("Unable to save swipe:", saveError);
          setNotice("We couldn't save that choice. Please try again.");
        })
        .finally(() => {
          setExiting(null);
          busy.current = false;
        });
    }, EXIT_MS);
  };

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(target.tagName)) return;
      if (event.key === "ArrowRight") decide("like");
      if (event.key === "ArrowLeft") decide("pass");
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  return (
    <div className="discover-page">
      <BottomNav active="discover" onError={setNotice} />
      <header className="discover-header">
        <p className="discover-header__eyebrow">YOUR CREATIVE NETWORK</p>
        <h1>Discover</h1>
      </header>

      <main className="discover-layout">
        <aside className="discover-intro">
          <span className="discover-intro__label">Meet the next person in your story</span>
          <h2>Find your next <span>collaborator.</span></h2>
          <p className="discover-intro__copy">
            A director for your short. A co-writer for the late-night idea. Your people are out there.
          </p>
          <button
            type="button"
            className="discover-filter-toggle"
            aria-expanded={showFilters}
            aria-controls="discover-filters"
            onClick={() => setShowFilters((open) => !open)}
          >
            <span aria-hidden="true">⌕</span>
            {showFilters ? "Hide filters" : "Tune your discovery"}
          </button>
          <section
            id="discover-filters"
            className="discover-filter-panel"
            aria-label="Discovery filters"
            hidden={!showFilters}
          >
            <Filters
              filters={request.filters}
              onChange={(next) => {
                setQueue([]);
                startSearch(next, null);
              }}
            />
          </section>
          <p className="discover-actions__hint">
            Use the heart to connect. Your choice stays private until it’s mutual.
          </p>
        </aside>

        <section className="discover-stage" aria-label="Member discovery">
          <div className="discover-deck">
            {queue[1] ? (
              <div style={{ position: "absolute", inset: 0, transform: "scale(0.95) translateY(14px)", opacity: 0.6 }}>
                <SwipeCard
                  key={queue[1].userId}
                  profile={queue[1]}
                  interactive={false}
                  exiting={null}
                  onSwipe={() => undefined}
                />
              </div>
            ) : null}
            {top ? (
              <SwipeCard
                key={top.userId}
                profile={top}
                interactive
                exiting={exiting}
                onSwipe={decide}
                onOpen={() => navigate(`/members/${top.userId}`)}
              />
            ) : (
              <div className="discover-empty" role={error ? "alert" : "status"}>
                {loading ? (
                  <>
                    <span className="discover-empty__mark" aria-hidden="true">✦</span>
                    <h2>Finding your people</h2>
                    <p>Looking for creatives who share your world.</p>
                  </>
                ) : error ? (
                  <>
                    <h2>We lost the connection</h2>
                    <p>{error}</p>
                    <button
                      type="button"
                      className="discover-filter-toggle"
                      onClick={() => startSearch(request.filters, null)}
                    >
                      Retry
                    </button>
                  </>
                ) : (
                  <>
                    <span className="discover-empty__mark" aria-hidden="true">✦</span>
                    <h2>That’s everyone for now.</h2>
                    <p>Try a wider search or check back soon for new creatives.</p>
                    <button
                      type="button"
                      className="discover-filter-toggle"
                      onClick={() => startSearch(request.filters, null)}
                    >
                      Refresh
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="discover-actions">
            <div className="discover-actions__buttons">
              <button
                type="button"
                className="discover-action discover-action--pass"
                aria-label="Pass"
                disabled={!top || Boolean(exiting)}
                onClick={() => decide("pass")}
              >
                ✕
              </button>
              <button
                type="button"
                className="discover-action discover-action--like"
                aria-label="Like"
                disabled={!top || Boolean(exiting)}
                onClick={() => decide("like")}
              >
                ♥
              </button>
            </div>
            <p role="status" className="discover-actions__hint">
              {notice || "Swipe or use ← →. A match only happens when the interest is mutual."}
            </p>
          </div>
        </section>
      </main>

      {matched ? <MatchModal matchId={matched.id} name={matched.name} onClose={() => setMatched(null)} /> : null}
    </div>
  );
}
