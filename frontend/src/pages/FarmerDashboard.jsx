import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bot,
  CheckCircle2,
  Coins,
  ExternalLink,
  Gavel,
  Gift,
  LayoutDashboard,
  Loader2,
  Package,
  PlusCircle,
  Receipt,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import MarketIntelligencePanel from '../components/MarketIntelligencePanel';
import EquipmentStorePanel from '../components/EquipmentStorePanel';
import AgriAIAssistantWidget from '../components/AgriAIAssistantWidget';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  AuthAPI,
  BidAPI,
  ProductAPI,
  RewardsAPI,
  TransactionAPI,
  extractErrorMessage,
} from '../services/api';
import { createLiveSocket } from '../services/ws';
import { formatCurrency, formatDate, formatDateTime, resolveMediaUrl } from '../utilities/formatters';

export default function FarmerDashboard() {
  const { user, refreshUser } = useAuth();
  const { t, languages, setLanguage } = useLanguage();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [myProducts, setMyProducts] = useState([]);
  const [receivedBids, setReceivedBids] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [rewards, setRewards] = useState({ total_points: 0, earned_points: 0, redeemed_points: 0, history: [] });

  // Add Product Form State
  const [submittingProduct, setSubmittingProduct] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [productForm, setProductForm] = useState({
    crop_name: '',
    category: 'Grains',
    quantity: '',
    unit: 'quintal',
    quality: 'Grade A',
    harvest_date: new Date().toISOString().split('T')[0],
    expected_price: '',
    min_acceptable_price: '',
    location: user?.farmer_profile
      ? `${user.farmer_profile.village}, ${user.farmer_profile.district}, ${user.farmer_profile.state}`
      : '',
    description: '',
    bidding_hours: 72,
  });

  // Profile Form State
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    state: user?.farmer_profile?.state || '',
    district: user?.farmer_profile?.district || '',
    village: user?.farmer_profile?.village || '',
    preferred_language: user?.preferred_language || 'en',
    crops_cultivated: user?.farmer_profile?.crops_cultivated || '',
    farm_size_acres: user?.farmer_profile?.farm_size_acres || '',
    bio: user?.farmer_profile?.bio || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const [prods, bids, txs, rw] = await Promise.all([
        ProductAPI.myListings(),
        BidAPI.received(),
        TransactionAPI.list(),
        RewardsAPI.get(),
      ]);
      setMyProducts(prods);
      setReceivedBids(bids);
      setTransactions(txs);
      setRewards(rw);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load farmer dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    const disconnect = createLiveSocket('/ws/marketplace', (msg) => {
      if (msg.event === 'new_bid' || msg.event === 'bid_accepted') {
        loadDashboardData();
      }
    });
    return disconnect;
  }, [loadDashboardData]);

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (Number(productForm.min_acceptable_price) > Number(productForm.expected_price)) {
      showToast('Minimum acceptable price cannot exceed expected price.', 'error');
      return;
    }
    setSubmittingProduct(true);
    try {
      const created = await ProductAPI.create({
        ...productForm,
        quantity: Number(productForm.quantity),
        expected_price: Number(productForm.expected_price),
        min_acceptable_price: Number(productForm.min_acceptable_price),
        bidding_hours: Number(productForm.bidding_hours),
      });
      if (imageFile) {
        await ProductAPI.uploadImage(created.id, imageFile);
      }
      showToast(`${created.crop_name} listed in marketplace! +75 reward points earned.`, 'success');
      setProductForm((prev) => ({
        ...prev,
        crop_name: '',
        quantity: '',
        expected_price: '',
        min_acceptable_price: '',
        description: '',
      }));
      setImageFile(null);
      await loadDashboardData();
      setActiveTab('products');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not create listing.'), 'error');
    } finally {
      setSubmittingProduct(false);
    }
  };

  const handleAcceptBid = async (bidId) => {
    try {
      const tx = await BidAPI.accept(bidId);
      showToast(
        `Bid accepted! Receipt ${tx.receipt_number} generated and +200 reward points awarded!`,
        'success'
      );
      await loadDashboardData();
      setActiveTab('transactions');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not accept bid.'), 'error');
    }
  };

  const handleRejectBid = async (bidId) => {
    try {
      await BidAPI.reject(bidId);
      showToast('Bid rejected.', 'info');
      await loadDashboardData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not reject bid.'), 'error');
    }
  };

  const handleDeleteProduct = async (productId) => {
    try {
      await ProductAPI.remove(productId);
      showToast('Listing removed.', 'info');
      await loadDashboardData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Cannot delete listing.'), 'error');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await AuthAPI.updateFarmerProfile(profileForm);
      setLanguage(profileForm.preferred_language);
      await refreshUser();
      await loadDashboardData();
      showToast('Farmer profile updated successfully!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update profile.'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const activeBids = receivedBids.filter((b) => b.status === 'active' || b.status === 'outbid');
  const highestBidValue = myProducts.reduce(
    (max, p) => (p.current_highest_bid > max ? p.current_highest_bid : max),
    0
  );

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: t('myProducts'), icon: Package, count: myProducts.length },
    { id: 'add-product', label: t('addNewProduct'), icon: PlusCircle },
    { id: 'bidding', label: t('liveBidding'), icon: Gavel, count: activeBids.length },
    { id: 'transactions', label: t('myTransactions'), icon: Receipt, count: transactions.length },
    { id: 'market-ai', label: t('marketIntelligence'), icon: BarChart3 },
    { id: 'rewards', label: t('rewards'), icon: Award, count: rewards.total_points },
    { id: 'equipment', label: t('equipmentMarketplace'), icon: ShoppingBag },
    { id: 'assistant', label: t('aiAssistant'), icon: Bot },
    { id: 'profile', label: t('myProfile'), icon: UserCheck },
  ];

  return (
    <DashboardLayout
      badge="Farmer Workspace • Free Zero-Commission Access"
      title={`${t('welcomeBack')}, ${user?.full_name || 'Farmer'}`}
      subtitle={
        user?.farmer_profile
          ? `${user.farmer_profile.village}, ${user.farmer_profile.district}, ${user.farmer_profile.state} • Crops: ${user.farmer_profile.crops_cultivated}`
          : 'Manage your crops, live bids, market intelligence, and loyalty rewards'
      }
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <div className="flex min-h-[320px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-agri-700" />
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">{t('totalListed')}</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">{myProducts.length}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Active Bids</p>
                  <p className="mt-1 text-2xl font-extrabold text-agri-700">{activeBids.length}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Highest Received Bid</p>
                  <p className="mt-1 text-2xl font-extrabold text-agri-800">
                    {highestBidValue > 0 ? formatCurrency(highestBidValue) : '—'}
                  </p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">{t('completedDeals')}</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">{transactions.length}</p>
                </div>
                <div className="card border-agri-200 bg-agri-50/60">
                  <p className="text-xs font-semibold text-agri-800">{t('rewardPoints')}</p>
                  <p className="mt-1 text-2xl font-extrabold text-agri-900">{rewards.total_points} pts</p>
                </div>
              </div>

              {/* Quick Action Buttons */}
              <div className="flex flex-wrap gap-3">
                <button onClick={() => setActiveTab('add-product')} className="btn-primary">
                  <PlusCircle className="h-4 w-4" />
                  List New Crop Harvest
                </button>
                <button onClick={() => setActiveTab('bidding')} className="btn-secondary">
                  <Gavel className="h-4 w-4" />
                  Compare & Accept Bids ({activeBids.length})
                </button>
                <button onClick={() => setActiveTab('assistant')} className="btn-earth">
                  <Bot className="h-4 w-4" />
                  Ask Agri AI Assistant
                </button>
              </div>

              {/* Recent Activity */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="card">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-agri-700" />
                    Latest Competing Bids
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {receivedBids.slice(0, 4).map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{b.crop_name}</p>
                          <p className="text-slate-500">{b.business_name || b.buyer_name}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-extrabold text-agri-700">
                            {formatCurrency(b.amount)}/{b.product_unit}
                          </p>
                          <span className="badge bg-white text-slate-700 capitalize">{b.status}</span>
                        </div>
                      </div>
                    ))}
                    {receivedBids.length === 0 && (
                      <p className="text-xs text-slate-500 py-4">No bids received yet.</p>
                    )}
                  </div>
                </div>

                <div className="card">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Coins className="h-4 w-4 text-earth-600" />
                    Recent Reward Activity
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {rewards.history.slice(0, 4).map((rh) => (
                      <div key={rh.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs">
                        <p className="font-medium text-slate-700 pr-3">{rh.description}</p>
                        <span className={`font-extrabold shrink-0 ${rh.points >= 0 ? 'text-agri-700' : 'text-red-600'}`}>
                          {rh.points >= 0 ? `+${rh.points}` : rh.points} pts
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* A. MY PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-slate-900">My Listed Agricultural Products</h2>
                <button onClick={() => setActiveTab('add-product')} className="btn-primary text-xs">
                  <PlusCircle className="h-4 w-4" /> Add New Product
                </button>
              </div>
              {myProducts.length === 0 ? (
                <div className="card py-12 text-center">
                  <p className="text-sm font-bold text-slate-700">You have not listed any crops yet.</p>
                  <button onClick={() => setActiveTab('add-product')} className="btn-primary mt-3">
                    Add Your First Crop
                  </button>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {myProducts.map((p) => (
                    <div key={p.id} className="card flex flex-col justify-between">
                      <div className="flex gap-4">
                        <img
                          src={resolveMediaUrl(p.images?.[0]?.image_url)}
                          alt={p.crop_name}
                          className="h-24 w-24 rounded-xl object-cover bg-agri-50 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-bold text-slate-900 truncate">{p.crop_name}</h3>
                            <span
                              className={`badge ${
                                p.status === 'open' ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {p.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {p.quantity} {p.unit} • {p.quality} • Harvest {formatDate(p.harvest_date)}
                          </p>
                          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-slate-500">Expected:</span>{' '}
                              <strong>{formatCurrency(p.expected_price)}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Highest Bid:</span>{' '}
                              <strong className="text-agri-700">
                                {p.current_highest_bid > 0 ? formatCurrency(p.current_highest_bid) : 'None'}
                              </strong>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                        <Link
                          to={`/marketplace/${p.id}`}
                          className="inline-flex items-center gap-1 font-bold text-agri-700 hover:underline"
                        >
                          Open Live Room ({p.bid_count} bids) <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        {p.status === 'open' && !p.winning_bid_id && (
                          <button
                            onClick={() => handleDeleteProduct(p.id)}
                            className="inline-flex items-center gap-1 text-red-600 hover:underline font-semibold"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* B. ADD NEW PRODUCT */}
          {activeTab === 'add-product' && (
            <div className="card max-w-3xl">
              <h2 className="text-lg font-extrabold text-slate-900">List Agricultural Produce for Live Bidding</h2>
              <p className="mt-1 text-xs text-slate-500">
                Earn +50 points for listing and +25 bonus points for providing complete harvest & quality details.
              </p>

              <form onSubmit={handleAddProduct} className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Crop Name *</label>
                  <input
                    type="text"
                    required
                    value={productForm.crop_name}
                    onChange={(e) => setProductForm({ ...productForm, crop_name: e.target.value })}
                    placeholder="e.g. Sona Masoori Rice, Red Onion"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Category *</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="input-field"
                  >
                    <option value="Grains">Grains & Cereals</option>
                    <option value="Vegetables">Vegetables</option>
                    <option value="Fruits">Fruits</option>
                    <option value="Pulses">Pulses & Oilseeds</option>
                    <option value="Cash Crops">Cash Crops (Cotton/Sugarcane)</option>
                    <option value="Spices">Spices</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Available Quantity *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    required
                    value={productForm.quantity}
                    onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })}
                    placeholder="e.g. 25"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Measurement Unit *</label>
                  <select
                    value={productForm.unit}
                    onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                    className="input-field"
                  >
                    <option value="kg">Kilogram (kg)</option>
                    <option value="quintal">Quintal (100 kg)</option>
                    <option value="tonne">Metric Tonne (1000 kg)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Product Quality *</label>
                  <select
                    value={productForm.quality}
                    onChange={(e) => setProductForm({ ...productForm, quality: e.target.value })}
                    className="input-field"
                  >
                    <option value="Premium">Premium</option>
                    <option value="Grade A">Grade A</option>
                    <option value="Grade B">Grade B</option>
                    <option value="Organic">Organic Certified</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Harvest Date *</label>
                  <input
                    type="date"
                    required
                    value={productForm.harvest_date}
                    onChange={(e) => setProductForm({ ...productForm, harvest_date: e.target.value })}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Expected Price (INR per {productForm.unit}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={productForm.expected_price}
                    onChange={(e) => setProductForm({ ...productForm, expected_price: e.target.value })}
                    placeholder="e.g. 2900"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Minimum Acceptable Price (INR per {productForm.unit}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={productForm.min_acceptable_price}
                    onChange={(e) =>
                      setProductForm({ ...productForm, min_acceptable_price: e.target.value })
                    }
                    placeholder="e.g. 2500"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Farm Location *</label>
                  <input
                    type="text"
                    required
                    value={productForm.location}
                    onChange={(e) => setProductForm({ ...productForm, location: e.target.value })}
                    placeholder="Village, District, State"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Upload Crop Image</label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-agri-300 bg-agri-50/50 px-3.5 py-2.5 text-xs font-semibold text-agri-800 hover:bg-agri-50">
                    <Upload className="h-4 w-4 shrink-0" />
                    <span className="truncate">{imageFile ? imageFile.name : 'Choose JPG / PNG / SVG crop photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">Product Description *</label>
                  <textarea
                    rows={3}
                    required
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                    placeholder="Describe moisture level, packaging, variety, and pickup availability..."
                    className="input-field"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button type="submit" disabled={submittingProduct} className="btn-primary w-full py-3">
                    {submittingProduct && <Loader2 className="h-4 w-4 animate-spin" />}
                    {submittingProduct ? 'Publishing to Marketplace...' : 'Publish Crop Listing to Live Marketplace'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* C. LIVE BIDDING */}
          {activeTab === 'bidding' && (
            <div className="space-y-4">
              <div className="card">
                <h2 className="text-lg font-extrabold text-slate-900">Competing Buyer Bids on Your Harvests</h2>
                <p className="text-xs text-slate-500">
                  Review live offers and accept the best bid to immediately close the deal and earn +200 reward points.
                </p>

                <div className="mt-4 space-y-3">
                  {receivedBids.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">
                      No bids received yet. Share or list your produce in the marketplace!
                    </p>
                  ) : (
                    receivedBids.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900">{b.crop_name}</span>
                            <span
                              className={`badge capitalize ${
                                b.status === 'accepted'
                                  ? 'bg-agri-700 text-white'
                                  : b.status === 'active'
                                  ? 'bg-green-100 text-green-800'
                                  : b.status === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {b.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            Buyer: <strong>{b.business_name || b.buyer_name}</strong> ({b.buyer_location || 'India'}) •{' '}
                            {formatDateTime(b.created_at)}
                          </p>
                          {b.message && <p className="mt-1 text-xs italic text-slate-500">“{b.message}”</p>}
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="text-lg font-extrabold text-agri-800">
                              {formatCurrency(b.amount)}/{b.product_unit}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500">
                              Total: {formatCurrency(b.amount * (b.product_quantity || 1))}
                            </p>
                          </div>

                          {b.product_status === 'open' && b.status !== 'rejected' && (
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleAcceptBid(b.id)}
                                className="btn-primary py-2 px-3 text-xs"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                {t('acceptBid')}
                              </button>
                              <button
                                onClick={() => handleRejectBid(b.id)}
                                className="btn-secondary py-2 px-3 text-xs text-red-700 border-red-200"
                              >
                                <XCircle className="h-4 w-4" />
                                {t('rejectBid')}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* D. MY TRANSACTIONS */}
          {activeTab === 'transactions' && (
            <div className="card">
              <h2 className="text-lg font-extrabold text-slate-900">Completed Sales & Transaction Receipts</h2>
              {transactions.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No completed transactions yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 pr-4">Receipt #</th>
                        <th className="py-2.5 pr-4">Crop</th>
                        <th className="py-2.5 pr-4">Buyer</th>
                        <th className="py-2.5 pr-4">Qty & Rate</th>
                        <th className="py-2.5 pr-4">Total Deal</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3 pr-4 font-bold text-slate-900">{tx.receipt_number}</td>
                          <td className="py-3 pr-4 font-semibold">{tx.crop_name}</td>
                          <td className="py-3 pr-4">{tx.buyer_business || tx.buyer_name}</td>
                          <td className="py-3 pr-4">
                            {tx.quantity} {tx.unit} @ {formatCurrency(tx.price_per_unit)}
                          </td>
                          <td className="py-3 pr-4 font-extrabold text-agri-800">{formatCurrency(tx.total_amount)}</td>
                          <td className="py-3 pr-4">
                            <span
                              className={`badge capitalize ${
                                tx.status === 'completed'
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tx.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 text-slate-500">{formatDateTime(tx.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* E. MARKET INTELLIGENCE */}
          {activeTab === 'market-ai' && <MarketIntelligencePanel />}

          {/* F. REWARDS */}
          {activeTab === 'rewards' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="card border-agri-300 bg-agri-700 text-white">
                  <p className="text-xs font-semibold text-agri-100">Available Loyalty Points</p>
                  <p className="mt-1 text-3xl font-extrabold">{rewards.total_points} pts</p>
                  <p className="mt-1 text-xs text-agri-100">Worth ₹{rewards.total_points} in equipment discounts</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Total Earned</p>
                  <p className="mt-1 text-3xl font-extrabold text-agri-700">+{rewards.earned_points}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Total Redeemed</p>
                  <p className="mt-1 text-3xl font-extrabold text-earth-700">{rewards.redeemed_points}</p>
                </div>
              </div>

              <div className="card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Gift className="h-5 w-5 text-agri-700" />
                      How Loyalty Points Work (Non-Cash Loyalty Credits)
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Registration (+100) • Complete Profile (+150) • List Crop (+50) • Accurate Listing (+25) • Complete Sale (+200)
                    </p>
                  </div>
                  <button onClick={() => setActiveTab('equipment')} className="btn-primary text-xs">
                    Redeem in Equipment Store
                  </button>
                </div>

                <div className="mt-5 space-y-2.5">
                  {rewards.history.map((item) => (
                    <div key={item.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{item.description}</p>
                        <p className="text-slate-500">{formatDateTime(item.created_at)}</p>
                      </div>
                      <span className={`text-sm font-extrabold ${item.points >= 0 ? 'text-agri-700' : 'text-red-600'}`}>
                        {item.points >= 0 ? `+${item.points}` : item.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* G. EQUIPMENT MARKETPLACE */}
          {activeTab === 'equipment' && <EquipmentStorePanel />}

          {/* H. AI AGRICULTURAL ASSISTANT */}
          {activeTab === 'assistant' && <AgriAIAssistantWidget />}

          {/* I. MY PROFILE */}
          {activeTab === 'profile' && (
            <div className="card max-w-2xl">
              <h2 className="text-lg font-extrabold text-slate-900">My Farmer Profile</h2>
              <p className="text-xs text-slate-500">
                Keep your location, preferred language, and crop details updated.
              </p>

              <form onSubmit={handleSaveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.full_name}
                    onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Preferred Language</label>
                  <select
                    value={profileForm.preferred_language}
                    onChange={(e) => setProfileForm({ ...profileForm, preferred_language: e.target.value })}
                    className="input-field"
                  >
                    {languages.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName} ({l.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">State</label>
                  <input
                    type="text"
                    required
                    value={profileForm.state}
                    onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">District</label>
                  <input
                    type="text"
                    required
                    value={profileForm.district}
                    onChange={(e) => setProfileForm({ ...profileForm, district: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Village</label>
                  <input
                    type="text"
                    required
                    value={profileForm.village}
                    onChange={(e) => setProfileForm({ ...profileForm, village: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Farm Size (Acres)</label>
                  <input
                    type="text"
                    value={profileForm.farm_size_acres}
                    onChange={(e) => setProfileForm({ ...profileForm, farm_size_acres: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">Crops Cultivated</label>
                  <input
                    type="text"
                    required
                    value={profileForm.crops_cultivated}
                    onChange={(e) => setProfileForm({ ...profileForm, crops_cultivated: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">About Your Farm</label>
                  <textarea
                    rows={3}
                    value={profileForm.bio}
                    onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={savingProfile} className="btn-primary">
                    {savingProfile ? 'Saving...' : 'Save Farmer Profile'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
