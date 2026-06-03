import { useState, useEffect, useCallback } from 'react'

// Use relative path so Vite proxy handles it in dev, and same-origin in prod
const API_BASE = '/api'

function App() {
  const [brands, setBrands] = useState([])
  const [models, setModels] = useState([])
  const [variants, setVariants] = useState([])
  const [searchResults, setSearchResults] = useState([])

  const [currentBrand, setCurrentBrand] = useState(null)
  const [currentModel, setCurrentModel] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [scraping, setScraping] = useState(false)
  const [view, setView] = useState('brands')
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState(null)
  const [stats, setStats] = useState(null)
  const [toast, setToast] = useState(null)

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    fetchBrands()
    fetchStats()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim().length >= 2) {
        handleGlobalSearch(searchQuery)
      } else {
        setSearchResults([])
        setIsSearching(false)
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/stats`)
      const data = await res.json()
      setStats(data)
    } catch (e) { /* silent */ }
  }

  const fetchBrands = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/all-brands`)
      if (!res.ok) throw new Error('Failed to fetch brands')
      const data = await res.json()
      setBrands(data)
    } catch (e) {
      setError('Could not load brands. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const handleGlobalSearch = async (query) => {
    setIsSearching(true)
    try {
      const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}`)
      const data = await res.json()
      setSearchResults(data)
    } catch (e) {
      console.error(e)
    }
  }

  const navigateToBrand = useCallback(async (brand) => {
    setCurrentBrand(brand)
    setModels([])
    setVariants([])
    setCurrentModel(null)
    setLoading(true)
    setView('models')
    setIsSearching(false)
    setSearchQuery('')
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/models/${brand.id}`)
      const data = await res.json()
      setModels(data)
    } catch (e) {
      setError('Could not load models.')
    } finally {
      setLoading(false)
    }
  }, [])

  const navigateToModel = useCallback(async (model) => {
    setCurrentModel(model)
    setVariants([])
    setLoading(true)
    setView('variants')
    setIsSearching(false)
    setSearchQuery('')
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/variants/${model.id}`)
      const data = await res.json()
      setVariants(data)
    } catch (e) {
      setError('Could not load variants.')
    } finally {
      setLoading(false)
    }
  }, [])

  const handleSelectBrand = (e) => {
    const brand = brands.find(b => b.id == e.target.value)
    if (brand) navigateToBrand(brand)
  }

  const handleSelectModel = (e) => {
    const model = models.find(m => m.id == e.target.value)
    if (model) navigateToModel(model)
  }

  const handleSearchResultClick = async (result) => {
    setCurrentBrand({ id: result.brand_id, name: result.brand_name, slug: result.brand_slug })
    const model = { id: result.model_id, name: result.model_name, slug: result.model_slug }
    await navigateToModel(model)
  }

  const handleScrapeBrands = async () => {
    setScraping(true)
    try {
      const res = await fetch(`${API_BASE}/scrape/brands`, { method: 'POST' })
      const data = await res.json()
      showToast(`Scraped ${data.count || 0} brands`)
      fetchBrands()
      fetchStats()
    } catch (e) {
      showToast('Scrape failed', 'error')
    } finally {
      setScraping(false)
    }
  }

  const handleScrapeModels = async () => {
    if (!currentBrand) return
    setScraping(true)
    try {
      const res = await fetch(`${API_BASE}/scrape/models/${currentBrand.slug}`, { method: 'POST' })
      const data = await res.json()
      showToast(`Scraped ${data.count || 0} models`)
      navigateToBrand(currentBrand)
      fetchStats()
    } catch (e) {
      showToast('Scrape failed', 'error')
    } finally {
      setScraping(false)
    }
  }

  const handleScrapeVariants = async () => {
    if (!currentModel) return
    setScraping(true)
    try {
      const res = await fetch(`${API_BASE}/scrape/variants/${currentModel.slug}`, { method: 'POST' })
      const data = await res.json()
      showToast(`Scraped ${data.count || 0} variants`)
      navigateToModel(currentModel)
      fetchStats()
    } catch (e) {
      showToast('Scrape failed', 'error')
    } finally {
      setScraping(false)
    }
  }

  const goBack = () => {
    if (view === 'variants') {
      setView('models')
      setCurrentModel(null)
      setVariants([])
    } else if (view === 'models') {
      setView('brands')
      setCurrentBrand(null)
      setModels([])
    }
  }

  return (
    <div className="dashboard-container">

      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.msg}</div>
      )}

      {/* Header */}
      <header className="header">
        <div>
          <h1>🚗 Car Price Explorer</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.3rem' }}>
            {view === 'brands' && 'Browse all car brands in India'}
            {view === 'models' && `Models — ${currentBrand?.name}`}
            {view === 'variants' && `Variants — ${currentModel?.name}`}
          </p>
          {stats && (
            <div className="stats-row">
              <span className="stat-badge">{stats.brands} Brands</span>
              <span className="stat-badge">{stats.models} Models</span>
              <span className="stat-badge">{stats.variants} Variants</span>
            </div>
          )}
        </div>

        <div className="nav-buttons">
          {view !== 'brands' && (
            <button onClick={goBack} className="btn-back">← Back</button>
          )}
          {view === 'brands' && (
            <button onClick={handleScrapeBrands} className="primary" disabled={scraping}>
              {scraping ? 'Scraping...' : '🔄 Update Brands'}
            </button>
          )}
          {view === 'models' && (
            <button onClick={handleScrapeModels} className="primary" disabled={scraping}>
              {scraping ? 'Scraping...' : '🔄 Scrape Models'}
            </button>
          )}
          {view === 'variants' && (
            <button onClick={handleScrapeVariants} className="primary" disabled={scraping}>
              {scraping ? 'Scraping...' : '🔄 Scrape Variants'}
            </button>
          )}
        </div>
      </header>

      {/* Search & Filter */}
      <section className="search-filter-section glass-panel">
        <div className="search-bar-container">
          <svg className="search-icon-svg" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            className="search-input"
            placeholder="Search Maruti, Swift, VXI..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button className="clear-search" onClick={() => { setSearchQuery(''); setIsSearching(false); }}>✕</button>
          )}
        </div>

        <div className="dropdown-flex">
          <div className="dropdown-group">
            <label className="dropdown-label">Quick Brand Jump</label>
            <div className="custom-select-wrapper">
              <select value={currentBrand?.id || ''} onChange={handleSelectBrand}>
                <option value="">Select a Brand</option>
                {brands.map(b => (
                  <option key={b.id} value={b.id}>{b.name} ({b.model_count || 0} models)</option>
                ))}
              </select>
              <svg className="select-arrow" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>

          <div className="dropdown-group">
            <label className="dropdown-label">Quick Model Jump</label>
            <div className="custom-select-wrapper">
              <select value={currentModel?.id || ''} onChange={handleSelectModel} disabled={!currentBrand || models.length === 0}>
                <option value="">Select a Model</option>
                {models.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <svg className="select-arrow" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {isSearching && (
          <div className="search-results-overlay">
            {searchResults.length > 0 ? searchResults.map(res => (
              <div key={res.variant_id} className="glass-panel result-card-small" onClick={() => handleSearchResultClick(res)}>
                <div className="result-meta">
                  <span className="brand-badge-small">{res.brand_name}</span>
                </div>
                <div className="result-content-small">
                  <img
                    src={res.image_url || 'https://placehold.co/70x45/1e293b/94a3b8?text=Car'}
                    alt={res.model_name}
                    className="result-image-small"
                    onError={(e) => { e.target.src = 'https://placehold.co/70x45/1e293b/94a3b8?text=Car' }}
                  />
                  <div className="result-text-small">
                    <h4>{res.model_name}</h4>
                    <p>{res.variant_name}</p>
                  </div>
                </div>
                <div className="result-price-small">{res.price}</div>
              </div>
            )) : (
              <p style={{ textAlign: 'center', gridColumn: '1 / -1', padding: '2rem', color: 'var(--text-secondary)' }}>
                No matches for "{searchQuery}"
              </p>
            )}
          </div>
        )}
      </section>

      {/* Error Banner */}
      {error && (
        <div className="error-banner">
          ⚠️ {error}
          <button onClick={() => setError(null)} style={{ marginLeft: '1rem', background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>✕</button>
        </div>
      )}

      {/* Loading */}
      {loading && <div className="loading-spinner"></div>}

      {/* Main Content */}
      <main>
        {/* Brands View */}
        {view === 'brands' && !loading && (
          <div className="brand-grid">
            {brands.map(brand => (
              <div key={brand.id} className="glass-panel brand-card" onClick={() => navigateToBrand(brand)}>
                <div className="brand-icon">{brand.name.charAt(0)}</div>
                <h3>{brand.name}</h3>
                <p className="model-count">{brand.model_count || 0} models</p>
              </div>
            ))}
            {brands.length === 0 && (
              <div className="glass-panel empty-state" style={{ gridColumn: '1 / -1' }}>
                <p>🚗 No brands found.</p>
                <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>Run <code>node seed_brands.js</code> in the backend, then click "Update Brands".</p>
              </div>
            )}
          </div>
        )}

        {/* Models View */}
        {view === 'models' && !loading && (
          <div className="model-list">
            {models.map(model => (
              <div key={model.id} className="glass-panel model-item" onClick={() => navigateToModel(model)}>
                <img
                  src={model.image_url || 'https://placehold.co/120x80/1e293b/94a3b8?text=Car'}
                  alt={model.name}
                  className="model-image"
                  onError={(e) => { e.target.src = 'https://placehold.co/120x80/1e293b/94a3b8?text=Car' }}
                />
                <div className="model-info">
                  <h4>{model.name}</h4>
                  <p className="price-tag">{model.price_range || 'Price not available'}</p>
                </div>
                <div style={{ marginLeft: 'auto' }}>
                  <span className="status-badge">View Variants →</span>
                </div>
              </div>
            ))}
            {models.length === 0 && (
              <div className="glass-panel empty-state">
                <p>No models found for {currentBrand?.name}.</p>
                <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>Click "Scrape Models" to fetch them from Zigwheels.</p>
              </div>
            )}
          </div>
        )}

        {/* Variants View */}
        {view === 'variants' && !loading && (
          <div className="glass-panel">
            <div className="variant-header">
              <h3>{currentBrand?.name} {currentModel?.name}</h3>
              <span className="stat-badge">{variants.length} variants</span>
            </div>
            <table className="variant-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Variant Name</th>
                  <th>Ex-Showroom Price</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((variant, idx) => (
                  <tr key={variant.id}>
                    <td style={{ color: 'var(--text-secondary)', width: '40px' }}>{idx + 1}</td>
                    <td>{variant.name}</td>
                    <td className="price-tag">{variant.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {variants.length === 0 && (
              <div className="empty-state" style={{ padding: '2rem', textAlign: 'center' }}>
                <p>No variants found. Click "Scrape Variants" to fetch them.</p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

export default App
