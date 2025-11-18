-- - Create and seed restaurants table

CREATE TABLE IF NOT EXISTS restaurants (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  neighborhood TEXT,
  cuisine TEXT,
  rating NUMERIC(2,1),
  price_range TEXT,
  address TEXT
);

INSERT INTO restaurants (name, neighborhood, cuisine, rating, price_range, address) VALUES
('2M Smokehouse', 'SE Side', 'BBQ', 4.7, '$$', '2731 S W W White Rd, San Antonio, TX'),
('Mi Tierra Café', 'Market Square', 'Tex-Mex', 4.4, '$$', '218 Produce Row, San Antonio, TX'),
('Cured', 'Pearl', 'New American', 4.5, '$$$', '306 Pearl Pkwy #101, San Antonio, TX');

-- Table for reviews
CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  restaurant_id INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
  reviewer_name TEXT NOT NULL,
  comment TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ext_reviews (
  id SERIAL PRIMARY KEY,
  place_id TEXT NOT NULL,
  place_name TEXT NOT NULL,
  reviewer_name TEXT NOT NULL,
  comment TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ext_reviews_place ON ext_reviews(place_id);
CREATE INDEX IF NOT EXISTS idx_ext_reviews_created ON ext_reviews(created_at DESC);

-- Example seed data
INSERT INTO reviews (restaurant_id, reviewer_name, comment, avatar_url) VALUES
(1, 'John', 'Incredible brisket and ribs — the aroma hits you before you park.', 'https://i.pravatar.cc/150?img=1'),
(2, 'Caleb', 'Vibrant, authentic Tex-Mex spot with friendly service.', 'https://i.pravatar.cc/150?img=8'),
(3, 'Breanna', 'The vegan options were amazing! And the staff was great.', 'https://i.pravatar.cc/150?img=3'),
(3, 'Emily', 'Perfect for client lunches — upscale but relaxed vibe.', 'https://i.pravatar.cc/150?img=5');
