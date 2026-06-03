const pool = require('./db');
require('dotenv').config();

const brandsList = [
    { name: "Maruti", slug: "maruti-suzuki" },
    { name: "Tata", slug: "tata" },
    { name: "Kia", slug: "kia" },
    { name: "Toyota", slug: "toyota" },
    { name: "Hyundai", slug: "hyundai" },
    { name: "Mahindra", slug: "mahindra" },
    { name: "Honda", slug: "honda" },
    { name: "MG", slug: "mg" },
    { name: "Skoda", slug: "skoda" },
    { name: "Jeep", slug: "jeep" },
    { name: "Renault", slug: "renault" },
    { name: "Nissan", slug: "nissan" },
    { name: "Volkswagen", slug: "volkswagen" },
    { name: "Citroen", slug: "citroen" },
    { name: "Audi", slug: "audi" },
    { name: "BMW", slug: "bmw" },
    { name: "Mercedes-Benz", slug: "mercedes-benz" },
    { name: "Volvo", slug: "volvo" },
    { name: "Porsche", slug: "porsche" },
    { name: "Lexus", slug: "lexus" },
    { name: "Land Rover", slug: "land-rover" },
    { name: "Jaguar", slug: "jaguar" },
    { name: "BYD", slug: "byd" },
    { name: "Tesla", slug: "tesla" },
    { name: "Isuzu", slug: "isuzu" },
    { name: "Force", slug: "force" },
    { name: "Bajaj", slug: "bajaj" }
];

async function seed() {
    console.log('Seeding brands into database...');
    let count = 0;
    for (const brand of brandsList) {
        try {
            await pool.query('INSERT IGNORE INTO brands (name, slug) VALUES (?, ?)', [brand.name, brand.slug]);
            count++;
            console.log(`✅ ${brand.name} (${brand.slug})`);
        } catch (err) {
            console.error(`❌ Error inserting ${brand.name}:`, err.message);
        }
    }
    console.log(`\nSuccessfully seeded ${count} brands.`);
    process.exit(0);
}

seed();
