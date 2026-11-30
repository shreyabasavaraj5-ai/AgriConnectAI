import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  CheckCircle2,
  Gavel,
  Globe,
  Mic,
  ShieldCheck,
  Sprout,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import MainLayout from '../layouts/MainLayout';
import ProductCard from '../components/ProductCard';
import { useLanguage } from '../context/LanguageContext';
import { ProductAPI, PublicAPI } from '../services/api';
import { createLiveSocket } from '../services/ws';
import { formatCurrency } from '../utilities/formatters';

const SAMPLE_TESTIMONIALS = [
  {
    name: 'Ramesh Gowda (Sample Story)',
    role: 'Paddy & Vegetable Farmer • Mandya, Karnataka',
    quote:
      'Listing my Sona Masoori rice directly on AgriConnect AI brought 4 competing wholesale buyers in two days. I earned 14% higher than local mandi rates and redeemed reward points on drip irrigation.',
  },
  {
    name: 'Sunita Deshmukh (Sample Story)',
    role: 'Onion Grower • Nashik, Maharashtra',
    quote:
      'Using the voice-enabled Agri AI Assistant in Marathi helped me track Pune vs Lasalgaon onion prices before accepting the highest bid directly from my phone.',
  },
  {
    name: 'Vikram Mehta (Sample Story)',
    role: 'GreenBasket Wholesale Mandis • Bengaluru',
    quote:
      'Direct farm bidding lets our procurement team verify crop grade, harvest date, and location on OpenStreetMap while settling deals instantly through the prepaid wallet.',
  },
];

