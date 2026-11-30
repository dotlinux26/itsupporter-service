UPDATE technician_profiles
SET posts_enabled = 1
WHERE user_id IN (
  SELECT id
  FROM users
  WHERE role = 'TECHNICIAN'
);
