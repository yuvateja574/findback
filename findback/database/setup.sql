-- FindBack: create a separate database. CourseHub is not modified.
-- MySQL 8+, run once in Workbench. Rerunning may recreate deleted demo reports.
CREATE DATABASE IF NOT EXISTS findback CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE findback;

CREATE TABLE IF NOT EXISTS items (
  item_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  report_type ENUM('lost','found') NOT NULL,
  title VARCHAR(100) NOT NULL,
  category VARCHAR(40) NOT NULL,
  color VARCHAR(30) NOT NULL,
  location VARCHAR(80) NOT NULL,
  event_date DATE NOT NULL,
  description VARCHAR(600) NOT NULL,
  phone_number VARCHAR(13) NULL,
  status ENUM('open','claimed','returned') NOT NULL DEFAULT 'open',
  photo_mime VARCHAR(25) NULL,
  photo_data MEDIUMBLOB NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_matching (report_type, status, category, event_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS claims (
  claim_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lost_item_id INT UNSIGNED NOT NULL,
  found_item_id INT UNSIGNED NOT NULL,
  proof_note VARCHAR(600) NOT NULL,
  match_score TINYINT UNSIGNED NOT NULL,
  status ENUM('pending','approved','rejected','returned') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  UNIQUE KEY unique_claim_pair (lost_item_id, found_item_id),
  CONSTRAINT fk_lost FOREIGN KEY (lost_item_id) REFERENCES items(item_id) ON DELETE RESTRICT,
  CONSTRAINT fk_found FOREIGN KEY (found_item_id) REFERENCES items(item_id) ON DELETE RESTRICT,
  CHECK (lost_item_id <> found_item_id),
  CHECK (match_score <= 100)
) ENGINE=InnoDB;

-- Fictional demo reports, intentionally without real personal information or pictures.
INSERT IGNORE INTO items (item_id, report_type, title, category, color, location, event_date, description) VALUES
(1,'lost','Scientific calculator','Electronics','Black','Library',CURDATE()-INTERVAL 3 DAY,'Black scientific calculator in a snap-on cover. Last seen near the study tables.'),
(2,'found','Black calculator','Electronics','Black','Library',CURDATE()-INTERVAL 2 DAY,'Calculator handed to the campus help desk after being found on a library table.'),
(3,'lost','Blue water bottle','Bottle','Blue','Cafeteria',CURDATE()-INTERVAL 2 DAY,'Blue reusable water bottle, around 750 ml.'),
(4,'found','Reusable drink bottle','Bottle','Blue','Cafeteria',CURDATE()-INTERVAL 1 DAY,'Blue reusable bottle found near the dining area.'),
(5,'lost','Navy laptop backpack','Bag','Navy','Block A',CURDATE()-INTERVAL 4 DAY,'Navy backpack with a front zipper pocket.'),
(6,'found','Navy backpack','Bag','Navy','Computer Lab',CURDATE()-INTERVAL 1 DAY,'Navy backpack handed in from the computer laboratory.'),
(7,'found','Silver key ring','Keys','Silver','Admin Office',CURDATE(),'Small key ring found near the help desk.'),
(8,'lost','White wireless earbuds','Electronics','White','Sports Ground',CURDATE()-INTERVAL 2 DAY,'White earbuds in a charging case.'),
(9,'found','Green notebook','Books','Green','Block A',CURDATE(),'A small green notebook found in a classroom.'),
(10,'lost','Black umbrella','Accessories','Black','Campus Gate',CURDATE()-INTERVAL 1 DAY,'Compact black umbrella with a wrist strap.');
