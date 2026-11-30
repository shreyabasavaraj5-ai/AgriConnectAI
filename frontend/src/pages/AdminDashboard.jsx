import React, { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Award,
  Gavel,
  LayoutDashboard,
  Loader2,
  Package,
  Plus,
  Receipt,
  Shield,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useToast } from '../context/ToastContext';
import {
  AdminAPI,
  EquipmentAPI,
  ProductAPI,
  TransactionAPI,
  extractErrorMessage,
} from '../services/api';
import { formatCurrency, formatDateTime } from '../utilities/formatters';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [bids, setBids] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');

  const [bonusForm, setBonusForm] = useState({ farmer_id: '', points: 100, description: 'Quality verified harvest bonus' });
  const [equipForm, setEquipForm] = useState({
    name: '',
    category: 'Seeds',
    description: '',
    price: '',
    discount_percent: '10',
    company_sponsor: 'AgriConnect Partner',
    sponsor_offer: '10% Direct Farmer Subsidy',
    stock: '50',
    max_reward_points_redeemable: '250',
  });

  const loadAdminData = useCallback(async () => {
    try {
      const [s, u, p, b, txs, eq] = await Promise.all([
        AdminAPI.stats(),
        AdminAPI.users(roleFilter === 'all' ? undefined : roleFilter),
        ProductAPI.list({ status: 'all' }),
        AdminAPI.bids(),
        TransactionAPI.list(),
        EquipmentAPI.list(),
      ]);
      setStats(s);
      setUsers(u);
      setProducts(p);
      setBids(b);
      setTransactions(txs);
      setEquipment(eq);
      const firstFarmer = u.find((x) => x.role === 'farmer');
      if (firstFarmer && !bonusForm.farmer_id) {
        setBonusForm((prev) => ({ ...prev, farmer_id: String(firstFarmer.id) }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load admin console.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleToggleUser = async (userId) => {
    try {
      const res = await AdminAPI.toggleUser(userId);
      showToast(`User account ${res.is_active ? 'activated' : 'suspended'}.`, 'info');
      await loadAdminData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Action failed.'), 'error');
    }
  };

  const handleToggleListingStatus = async (product) => {
    try {
      const nextStatus = product.status === 'open' ? 'closed' : 'open';
      await ProductAPI.update(product.id, { status: nextStatus });
      showToast(`Listing #${product.id} marked ${nextStatus}.`, 'success');
      await loadAdminData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update listing.'), 'error');
    }
  };

  const handleDeleteListing = async (id) => {
    try {
      await ProductAPI.remove(id);
      showToast('Listing removed.', 'info');
      await loadAdminData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Cannot remove listing.'), 'error');
    }
  };

  const handleAwardBonus = async (e) => {
    e.preventDefault();
    try {
      await AdminAPI.awardBonus({
        farmer_id: Number(bonusForm.farmer_id),
        points: Number(bonusForm.points),
        description: bonusForm.description,
      });
      showToast(`Awarded +${bonusForm.points} bonus reward points!`, 'success');
      await loadAdminData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to award points.'), 'error');
    }
  };

  const handleCreateEquipment = async (e) => {
    e.preventDefault();
    try {
      await EquipmentAPI.create({
        ...equipForm,
        price: Number(equipForm.price),
        discount_percent: Number(equipForm.discount_percent),
        stock: Number(equipForm.stock),
        max_reward_points_redeemable: Number(equipForm.max_reward_points_redeemable),
      });
      showToast('New equipment product added to store!', 'success');
      setEquipForm((prev) => ({ ...prev, name: '', description: '', price: '' }));
      await loadAdminData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to create equipment.'), 'error');
    }
  };

  const farmersList = users.filter((u) => u.role === 'farmer');

  const tabs = [
    { id: 'overview', label: 'Platform Stats', icon: LayoutDashboard },
    { id: 'users', label: 'Manage Users', icon: Users, count: users.length },
    { id: 'listings', label: 'Crop Listings', icon: Package, count: products.length },
    { id: 'bids', label: 'Monitor Bids', icon: Gavel, count: bids.length },
    { id: 'transactions', label: 'Transactions', icon: Receipt, count: transactions.length },
    { id: 'equipment', label: 'Equipment Store', icon: ShoppingBag, count: equipment.length },
    { id: 'rewards', label: 'Manage Rewards', icon: Award },
  ];

  return (
    <DashboardLayout
      badge="Administrator Console • Platform Governance"
      title="AgriConnect AI Admin Dashboard"
      subtitle="Monitor farmers, buyers, live auctions, completed transactions, equipment store, and loyalty rewards"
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
          {activeTab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Registered Farmers</p>
                  <p className="mt-1 text-2xl font-extrabold text-agri-800">{stats.total_farmers}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Registered Buyers</p>
                  <p className="mt-1 text-2xl font-extrabold text-earth-700">{stats.total_buyers}</p>
                </div>
                <div className="card">
                  <p className="text-xs font-semibold text-slate-500">Open / Total Listings</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">
                    {stats.open_listings} / {stats.total_products}
                  </p>
                </div>
                <div className="card border-agri-200 bg-agri-50/70">
                  <p className="text-xs font-semibold text-agri-800">Settled Trade Volume</p>
                  <p className="mt-1 text-2xl font-extrabold text-agri-900">
                    {formatCurrency(stats.total_trade_volume)}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="card">
                  <h3 className="text-base font-bold text-slate-900 mb-3">Listings by Crop Category</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.category_breakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#15803d" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card space-y-3">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Shield className="h-5 w-5 text-agri-700" />
                    Operational Summary
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between rounded-xl bg-slate-50 p-3">
                      <span>Total Bids Placed</span>
                      <strong>{stats.total_bids}</strong>
                    </div>
                    <div className="flex justify-between rounded-xl bg-slate-50 p-3">
                      <span>Completed Crop Transactions</span>
                      <strong>{stats.total_transactions}</strong>
                    </div>
                    <div className="flex justify-between rounded-xl bg-slate-50 p-3">
                      <span>Equipment Catalog Items</span>
                      <strong>{stats.total_equipment}</strong>
                    </div>
                    <div className="flex justify-between rounded-xl bg-slate-50 p-3">
                      <span>Equipment Orders Placed</span>
                      <strong>{stats.total_equipment_orders}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* USERS */}
          {activeTab === 'users' && (
            <div className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-slate-900">Registered Farmers & Buyers</h2>
                <div className="flex gap-2">
                  {['all', 'farmer', 'buyer', 'admin'].map((r) => (
                    <button
                      key={r}
                      onClick={() => setRoleFilter(r)}
                      className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                        roleFilter === r ? 'bg-agri-700 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4">Contact</th>
                      <th className="py-2 pr-4">Location / Business</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-4 font-bold text-slate-900">{u.full_name}</td>
                        <td className="py-2.5 pr-4 capitalize">
                          <span className="badge bg-agri-100 text-agri-800">{u.role}</span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <p>{u.email}</p>
                          <p className="text-slate-500">{u.mobile_number}</p>
                        </td>
                        <td className="py-2.5 pr-4">
                          {u.business_name ? `${u.business_name} (${u.location})` : u.location}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className={`badge ${u.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
                            {u.is_active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-2.5">
                          {u.role !== 'admin' && (
                            <button
                              onClick={() => handleToggleUser(u.id)}
                              className="btn-secondary py-1 px-2.5 text-[11px]"
                            >
                              {u.is_active ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* LISTINGS */}
          {activeTab === 'listings' && (
            <div className="card">
              <h2 className="text-lg font-extrabold text-slate-900 mb-4">Manage Agricultural Listings</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4">Crop</th>
                      <th className="py-2 pr-4">Farmer</th>
                      <th className="py-2 pr-4">Qty</th>
                      <th className="py-2 pr-4">Highest Bid</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-4 font-bold">{p.crop_name}</td>
                        <td className="py-2.5 pr-4">{p.farmer?.full_name}</td>
                        <td className="py-2.5 pr-4">{p.quantity} {p.unit}</td>
                        <td className="py-2.5 pr-4 font-bold text-agri-800">
                          {p.current_highest_bid > 0 ? formatCurrency(p.current_highest_bid) : '—'}
                        </td>
                        <td className="py-2.5 pr-4 capitalize">
                          <span className={`badge ${p.status === 'open' ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-800'}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2.5 flex gap-2">
                          {!p.winning_bid_id && (
                            <>
                              <button
                                onClick={() => handleToggleListingStatus(p)}
                                className="btn-secondary py-1 px-2 text-[11px]"
                              >
                                {p.status === 'open' ? 'Close' : 'Reopen'}
                              </button>
                              <button
                                onClick={() => handleDeleteListing(p.id)}
                                className="btn-secondary py-1 px-2 text-[11px] text-red-700 border-red-200"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BIDS */}
          {activeTab === 'bids' && (
            <div className="card">
              <h2 className="text-lg font-extrabold text-slate-900 mb-4">All Platform Bids</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4">Bid #</th>
                      <th className="py-2 pr-4">Crop</th>
                      <th className="py-2 pr-4">Buyer</th>
                      <th className="py-2 pr-4">Bid Amount</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bids.map((b) => (
                      <tr key={b.id}>
                        <td className="py-2.5 pr-4 font-bold">#{b.id}</td>
                        <td className="py-2.5 pr-4">{b.crop_name}</td>
                        <td className="py-2.5 pr-4">{b.business_name || b.buyer_name}</td>
                        <td className="py-2.5 pr-4 font-bold text-agri-800">{formatCurrency(b.amount)}</td>
                        <td className="py-2.5 pr-4 capitalize">{b.status}</td>
                        <td className="py-2.5 text-slate-500">{formatDateTime(b.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TRANSACTIONS */}
          {activeTab === 'transactions' && (
            <div className="card">
              <h2 className="text-lg font-extrabold text-slate-900 mb-4">Completed Platform Transactions</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4">Receipt #</th>
                      <th className="py-2 pr-4">Crop</th>
                      <th className="py-2 pr-4">Farmer</th>
                      <th className="py-2 pr-4">Buyer</th>
                      <th className="py-2 pr-4">Total</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-4 font-bold">{tx.receipt_number}</td>
                        <td className="py-2.5 pr-4">{tx.crop_name}</td>
                        <td className="py-2.5 pr-4">{tx.farmer_name}</td>
                        <td className="py-2.5 pr-4">{tx.buyer_business || tx.buyer_name}</td>
                        <td className="py-2.5 pr-4 font-extrabold text-agri-800">{formatCurrency(tx.total_amount)}</td>
                        <td className="py-2.5 capitalize">{tx.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* EQUIPMENT MANAGEMENT */}
          {activeTab === 'equipment' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form onSubmit={handleCreateEquipment} className="card lg:col-span-5 space-y-3">
                <h3 className="text-base font-extrabold text-slate-900">Add Equipment Product</h3>
                <input
                  type="text"
                  required
                  value={equipForm.name}
                  onChange={(e) => setEquipForm({ ...equipForm, name: e.target.value })}
                  placeholder="Product Name"
                  className="input-field"
                />
                <select
                  value={equipForm.category}
                  onChange={(e) => setEquipForm({ ...equipForm, category: e.target.value })}
                  className="input-field"
                >
                  {['Seeds', 'Fertilizers', 'Farming Tools', 'Irrigation Equipment', 'Tractors & Machinery', 'Agricultural Accessories'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    required
                    value={equipForm.price}
                    onChange={(e) => setEquipForm({ ...equipForm, price: e.target.value })}
                    placeholder="Price (INR)"
                    className="input-field"
                  />
                  <input
                    type="number"
                    value={equipForm.discount_percent}
                    onChange={(e) => setEquipForm({ ...equipForm, discount_percent: e.target.value })}
                    placeholder="Discount %"
                    className="input-field"
                  />
                </div>
                <input
                  type="text"
                  value={equipForm.company_sponsor}
                  onChange={(e) => setEquipForm({ ...equipForm, company_sponsor: e.target.value })}
                  placeholder="Company Sponsor"
                  className="input-field"
                />
                <textarea
                  rows={2}
                  required
                  value={equipForm.description}
                  onChange={(e) => setEquipForm({ ...equipForm, description: e.target.value })}
                  placeholder="Product description..."
                  className="input-field"
                />
                <button type="submit" className="btn-primary w-full">
                  <Plus className="h-4 w-4" /> Add to Equipment Marketplace
                </button>
              </form>

              <div className="card lg:col-span-7">
                <h3 className="text-base font-extrabold text-slate-900 mb-3">Catalog Items ({equipment.length})</h3>
                <div className="space-y-2">
                  {equipment.map((eq) => (
                    <div key={eq.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{eq.name}</p>
                        <p className="text-slate-500">{eq.category} • {eq.company_sponsor} • Stock: {eq.stock}</p>
                      </div>
                      <span className="font-extrabold text-agri-800">{formatCurrency(eq.discounted_price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* REWARDS MANAGEMENT */}
          {activeTab === 'rewards' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form onSubmit={handleAwardBonus} className="card lg:col-span-5 space-y-3">
                <h3 className="text-base font-extrabold text-slate-900">Award Farmer Loyalty Bonus</h3>
                <select
                  value={bonusForm.farmer_id}
                  onChange={(e) => setBonusForm({ ...bonusForm, farmer_id: e.target.value })}
                  className="input-field"
                  required
                >
                  {farmersList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.full_name} ({f.reward_points} pts)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="10"
                  max="5000"
                  value={bonusForm.points}
                  onChange={(e) => setBonusForm({ ...bonusForm, points: e.target.value })}
                  className="input-field"
                  required
                />
                <input
                  type="text"
                  value={bonusForm.description}
                  onChange={(e) => setBonusForm({ ...bonusForm, description: e.target.value })}
                  className="input-field"
                  required
                />
                <button type="submit" className="btn-primary w-full">
                  <Award className="h-4 w-4" /> Grant Bonus Loyalty Points
                </button>
              </form>

              <div className="card lg:col-span-7">
                <h3 className="text-base font-extrabold text-slate-900 mb-3">Farmer Reward Balances</h3>
                <div className="space-y-2">
                  {farmersList.map((f) => (
                    <div key={f.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{f.full_name}</p>
                        <p className="text-slate-500">{f.location} • {f.crops_cultivated}</p>
                      </div>
                      <span className="badge bg-agri-700 text-white">{f.reward_points} pts</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
