-- Smart Library Management System (MySQL 8+)
-- Schema + sample data + DML examples + trigger + stored procedure.
--
-- Notes on normalization:
-- - Core entities split into separate tables (users, admins, books, borrows, fines, reviews).
-- - No repeating groups; non-key attributes depend on the key; derived values avoided (3NF).

DROP DATABASE IF EXISTS smart_library;
CREATE DATABASE smart_library CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE smart_library;

-- ----------------------------
-- USERS & ADMINS
-- ----------------------------
CREATE TABLE users (
  user_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  role ENUM('USER','LIBRARIAN','ADMIN') NOT NULL DEFAULT 'USER',
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE admins (
  admin_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_id),
  UNIQUE KEY uq_admins_email (email)
) ENGINE=InnoDB;

-- ----------------------------
-- BOOKS
-- ----------------------------
CREATE TABLE books (
  book_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(220) NOT NULL,
  author VARCHAR(180) NOT NULL,
  category VARCHAR(120) NOT NULL,
  isbn VARCHAR(20) NULL,
  total_copies INT UNSIGNED NOT NULL DEFAULT 1,
  available_copies INT UNSIGNED NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (book_id),
  KEY idx_books_title (title),
  KEY idx_books_author (author),
  KEY idx_books_category (category),
  UNIQUE KEY uq_books_isbn (isbn),
  CONSTRAINT chk_books_copies CHECK (available_copies <= total_copies)
) ENGINE=InnoDB;

