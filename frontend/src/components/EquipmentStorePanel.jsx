import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Check,
  Package,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EquipmentAPI, RewardsAPI, extractErrorMessage } from '../services/api';
import { formatCurrency, formatDateTime, resolveMediaUrl } from '../utilities/formatters';

const CATEGORIES = [
  'All',
  'Seeds',
  'Fertilizers',
  'Farming Tools',
  'Irrigation Equipment',
  'Tractors & Machinery',
  'Agricultural Accessories',
];

export default function EquipmentStorePanel() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [rewardPoints, setRewardPoints] = useState(0);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [compareIds, setCompareIds] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [orderForm, setOrderForm] = useState({ quantity: 1, points_to_redeem: 0, shipping_address: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadStore = async () => {
    try {
      const data = await EquipmentAPI.list({
        category: category === 'All' ? undefined : category,
        search: search || undefined,
      });
      setItems(data);

      if (user) {
        const myOrders = await EquipmentAPI.myOrders();
        setOrders(myOrders);
        if (user.role === 'farmer') {
          const rw = await RewardsAPI.get();
          setRewardPoints(rw.total_points || 0);
          const fp = user.farmer_profile;
          if (fp && !orderForm.shipping_address) {
            setOrderForm((prev) => ({
              ...prev,
              shipping_address: `${fp.village}, ${fp.district}, ${fp.state}`,
            }));
          }
        }
      }
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadStore();
  }, [category, search, user]);

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 equipment products at once.', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleOrder = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please login to place an equipment order.', 'info');
      return;
    }
    setSubmitting(true);
    try {
      const ord = await EquipmentAPI.order({
        equipment_id: selectedItem.id,
        quantity: Number(orderForm.quantity),
        points_to_redeem: user.role === 'farmer' ? Number(orderForm.points_to_redeem || 0) : 0,
        shipping_address: orderForm.shipping_address,
      });
      showToast(`Order ${ord.order_number} confirmed! Final payable: ${formatCurrency(ord.final_amount)}`, 'success');
      setSelectedItem(null);
      await loadStore();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to place order.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const compareItems = items.filter((i) => compareIds.includes(i.id));

  return (
    <div className="space-y-6">
      {/* Farmer Reward Banner */}
      {user?.role === 'farmer' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-agri-200 bg-agri-50 p-4">
          <div className="flex items-center gap-3">
            <Award className="h-6 w-6 text-agri-700" />
            <div>
              <p className="text-sm font-bold text-agri-900">
                Available Farmer Loyalty Credits: <span className="text-lg">{rewardPoints} pts</span>
              </p>
              <p className="text-xs text-agri-800">
                Redeem 1 point = ₹1 off on certified seeds, fertilizers, and drip irrigation kits!
              </p>
            </div>
          </div>
          <span className="badge bg-agri-700 text-white">Company-Sponsored Farmer Offers Active</span>
        </div>
      )}

      {/* Search & Category Tabs */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search seeds, fertilizers, drip kits, sprayers, tillers..."
              className="input-field pl-9"
            />
          </div>
          {compareIds.length > 0 && (
            <button onClick={() => setCompareIds([])} className="btn-secondary text-xs py-2">
              Clear Comparison ({compareIds.length})
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                category === cat
                  ? 'bg-agri-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-agri-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Comparison Matrix */}
      {compareItems.length >= 2 && (
        <div className="card border-agri-300 bg-white overflow-x-auto">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 mb-3">
            <Scale className="h-4 w-4 text-agri-700" />
            Side-by-Side Equipment Comparison
          </h3>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Feature</th>
                {compareItems.map((ci) => (
                  <th key={ci.id} className="py-2 pr-4 text-slate-900 font-bold">{ci.name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2 font-semibold text-slate-600">Category</td>
                {compareItems.map((ci) => <td key={ci.id} className="py-2">{ci.category}</td>)}
              </tr>
              <tr>
                <td className="py-2 font-semibold text-slate-600">Farmer Price</td>
                {compareItems.map((ci) => (
                  <td key={ci.id} className="py-2 font-bold text-agri-800">{formatCurrency(ci.discounted_price)}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 font-semibold text-slate-600">Sponsor & Offer</td>
                {compareItems.map((ci) => <td key={ci.id} className="py-2">{ci.sponsor_offer || ci.company_sponsor}</td>)}
              </tr>
              <tr>
                <td className="py-2 font-semibold text-slate-600">Max Points Redeemable</td>
                {compareItems.map((ci) => <td key={ci.id} className="py-2">{ci.max_reward_points_redeemable} pts</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Equipment Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const isCompared = compareIds.includes(item.id);
          let specs = {};
          try {
            specs = JSON.parse(item.specs_json || '{}');
          } catch {
            specs = {};
          }
          return (
            <div key={item.id} className="card flex flex-col justify-between p-0 overflow-hidden">
              <div>
                <div className="relative h-44 bg-agri-50">
                  <img
                    src={resolveMediaUrl(item.image_url)}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                  {item.discount_percent > 0 && (
                    <span className="badge absolute left-3 top-3 bg-red-600 text-white">
                      {item.discount_percent}% Farmer Discount
                    </span>
                  )}
                  <span className="badge absolute right-3 top-3 bg-white text-slate-800 shadow-sm">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {item.rating}
                  </span>
                </div>

                <div className="p-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-agri-700">
                    {item.category} • {item.company_sponsor}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900">{item.name}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">{item.description}</p>

                  {item.sponsor_offer && (
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-agri-50 px-2.5 py-1.5 text-[11px] font-semibold text-agri-800">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      {item.sponsor_offer}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {Object.entries(specs).slice(0, 3).map(([k, v]) => (
                      <span key={k} className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {k}: {v}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 p-4 pt-3">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-lg font-extrabold text-slate-900">
                      {formatCurrency(item.discounted_price)}
                    </span>
                    {item.discount_percent > 0 && (
                      <span className="ml-2 text-xs text-slate-400 line-through">
                        {formatCurrency(item.price)}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-agri-700">
                    Up to {item.max_reward_points_redeemable} pts
                  </span>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => {
                      setSelectedItem(item);
                      setOrderForm((prev) => ({
                        ...prev,
                        quantity: 1,
                        points_to_redeem:
                          user?.role === 'farmer'
                            ? Math.min(rewardPoints, item.max_reward_points_redeemable)
                            : 0,
                      }));
                    }}
                    className="btn-primary flex-1 py-2 text-xs"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Order Now
                  </button>
                  <button
                    onClick={() => toggleCompare(item.id)}
                    className={`btn-secondary py-2 px-3 text-xs ${
                      isCompared ? 'bg-agri-100 border-agri-500 text-agri-900' : ''
                    }`}
                  >
                    {isCompared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Order History */}
      {user && (
        <div className="card">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Package className="h-5 w-5 text-agri-700" />
            My Equipment Order History ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No equipment orders placed yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Order #</th>
                    <th className="py-2 pr-4">Equipment</th>
                    <th className="py-2 pr-4">Qty</th>
                    <th className="py-2 pr-4">Points Used</th>
                    <th className="py-2 pr-4">Final Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-4 font-bold text-slate-800">{o.order_number}</td>
                      <td className="py-2.5 pr-4">{o.equipment_name}</td>
                      <td className="py-2.5 pr-4">{o.quantity}</td>
                      <td className="py-2.5 pr-4 text-agri-700 font-semibold">{o.points_redeemed} pts</td>
                      <td className="py-2.5 pr-4 font-bold">{formatCurrency(o.final_amount)}</td>
                      <td className="py-2.5 pr-4">
                        <span className="badge bg-green-100 text-green-800 capitalize">{o.status}</span>
                      </td>
                      <td className="py-2.5 text-slate-500">{formatDateTime(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Checkout Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-md p-6 relative animate-fade-up">
            <button
              onClick={() => setSelectedItem(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-lg font-extrabold text-slate-900">Confirm Equipment Order</h3>
            <p className="mt-1 text-sm font-semibold text-agri-800">{selectedItem.name}</p>

            {!user ? (
              <div className="mt-4 rounded-xl bg-earth-100 p-4 text-center">
                <p className="text-xs font-semibold text-slate-700">Please sign in to order equipment and redeem reward points.</p>
                <Link to="/login" className="btn-primary mt-3 text-xs">Login Now</Link>
              </div>
            ) : (
              <form onSubmit={handleOrder} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    max={selectedItem.stock}
                    value={orderForm.quantity}
                    onChange={(e) => setOrderForm({ ...orderForm, quantity: Number(e.target.value || 1) })}
                    className="input-field"
                    required
                  />
                </div>

                {user.role === 'farmer' && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Redeem Reward Points (Available: {rewardPoints} pts, Max:{' '}
                      {selectedItem.max_reward_points_redeemable * orderForm.quantity})
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={Math.min(rewardPoints, selectedItem.max_reward_points_redeemable * orderForm.quantity)}
                      value={orderForm.points_to_redeem}
                      onChange={(e) =>
                        setOrderForm({ ...orderForm, points_to_redeem: Number(e.target.value || 0) })
                      }
                      className="input-field"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Delivery Address *</label>
                  <input
                    type="text"
                    required
                    value={orderForm.shipping_address}
                    onChange={(e) => setOrderForm({ ...orderForm, shipping_address: e.target.value })}
                    placeholder="Village, District, State"
                    className="input-field"
                  />
                </div>

                <div className="rounded-xl bg-agri-50 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span>Subtotal ({orderForm.quantity}x)</span>
                    <span className="font-semibold">
                      {formatCurrency(selectedItem.discounted_price * orderForm.quantity)}
                    </span>
                  </div>
                  <div className="flex justify-between text-agri-800">
                    <span>Reward Points Discount</span>
                    <span className="font-semibold">-{formatCurrency(orderForm.points_to_redeem || 0)}</span>
                  </div>
                  <div className="flex justify-between border-t border-agri-200 pt-1 text-sm font-extrabold text-slate-900">
                    <span>Payable Total</span>
                    <span>
                      {formatCurrency(
                        Math.max(0, selectedItem.discounted_price * orderForm.quantity - (orderForm.points_to_redeem || 0))
                      )}
                    </span>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                  {submitting ? 'Placing Order...' : 'Confirm Order'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