export default function LandingPage() {
  const { t } = useLanguage();
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState({
    farmers: 3,
    buyers: 2,
    listings: 6,
    open_listings: 5,
    bids: 7,
    transactions: 1,
    trade_volume: 64440,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [prodData, statsData] = await Promise.all([
          ProductAPI.list({ status: 'open' }),
          PublicAPI.stats(),
        ]);
        if (active) {
          setProducts(prodData.slice(0, 3));
          setStats(statsData);
        }
      } catch {
        // Keep graceful defaults if backend is starting
      }
    }
    load();

    const disconnect = createLiveSocket('/ws/marketplace', () => {
      load();
    });
    return () => {
      active = false;
      disconnect();
    };
  }, []);

  return (
    <MainLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-agri-900 via-agri-800 to-emerald-900 text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-agri-500/15 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-earth-400/15 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-agri-400/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-agri-100 backdrop-blur-sm">
                <Sprout className="h-4 w-4 text-agri-300" />
                Zero-Middleman Direct Agri Trading • Live WebSocket Bidding
              </div>

              <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl lg:leading-[1.12]">
                {t('heroHeading')}
              </h1>

              <p className="mt-5 max-w-2xl text-base text-agri-100/90 sm:text-lg leading-relaxed">
                {t('heroSubheading')}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-agri-900 shadow-lg transition-transform hover:scale-[1.02]"
                >
                  {t('getStarted')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/marketplace"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  {t('exploreMarketplace')}
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-agri-100">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-agri-300" />
                  100% Free for Farmers
                </span>
                <span className="flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-agri-300" />
                  22 Scheduled Indian Languages
                </span>
                <span className="flex items-center gap-1.5">
                  <Mic className="h-4 w-4 text-agri-300" />
                  Voice-Enabled AI Assistant
                </span>
              </div>
            </div>

            {/* Live Stock-Ticker Style Market Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-green-400 animate-ping" />
                    <span className="text-sm font-bold">Live Bidding Ticker</span>
                  </div>
                  <span className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                    Real-Time Feed
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {(products.length > 0
                    ? products
                    : [
                        { id: 1, crop_name: 'Sona Masoori Rice', location: 'Mandya, KA', current_highest_bid: 2890, expected_price: 2950, unit: 'quintal', bid_count: 2 },
                        { id: 2, crop_name: 'Hybrid Red Tomato', location: 'Mandya, KA', current_highest_bid: 2620, expected_price: 2800, unit: 'quintal', bid_count: 1 },
                        { id: 3, crop_name: 'Nashik Red Onion', location: 'Nashik, MH', current_highest_bid: 2680, expected_price: 2750, unit: 'quintal', bid_count: 2 },
                      ]
                  ).map((item) => (
                    <Link
                      key={item.id}
                      to={`/marketplace/${item.id}`}
                      className="flex items-center justify-between rounded-2xl bg-slate-900/40 p-3.5 transition-colors hover:bg-slate-900/60"
                    >
                      <div>
                        <p className="font-bold text-white text-sm">{item.crop_name}</p>
                        <p className="text-xs text-agri-200">{item.location}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-extrabold text-green-300">
                          {formatCurrency(item.current_highest_bid || item.expected_price)}/{item.unit}
                        </p>
                        <p className="text-[11px] text-agri-100">{item.bid_count || 0} active bids</p>
                      </div>
                    </Link>
                  ))}
                </div>

                <Link
                  to="/marketplace"
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-agri-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-agri-400 transition-colors"
                >
                  <Gavel className="h-4 w-4" />
                  Enter Live Bidding Floor
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Impact & Live Stats */}
      <section className="border-b border-agri-100 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl bg-agri-50/80 p-5 text-center border border-agri-100">
              <p className="text-2xl font-extrabold text-agri-800 sm:text-3xl">{stats.farmers}+</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Registered Farmers</p>
            </div>
            <div className="rounded-2xl bg-earth-100/70 p-5 text-center border border-earth-200">
              <p className="text-2xl font-extrabold text-earth-700 sm:text-3xl">{stats.buyers}+</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Verified Buyers</p>
            </div>
            <div className="rounded-2xl bg-agri-50/80 p-5 text-center border border-agri-100">
              <p className="text-2xl font-extrabold text-agri-800 sm:text-3xl">{stats.open_listings}</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Open Live Auctions</p>
            </div>
            <div className="rounded-2xl bg-earth-100/70 p-5 text-center border border-earth-200">
              <p className="text-2xl font-extrabold text-earth-700 sm:text-3xl">
                {formatCurrency(stats.trade_volume)}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Settled Trade Volume</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="badge bg-agri-100 text-agri-800">Simple 4-Step Flow</span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">{t('howItWorks')}</h2>
            <p className="mt-2 text-sm text-slate-600">
              Designed for farmers with any digital skill level — with regional languages and voice assistance built in.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: '01', icon: Sprout, title: 'List Your Harvest', desc: 'Farmers upload crop photo, quantity, quality grade, harvest date, and minimum acceptable price in under 2 minutes.' },
              { step: '02', icon: Gavel, title: 'Buyers Bid Live', desc: 'Verified wholesalers & exporters compete in real time via WebSocket bidding, pushing prices closer to true market value.' },
              { step: '03', icon: ShieldCheck, title: 'Accept Best Offer', desc: 'Farmer compares all bids, checks AI mandi price benchmarks, and clicks Accept Best Bid to lock the deal.' },
              { step: '04', icon: Award, title: 'Settle & Earn Rewards', desc: 'Digital receipt is generated, buyer wallet settles payment, and farmer earns loyalty points redeemable for farm equipment.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="card relative">
                  <span className="absolute right-4 top-4 text-3xl font-black text-agri-100">{item.step}</span>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-agri-100 text-agri-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Marketplace Preview */}
      <section className="bg-white py-16 border-y border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="badge bg-agri-100 text-agri-800">Real-Time Listings</span>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {t('featuredProducts')}
              </h2>
            </div>
            <Link to="/marketplace" className="btn-secondary">
              View All Marketplace Listings
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Benefits for Farmers & Buyers */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2">
            {/* Farmers */}
            <div className="card border-agri-200 bg-gradient-to-br from-white to-agri-50/50 p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-agri-700 text-white">
                  <Users className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">{t('benefitsFarmers')}</h3>
              </div>
              <ul className="mt-5 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-agri-700 shrink-0 mt-0.5" />100% free registration and zero listing commissions.</li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-agri-700 shrink-0 mt-0.5" />Minimum acceptable price protection — never sell below your floor.</li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-agri-700 shrink-0 mt-0.5" />AI Market Intelligence recommends top-paying mandis for your crop.</li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-agri-700 shrink-0 mt-0.5" />Earn loyalty reward points for every listing and sale; redeem on seeds & irrigation kits.</li>
              </ul>
            </div>

            {/* Buyers */}
            <div className="card border-earth-200 bg-gradient-to-br from-white to-earth-100/50 p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-earth-600 text-white">
                  <Truck className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">{t('benefitsBuyers')}</h3>
              </div>
              <ul className="mt-5 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-earth-600 shrink-0 mt-0.5" />Direct farm-gate sourcing with transparent quality grades and harvest dates.</li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-earth-600 shrink-0 mt-0.5" />Filter produce by crop, state/district, quantity, and quality grade.</li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-earth-600 shrink-0 mt-0.5" />Real-time outbid alerts and instant bid raising in live auction rooms.</li>
                <li className="flex items-start gap-2.5"><CheckCircle2 className="h-4 w-4 text-earth-600 shrink-0 mt-0.5" />Simulated Prepaid Wallet with digital receipts and refund protection.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* AI Assistant & Market Intelligence Highlight */}
      <section className="bg-agri-900 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-agri-700 px-3 py-1 text-xs font-bold text-agri-100">
                <Bot className="h-4 w-4" />
                Agri AI Assistant & Market Intelligence
              </span>
              <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                Voice-Enabled Agricultural Guidance in Indian Languages
              </h2>
              <p className="mt-3 text-sm text-agri-100/90 leading-relaxed">
                Whether checking today’s Rice & Tomato mandi benchmarks, comparing competing bids on your harvest, or speaking in Kannada, Hindi, Telugu, or Tamil — Agri AI Assistant responds instantly with actionable advice.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/assistant" className="btn-primary bg-white text-agri-900 hover:bg-agri-50">
                  <Mic className="h-4 w-4" />
                  Launch Agri AI Assistant
                </Link>
                <Link to="/market-intelligence" className="btn-secondary border-white/30 bg-white/10 text-white hover:bg-white/20">
                  <BarChart3 className="h-4 w-4" />
                  Explore Market Intelligence
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-sm">
                <TrendingUp className="h-6 w-6 text-agri-300" />
                <h4 className="mt-3 font-bold">Price Trend Analytics</h4>
                <p className="mt-1 text-xs text-agri-100">6-month historical charts & mandi comparison for 6 major Indian crops.</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-sm">
                <Mic className="h-6 w-6 text-agri-300" />
                <h4 className="mt-3 font-bold">Voice Input & Speech</h4>
                <p className="mt-1 text-xs text-agri-100">Speak queries using browser Web Speech API with spoken voice replies.</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-sm">
                <Wallet className="h-6 w-6 text-agri-300" />
                <h4 className="mt-3 font-bold">Prepaid Buyer Wallet</h4>
                <p className="mt-1 text-xs text-agri-100">Simulated instant payment settlement, top-ups, and digital receipts.</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-sm">
                <Award className="h-6 w-6 text-agri-300" />
                <h4 className="mt-3 font-bold">Farmer Loyalty Credits</h4>
                <p className="mt-1 text-xs text-agri-100">Redeem points on certified seeds, drip kits, and farm machinery.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials (Clearly Identified Sample Data) */}
      <section className="py-16 bg-earth-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="badge bg-earth-200 text-earth-700">Sample Demonstration Testimonials</span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {t('testimonialsTitle')}
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {SAMPLE_TESTIMONIALS.map((item, idx) => (
              <div key={idx} className="card flex flex-col justify-between">
                <p className="text-sm text-slate-700 italic leading-relaxed">“{item.quote}”</p>
                <div className="mt-5 border-t border-slate-100 pt-3">
                  <p className="text-sm font-bold text-slate-900">{item.name}</p>
                  <p className="text-xs font-medium text-agri-700">{item.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
