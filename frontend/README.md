# Car Price Explorer - Frontend

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Make sure Backend is running
The backend must be running at `http://localhost:5000` before starting the frontend.

### 3. Start Development Server
```bash
npm run dev
```

App runs at: **http://localhost:3000**

The Vite proxy forwards `/api/*` requests to `http://localhost:5000` automatically.

---

## Build for Production
```bash
npm run build
```
Output goes to `dist/` folder — serve it with any static file server.

---

## Features
- Browse all car brands in India
- View models per brand with images and price ranges
- View variant-wise ex-showroom prices
- Global search across brands, models, and variants
- Quick dropdowns for fast navigation
- Trigger scraping directly from the UI
- Live stats (total brands / models / variants)
