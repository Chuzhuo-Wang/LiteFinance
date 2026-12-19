CREATE TABLE IF NOT EXISTS users(
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 username VARCHAR(64) NOT NULL UNIQUE,password_hash VARCHAR(255) NOT NULL,
 nickname VARCHAR(64),state JSON NOT NULL,version INT UNSIGNED NOT NULL DEFAULT 0,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS sessions(
 token_id CHAR(36) PRIMARY KEY,user_id BIGINT UNSIGNED NOT NULL,
 expires_at DATETIME NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS commands(
 user_id BIGINT UNSIGNED NOT NULL,request_id CHAR(36) NOT NULL,payload JSON NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,request_id),
 FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS identities(
 app_id VARCHAR(64),open_id VARCHAR(128),user_id BIGINT UNSIGNED NOT NULL,
 PRIMARY KEY(app_id,open_id),UNIQUE(user_id,app_id),FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS media(id CHAR(36) PRIMARY KEY,user_id BIGINT UNSIGNED NOT NULL,mime VARCHAR(32),FOREIGN KEY(user_id) REFERENCES users(id)) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS accounts (
 user_id BIGINT UNSIGNED NOT NULL,id INT NOT NULL,name VARCHAR(64) NOT NULL,balance BIGINT NOT NULL,saved BIGINT NOT NULL,
 PRIMARY KEY(user_id,id),UNIQUE(user_id,name),FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS categories (
 user_id BIGINT UNSIGNED NOT NULL,kind VARCHAR(12),name VARCHAR(64),
 PRIMARY KEY(user_id,kind,name),FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS bills (
 user_id BIGINT UNSIGNED NOT NULL,id CHAR(36),account_id INT NOT NULL,kind VARCHAR(12) NOT NULL,category VARCHAR(64) NOT NULL,
 amount BIGINT NOT NULL,spent_on DATE NOT NULL,note VARCHAR(500),media_id CHAR(36),
 PRIMARY KEY(user_id,id),INDEX(user_id,spent_on),FOREIGN KEY(user_id,account_id) REFERENCES accounts(user_id,id),
 FOREIGN KEY(user_id,kind,category) REFERENCES categories(user_id,kind,name)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS refunds (
 user_id BIGINT UNSIGNED NOT NULL,bill_id CHAR(36),request_id CHAR(36),amount BIGINT NOT NULL,received_on DATE NOT NULL,
 PRIMARY KEY(user_id,request_id),FOREIGN KEY(user_id,bill_id) REFERENCES bills(user_id,id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS reflections (
 user_id BIGINT UNSIGNED NOT NULL,bill_id CHAR(36),rating VARCHAR(64) NOT NULL,
 PRIMARY KEY(user_id,bill_id),FOREIGN KEY(user_id,bill_id) REFERENCES bills(user_id,id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS budgets (
 user_id BIGINT UNSIGNED NOT NULL,month_start DATE,category VARCHAR(64),amount BIGINT NOT NULL,
 PRIMARY KEY(user_id,month_start,category),FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS goals (
 user_id BIGINT UNSIGNED NOT NULL,name VARCHAR(64) NOT NULL,target BIGINT NOT NULL,
 PRIMARY KEY(user_id),FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS entries (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,user_id BIGINT UNSIGNED NOT NULL,request_id CHAR(36),account_id INT NOT NULL,
 event_on DATE NOT NULL,available_delta BIGINT NOT NULL,saved_delta BIGINT NOT NULL,
 INDEX(user_id,account_id,event_on),FOREIGN KEY(user_id,account_id) REFERENCES accounts(user_id,id),
 FOREIGN KEY(user_id,request_id) REFERENCES commands(user_id,request_id)
) ENGINE=InnoDB;
