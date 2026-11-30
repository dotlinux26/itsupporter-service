ALTER TABLE technician_profiles ADD COLUMN display_name_color TEXT
  CHECK (
    display_name_color IS NULL OR (
      length(display_name_color) = 7
      AND substr(display_name_color, 1, 1) = '#'
      AND substr(display_name_color, 2) NOT GLOB '*[^0-9A-Fa-f]*'
    )
  );
ALTER TABLE technician_profiles ADD COLUMN display_name_animation TEXT NOT NULL DEFAULT 'none'
  CHECK (display_name_animation IN ('none', 'pulse', 'glow'));

ALTER TABLE technician_posts ADD COLUMN title_color TEXT
  CHECK (
    title_color IS NULL OR (
      length(title_color) = 7
      AND substr(title_color, 1, 1) = '#'
      AND substr(title_color, 2) NOT GLOB '*[^0-9A-Fa-f]*'
    )
  );
ALTER TABLE technician_posts ADD COLUMN title_animation TEXT NOT NULL DEFAULT 'none'
  CHECK (title_animation IN ('none', 'pulse', 'glow'));
