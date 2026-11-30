import React, { useCallback, useEffect, useState } from 'react';
import { Filter, Loader2, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import MainLayout from '../layouts/MainLayout';
import ProductCard from '../components/ProductCard';
import { useLanguage } from '../context/LanguageContext';
import { ProductAPI } from '../services/api';
import { createLiveSocket } from '../services/ws';

export default function MarketplacePage() {
  const { t } = useLanguage();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    location: '',
    quality: 'All',
    category: 'All',
    min_quantity: '',
    status: 'open',
  });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.location.trim()) params.location = filters.location.trim();
      if (filters.quality !== 'All') params.quality = filters.quality;
      if (filters.category !== 'All') params.category = filters.category;
      if (filters.min_quantity) params.min_quantity = Number(filters.min_quantity);
      if (filters.status !== 'all') params.status = filters.status;
      const data = await ProductAPI.list(params);
      setProducts(data);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const disconnect = createLiveSocket('/ws/marketplace', (msg) => {
      if (msg.event === 'new_bid' || msg.event === 'product_created' || msg.event === 'bid_accepted') {
        fetchProducts();
      }
    });
    return disconnect;
  }, [fetchProducts]);

  const resetFilters = () => {
    setFilters({
      search: '',
      location: '',
      quality: 'All',
      category: 'All',
      min_quantity: '',
      status: 'open',
    });
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="badge bg-agri-100 text-agri-800">● Real-Time Mandi Floor</span>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Agricultural Produce Marketplace
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse verified farm harvests, inspect live bids, and place competitive offers in real time.
            </p>
          </div>
          <button onClick={fetchProducts} className="btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Refresh Live Feed
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="card mt-6">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <SlidersHorizontal className="h-4 w-4 text-agri-700" />
            Search & Filter Produce
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder={t('searchPlaceholder')}
                className="input-field pl-9"
              />
            </div>

            <input
              type="text"
              value={filters.location}
              onChange={(e) => setFilters({ ...filters, location: e.target.value })}
              placeholder="Filter by location / state"
              className="input-field"
            />

            <select
              value={filters.quality}
              onChange={(e) => setFilters({ ...filters, quality: e.target.value })}
              className="input-field"
            >
              <option value="All">All Qualities</option>
              <option value="Premium">Premium</option>
              <option value="Grade A">Grade A</option>
              <option value="Grade B">Grade B</option>
              <option value="Organic">Organic</option>
            </select>

            <input
              type="number"
              min="0"
              value={filters.min_quantity}
              onChange={(e) => setFilters({ ...filters, min_quantity: e.target.value })}
              placeholder="Min Qty"
              className="input-field"
            />

            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="input-field"
            >
              <option value="open">Open Auctions</option>
              <option value="closed">Closed / Sold</option>
              <option value="all">All Statuses</option>
            </select>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>Showing {products.length} agricultural listings</span>
            <button onClick={resetFilters} className="font-semibold text-agri-700 hover:underline flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" /> Reset Filters
            </button>
          </div>
        </div>

        {/* Listings Grid */}
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-agri-700" />
          </div>
        ) : products.length === 0 ? (
          <div className="card mt-8 py-16 text-center">
            <p className="text-base font-bold text-slate-800">No matching crop listings found</p>
            <p className="mt-1 text-sm text-slate-500">Try clearing your search or quality filters.</p>
            <button onClick={resetFilters} className="btn-primary mt-4">
              Show All Listings
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
