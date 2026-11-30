ALTER TABLE technician_profiles ADD COLUMN display_name_typing INTEGER NOT NULL DEFAULT 0
  CHECK (display_name_typing IN (0, 1));
ALTER TABLE technician_profiles ADD COLUMN display_name_glow_blur INTEGER NOT NULL DEFAULT 12
  CHECK (display_name_glow_blur BETWEEN 0 AND 32);

ALTER TABLE technician_posts ADD COLUMN title_typing INTEGER NOT NULL DEFAULT 0
  CHECK (title_typing IN (0, 1));
ALTER TABLE technician_posts ADD COLUMN title_glow_blur INTEGER NOT NULL DEFAULT 12
  CHECK (title_glow_blur BETWEEN 0 AND 32);
