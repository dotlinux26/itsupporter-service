ALTER TABLE technician_profiles ADD COLUMN display_name_font_family TEXT NOT NULL DEFAULT 'default'
  CHECK (display_name_font_family IN ('default', 'sans', 'serif', 'mono'));
ALTER TABLE technician_profiles ADD COLUMN display_name_outline_color TEXT NOT NULL DEFAULT '#ffffff'
  CHECK (
    length(display_name_outline_color) = 7
    AND substr(display_name_outline_color, 1, 1) = '#'
    AND substr(display_name_outline_color, 2) NOT GLOB '*[^0-9A-Fa-f]*'
  );
ALTER TABLE technician_profiles ADD COLUMN display_name_outline_width REAL NOT NULL DEFAULT 0
  CHECK (display_name_outline_width BETWEEN 0 AND 2);
ALTER TABLE technician_profiles ADD COLUMN display_name_brightness INTEGER NOT NULL DEFAULT 100
  CHECK (display_name_brightness BETWEEN 50 AND 150);
ALTER TABLE technician_profiles ADD COLUMN display_name_soft_shadow INTEGER NOT NULL DEFAULT 0
  CHECK (display_name_soft_shadow IN (0, 1));

ALTER TABLE technician_posts ADD COLUMN title_font_family TEXT NOT NULL DEFAULT 'default'
  CHECK (title_font_family IN ('default', 'sans', 'serif', 'mono'));
ALTER TABLE technician_posts ADD COLUMN title_outline_color TEXT NOT NULL DEFAULT '#ffffff'
  CHECK (
    length(title_outline_color) = 7
    AND substr(title_outline_color, 1, 1) = '#'
    AND substr(title_outline_color, 2) NOT GLOB '*[^0-9A-Fa-f]*'
  );
ALTER TABLE technician_posts ADD COLUMN title_outline_width REAL NOT NULL DEFAULT 0
  CHECK (title_outline_width BETWEEN 0 AND 2);
ALTER TABLE technician_posts ADD COLUMN title_brightness INTEGER NOT NULL DEFAULT 100
  CHECK (title_brightness BETWEEN 50 AND 150);
ALTER TABLE technician_posts ADD COLUMN title_soft_shadow INTEGER NOT NULL DEFAULT 0
  CHECK (title_soft_shadow IN (0, 1));
