-- One-time, non-destructive update for existing FindBack installations.
-- Safe to run again: existing reports and claims are preserved.
USE findback;
SET @phone_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'items'
    AND COLUMN_NAME = 'phone_number'
);
SET @phone_sql = IF(@phone_exists = 0,
  'ALTER TABLE items ADD COLUMN phone_number VARCHAR(13) NULL AFTER description',
  'SELECT ''Phone number column already exists'' AS message');
PREPARE phone_stmt FROM @phone_sql;
EXECUTE phone_stmt;
DEALLOCATE PREPARE phone_stmt;
SHOW COLUMNS FROM items LIKE 'phone_number';
