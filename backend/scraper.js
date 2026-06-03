const axios = require('axios');
const cheerio = require('cheerio');
const pool = require('./db');

const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Cache-Control': 'max-age=0'
};

const delay = (ms) => new Promise(r => setTimeout(r, ms));

async function fetchPage(url) {
    try {
        const response = await axios.get(url, { headers: HEADERS, timeout: 30000 });
        return cheerio.load(response.data);
    } catch (error) {
        console.error(`Failed to fetch ${url}: ${error.message}`);
        return null;
    }
}

async function scrapeBrands() {
    console.log('Scraping Brands...');
    const $ = await fetchPage('https://www.zigwheels.com/newcars');
    if (!$) return [];

    const brands = [];
    $('.popular-brand-list li a, .brand-list li a, .mke-list li a').each((i, el) => {
        const name = $(el).attr('title') || $(el).text().trim();
        const href = $(el).attr('href') || '';
        if (name && href) {
            const slug = href.split('/').filter(Boolean).pop()?.replace('-cars', '') || '';
            if (slug && name.length > 1) brands.push({ name: name.trim(), slug });
        }
    });

    for (const brand of brands) {
        try {
            await pool.query('INSERT IGNORE INTO brands (name, slug) VALUES (?, ?)', [brand.name, brand.slug]);
        } catch (e) {
            console.error(`Error saving brand ${brand.name}:`, e.message);
        }
    }

    console.log(`Saved ${brands.length} brands.`);
    return brands;
}

async function scrapeModels(brandSlug) {
    console.log(`Scraping Models for brand: ${brandSlug}...`);
    const [brandRows] = await pool.query('SELECT id FROM brands WHERE slug = ?', [brandSlug]);
    if (brandRows.length === 0) {
        console.error(`Brand ${brandSlug} not found in DB`);
        return [];
    }
    const brandId = brandRows[0].id;

    const url = `https://www.zigwheels.com/${brandSlug}-cars`;
    const $ = await fetchPage(url);
    if (!$) return [];

    const models = [];

    // Multiple selector strategies
    $('li[data-name]').each((i, el) => {
        const name = $(el).attr('data-name') || $(el).find('h3').text().trim();
        const link = $(el).find('a').first().attr('href') || '';
        const price = $(el).find('[class*="price"], [class*="Price"]').first().text().trim();
        const image = $(el).find('img').attr('data-src') || $(el).find('img').attr('src') || '';
        if (name && link) {
            const slug = link.split('/').filter(Boolean).pop() || '';
            if (slug) models.push({ name, slug, price, image });
        }
    });

    if (models.length === 0) {
        $('h3 a, h2 a').each((i, el) => {
            const name = $(el).text().trim();
            const link = $(el).attr('href') || '';
            if (name && link && link.includes(brandSlug)) {
                const slug = link.split('/').filter(Boolean).pop() || '';
                if (slug && !slug.includes('upcoming')) {
                    models.push({ name, slug, price: '', image: '' });
                }
            }
        });
    }

    const uniqueModels = [...new Map(models.map(item => [item.slug, item])).values()];

    for (const model of uniqueModels) {
        try {
            await pool.query(
                'INSERT INTO models (brand_id, name, slug, price_range, image_url) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE price_range = VALUES(price_range), image_url = VALUES(image_url)',
                [brandId, model.name, model.slug, model.price || null, model.image || null]
            );
        } catch (e) {
            console.error(`Error saving model ${model.name}:`, e.message);
        }
    }

    console.log(`Saved ${uniqueModels.length} models for ${brandSlug}.`);
    return uniqueModels;
}

