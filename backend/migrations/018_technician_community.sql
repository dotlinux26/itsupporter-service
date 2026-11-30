CREATE TABLE technician_generation_tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(name)) BETWEEN 1 AND 32),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE technician_profiles ADD COLUMN generation_tag_id INTEGER REFERENCES technician_generation_tags(id) ON DELETE SET NULL;
ALTER TABLE technician_profiles ADD COLUMN extra_enabled INTEGER NOT NULL DEFAULT 0 CHECK (extra_enabled IN (0, 1));
ALTER TABLE technician_profiles ADD COLUMN posts_enabled INTEGER NOT NULL DEFAULT 0 CHECK (posts_enabled IN (0, 1));
ALTER TABLE technician_profiles ADD COLUMN post_effects_enabled INTEGER NOT NULL DEFAULT 0 CHECK (post_effects_enabled IN (0, 1));
ALTER TABLE technician_profiles ADD COLUMN post_max_images INTEGER NOT NULL DEFAULT 1 CHECK (post_max_images BETWEEN 1 AND 10);
ALTER TABLE technician_profiles ADD COLUMN post_cooldown_minutes INTEGER NOT NULL DEFAULT 30 CHECK (post_cooldown_minutes BETWEEN 5 AND 10080);
ALTER TABLE technician_profiles ADD COLUMN display_name_style TEXT NOT NULL DEFAULT 'classic'
  CHECK (display_name_style IN ('classic', 'sunset', 'ocean', 'neon', 'royal'));
ALTER TABLE technician_profiles ADD COLUMN last_post_at TEXT;

CREATE TABLE technician_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  technician_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
  description TEXT CHECK (description IS NULL OR length(description) <= 240),
  effect TEXT NOT NULL DEFAULT 'plain' CHECK (effect IN ('plain', 'polaroid', 'glow', 'film')),
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE technician_post_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES technician_posts(id) ON DELETE CASCADE,
  image_path TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_technician_posts_public ON technician_posts(technician_id, is_hidden, created_at DESC);
CREATE INDEX idx_technician_post_images_post ON technician_post_images(post_id, display_order);
