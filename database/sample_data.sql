-- Watch24 Seed Reference Data (15 Global Categories, 20 Diverse Publishers, Reference Countries, Demo Banner)
USE watch24;

INSERT IGNORE INTO categories (name, slug, description, enabled) VALUES
('National headlines', 'national-headlines', 'Major domestic developments across each country', 1),
('Regional news', 'regional-news', 'Cross-border and continental regional reporting', 1),
('Local city news', 'local-city-news', 'Municipal, metropolitan, and city-level developments', 1),
('Politics', 'politics', 'Elections, legislation, governance, and civic protests', 1),
('Technology', 'technology', 'AI, computing, cybersecurity, and digital infrastructure', 1),
('Science', 'science', 'Physics, space exploration, climate research, and discovery', 1),
('Business', 'business', 'Corporate announcements, trade, and industry shifts', 1),
('Economy', 'economy', 'Macroeconomics, inflation, central banks, and GDP indicators', 1),
('Environment', 'environment', 'Climate policy, ecosystems, conservation, and energy transition', 1),
('Natural disasters', 'natural-disasters', 'Earthquakes, floods, cyclones, landslides, and wildfires', 1),
('International relations', 'international-relations', 'Diplomacy, treaties, cross-border tensions, and summits', 1),
('Sports', 'sports', 'International tournaments, championships, and athletics', 1),
('Entertainment', 'entertainment', 'Cinema, music, cultural awards, and celebrity coverage', 1),
('Health', 'health', 'Public health advisories, medicine, and global epidemiology', 1),
('Education', 'education', 'Universities, global literacy, and research policy', 1);

