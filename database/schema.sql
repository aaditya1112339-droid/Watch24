-- Watch24 Global Events Intelligence Platform
-- Complete MySQL 8+ Database Schema

CREATE DATABASE IF NOT EXISTS watch24 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE watch24;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  country_code VARCHAR(10) NOT NULL DEFAULT 'GLOBAL',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_country (country_code),
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS countries (
  code CHAR(2) PRIMARY KEY,
  iso3 CHAR(3) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  official_name VARCHAR(180) NOT NULL,
  capital VARCHAR(120) NULL,
  continent VARCHAR(60) NOT NULL,
  region VARCHAR(60) NOT NULL,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  area_km2 BIGINT UNSIGNED NULL,
  population BIGINT UNSIGNED NOT NULL DEFAULT 0,
  gdp_usd DECIMAL(20,2) NULL,
  birth_rate_per_1000 DECIMAL(6,2) NULL,
  death_rate_per_1000 DECIMAL(6,2) NULL,
  life_expectancy DECIMAL(5,2) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_countries_region (region)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS publishers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  country_code VARCHAR(10) NOT NULL DEFAULT 'GLOBAL',
  country_name VARCHAR(120) NOT NULL,
  region ENUM('Asia', 'Europe', 'America', 'Africa', 'Oceania', 'Global') NOT NULL DEFAULT 'Global',
  scope ENUM('national', 'regional', 'local', 'global') NOT NULL DEFAULT 'national',
  city VARCHAR(120) NULL,
  language_code VARCHAR(12) NOT NULL DEFAULT 'en',
  language_name VARCHAR(60) NOT NULL DEFAULT 'English',
  feed_type ENUM('rss', 'gdelt', 'api') NOT NULL DEFAULT 'rss',
  feed_url VARCHAR(500) NOT NULL,
  reliability_score TINYINT UNSIGNED NOT NULL DEFAULT 80,
  access_restrictions VARCHAR(160) NOT NULL DEFAULT 'Public RSS',
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  last_fetched_at TIMESTAMP NULL,
  last_status ENUM('ok', 'error', 'pending') NOT NULL DEFAULT 'pending',
  error_count INT UNSIGNED NOT NULL DEFAULT 0,
  article_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_publisher_feed (feed_url(255)),
  INDEX idx_publishers_country (country_code),
  INDEX idx_publishers_lang (language_code),
  INDEX idx_publishers_region (region)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS news_sources (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  source_type ENUM('gdelt', 'rss', 'guardian', 'usgs', 'gdacs') NOT NULL,
  feed_url VARCHAR(500) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  last_fetched_at TIMESTAMP NULL,
  last_status ENUM('ok', 'error', 'pending') NOT NULL DEFAULT 'pending',
  error_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS news (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  external_hash CHAR(40) NOT NULL UNIQUE,
  title VARCHAR(500) NOT NULL,
  original_url VARCHAR(700) NOT NULL,
  video_url VARCHAR(700) NULL,
  image_url VARCHAR(700) NULL,
  publisher VARCHAR(160) NOT NULL,
  publisher_id BIGINT UNSIGNED NULL,
  language VARCHAR(40) NOT NULL DEFAULT 'English',
  language_code VARCHAR(12) NOT NULL DEFAULT 'en',
  description TEXT NULL,
  country_code VARCHAR(10) NULL,
  city VARCHAR(120) NULL,
  scope ENUM('national', 'regional', 'local', 'global') NOT NULL DEFAULT 'global',
  region ENUM('Asia', 'Europe', 'America', 'Africa', 'Oceania', 'Global') NOT NULL DEFAULT 'Global',
  category_id INT UNSIGNED NULL,
  source_id INT UNSIGNED NULL,
  severity ENUM('Major', 'Moderate', 'Minor') NOT NULL DEFAULT 'Minor',
  importance_score TINYINT UNSIGNED NOT NULL DEFAULT 50,
  reliability_score TINYINT UNSIGNED NOT NULL DEFAULT 80,
  source_count SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_news_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_news_source FOREIGN KEY (source_id) REFERENCES news_sources(id) ON DELETE SET NULL,
  CONSTRAINT fk_news_publisher FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE SET NULL,
  INDEX idx_news_published (published_at DESC),
  INDEX idx_news_country (country_code),
  INDEX idx_news_region (region),
  INDEX idx_news_language (language_code),
  INDEX idx_news_importance (importance_score DESC),
  FULLTEXT INDEX ft_news_search (title, description)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  external_key VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(500) NOT NULL,
  description TEXT NULL,
  category VARCHAR(80) NOT NULL,
  severity ENUM('Major', 'Moderate', 'Minor') NOT NULL DEFAULT 'Minor',
  reporting_agency VARCHAR(120) NOT NULL,
  source_url VARCHAR(700) NOT NULL,
  importance_score TINYINT UNSIGNED NOT NULL DEFAULT 60,
  source_count SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_events_severity (severity),
  INDEX idx_events_published (published_at DESC)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_locations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id BIGINT UNSIGNED NOT NULL,
  country_code CHAR(2) NULL,
  location_name VARCHAR(180) NOT NULL,
  region VARCHAR(60) NOT NULL,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  magnitude DECIMAL(4,2) NULL,
  depth_km DECIMAL(6,2) NULL,
  CONSTRAINT fk_event_loc_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  INDEX idx_event_loc_coords (latitude, longitude),
  INDEX idx_event_loc_country (country_code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS weather_data (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  location_name VARCHAR(160) NOT NULL,
  country_code CHAR(2) NULL,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  temperature_c DECIMAL(5,2) NOT NULL,
  humidity_pct TINYINT UNSIGNED NOT NULL,
  wind_speed_kmh DECIMAL(6,2) NOT NULL,
  precipitation_mm DECIMAL(6,2) NOT NULL DEFAULT 0,
  weather_code SMALLINT UNSIGNED NOT NULL,
  observed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_weather_coords (latitude, longitude),
  INDEX idx_weather_observed (observed_at DESC)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS statistics (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  country_code CHAR(3) NOT NULL,
  indicator_code VARCHAR(40) NOT NULL,
  indicator_name VARCHAR(180) NOT NULL,
  indicator_value DECIMAL(22,4) NOT NULL,
  data_year SMALLINT UNSIGNED NOT NULL,
  is_estimate TINYINT(1) NOT NULL DEFAULT 0,
  source_name VARCHAR(120) NOT NULL DEFAULT 'World Bank Open Data',
  fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_stat_country_ind_yr (country_code, indicator_code, data_year),
  INDEX idx_stats_country (country_code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ai_summaries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  news_id BIGINT UNSIGNED NULL,
  topic VARCHAR(160) NULL,
  model_name VARCHAR(80) NOT NULL DEFAULT 'gemini-4-hydrogen',
  summary_text TEXT NOT NULL,
  classification VARCHAR(80) NULL,
  confidence_level VARCHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ai_news FOREIGN KEY (news_id) REFERENCES news(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_interests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_interest (user_id, category_id),
  CONSTRAINT fk_ui_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ui_cat FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS saved_news (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  news_id BIGINT UNSIGNED NOT NULL,
  saved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_saved_user_news (user_id, news_id),
  CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_news FOREIGN KEY (news_id) REFERENCES news(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS advertisements (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  sponsor VARCHAR(140) NOT NULL,
  description VARCHAR(400) NULL,
  target_url VARCHAR(600) NOT NULL,
  placement ENUM('sidebar', 'feed', 'banner') NOT NULL DEFAULT 'sidebar',
  active TINYINT(1) NOT NULL DEFAULT 1,
  clicks INT UNSIGNED NOT NULL DEFAULT 0,
  impressions INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_email VARCHAR(190) NOT NULL,
  action VARCHAR(100) NOT NULL,
  details TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_admin_logs_created (created_at DESC)
) ENGINE=InnoDB;
