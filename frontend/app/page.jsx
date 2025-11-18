"use client";
/* PSEUDOCODE
- State: query/suggest/activeIdx, results, loading, err
- Search: GET /search?q= (filters to imageUrl items)
- Suggest: GET /suggest?q= (debounced)
- Details: single open card via openId; load reviews lazily
- Reviews: GET/POST /ext-reviews
- UI: centered search, modern suggestions, uniform cards, slide panel
*/

import { useEffect, useRef, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

// ----- visual helpers -----
function renderStars(rating = 0) {
  const full = Math.round(Number(rating) || 0);
  return "★★★★★".split("").map((ch, i) => (
    <span key={i} style={{ color: i < full ? "#f59e0b" : "#e5e7eb" }}>{ch}</span>
  ));
}
function renderPrice(level) {
  if (level == null) return null;       // Google price_level 0..4
  return "$$$$".slice(0, Math.min(4, Math.max(1, Number(level) + 1)));
}

export default function Page() {
  // ----- search + suggestions -----
  const [query, setQuery] = useState("");
  const [suggest, setSuggest] = useState([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const boxRef = useRef(null);
  const trackRef = useRef(null);


  // ----- results + ui -----
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // ----- details/reviews -----
  const [openId, setOpenId] = useState(null); // only one card open at a time
  const [reviews, setReviews] = useState({}); // { [placeId]: Review[] }
  const [revForm, setRevForm] = useState({
    placeId: "", placeName: "", reviewerName: "", comment: ""
  });

  // initial load (default list)
  useEffect(() => { doSearch("restaurants"); }, []);

  // debounced suggest
  useEffect(() => {
    if (!query) { setSuggest([]); setActiveIdx(-1); return; }
    const t = setTimeout(() => loadSuggest(query), 180);
    return () => clearTimeout(t);
  }, [query]);

  // click outside to close suggestions
  useEffect(() => {
    const onClick = (e) => {
      if (!boxRef.current) return;
      if (!boxRef.current.contains(e.target)) {
        setSuggest([]);
        setActiveIdx(-1);
      }
    };
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);

  async function loadSuggest(q) {
    try {
      const res = await fetch(`${API}/suggest?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error(`Suggest ${res.status}`);
      const data = await res.json();
      setSuggest(Array.isArray(data) ? data : []);
    } catch {
      setSuggest([]);
    }
  }

  async function doSearch(q = query) {
    setLoading(true);
    setErr("");
    setSuggest([]);
    setActiveIdx(-1);
    try {
      const res = await fetch(`${API}/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error(`Search ${res.status}`);
      const data = await res.json();
      // only keep items with imageUrl (extra safety)
      setResults(Array.isArray(data) ? data.filter(r => !!r.imageUrl) : []);
    } catch (e) {
      console.error("Search error:", e);
      setErr("Failed to load restaurants. Check backend/API key.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  // keyboard nav for suggestions
  function onKeyDown(e) {
    if (!suggest.length) {
      if (e.key === "Enter") doSearch();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % suggest.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + suggest.length) % suggest.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIdx >= 0) {
        const chosen = suggest[activeIdx];
        setQuery(chosen);
        setSuggest([]);
        doSearch(chosen);
      } else {
        doSearch();
      }
    } else if (e.key === "Escape") {
      setSuggest([]);
      setActiveIdx(-1);
    }
  }

  // reviews
  async function loadReviews(placeId) {
    try {
      const res = await fetch(`${API}/ext-reviews?placeId=${encodeURIComponent(placeId)}`);
      if (!res.ok) throw new Error(`GET /ext-reviews ${res.status}`);
      const data = await res.json();
      setReviews(prev => ({ ...prev, [placeId]: data }));
    } catch (e) {
      console.error("loadReviews error:", e);
      setReviews(prev => ({ ...prev, [placeId]: [] })); // fail soft
    }
  }
  async function toggleDetails(placeId) {
    setOpenId(prev => (prev === placeId ? null : placeId));
    // if opening (not closing), lazy-load reviews
    if (openId !== placeId) await loadReviews(placeId);
  }
  async function submitReview(e) {
    e.preventDefault();
    const { placeId, placeName, reviewerName, comment } = revForm;
    if (!placeId || !placeName || !reviewerName || !comment) return;
    try {
      const res = await fetch(`${API}/ext-reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeId, placeName, reviewerName, comment,
          avatarUrl: `https://i.pravatar.cc/100?u=${encodeURIComponent(reviewerName)}`
        })
      });
      if (!res.ok) throw new Error(`POST /ext-reviews ${res.status}`);
      setRevForm({ placeId: "", placeName: "", reviewerName: "", comment: "" });
      await loadReviews(placeId);
    } catch (e) {
      console.error("submitReview error:", e);
      alert("Failed to save review");
    }
  }
  function scrollBySlides(dir = 1) {
    const track = trackRef.current;
    if (!track) return;
    const firstSlide = track.querySelector(".slide");
    const gap = 24;
    const step = firstSlide ? firstSlide.offsetWidth + gap : Math.floor(track.clientWidth * 0.9);
    track.scrollBy({ left: dir * step, behavior: "smooth" });
  }


  return (
    <div className="container">
      <header>
        <h1 className="hero-title">San Antonio Eats</h1>
        <p className="hero-subtitle">Discover and review the best food in San Antonio 🍽️</p>
      </header>

      {/* search bar + suggestions */}
      <div ref={boxRef} style={{ position: "relative" }}>
        <div className="search-bar">
          <input
            className="input"
            placeholder="Search restaurants in San Antonio… (e.g., tacos, bbq, ramen)"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActiveIdx(-1); }}
            onKeyDown={onKeyDown}
          />
          <button className="button" onClick={() => doSearch()}>Search</button>
        </div>

        {!!suggest.length && (
          <div className="suggest">
            {suggest.map((s, i) => (
              <div
                key={i}
                className={`suggest-item ${i === activeIdx ? "active" : ""}`}
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => { setQuery(s); setSuggest([]); doSearch(s); }}
              >
                {s}
              </div>
            ))}
          </div>
        )}
      </div>

      {loading && <p style={{ color: "#777" }}>Loading…</p>}
      {err && <p style={{ color: "#b00020" }}>{err}</p>}


      {/* centered carousel with ~3 cards per view */}
      <div className="carousel">
        <button
          className="carousel-nav left"
          aria-label="Previous"
          onClick={() => scrollBySlides(-1)}
        >
          <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
        </button>

        <div className="carousel-track" ref={trackRef}>
          {results.map((r) => {
            const isOpen = openId === r.placeId;
            return (
              <div className="slide" key={r.placeId}>
                <div className="card">
                  {r.imageUrl && (
                    <img
                      className="card-img"
                      src={r.imageUrl}
                      alt={r.name}
                      loading="lazy"
                      onError={() => {
                        setResults(prev => prev.filter(x => x.placeId !== r.placeId));
                      }}
                    />
                  )}

                  <div className="card-body">
                    <h3 className="card-title">{r.name}</h3>
                    <p className="card-sub">{r.address || "San Antonio, TX"}</p>

                    <div className="row">
                      {typeof r.rating !== "undefined" && (
                        <span className="star-row">
                          <span className="stars">{renderStars(Number(r.rating) || 0)}</span>
                          <span className="badge">{Number(r.rating || 0).toFixed(1)}</span>
                        </span>
                      )}
                      {r.cuisine ? <span className="badge">{r.cuisine}</span> : null}
                      {typeof r.priceLevel !== "undefined" && r.priceLevel !== null && (
                        <span className="price-badge">{renderPrice(r.priceLevel)}</span>
                      )}
                    </div>

                    {/* Details toggle */}
                    <div style={{ marginTop: 10, textAlign: "center" }}>
                      <button
                        className="button ghost"
                        aria-expanded={isOpen}
                        onClick={() => toggleDetails(r.placeId)}
                      >
                        {isOpen ? "Hide Details" : "Details"}
                      </button>

                      {/* Sliding, contained details panel */}
                      <div className={`details-wrap ${isOpen ? "open" : ""}`}>
                        <div className="details-inner" style={{ textAlign: "left" }}>
                          {r.cuisine && (
                            <p className="card-sub" style={{ marginTop: 0 }}>
                              <span className="section-title">Cuisine</span><br />
                              {r.cuisine}
                            </p>
                          )}

                          {/* Add Review */}
                          <div className="section-title">Add a Review</div>
                          <form className="review-form" onSubmit={submitReview}>
                            <input
                              className="input"
                              placeholder="Your name"
                              value={revForm.placeId === r.placeId ? revForm.reviewerName : ""}
                              onChange={(e) =>
                                setRevForm(v => ({
                                  ...v,
                                  placeId: r.placeId,
                                  placeName: r.name,
                                  reviewerName: e.target.value
                                }))
                              }
                              required
                            />

                            <textarea
                              className="textarea"
                              placeholder="Write your review…"
                              rows={3}
                              style={{ gridColumn: "1 / -1" }}
                              value={revForm.placeId === r.placeId ? revForm.comment : ""}
                              onChange={(e) =>
                                setRevForm(v => ({
                                  ...v,
                                  placeId: r.placeId,
                                  placeName: r.name,
                                  comment: e.target.value
                                }))
                              }
                              required
                            />

                            <div className="form-actions">
                              <button className="button" type="submit">Submit Review</button>
                            </div>
                          </form>

                          {/* Reviews */}
                          <div className="section-title" style={{ marginTop: 6 }}>Reviews</div>
                          {(reviews[r.placeId] || []).map(rv => (
                            <div key={rv.id} className="review-item">
                              <img
                                className="review-avatar"
                                src={`https://i.pravatar.cc/100?u=${encodeURIComponent(rv.reviewerName)}`}
                                alt=""
                              />
                              <div className="review-meta">
                                <div><span className="review-name">{rv.reviewerName}</span></div>
                                <div>{rv.comment}</div>
                                <div className="review-time">{new Date(rv.createdAt).toLocaleString()}</div>
                              </div>
                            </div>
                          ))}

                          {!reviews[r.placeId]?.length && (
                            <div style={{ color: "#777" }}>No reviews yet. Be the first!</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* empty state (carousel version) */}
          {!loading && !results.length && !err && (
            <div style={{ padding: 24, color: "#777" }}>
              No results yet. Try “tacos”, “bbq”, or “ramen”.
            </div>
          )}
        </div>

        <button
          className="carousel-nav right"
          aria-label="Next"
          onClick={() => scrollBySlides(1)}
        >
          <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
        </button>
      </div>

    </div>
  );
}