-- ----------------------------
-- BORROW (Issue/Return)
-- ----------------------------
CREATE TABLE borrows (
  borrow_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  issue_date DATE NOT NULL,
  due_date DATE NOT NULL,
  return_date DATE NULL,
  status ENUM('ISSUED','RETURNED') NOT NULL DEFAULT 'ISSUED',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (borrow_id),
  KEY idx_borrows_user (user_id),
  KEY idx_borrows_book (book_id),
  KEY idx_borrows_status (status),
  CONSTRAINT fk_borrows_user FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_borrows_book FOREIGN KEY (book_id) REFERENCES books(book_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------
-- FINES (1:0..1 with borrow)
-- ----------------------------
CREATE TABLE fines (
  fine_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  borrow_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  status ENUM('UNPAID','PAID','WAIVED') NOT NULL DEFAULT 'UNPAID',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (fine_id),
  UNIQUE KEY uq_fines_borrow (borrow_id),
  CONSTRAINT fk_fines_borrow FOREIGN KEY (borrow_id) REFERENCES borrows(borrow_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------
-- REVIEWS & RATINGS
-- ----------------------------
CREATE TABLE book_reviews (
  review_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  review_text TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (review_id),
  UNIQUE KEY uq_review_user_book (user_id, book_id),
  KEY idx_reviews_book (book_id),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_reviews_book FOREIGN KEY (book_id) REFERENCES books(book_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------
-- TRIGGER: auto-create/update fine when returning late
-- Rule: 10.00 per late day (configurable here).
-- ----------------------------
DELIMITER $$
CREATE TRIGGER trg_borrows_after_update_fine
AFTER UPDATE ON borrows
FOR EACH ROW
BEGIN
  DECLARE late_days INT DEFAULT 0;
  DECLARE fine_amount DECIMAL(10,2) DEFAULT 0.00;

  IF NEW.status = 'RETURNED' AND NEW.return_date IS NOT NULL THEN
    SET late_days = DATEDIFF(NEW.return_date, NEW.due_date);
    IF late_days > 0 THEN
      SET fine_amount = late_days * 10.00;
      INSERT INTO fines (borrow_id, amount, status)
      VALUES (NEW.borrow_id, fine_amount, 'UNPAID')
      ON DUPLICATE KEY UPDATE amount = VALUES(amount), status = 'UNPAID';
    ELSE
      -- If returned on time (or early), ensure no unpaid fine lingers for that borrow.
      IF EXISTS (SELECT 1 FROM fines WHERE borrow_id = NEW.borrow_id) THEN
        UPDATE fines SET amount = 0.00, status = 'WAIVED' WHERE borrow_id = NEW.borrow_id;
      END IF;
    END IF;
  END IF;
END$$
DELIMITER ;

-- ----------------------------
-- STORED PROCEDURE: issue a book only if available
-- - Decrements available_copies
-- - Creates a borrow record with due_date = issue_date + p_loan_days
-- ----------------------------
DELIMITER $$
CREATE PROCEDURE sp_issue_book (
  IN p_user_id BIGINT UNSIGNED,
  IN p_book_id BIGINT UNSIGNED,
  IN p_issue_date DATE,
  IN p_loan_days INT
)
BEGIN
  DECLARE v_avail INT UNSIGNED DEFAULT 0;

  START TRANSACTION;
  SELECT available_copies INTO v_avail
  FROM books
  WHERE book_id = p_book_id
  FOR UPDATE;

  IF v_avail IS NULL THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Book not found';
  ELSEIF v_avail = 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Book not available';
  ELSE
    UPDATE books
    SET available_copies = available_copies - 1
    WHERE book_id = p_book_id;

    INSERT INTO borrows (user_id, book_id, issue_date, due_date, status)
    VALUES (p_user_id, p_book_id, p_issue_date, DATE_ADD(p_issue_date, INTERVAL p_loan_days DAY), 'ISSUED');

    COMMIT;
  END IF;
END$$
DELIMITER ;

-- ----------------------------
-- STORED PROCEDURE: return a book
-- - Updates borrow status and return_date
-- - Increments available_copies
-- - Trigger calculates fine
-- ----------------------------
DELIMITER $$
CREATE PROCEDURE sp_return_book (
  IN p_borrow_id BIGINT UNSIGNED,
  IN p_return_date DATE
)
BEGIN
  DECLARE v_book_id BIGINT UNSIGNED;
  DECLARE v_status VARCHAR(20);

  START TRANSACTION;
  SELECT book_id, status INTO v_book_id, v_status
  FROM borrows
  WHERE borrow_id = p_borrow_id
  FOR UPDATE;

  IF v_book_id IS NULL THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Borrow not found';
  ELSEIF v_status = 'RETURNED' THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Already returned';
  ELSE
    UPDATE borrows
    SET return_date = p_return_date,
        status = 'RETURNED'
    WHERE borrow_id = p_borrow_id;

    UPDATE books
    SET available_copies = available_copies + 1
    WHERE book_id = v_book_id;

    COMMIT;
  END IF;
END$$
DELIMITER ;

-- ----------------------------
-- SAMPLE DATA
-- Password hashes are placeholders (your Node app will create real bcrypt hashes).
-- ----------------------------
INSERT INTO users (name, email, role, password_hash) VALUES
('Aarav Mehta', 'aarav@example.com', 'USER', '$2b$10$placeholderhashaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),
('Diya Sharma', 'diya@example.com', 'USER', '$2b$10$placeholderhashbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'),
('Librarian One', 'librarian@example.com', 'LIBRARIAN', '$2b$10$placeholderhashcccccccccccccccccccccccccccccccccccccc');

INSERT INTO admins (name, email, password_hash) VALUES
('Admin', 'admin@example.com', '$2b$10$placeholderhashdddddddddddddddddddddddddddddddddddddd');

INSERT INTO books (title, author, category, isbn, total_copies, available_copies) VALUES
('Clean Code', 'Robert C. Martin', 'Software Engineering', '9780132350884', 5, 5),
('The Pragmatic Programmer', 'Andrew Hunt', 'Software Engineering', '9780201616224', 3, 3),
('Atomic Habits', 'James Clear', 'Self Help', '9780735211292', 4, 4),
('Introduction to Algorithms', 'Cormen et al.', 'Computer Science', '9780262033848', 2, 2),
('Sapiens', 'Yuval Noah Harari', 'History', '9780062316110', 3, 3);

-- Example: issue via procedure
-- CALL sp_issue_book(1, 1, CURDATE(), 14);

-- Example: review
INSERT INTO book_reviews (user_id, book_id, rating, review_text) VALUES
(1, 1, 5, 'Great practices and readable examples.'),
(2, 3, 4, 'Practical and motivating.');

-- ----------------------------
-- DML EXAMPLES (CRUD)
-- ----------------------------
-- INSERT (add a new book)
-- INSERT INTO books (title, author, category, isbn, total_copies, available_copies)
-- VALUES ('Deep Work', 'Cal Newport', 'Productivity', '9781455586691', 2, 2);
--
-- UPDATE (change availability / copies)
-- UPDATE books SET total_copies = 6, available_copies = 6 WHERE book_id = 1;
--
-- DELETE (remove a review)
-- DELETE FROM book_reviews WHERE review_id = 1;
--
-- SELECT (search by title/author/category)
-- SELECT * FROM books
-- WHERE title LIKE '%code%' OR author LIKE '%martin%' OR category LIKE '%Software%';
--
-- Analytics: most borrowed books
-- SELECT b.book_id, b.title, COUNT(*) AS borrow_count
-- FROM borrows br
-- JOIN books b ON b.book_id = br.book_id
-- GROUP BY b.book_id, b.title
-- ORDER BY borrow_count DESC
-- LIMIT 10;
--
-- Active users (borrow activity)
-- SELECT u.user_id, u.name, COUNT(*) AS total_borrows
-- FROM borrows br
-- JOIN users u ON u.user_id = br.user_id
-- GROUP BY u.user_id, u.name
-- ORDER BY total_borrows DESC
-- LIMIT 10;

-- ----------------------------
-- ALTER/DROP examples (for coursework completeness)
-- ----------------------------
-- ALTER TABLE books ADD COLUMN publisher VARCHAR(160) NULL;
-- ALTER TABLE books DROP COLUMN publisher;
-- DROP TABLE IF EXISTS book_reviews;
