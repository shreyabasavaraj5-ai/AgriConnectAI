import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BarChart3, CheckCircle2, Compass, Loader2, Sparkles, TrendingUp } from 'lucide-react';
import MapView from './MapView';
import { MarketAPI } from '../services/api';
import { formatCurrency } from '../utilities/formatters';

export default function MarketIntelligencePanel() {
  const [data, setData] = useState(null);
  const [selectedCrop, setSelectedCrop] = useState('Rice');
  const [loading, setLoading] = useState(true);

  const [recForm, setRecForm] = useState({ crop_name: 'Rice', location: 'Karnataka', quantity: 25 });
  const [recResult, setRecResult] = useState(null);
  const [recLoading, setRecLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await MarketAPI.overview(selectedCrop);
        if (active) setData(res);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedCrop]);

  const runRecommendation = async (e) => {
    if (e) e.preventDefault();
    setRecLoading(true);
    try {
      const res = await MarketAPI.recommend(recForm);
      setRecResult(res);
    } finally {
      setRecLoading(false);
    }
  };

  useEffect(() => {
    runRecommendation();
  }, []);

  if (loading && !data) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-agri-700" />
      </div>
    );
  }

  const activeCrop = data?.selected;
  const topMarket = activeCrop?.markets?.[0];

  return (
    <div className="space-y-6">
      {/* Transparency Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <AlertCircle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
        <div>
          <p className="font-bold">Data Source Distinction (Simulated vs. Verified Live)</p>
          <p className="mt-0.5 leading-relaxed">{data?.disclaimer}</p>
        </div>
      </div>

      {/* Crop Overview Cards */}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {data?.crops?.map((c) => {
          const active = c.crop_name === selectedCrop;
          return (
            <button
              key={c.crop_name}
              onClick={() => {
                setSelectedCrop(c.crop_name);
                setRecForm((prev) => ({ ...prev, crop_name: c.crop_name }));
              }}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                active
                  ? 'border-agri-600 bg-agri-700 text-white shadow-md'
                  : 'border-slate-200 bg-white hover:border-agri-300'
              }`}
            >
              <p className={`text-xs font-bold ${active ? 'text-agri-100' : 'text-slate-500'}`}>
                {c.crop_name}
              </p>
              <p className="mt-1 text-lg font-extrabold">
                {formatCurrency(c.simulated_sample_price)}
                <span className="text-[11px] font-medium">/{c.unit}</span>
              </p>
              <p className={`mt-1 text-[11px] font-semibold ${active ? 'text-green-200' : 'text-agri-700'}`}>
                +{c.price_change_pct}% • {c.demand_indicator}
              </p>
            </button>
          );
        })}
      </div>

      {activeCrop && (
        <>
          {/* Simulated vs Verified Live Comparison */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card border-amber-200 bg-amber-50/40">
              <span className="badge bg-amber-100 text-amber-800">Simulated Sample Mandi</span>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {formatCurrency(activeCrop.simulated_sample_price)}/{activeCrop.unit}
              </p>
              <p className="mt-1 text-xs text-slate-500">MSP Ref: {formatCurrency(activeCrop.msp_reference)}</p>
            </div>

            <div className="card border-agri-300 bg-agri-50/50">
              <span className="badge bg-agri-700 text-white">Verified Live Platform</span>
              <p className="mt-2 text-2xl font-extrabold text-agri-900">
                {activeCrop.verified_live_platform_price
                  ? `${formatCurrency(activeCrop.verified_live_platform_price)}/${activeCrop.unit}`
                  : 'No live trades yet'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {activeCrop.live_listings_count} listings • {activeCrop.live_completed_deals} closed deals
              </p>
            </div>

            <div className="card">
              <span className="badge bg-blue-100 text-blue-800">Demand Indicator</span>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {activeCrop.demand_indicator}
              </p>
              <p className="mt-1 text-xs text-slate-500">Demand Index: {activeCrop.demand_score}/100</p>
            </div>

            <div className="card">
              <span className="badge bg-purple-100 text-purple-800">Top Recommended Mandi</span>
              <p className="mt-2 text-sm font-extrabold text-slate-900 line-clamp-1">
                {activeCrop.recommended_market}
              </p>
              <p className="mt-1 text-base font-bold text-agri-700">
                {formatCurrency(activeCrop.recommended_market_price)}/{activeCrop.unit}
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-agri-700" />
                {activeCrop.crop_name} — 6-Month Simulated Price Trend
              </h3>
              <p className="text-xs text-slate-500 mb-4">Historical simulated mandi price per {activeCrop.unit} (INR)</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activeCrop.history}>
                    <defs>
                      <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#15803d" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#15803d" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val) => [`₹${val}`, 'Simulated Price']} />
                    <Area
                      type="monotone"
                      dataKey="simulated_price"
                      stroke="#15803d"
                      strokeWidth={2.5}
                      fill="url(#priceFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-earth-600" />
                Market-Wise Price Comparison ({activeCrop.crop_name})
              </h3>
              <p className="text-xs text-slate-500 mb-4">Simulated benchmark across major Indian mandis</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeCrop.markets} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      dataKey="market"
                      type="category"
                      width={130}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip formatter={(val) => [`₹${val}`, 'Market Price']} />
                    <Bar dataKey="price" fill="#a8814d" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      {/* AI Selling Market Recommendation Engine */}
      <div className="card border-agri-200">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-agri-700" />
              AI Selling Market Recommendation Engine
            </h3>
            <p className="text-xs text-slate-500">
              Combine crop, location, and lot quantity to find the highest-realization markets.
            </p>
          </div>
        </div>

        <form onSubmit={runRecommendation} className="mt-4 grid gap-3 sm:grid-cols-4">
          <select
            value={recForm.crop_name}
            onChange={(e) => setRecForm({ ...recForm, crop_name: e.target.value })}
            className="input-field"
          >
            {['Rice', 'Wheat', 'Tomato', 'Onion', 'Cotton', 'Sugarcane'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            value={recForm.location}
            onChange={(e) => setRecForm({ ...recForm, location: e.target.value })}
            placeholder="Your state / district"
            className="input-field"
          />
          <input
            type="number"
            min="1"
            value={recForm.quantity}
            onChange={(e) => setRecForm({ ...recForm, quantity: Number(e.target.value || 1) })}
            placeholder="Quantity"
            className="input-field"
          />
          <button type="submit" disabled={recLoading} className="btn-primary">
            <Compass className="h-4 w-4" />
            {recLoading ? 'Analyzing...' : 'Recommend Markets'}
          </button>
        </form>

        {recResult && (
          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-7">
              {recResult.recommendations.map((r) => (
                <div
                  key={r.rank}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                    r.rank === 1 ? 'border-agri-400 bg-agri-50/70' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-agri-700 text-xs font-bold text-white">
                        #{r.rank}
                      </span>
                      <p className="text-sm font-bold text-slate-900">{r.market}</p>
                      {r.local_match && (
                        <span className="badge bg-green-100 text-green-800">
                          <CheckCircle2 className="h-3 w-3" /> Nearby
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{r.reason}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-agri-800">
                      {formatCurrency(r.simulated_price)}/{r.unit}
                    </p>
                    <p className="text-xs font-semibold text-slate-500">
                      Est. Gross: {formatCurrency(r.estimated_gross_value)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5">
              <MapView
                latitude={recResult.recommendations[0]?.lat || topMarket?.lat || 12.9716}
                longitude={recResult.recommendations[0]?.lng || topMarket?.lng || 77.5946}
                label={`Top Recommended: ${recResult.recommendations[0]?.market || 'Mandi'}`}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