async function scrapeVariants(modelSlug) {
    console.log(`Scraping Variants for model: ${modelSlug}...`);
    const [modelRows] = await pool.query('SELECT id FROM models WHERE slug = ?', [modelSlug]);
    if (modelRows.length === 0) {
        console.error(`Model ${modelSlug} not found in DB`);
        return [];
    }
    const modelId = modelRows[0].id;

    const [brandRows] = await pool.query(
        'SELECT b.slug FROM brands b JOIN models m ON b.id = m.brand_id WHERE m.id = ?',
        [modelId]
    );
    if (brandRows.length === 0) return [];
    const brandSlug = brandRows[0].slug;

    const url = `https://www.zigwheels.com/${brandSlug}-cars/${modelSlug}/on-road-price-delhi`;
    console.log(`Fetching: ${url}`);

    let $ = await fetchPage(url);
    if (!$) {
        const altUrl = `https://www.zigwheels.com/${brandSlug}-cars/${modelSlug}`;
        console.log(`Fallback: ${altUrl}`);
        $ = await fetchPage(altUrl);
        if (!$) return [];
    }

    const variants = [];

    // Strategy 1: Script variable extraction (most reliable)
    const html = $.html();
    const scriptRegex = /navVariantList\.push\(\{(.*?)\}\);/gs;
    let match;
    while ((match = scriptRegex.exec(html)) !== null) {
        try {
            const variantData = match[1];
            const nameMatch = /vnme:\s*'([^']+)'/.exec(variantData);
            const priceMatch = /price:\s*'([^']+)'/.exec(variantData);
            if (nameMatch && priceMatch) {
                variants.push({ name: nameMatch[1], price: priceMatch[1] });
            }
        } catch (e) { /* skip */ }
    }

    // Strategy 2: Table rows
    if (variants.length === 0) {
        $('table tr').each((i, row) => {
            const cells = $(row).find('td');
            if (cells.length >= 2) {
                const name = $(cells[0]).text().trim();
                const price = $(cells[1]).text().trim();
                if ((price.includes('Rs.') || price.includes('₹') || price.includes('Lakh')) && name.length < 120) {
                    variants.push({ name, price });
                }
            }
        });
    }

    // Strategy 3: JSON-LD
    if (variants.length === 0) {
        $('script[type="application/ld+json"]').each((i, el) => {
            try {
                const json = JSON.parse($(el).html());
                if (json['@type'] === 'Product' && json.name && json.offers) {
                    const price = json.offers.price
                        ? `${json.offers.price} ${json.offers.priceCurrency || ''}`.trim()
                        : '';
                    if (price) variants.push({ name: json.name, price });
                }
            } catch (e) { /* skip */ }
        });
    }

    for (const variant of variants) {
        try {
            await pool.query(
                'INSERT INTO variants (model_id, name, price) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE price = VALUES(price)',
                [modelId, variant.name, variant.price]
            );
        } catch (e) {
            console.error(`Error saving variant ${variant.name}:`, e.message);
        }
    }

    console.log(`Saved ${variants.length} variants for ${modelSlug}.`);
    return variants;
}

async function scrapeAllModels() {
    console.log('Bulk Scraping All Models...');
    const [brands] = await pool.query('SELECT slug FROM brands');
    for (const brand of brands) {
        try {
            await scrapeModels(brand.slug);
            await delay(2000);
        } catch (err) {
            console.error(`Failed models for ${brand.slug}:`, err.message);
        }
    }
    console.log('Bulk model scraping complete.');
}

async function scrapeAllVariants() {
    console.log('Bulk Scraping All Variants...');
    const [models] = await pool.query('SELECT slug FROM models');
    for (const model of models) {
        try {
            await scrapeVariants(model.slug);
            await delay(1500);
        } catch (err) {
            console.error(`Failed variants for ${model.slug}:`, err.message);
        }
    }
    console.log('Bulk variant scraping complete.');
}

async function scrapeMissingVariants() {
    console.log('Scraping Missing Variants...');
    const [models] = await pool.query(`
        SELECT m.slug FROM models m 
        LEFT JOIN variants v ON m.id = v.model_id 
        WHERE v.id IS NULL
    `);
    console.log(`Found ${models.length} models missing variants.`);
    for (const model of models) {
        try {
            await scrapeVariants(model.slug);
            await delay(1500);
        } catch (err) {
            console.error(`Failed ${model.slug}:`, err.message);
        }
    }
    console.log('Missing variant scraping complete.');
}

module.exports = { scrapeBrands, scrapeModels, scrapeVariants, scrapeAllModels, scrapeAllVariants, scrapeMissingVariants };
