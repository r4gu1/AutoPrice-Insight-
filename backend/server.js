const express = require('express');
const cors = require('cors');
const pool = require('./db');
const scraper = require('./scraper');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/status', (req, res) => {
    res.json({ message: 'Car Scraper API is running ✅', timestamp: new Date() });
});

// ─── Brand Routes ─────────────────────────────────────────────────────────────
app.get('/api/brands', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM brands ORDER BY name ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/all-brands', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT b.*, COUNT(m.id) as model_count 
            FROM brands b 
            LEFT JOIN models m ON b.id = m.brand_id 
            GROUP BY b.id 
            ORDER BY b.name ASC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/scrape/brands', async (req, res) => {
    try {
        const brands = await scraper.scrapeBrands();
        res.json({ message: 'Brands scraped successfully', count: brands.length });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── Model Routes ─────────────────────────────────────────────────────────────
app.get('/api/models/:brandId', async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT * FROM models WHERE brand_id = ? ORDER BY name ASC',
            [req.params.brandId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/scrape/models/:brandSlug', async (req, res) => {
    try {
        const models = await scraper.scrapeModels(req.params.brandSlug);
        res.json({ message: `Models for ${req.params.brandSlug} scraped`, count: models.length });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/scrape/all-models', async (req, res) => {
    scraper.scrapeAllModels().catch(console.error);
    res.json({ message: 'Bulk model scraping started in background' });
});

// ─── Variant Routes ───────────────────────────────────────────────────────────
app.get('/api/variants/:modelId', async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT * FROM variants WHERE model_id = ? ORDER BY name ASC',
            [req.params.modelId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/scrape/variants/:modelSlug', async (req, res) => {
    try {
        const variants = await scraper.scrapeVariants(req.params.modelSlug);
        res.json({ message: `Variants for ${req.params.modelSlug} scraped`, count: variants.length });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/scrape/all-variants', async (req, res) => {
    scraper.scrapeAllVariants().catch(console.error);
    res.json({ message: 'Bulk variant scraping started in background' });
});

app.post('/api/scrape/missing-variants', async (req, res) => {
    scraper.scrapeMissingVariants().catch(console.error);
    res.json({ message: 'Missing variant scraping started in background' });
});

// ─── Search ───────────────────────────────────────────────────────────────────
app.get('/api/search', async (req, res) => {
    const { q } = req.query;
    if (!q || q.trim().length < 1) return res.json([]);

    try {
        const searchTerm = `%${q.trim()}%`;
        const [rows] = await pool.query(`
            SELECT 
                v.id as variant_id, 
                v.name as variant_name, 
                v.price, 
                m.id as model_id,
                m.name as model_name, 
                m.slug as model_slug,
                m.image_url,
                b.id as brand_id,
                b.name as brand_name,
                b.slug as brand_slug
            FROM variants v
            JOIN models m ON v.model_id = m.id
            JOIN brands b ON m.brand_id = b.id
            WHERE v.name LIKE ? OR m.name LIKE ? OR b.name LIKE ?
            LIMIT 20
        `, [searchTerm, searchTerm, searchTerm]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── Stats ────────────────────────────────────────────────────────────────────
app.get('/api/stats', async (req, res) => {
    try {
        const [[{ brands }]] = await pool.query('SELECT COUNT(*) as brands FROM brands');
        const [[{ models }]] = await pool.query('SELECT COUNT(*) as models FROM models');
        const [[{ variants }]] = await pool.query('SELECT COUNT(*) as variants FROM variants');
        res.json({ brands, models, variants });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
