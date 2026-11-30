import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Gavel,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  TrendingUp,
  User,
  XCircle,
} from 'lucide-react';
import MainLayout from '../layouts/MainLayout';
import MapView from '../components/MapView';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BidAPI, ProductAPI, extractErrorMessage } from '../services/api';
import { createLiveSocket } from '../services/ws';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getTimeRemaining,
  resolveMediaUrl,
} from '../utilities/formatters';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bidAmount, setBidAmount] = useState('');
  const [bidMessage, setBidMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadProduct = useCallback(async () => {
    try {
      const data = await ProductAPI.detail(id);
      setProduct(data);
      const suggested =
        data.current_highest_bid > 0
          ? data.current_highest_bid + 50
          : data.min_acceptable_price;
      setBidAmount((prev) => (prev ? prev : String(suggested)));
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to load listing.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  useEffect(() => {
    const disconnect = createLiveSocket(`/ws/bids/${id}`, (event) => {
      if (event.event === 'new_bid' || event.event === 'bid_accepted' || event.event === 'bid_rejected') {
        loadProduct();
        if (event.event === 'new_bid') {
          showToast(`Live update: New highest bid of ${formatCurrency(event.current_highest_bid)}!`, 'info');
        } else if (event.event === 'bid_accepted') {
          showToast('Auction closed — Farmer accepted the winning bid!', 'success');
        }
      }
    });
    return disconnect;
  }, [id, loadProduct, showToast]);

  const handlePlaceBid = async (e) => {
    e.preventDefault();
    const numericAmount = Number(bidAmount);
    if (!numericAmount || numericAmount <= 0) {
      showToast('Enter a valid bid amount.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await BidAPI.place({
        product_id: Number(id),
        amount: numericAmount,
        message: bidMessage,
      });
      showToast(`Bid of ${formatCurrency(numericAmount)}/${product.unit} placed successfully!`, 'success');
      setBidMessage('');
      setBidAmount(String(numericAmount + 50));
      await loadProduct();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not submit bid.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptBid = async (bidId) => {
    setSubmitting(true);
    try {
      const tx = await BidAPI.accept(bidId);
      showToast(`Deal confirmed! Receipt ${tx.receipt_number} generated & +200 reward points earned.`, 'success');
      await loadProduct();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to accept bid.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectBid = async (bidId) => {
    setSubmitting(true);
    try {
      await BidAPI.reject(bidId);
      showToast('Bid declined.', 'info');
      await loadProduct();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to reject bid.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-agri-700" />
        </div>
      </MainLayout>
    );
  }

  if (!product) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="text-lg font-bold text-slate-800">Listing not found</p>
          <Link to="/marketplace" className="btn-primary mt-4">Back to Marketplace</Link>
        </div>
      </MainLayout>
    );
  }

  const isOpen = product.status === 'open';
  const isOwnerFarmer = user?.role === 'farmer' && user?.id === product.farmer_id;
  const isBuyer = user?.role === 'buyer';
  const myExistingBid = isBuyer
    ? product.bids?.find((b) => b.buyer_id === user.id && b.status !== 'rejected')
    : null;

  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-agri-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Marketplace
        </Link>

        <div className="mt-5 grid gap-8 lg:grid-cols-12">
          {/* Left Column: Image, Specs, Farmer Info, Map */}
          <div className="space-y-6 lg:col-span-7">
            <div className="card overflow-hidden p-0">
              <div className="relative h-72 sm:h-80 bg-agri-50">
                <img
                  src={resolveMediaUrl(product.images?.[0]?.image_url)}
                  alt={product.crop_name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-4 top-4 flex gap-2">
                  <span className={`badge text-xs px-3 py-1 ${isOpen ? 'bg-agri-700 text-white' : 'bg-slate-800 text-white'}`}>
                    {isOpen ? '● Live Bidding Open' : 'Closed / Deal Finalized'}
                  </span>
                  <span className="badge bg-white text-slate-800 shadow">{product.quality}</span>
                </div>
              </div>

              <div className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-agri-700">
                      {product.category}
                    </span>
                    <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                      {product.crop_name}
                    </h1>
                  </div>
                  <div className="rounded-2xl bg-earth-100 px-4 py-2 text-right">
                    <p className="text-xs font-semibold text-earth-700">Available Lot</p>
                    <p className="text-xl font-extrabold text-slate-900">
                      {product.quantity} {product.unit}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-700 leading-relaxed">{product.description}</p>

                <div className="mt-6 grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="h-5 w-5 text-agri-700 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500">Origin Location</p>
                      <p className="font-bold text-slate-800">{product.location}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Calendar className="h-5 w-5 text-agri-700 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500">Harvest Date</p>
                      <p className="font-bold text-slate-800">{formatDate(product.harvest_date)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Clock className="h-5 w-5 text-earth-600 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500">Bidding Window</p>
                      <p className="font-bold text-slate-800">
                        {isOpen ? getTimeRemaining(product.bidding_ends_at) : 'Closed'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Farmer Details Card */}
            {product.farmer && (
              <div className="card">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <User className="h-5 w-5 text-agri-700" />
                  Verified Farmer Details
                </h2>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-base font-bold text-slate-900">{product.farmer.full_name}</p>
                    <p className="text-xs text-slate-600">
                      {[product.farmer.village, product.farmer.district, product.farmer.state]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                  <a
                    href={`tel:${product.farmer.mobile_number}`}
                    className="btn-secondary text-xs py-2"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Contact Farmer: {product.farmer.mobile_number}
                  </a>
                </div>
              </div>
            )}

            {/* OpenStreetMap Location */}
            <MapView
              latitude={product.latitude}
              longitude={product.longitude}
              label={`Farm Origin: ${product.location}`}
            />
          </div>

          {/* Right Column: Live Bidding Room */}
          <div className="space-y-6 lg:col-span-5">
            <div className="card border-agri-200 bg-gradient-to-b from-white to-agri-50/40">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Gavel className="h-5 w-5 text-agri-700" />
                  Live Bidding Room
                </h2>
                <span className="badge bg-green-100 text-green-800">● WebSocket Live</span>
              </div>

              {/* Price Summary Boxes */}
              <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] font-medium text-slate-500">Min Acceptable</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-800">
                    {formatCurrency(product.min_acceptable_price)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] font-medium text-slate-500">Expected</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-800">
                    {formatCurrency(product.expected_price)}
                  </p>
                </div>
                <div className="rounded-xl border border-agri-300 bg-agri-700 p-3 text-white">
                  <p className="text-[11px] font-medium text-agri-100 flex items-center justify-center gap-1">
                    <TrendingUp className="h-3 w-3" /> Highest Bid
                  </p>
                  <p className="mt-1 text-base font-extrabold">
                    {product.current_highest_bid > 0
                      ? formatCurrency(product.current_highest_bid)
                      : '—'}
                  </p>
                </div>
              </div>

              {product.current_highest_bid > 0 && (
                <div className="mt-3 rounded-xl bg-agri-100/70 px-3.5 py-2 text-xs font-semibold text-agri-900 flex items-center justify-between">
                  <span>Leading Offer Total ({product.quantity} {product.unit}):</span>
                  <span className="text-sm font-extrabold">
                    {formatCurrency(product.current_highest_bid * product.quantity)}
                  </span>
                </div>
              )}

              {/* Buyer Bid Form */}
              {isOpen && isBuyer && (
                <form onSubmit={handlePlaceBid} className="mt-5 space-y-3 rounded-2xl border border-agri-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-agri-800">
                      {myExistingBid ? 'Increase Your Competitive Bid' : 'Place Competitive Bid'}
                    </span>
                    {myExistingBid && (
                      <span className="text-[11px] font-semibold text-slate-500">
                        Your last: {formatCurrency(myExistingBid.amount)}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Bid Amount (INR per {product.unit}) *
                    </label>
                    <input
                      type="number"
                      step="10"
                      min={
                        product.current_highest_bid > 0
                          ? product.current_highest_bid + 1
                          : product.min_acceptable_price
                      }
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      className="input-field font-bold text-base"
                      required
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Total Deal Value: <strong>{formatCurrency(Number(bidAmount || 0) * product.quantity)}</strong>
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Note to Farmer (Optional)
                    </label>
                    <input
                      type="text"
                      value={bidMessage}
                      onChange={(e) => setBidMessage(e.target.value)}
                      placeholder="e.g. Immediate pickup & wallet payment"
                      className="input-field"
                    />
                  </div>

                  <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {myExistingBid ? 'Raise Bid Now' : 'Submit Live Bid'}
                  </button>
                </form>
              )}

              {isOpen && !user && (
                <div className="mt-5 rounded-2xl border border-earth-200 bg-earth-100/70 p-4 text-center">
                  <p className="text-xs font-semibold text-slate-700">
                    Only authenticated buyers can place competitive bids.
                  </p>
                  <div className="mt-3 flex justify-center gap-2">
                    <Link to="/login" className="btn-primary py-2 text-xs">Login as Buyer</Link>
                    <Link to="/register?role=buyer" className="btn-secondary py-2 text-xs">Register Buyer</Link>
                  </div>
                </div>
              )}

              {!isOpen && (
                <div className="mt-5 rounded-2xl border border-agri-300 bg-agri-50 p-4 text-center">
                  <ShieldCheck className="mx-auto h-7 w-7 text-agri-700" />
                  <p className="mt-1 text-sm font-bold text-agri-900">Deal Closed & Finalized</p>
                  <p className="text-xs text-agri-800">
                    Winning bid settled at {formatCurrency(product.current_highest_bid)}/{product.unit}.
                  </p>
                </div>
              )}

              {/* Live Bid History */}
              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Bid History ({product.bids?.length || 0})
                </h3>
                <div className="mt-3 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {(!product.bids || product.bids.length === 0) ? (
                    <p className="rounded-xl bg-white p-4 text-center text-xs text-slate-500 border border-slate-100">
                      No bids placed yet. Be the first buyer to bid!
                    </p>
                  ) : (
                    product.bids.map((b) => (
                      <div
                        key={b.id}
                        className={`rounded-xl border p-3 text-xs transition-all ${
                          b.status === 'accepted'
                            ? 'border-agri-400 bg-agri-50'
                            : b.status === 'active'
                            ? 'border-agri-200 bg-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 opacity-80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900">
                              {b.business_name || b.buyer_name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {b.buyer_name} • {formatDateTime(b.created_at)}
                            </p>
                            {b.message && (
                              <p className="mt-1 text-[11px] italic text-slate-600">“{b.message}”</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-extrabold text-agri-800">
                              {formatCurrency(b.amount)}/{product.unit}
                            </p>
                            <span
                              className={`badge mt-1 capitalize ${
                                b.status === 'accepted'
                                  ? 'bg-agri-700 text-white'
                                  : b.status === 'active'
                                  ? 'bg-green-100 text-green-800'
                                  : b.status === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {b.status}
                            </span>
                          </div>
                        </div>

                        {/* Farmer Accept / Reject Actions */}
                        {isOwnerFarmer && isOpen && b.status !== 'rejected' && (
                          <div className="mt-3 flex gap-2 border-t border-slate-100 pt-2.5">
                            <button
                              onClick={() => handleAcceptBid(b.id)}
                              disabled={submitting}
                              className="btn-primary flex-1 py-1.5 text-xs"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Accept Bid
                            </button>
                            <button
                              onClick={() => handleRejectBid(b.id)}
                              disabled={submitting}
                              className="btn-secondary py-1.5 px-3 text-xs text-red-700 border-red-200 hover:bg-red-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
