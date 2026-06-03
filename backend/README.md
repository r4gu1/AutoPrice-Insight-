# Car Price Scraper - Backend

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup MySQL Database
Make sure MySQL is running, then run:
```bash
mysql -u root -p < schema.sql
```

### 3. Configure Environment
Copy `.env.example` to `.env` and fill in your details:
```bash
cp .env.example .env
```

Edit `.env`:
```
DB_HOST=localhost
DB_USER=root
DB_PASS=your_mysql_password
DB_NAME=car_scraper
PORT=5000
```

### 4. Seed Brands (First Time Only)
```bash
node seed_brands.js
```

### 5. Start Server
```bash
# Development (with auto-restart)
npm run dev

# Production
npm start
```

Server runs at: **http://localhost:5000**

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/status | Health check |
| GET | /api/all-brands | All brands with model counts |
| GET | /api/models/:brandId | Models for a brand |
| GET | /api/variants/:modelId | Variants for a model |
| GET | /api/search?q=query | Search across all data |
| GET | /api/stats | Total counts |
| POST | /api/scrape/brands | Scrape brands from Zigwheels |
| POST | /api/scrape/models/:brandSlug | Scrape models for a brand |
| POST | /api/scrape/variants/:modelSlug | Scrape variants for a model |
| POST | /api/scrape/all-models | Bulk scrape all models (background) |
| POST | /api/scrape/all-variants | Bulk scrape all variants (background) |
| POST | /api/scrape/missing-variants | Scrape only missing variants |

---

## Workflow
1. Seed brands → `node seed_brands.js`
2. Click "Scrape Models" in UI for each brand you want
3. Click "Scrape Variants" in UI for each model you want
4. Or use bulk endpoints to scrape everything at once
