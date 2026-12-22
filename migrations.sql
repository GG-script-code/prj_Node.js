-- Ricostruisce la struttura del database.
-- Va eseguito dopo aver selezionato il database (vedi README.md).

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nickname VARCHAR(50) NOT NULL,
  age TINYINT UNSIGNED NOT NULL,
  city VARCHAR(100) NOT NULL,
  PRIMARY KEY (id),
  INDEX idx_users_city (city)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS posts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  insertion_date DATE NOT NULL,
  PRIMARY KEY (id),
  INDEX idx_posts_insertion_date (insertion_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Ogni interazione collega un utente a un post.
-- occurred_at è sempre in UTC.
CREATE TABLE IF NOT EXISTS interactions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  type ENUM('like', 'comment') NOT NULL,
  occurred_at DATETIME NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  post_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  INDEX idx_interactions_occurred_at (occurred_at),
  CONSTRAINT fk_interactions_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_interactions_post
    FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