INSERT IGNORE INTO news_sources (name, source_type, feed_url, enabled) VALUES
('GDELT Project DOC & GEO 2.0 (Multilingual)', 'gdelt', 'https://api.gdeltproject.org/api/v2/doc/doc', 1),
('Configurable Global Publisher RSS Directory', 'rss', 'https://feeds.bbci.co.uk/news/world/rss.xml', 1),
('The Guardian Open Platform', 'guardian', 'https://content.guardianapis.com/search', 1),
('USGS Earthquake Hazards GeoJSON', 'usgs', 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson', 1),
('GDACS Global Disaster Alerts RSS', 'gdacs', 'https://www.gdacs.org/xml/rss.xml', 1);

INSERT IGNORE INTO publishers (name, country_code, country_name, region, scope, city, language_code, language_name, feed_type, feed_url, reliability_score, access_restrictions, enabled) VALUES
('NHK World Japan', 'JP', 'Japan', 'Asia', 'national', 'Tokyo', 'en', 'English', 'rss', 'https://www3.nhk.or.jp/rss/news/cat0.xml', 92, 'Public RSS', 1),
('Channel NewsAsia (CNA)', 'SG', 'Singapore', 'Asia', 'regional', 'Singapore', 'en', 'English', 'rss', 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml', 90, 'Public RSS', 1),
('The Hindu', 'IN', 'India', 'Asia', 'national', 'Chennai', 'en', 'English', 'rss', 'https://www.thehindu.com/news/national/feeder/default.rss', 88, 'Public RSS', 1),
('ANTARA News Indonesia', 'ID', 'Indonesia', 'Asia', 'national', 'Jakarta', 'id', 'Indonesian', 'rss', 'https://www.antaranews.com/rss/terkini.xml', 86, 'Public RSS', 1),
('Yonhap News Agency', 'KR', 'South Korea', 'Asia', 'national', 'Seoul', 'en', 'English', 'rss', 'https://en.yna.co.kr/RSS/news.xml', 90, 'Public RSS', 1),
('OnlineKhabar', 'NP', 'Nepal', 'Asia', 'national', 'Kathmandu', 'ne', 'Nepali', 'rss', 'https://english.onlinekhabar.com/feed', 80, 'Public RSS', 1),
('Al Jazeera English', 'QA', 'Qatar', 'Asia', 'regional', 'Doha', 'en', 'English', 'rss', 'https://www.aljazeera.com/xml/rss/all.xml', 86, 'Public RSS', 1),
('Daily Nation Kenya', 'KE', 'Kenya', 'Africa', 'national', 'Nairobi', 'en', 'English', 'rss', 'https://nation.africa/kenya/rss.xml', 84, 'Public RSS', 1),
('Premium Times Nigeria', 'NG', 'Nigeria', 'Africa', 'national', 'Abuja', 'en', 'English', 'rss', 'https://www.premiumtimesng.com/feed', 83, 'Public RSS', 1),
('Daily Maverick', 'ZA', 'South Africa', 'Africa', 'national', 'Cape Town', 'en', 'English', 'rss', 'https://www.dailymaverick.co.za/dmrss/', 86, 'Public RSS', 1),
('Agência Brasil', 'BR', 'Brazil', 'America', 'national', 'Brasília', 'pt', 'Portuguese', 'rss', 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', 90, 'Public RSS', 1),
('MercoPress South Atlantic', 'UY', 'Uruguay', 'America', 'regional', 'Montevideo', 'en', 'English', 'rss', 'https://en.mercopress.com/rss', 84, 'Public RSS', 1),
('El Universal Mexico', 'MX', 'Mexico', 'America', 'national', 'Mexico City', 'es', 'Spanish', 'rss', 'https://www.eluniversal.com.mx/rss.xml', 85, 'Public RSS', 1),
('Deutsche Welle (DW)', 'DE', 'Germany', 'Europe', 'global', 'Bonn', 'en', 'English', 'rss', 'https://rss.dw.com/rdf/rss-en-all', 93, 'Public RSS', 1),
('France 24', 'FR', 'France', 'Europe', 'global', 'Paris', 'fr', 'French', 'rss', 'https://www.france24.com/fr/rss', 92, 'Public RSS', 1),
('EL PAÍS Internacional', 'ES', 'Spain', 'Europe', 'global', 'Madrid', 'es', 'Spanish', 'rss', 'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada', 89, 'Public RSS', 1),
('BBC World Service', 'GB', 'United Kingdom', 'Europe', 'global', 'London', 'en', 'English', 'rss', 'https://feeds.bbci.co.uk/news/world/rss.xml', 94, 'Public RSS', 1),
('NPR National & Global', 'US', 'United States', 'America', 'national', 'Washington, D.C.', 'en', 'English', 'rss', 'https://feeds.npr.org/1001/rss.xml', 92, 'Public RSS', 1),
('CBC Canada Top Stories', 'CA', 'Canada', 'America', 'national', 'Ottawa', 'en', 'English', 'rss', 'https://www.cbc.ca/webfeed/rss/rss-topstories', 91, 'Public RSS', 1),
('ABC News Australia', 'AU', 'Australia', 'Oceania', 'national', 'Sydney', 'en', 'English', 'rss', 'https://www.abc.net.au/news/feed/2942460/rss.xml', 92, 'Public RSS', 1);

INSERT IGNORE INTO countries (code, iso3, name, official_name, capital, continent, region, latitude, longitude, area_km2, population, gdp_usd, birth_rate_per_1000, death_rate_per_1000, life_expectancy) VALUES
('AU', 'AUS', 'Australia', 'Commonwealth of Australia', 'Canberra', 'Oceania', 'Oceania', -25.274400, 133.775100, 7692024, 26638544, 1723827215153.00, 11.40, 6.80, 83.20),
('BR', 'BRA', 'Brazil', 'Federative Republic of Brazil', 'Brasília', 'South America', 'America', -14.235000, -51.925300, 8515767, 216422446, 2173665655937.00, 12.60, 7.10, 75.80),
('DE', 'DEU', 'Germany', 'Federal Republic of Germany', 'Berlin', 'Europe', 'Europe', 51.165700, 10.451500, 357114, 84482267, 4456081016706.00, 8.80, 12.10, 80.70),
('GB', 'GBR', 'United Kingdom', 'United Kingdom of Great Britain and Northern Ireland', 'London', 'Europe', 'Europe', 55.378100, -3.436000, 242900, 68350000, 3340032380909.00, 10.10, 9.70, 82.10),
('IN', 'IND', 'India', 'Republic of India', 'New Delhi', 'Asia', 'Asia', 20.593700, 78.962900, 3287590, 1428627663, 3549918918778.00, 16.10, 7.40, 67.70),
('JP', 'JPN', 'Japan', 'Japan', 'Tokyo', 'Asia', 'Asia', 36.204800, 138.252900, 377930, 124516650, 4212945159845.00, 6.30, 12.60, 84.00),
('KE', 'KEN', 'Kenya', 'Republic of Kenya', 'Nairobi', 'Africa', 'Africa', -0.023600, 37.906200, 580367, 55100586, 107440584145.00, 27.60, 5.10, 62.10),
('NG', 'NGA', 'Nigeria', 'Federal Republic of Nigeria', 'Abuja', 'Africa', 'Africa', 9.082000, 8.675300, 923768, 223804632, 362814995679.00, 36.60, 12.80, 53.60),
('NP', 'NPL', 'Nepal', 'Federal Democratic Republic of Nepal', 'Kathmandu', 'Asia', 'Asia', 28.394900, 84.124000, 147181, 30896590, 40908074082.00, 19.40, 6.20, 70.50),
('US', 'USA', 'United States', 'United States of America', 'Washington, D.C.', 'North America', 'America', 39.828300, -98.579500, 9372610, 334914895, 27360935000000.00, 11.00, 9.80, 77.40);

INSERT IGNORE INTO advertisements (title, sponsor, description, target_url, placement, active) VALUES
('Open Data Climate & Satellite Explorer', 'Watch24 Partner Network', 'Explore open earth observation datasets and real-time meteorological telemetry.', 'https://open-meteo.com/', 'sidebar', 1);
