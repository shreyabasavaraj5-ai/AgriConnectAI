import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Gavel,
  LayoutDashboard,
  Loader2,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Trophy,
  Wallet,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import ProductCard from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  BidAPI,
  ProductAPI,
  TransactionAPI,
  WalletAPI,
  extractErrorMessage,
} from '../services/api';
import { createLiveSocket } from '../services/ws';
import { formatCurrency, formatDateTime } from '../utilities/formatters';

export default function BuyerDashboard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [myBids, setMyBids] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [wallet, setWallet] = useState({ balance: 0, low_balance_alert: false, transactions: [] });

  // Search filters
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [qualityFilter, setQualityFilter] = useState('All');

  // Quick Bid Raise Modal / Inline
  const [raisingBid, setRaisingBid] = useState({});

  // Wallet Add Funds & Receipt Modal
  const [topupAmount, setTopupAmount] = useState('25000');
  const [topupMethod, setTopupMethod] = useState('UPI Simulation');
  const [walletBusy, setWalletBusy] = useState(false);
  const [receiptModal, setReceiptModal] = useState(null);

  const loadBuyerData = useCallback(async () => {
    try {
      const [prods, bids, txs, wal] = await Promise.all([
        ProductAPI.list({
          status: 'open',
          search: search || undefined,
          location: locationFilter || undefined,
          quality: qualityFilter === 'All' ? undefined : qualityFilter,
        }),
        BidAPI.myBids(),
        TransactionAPI.list(),
        WalletAPI.get(),
      ]);
      setProducts(prods);
      setMyBids(bids);
      setTransactions(txs);
      setWallet(wal);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load buyer dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, qualityFilter, showToast]);

  useEffect(() => {
    loadBuyerData();
  }, [loadBuyerData]);

  useEffect(() => {
    const disconnect = createLiveSocket('/ws/marketplace', (msg) => {
      if (msg.event === 'new_bid' || msg.event === 'bid_accepted' || msg.event === 'product_created') {
        loadBuyerData();
      }
    });
    return disconnect;
  }, [loadBuyerData]);

  const handleIncreaseBid = async (bid) => {
    const newAmt = Number(raisingBid[bid.product_id] || (bid.current_highest_bid || bid.amount) + 50);
    try {
      await BidAPI.place({
        product_id: bid.product_id,
        amount: newAmt,
        message: 'Increased competitive offer from Buyer Dashboard',
      });
      showToast(`Raised bid on ${bid.crop_name} to ${formatCurrency(newAmt)}!`, 'success');
      await loadBuyerData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not raise bid.'), 'error');
    }
  };

  const handleAddFunds = async (e) => {
    e.preventDefault();
    const amt = Number(topupAmount);
    if (!amt || amt <= 0) return;
    setWalletBusy(true);
    try {
      const updated = await WalletAPI.addFunds({ amount: amt, payment_method: topupMethod });
      setWallet(updated);
      showToast(`${formatCurrency(amt)} added to prepaid wallet!`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to add funds.'), 'error');
    } finally {
      setWalletBusy(false);
    }
  };

  const handlePayPending = async (txId) => {
    try {
      await TransactionAPI.payWithWallet(txId);
      showToast('Transaction paid from prepaid wallet!', 'success');
      await loadBuyerData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Wallet payment failed.'), 'error');
    }
  };

  const handleSimulateRefund = async (tx) => {
    try {
      const updated = await WalletAPI.simulateRefund({
        transaction_id: tx.id,
        reason: `Simulated dispute refund for ${tx.receipt_number}`,
      });
      setWallet(updated);
      showToast(`Refund of ${formatCurrency(tx.total_amount)} credited to wallet.`, 'success');
      await loadBuyerData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Refund failed.'), 'error');
    }
  };

  const activeBids = myBids.filter((b) => b.status === 'active' || b.status === 'outbid');
  const winningBids = myBids.filter((b) => b.status === 'accepted');

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'browse', label: t('browseProducts'), icon: ShoppingBag, count: products.length },
    { id: 'bids', label: t('activeBids'), icon: Gavel, count: activeBids.length },
    { id: 'winning', label: t('winningBids'), icon: Trophy, count: winningBids.length },
    { id: 'transactions', label: t('purchaseHistory'), icon: Receipt, count: transactions.length },
    { id: 'wallet', label: t('wallet'), icon: Wallet },
  ];

  return (
    <DashboardLayout
      badge={`Buyer Console • ${user?.buyer_profile?.business_name || 'Verified Buyer'}`}
      title={`${t('welcomeBack')}, ${user?.full_name || 'Buyer'}`}
      subtitle={`${user?.buyer_profile?.business_type || 'Buyer'} • ${user?.buyer_profile?.location || 'India'}`}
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
          {/* Low Balance Warning Banner */}
          {wallet.low_balance_alert && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" />
                <div>
                  <p className="font-bold">Low Prepaid Wallet Balance ({formatCurrency(wallet.balance)})</p>
                  <p>Top up your wallet to ensure instant automatic settlement when farmers accept your bids.</p>
                </div>
              </div>
              <button onClick={() => setActiveTab('wallet')} className="btn-primary py-2 text-xs">
                Add Funds Now
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Available Products</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">{products.length}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">{t('activeBids')}</p>
                  <p className="mt-1 text-2xl font-extrabold text-agri-700">{activeBids.length}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">{t('winningBids')}</p>
                  <p className="mt-1 text-2xl font-extrabold text-agri-800">{winningBids.length}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">{t('purchaseHistory')}</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">{transactions.length}</p>
                </div>
                <div className="card border-agri-200 bg-agri-50/60">
                  <p className="text-xs font-semibold text-agri-800">{t('walletBalance')}</p>
                  <p className="mt-1 text-xl font-extrabold text-agri-900">{formatCurrency(wallet.balance)}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button onClick={() => setActiveTab('browse')} className="btn-primary">
                  <Search className="h-4 w-4" /> Browse & Bid on Produce
                </button>
                <button onClick={() => setActiveTab('wallet')} className="btn-secondary">
                  <Wallet className="h-4 w-4" /> Manage Prepaid Wallet
                </button>
              </div>

              <div className="card">
                <h3 className="text-base font-bold text-slate-900">Recent Transactions</h3>
                {transactions.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No winning transactions yet. Place bids in the marketplace!</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {transactions.slice(0, 4).map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{tx.crop_name} ({tx.quantity} {tx.unit})</p>
                          <p className="text-slate-500">Farmer: {tx.farmer_name} • {tx.receipt_number}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-extrabold text-agri-800">{formatCurrency(tx.total_amount)}</p>
                          <span className="badge bg-green-100 text-green-800 capitalize">{tx.status.replace('_', ' ')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BROWSE PRODUCTS */}
          {activeTab === 'browse' && (
            <div className="space-y-5">
              <div className="card grid gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search crop name..."
                  className="input-field"
                />
                <input
                  type="text"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  placeholder="Filter by location..."
                  className="input-field"
                />
                <select
                  value={qualityFilter}
                  onChange={(e) => setQualityFilter(e.target.value)}
                  className="input-field"
                >
                  <option value="All">All Qualities</option>
                  <option value="Premium">Premium</option>
                  <option value="Grade A">Grade A</option>
                  <option value="Grade B">Grade B</option>
                  <option value="Organic">Organic</option>
                </select>
                <button onClick={loadBuyerData} className="btn-secondary">
                  <RefreshCw className="h-4 w-4" /> Refresh
                </button>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} actionLabel="Place Bid" />
                ))}
              </div>
            </div>
          )}

          {/* ACTIVE BIDS */}
          {activeTab === 'bids' && (
            <div className="card space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Track & Increase Your Bids</h2>
              {myBids.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">You have not placed any bids yet.</p>
              ) : (
                <div className="space-y-3">
                  {myBids.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Link to={`/marketplace/${b.product_id}`} className="text-base font-bold text-slate-900 hover:text-agri-700">
                            {b.crop_name}
                          </Link>
                          <span
                            className={`badge capitalize ${
                              b.status === 'active'
                                ? 'bg-green-100 text-green-800'
                                : b.status === 'accepted'
                                ? 'bg-agri-700 text-white'
                                : b.status === 'outbid'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {b.status === 'active' ? 'Leading Bid' : b.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Your Bid: <strong>{formatCurrency(b.amount)}/{b.product_unit}</strong> • Market Highest:{' '}
                          <strong className="text-agri-700">{formatCurrency(b.current_highest_bid)}/{b.product_unit}</strong>
                        </p>
                      </div>

                      {b.product_status === 'open' && (b.status === 'outbid' || b.status === 'active') && (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={(b.current_highest_bid || b.amount) + 10}
                            value={
                              raisingBid[b.product_id] ??
                              String((b.current_highest_bid || b.amount) + 50)
                            }
                            onChange={(e) =>
                              setRaisingBid({ ...raisingBid, [b.product_id]: e.target.value })
                            }
                            className="input-field w-28 py-2 text-xs font-bold"
                          />
                          <button onClick={() => handleIncreaseBid(b)} className="btn-primary py-2 text-xs">
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            {t('increaseBid')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WINNING BIDS */}
          {activeTab === 'winning' && (
            <div className="card space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Accepted & Winning Bids</h2>
              {winningBids.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No winning bids yet.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {winningBids.map((wb) => (
                    <div key={wb.id} className="rounded-2xl border border-agri-300 bg-agri-50/50 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-900">{wb.crop_name}</h3>
                        <span className="badge bg-agri-700 text-white">Won</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Winning Price: <strong>{formatCurrency(wb.amount)}/{wb.product_unit}</strong> • Lot:{' '}
                        {wb.product_quantity} {wb.product_unit}
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-agri-900">
                        Total Value: {formatCurrency(wb.amount * (wb.product_quantity || 1))}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PURCHASE HISTORY */}
          {activeTab === 'transactions' && (
            <div className="card">
              <h2 className="text-lg font-extrabold text-slate-900">Purchase History & Digital Receipts</h2>
              {transactions.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No completed purchases yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 pr-4">Receipt #</th>
                        <th className="py-2.5 pr-4">Crop</th>
                        <th className="py-2.5 pr-4">Farmer</th>
                        <th className="py-2.5 pr-4">Total Amount</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3 pr-4 font-bold">{tx.receipt_number}</td>
                          <td className="py-3 pr-4">{tx.crop_name} ({tx.quantity} {tx.unit})</td>
                          <td className="py-3 pr-4">{tx.farmer_name}</td>
                          <td className="py-3 pr-4 font-extrabold text-agri-800">{formatCurrency(tx.total_amount)}</td>
                          <td className="py-3 pr-4">
                            <span
                              className={`badge capitalize ${
                                tx.status === 'completed'
                                  ? 'bg-green-100 text-green-800'
                                  : tx.status === 'refunded'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tx.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 flex gap-2">
                            {tx.status === 'pending_payment' && (
                              <button
                                onClick={() => handlePayPending(tx.id)}
                                className="btn-primary py-1 px-2.5 text-[11px]"
                              >
                                Pay via Wallet
                              </button>
                            )}
                            {tx.status === 'completed' && (
                              <>
                                <button
                                  onClick={() => setReceiptModal(tx)}
                                  className="btn-secondary py-1 px-2.5 text-[11px]"
                                >
                                  Receipt
                                </button>
                                <button
                                  onClick={() => handleSimulateRefund(tx)}
                                  className="btn-secondary py-1 px-2.5 text-[11px] text-blue-700 border-blue-200"
                                >
                                  <RotateCcw className="h-3 w-3" /> Refund Sim
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PREPAID WALLET */}
          {activeTab === 'wallet' && (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="card bg-gradient-to-br from-agri-800 to-agri-900 text-white lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-agri-200">AgriConnect Simulated Prepaid Wallet</span>
                    <Wallet className="h-5 w-5 text-agri-300" />
                  </div>
                  <p className="mt-4 text-3xl font-extrabold">{formatCurrency(wallet.balance)}</p>
                  <p className="mt-1 text-xs text-agri-200">
                    Prototype simulated gateway — no real financial credentials required.
                  </p>
                </div>

                <form onSubmit={handleAddFunds} className="card lg:col-span-7 space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-agri-700" />
                    Add Funds (Simulated Payment Gateway)
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Amount (INR) *</label>
                      <input
                        type="number"
                        min="100"
                        max="5000000"
                        required
                        value={topupAmount}
                        onChange={(e) => setTopupAmount(e.target.value)}
                        className="input-field font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Simulated Method</label>
                      <select
                        value={topupMethod}
                        onChange={(e) => setTopupMethod(e.target.value)}
                        className="input-field"
                      >
                        <option value="UPI Simulation">UPI Simulation</option>
                        <option value="NetBanking Demo">NetBanking Demo</option>
                        <option value="NEFT / RTGS Demo">NEFT / RTGS Demo</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[10000, 25000, 50000, 100000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTopupAmount(String(preset))}
                        className="rounded-lg border border-agri-200 bg-agri-50 px-3 py-1 text-xs font-bold text-agri-800 hover:bg-agri-100"
                      >
                        +{formatCurrency(preset)}
                      </button>
                    ))}
                  </div>
                  <button type="submit" disabled={walletBusy} className="btn-primary">
                    <Plus className="h-4 w-4" />
                    {walletBusy ? 'Processing Simulation...' : 'Add Funds to Wallet'}
                  </button>
                </form>
              </div>

              <div className="card">
                <h3 className="text-base font-extrabold text-slate-900">Wallet Ledger & Digital Receipts</h3>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4">Receipt Code</th>
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Description</th>
                        <th className="py-2 pr-4">Amount</th>
                        <th className="py-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {wallet.transactions.map((wt) => (
                        <tr key={wt.id}>
                          <td className="py-2.5 pr-4 font-bold">{wt.receipt_code}</td>
                          <td className="py-2.5 pr-4 capitalize">
                            <span
                              className={`badge ${
                                wt.tx_type === 'deposit'
                                  ? 'bg-green-100 text-green-800'
                                  : wt.tx_type === 'refund'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-100 text-slate-800'
                              }`}
                            >
                              {wt.tx_type}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4">{wt.description}</td>
                          <td className={`py-2.5 pr-4 font-extrabold ${wt.amount >= 0 ? 'text-agri-700' : 'text-red-600'}`}>
                            {wt.amount >= 0 ? `+${formatCurrency(wt.amount)}` : formatCurrency(wt.amount)}
                          </td>
                          <td className="py-2.5 text-slate-500">{formatDateTime(wt.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Digital Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-md p-6 animate-fade-up">
            <div className="flex items-center gap-2 text-agri-800">
              <CheckCircle2 className="h-6 w-6" />
              <h3 className="text-lg font-extrabold">Digital Trade Receipt</h3>
            </div>
            <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-xs">
              <div className="flex justify-between"><span>Receipt Number</span><strong>{receiptModal.receipt_number}</strong></div>
              <div className="flex justify-between"><span>Crop</span><strong>{receiptModal.crop_name}</strong></div>
              <div className="flex justify-between"><span>Farmer</span><strong>{receiptModal.farmer_name}</strong></div>
              <div className="flex justify-between"><span>Quantity</span><strong>{receiptModal.quantity} {receiptModal.unit}</strong></div>
              <div className="flex justify-between"><span>Unit Rate</span><strong>{formatCurrency(receiptModal.price_per_unit)}</strong></div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-agri-900">
                <span>Total Paid</span>
                <span>{formatCurrency(receiptModal.total_amount)}</span>
              </div>
            </div>
            <button onClick={() => setReceiptModal(null)} className="btn-primary mt-4 w-full">
              Close Receipt
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
