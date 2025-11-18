/** PSEUDOCODE:
 * - Create Express app
 * - GET /search -> Google Places Text Search
 * - GET /suggest -> Google Autocomplete
 * - Review endpoints stay the same
 */

import express from "express";
import cors from "cors";
import pkg from "pg";
import axios from "axios";
const { Pool } = pkg;


const {
  PORT = 4000,
  DB_HOST = "db",
  DB_PORT = 5432,
  DB_USER = "eats_user",
  DB_PASSWORD = "eats_pass",
  DB_DATABASE = "eats",
  CORS_ORIGIN = "http://localhost:3000",
  GOOGLE_API_KEY,
} = process.env;


// pick a cuisine-like type from Google "types" (e.g., mexican_restaurant)
function cuisineFromTypes(types = []) {
  const specific = types.find(t => t.endsWith("_restaurant") && t !== "restaurant");
  const pick = specific || "restaurant";
  return pick.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

const app = express();

// --- CORS configuration ---
const allowed = new Set([
  process.env.CORS_ORIGIN || "http://localhost:3000",
  "http://localhost:3000",
  "http://localhost:5173", // if you ever run Vite instead of Next.js
]);

app.use(cors({
  origin: (origin, cb) => cb(null, !origin || allowed.has(origin)),
}));

app.use(express.json());

const pool = new Pool({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_DATABASE,
});

// ---- constants for San Antonio center + radius (meters)
const SA_LAT = 29.4241;
const SA_LON = -98.4936;
// adjust as you like: 15000 = 15km, 20000 = 20km
const RADIUS_M = 18000;

// helper: map & filter Google Nearby results -> our shape (only with photos)
function mapNearbyResults(data, GOOGLE_API_KEY) {
  return (data.results || [])
    .filter(r => Array.isArray(r.types) && r.types.includes("restaurant"))
    .filter(r => Array.isArray(r.photos) && r.photos.length > 0 && r.photos[0].photo_reference)
    .map(r => {
      const photoRef = r.photos[0].photo_reference;
      return {
        placeId: r.place_id,
        name: r.name,
        rating: r.rating,
        priceLevel: r.price_level ?? null, 
        address: r.vicinity || r.formatted_address || "San Antonio, TX",
        imageUrl: `https://maps.googleapis.com/maps/api/place/photo?maxwidth=800&photo_reference=${photoRef}&key=${GOOGLE_API_KEY}`,
        cuisine: cuisineFromTypes(r.types),
      };
    });
}

app.get("/health", (req, res) => res.json({ ok: true }));

// --- Search restaurants in San Antonio ---
app.get("/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const url =
      `https://maps.googleapis.com/maps/api/place/nearbysearch/json` +
      `?location=${SA_LAT},${SA_LON}` +
      `&radius=${RADIUS_M}` +
      `&type=restaurant` +
      (q ? `&keyword=${encodeURIComponent(q)}` : "") +
      `&key=${GOOGLE_API_KEY}`;

    const { data } = await axios.get(url);
    const mapped = mapNearbyResults(data, GOOGLE_API_KEY);
    res.json(mapped);
  } catch (e) {
    console.error("Nearby search error:", e?.response?.data || e.message);
    res.status(500).json({ error: "Google nearby search failed", details: String(e) });
  }
});


// --- Autocomplete suggestions ---
app.get("/suggest", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json([]);
    // Re-use Nearby Search to keep suggestions in-bounds + restaurant-only
    const url =
      `https://maps.googleapis.com/maps/api/place/nearbysearch/json` +
      `?location=${SA_LAT},${SA_LON}` +
      `&radius=${Math.min(RADIUS_M, 20000)}` + // tighter radius for snappier suggestions
      `&type=restaurant` +
      `&keyword=${encodeURIComponent(q)}` +
      `&key=${GOOGLE_API_KEY}`;

    const { data } = await axios.get(url);
    // Pull distinct names as suggestions (top 8)
    const names = mapNearbyResults(data, GOOGLE_API_KEY).map(r => r.name);
    const uniq = [...new Set(names)].slice(0, 8);
    res.json(uniq);
  } catch (e) {
    console.error("Suggest nearby error:", e?.response?.data || e.message);
    res.status(500).json({ error: "Suggest failed", details: String(e) });
  }
});

// --- Reviews: list for a place
app.get("/ext-reviews", async (req, res) => {
  try {
    const placeId = String(req.query.placeId || "");
    if (!placeId) return res.status(400).json({ error: "placeId is required" });

    const { rows } = await pool.query(
      `SELECT id, place_id AS "placeId", place_name AS "placeName",
              reviewer_name AS "reviewerName", comment, avatar_url AS "avatarUrl",
              created_at AS "createdAt"
         FROM ext_reviews
        WHERE place_id = $1
        ORDER BY created_at DESC`,
      [placeId]
    );
    res.json(rows);
  } catch (e) {
    console.error("GET /ext-reviews error:", e);
    res.status(500).json({ error: "Failed to load reviews" });
  }
});

// --- Reviews: create
app.post("/ext-reviews", async (req, res) => {
  try {
    const { placeId, placeName, reviewerName, comment, avatarUrl } = req.body || {};
    if (!placeId || !placeName || !reviewerName || !comment) {
      return res.status(400).json({ error: "placeId, placeName, reviewerName, comment are required" });
    }
    const { rows } = await pool.query(
      `INSERT INTO ext_reviews (place_id, place_name, reviewer_name, comment, avatar_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, place_id AS "placeId", place_name AS "placeName",
                 reviewer_name AS "reviewerName", comment, avatar_url AS "avatarUrl",
                 created_at AS "createdAt"`,
      [placeId, placeName, reviewerName.trim(), comment.trim(), avatarUrl || null]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    console.error("POST /ext-reviews error:", e);
    res.status(500).json({ error: "Failed to save review" });
  }
});

app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
