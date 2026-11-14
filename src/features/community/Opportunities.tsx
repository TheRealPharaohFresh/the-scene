import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  isAdmin,
  LISTING_CATEGORIES,
  listApprovedListings,
  type Listing,
} from "../../services/opportunities";
import { ReportButton, Shell } from "./ui";
import { buttonStyle, formatDate } from "./styles";

export default function Opportunities() {
  const navigate = useNavigate();
  const [listings, setListings] = useState<Listing[]>([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [admin, setAdmin] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [items, adminFlag] = await Promise.all([listApprovedListings(), isAdmin()]);
      if (cancelled) return;
      setListings(items);
      setAdmin(adminFlag);
      setLoading(false);
    })().catch((loadError: unknown) => {
      console.error("Opportunities load error:", loadError);
      if (cancelled) return;
      setError("We couldn't load opportunities. Check your connection and try again.");
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const query = search.trim().toLowerCase();
  const visible = listings.filter((item) => {
    if (category && item.category !== category) return false;
    if (!query) return true;
    return [item.title, item.businessName, item.description, item.category, item.location, item.compensation]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  return (
    <Shell title="Opportunities" active="jobs">
      <section className="opportunity-hero">
        <div className="opportunity-hero__copy">
          <p className="scene-eyebrow">MAKE YOUR NEXT MOVE</p>
          <h2>Find the work that moves your story forward.</h2>
          <p>Discover opportunities from across the entertainment world, curated for the people who make it happen.</p>
          <div className="opportunity-hero__actions">
            <button type="button" style={buttonStyle} onClick={() => navigate("/business")}>
              For businesses
            </button>
            {admin && (
              <button type="button" style={buttonStyle} onClick={() => navigate("/admin")}>
                Admin review
              </button>
            )}
          </div>
        </div>
        <div className="opportunity-hero__art" aria-hidden="true">
          <span className="opportunity-hero__art-label">THE SCENE / OPEN CALL</span>
          <span className="opportunity-hero__art-title">Your next chapter starts here.</span>
        </div>
      </section>
      <label className="opportunity-search">
        <span className="opportunity-search__icon" aria-hidden="true">⌕</span>
        <input
          type="search"
          aria-label="Search opportunities"
          placeholder="Search roles, companies, locations..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <section className="opportunity-browse" aria-label="Browse opportunities">
        <div className="opportunity-browse__header">
          <div>
            <h2>Open calls</h2>
            <p>Find a project, a role, or your next creative connection.</p>
          </div>
          <p aria-live="polite">
            {loading ? "Finding opportunities…" : `${visible.length} ${visible.length === 1 ? "opportunity" : "opportunities"}`}
          </p>
        </div>
        <div className="opportunity-filters" aria-label="Filter by category">
          <button
            type="button"
            className="opportunity-filter"
            aria-pressed={!category}
            onClick={() => setCategory("")}
          >
            All
          </button>
          {LISTING_CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className="opportunity-filter"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </section>
      <p className="opportunity-safety">
        <span aria-hidden="true">✦</span>
        Every listing is reviewed before it appears. Never pay to apply, and report anything suspicious.
      </p>
      {loading && <p role="status">Loading opportunities…</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button
            type="button"
            style={buttonStyle}
            onClick={() => {
              setError("");
              setLoading(true);
              setAttempt((count) => count + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
      {!loading && !error && visible.length === 0 && (
        <div className="opportunity-empty" role="status">
          <h3>{listings.length ? "No opportunities match that search." : "The next opportunity is yours to find."}</h3>
          <p>{listings.length ? "Try another keyword or category." : "There are no open calls just yet. Check back soon."}</p>
          {listings.length > 0 && (search || category) && (
            <button type="button" style={buttonStyle} onClick={() => { setSearch(""); setCategory(""); }}>
              Clear filters
            </button>
          )}
        </div>
      )}
      {!loading && !error && visible.length > 0 && (
        <div className="opportunity-grid">
          {visible.map((item) => {
            const open = openId === item.id;
            const monogram = item.businessName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
            return (
              <article key={item.id} className="opportunity-card">
                <div className="opportunity-card__top">
                  <span className="opportunity-card__category">{item.category}</span>
                  <span className="opportunity-card__date">{formatDate(item.createdAt)}</span>
                </div>
                <h3 className="opportunity-card__title">{item.title}</h3>
                <div className="opportunity-card__company">
                  <span className="opportunity-card__monogram" aria-hidden="true">{monogram || "S"}</span>
                  <span>{item.businessName}</span>
                </div>
                <p className={`opportunity-card__description${open ? "" : " opportunity-card__description--clamped"}`}>
                  {item.description}
                </p>
                <div className="opportunity-card__meta">
                  {item.location && <span><span aria-hidden="true">⌖</span>{item.location}</span>}
                  {item.compensation && <span className="opportunity-card__pay">{item.compensation}</span>}
                </div>
                <div className="opportunity-card__actions">
                  <button type="button" style={buttonStyle} onClick={() => setOpenId(open ? null : item.id)}>
                    {open ? "Show less" : "Read details"}
                  </button>
                  <ReportButton targetType="listing" targetPath={`listings/${item.id}`} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
