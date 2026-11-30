import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Sprout, Store, UserPlus } from 'lucide-react';
import MainLayout from '../layouts/MainLayout';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { AuthAPI, extractErrorMessage } from '../services/api';

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'buyer' ? 'buyer' : 'farmer';
  const [role, setRole] = useState(initialRole);
  const { languages, setLanguage } = useLanguage();
  const { setSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [farmerForm, setFarmerForm] = useState({
    full_name: '',
    mobile_number: '',
    email: '',
    password: '',
    state: 'Karnataka',
    district: '',
    village: '',
    preferred_language: 'en',
    crops_cultivated: '',
    farm_size_acres: '',
  });

  const [buyerForm, setBuyerForm] = useState({
    full_name: '',
    business_name: '',
    mobile_number: '',
    email: '',
    password: '',
    business_type: 'Wholesaler',
    location: '',
    preferred_language: 'en',
  });

  const handleFarmerSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await AuthAPI.registerFarmer(farmerForm);
      setLanguage(farmerForm.preferred_language);
      setSession(res);
      showToast('Farmer account created! You earned +250 welcome reward points.', 'success');
      navigate('/farmer');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Registration failed.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuyerSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await AuthAPI.registerBuyer(buyerForm);
      setLanguage(buyerForm.preferred_language);
      setSession(res);
      showToast('Buyer account created with Rs. 1,00,000 simulated starter wallet!', 'success');
      navigate('/buyer');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Registration failed.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="card p-6 sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-agri-100 text-agri-800">
              <UserPlus className="h-6 w-6" />
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">Join AgriConnect AI</h1>
            <p className="mt-1 text-sm text-slate-500">
              Free registration for farmers • Instant live market access for buyers
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-slate-100 p-1.5">
            <button
              type="button"
              onClick={() => { setRole('farmer'); setError(''); }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-all ${
                role === 'farmer' ? 'bg-white text-agri-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Sprout className="h-4 w-4" />
              Register as Farmer (Free)
            </button>
            <button
              type="button"
              onClick={() => { setRole('buyer'); setError(''); }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-all ${
                role === 'buyer' ? 'bg-white text-agri-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Store className="h-4 w-4" />
              Register as Buyer
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
              {error}
            </div>
          )}

          {role === 'farmer' ? (
            <form onSubmit={handleFarmerSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={farmerForm.full_name}
                  onChange={(e) => setFarmerForm({ ...farmerForm, full_name: e.target.value })}
                  placeholder="e.g. Suresh Patil"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  minLength={8}
                  value={farmerForm.mobile_number}
                  onChange={(e) => setFarmerForm({ ...farmerForm, mobile_number: e.target.value })}
                  placeholder="10-digit mobile number"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Email Address *</label>
                <input
                  type="email"
                  required
                  value={farmerForm.email}
                  onChange={(e) => setFarmerForm({ ...farmerForm, email: e.target.value })}
                  placeholder="farmer@example.com"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Password (min 6 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={farmerForm.password}
                  onChange={(e) => setFarmerForm({ ...farmerForm, password: e.target.value })}
                  placeholder="Create strong password"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">State *</label>
                <input
                  type="text"
                  required
                  value={farmerForm.state}
                  onChange={(e) => setFarmerForm({ ...farmerForm, state: e.target.value })}
                  placeholder="e.g. Karnataka"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">District *</label>
                <input
                  type="text"
                  required
                  value={farmerForm.district}
                  onChange={(e) => setFarmerForm({ ...farmerForm, district: e.target.value })}
                  placeholder="e.g. Mandya"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Village / Taluk *</label>
                <input
                  type="text"
                  required
                  value={farmerForm.village}
                  onChange={(e) => setFarmerForm({ ...farmerForm, village: e.target.value })}
                  placeholder="e.g. Maddur"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Preferred Language *</label>
                <select
                  value={farmerForm.preferred_language}
                  onChange={(e) => setFarmerForm({ ...farmerForm, preferred_language: e.target.value })}
                  className="input-field"
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName} ({l.name})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">Crops Cultivated *</label>
                <input
                  type="text"
                  required
                  value={farmerForm.crops_cultivated}
                  onChange={(e) => setFarmerForm({ ...farmerForm, crops_cultivated: e.target.value })}
                  placeholder="e.g. Rice, Tomato, Sugarcane"
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2">
                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Creating Farmer Account...' : 'Register Free as Farmer & Claim +250 Points'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleBuyerSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={buyerForm.full_name}
                  onChange={(e) => setBuyerForm({ ...buyerForm, full_name: e.target.value })}
                  placeholder="e.g. Rajesh Agarwal"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Business / Company Name *</label>
                <input
                  type="text"
                  required
                  value={buyerForm.business_name}
                  onChange={(e) => setBuyerForm({ ...buyerForm, business_name: e.target.value })}
                  placeholder="e.g. Kaveri Agro Traders"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  minLength={8}
                  value={buyerForm.mobile_number}
                  onChange={(e) => setBuyerForm({ ...buyerForm, mobile_number: e.target.value })}
                  placeholder="10-digit mobile number"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Email Address *</label>
                <input
                  type="email"
                  required
                  value={buyerForm.email}
                  onChange={(e) => setBuyerForm({ ...buyerForm, email: e.target.value })}
                  placeholder="buyer@company.com"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Password (min 6 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={buyerForm.password}
                  onChange={(e) => setBuyerForm({ ...buyerForm, password: e.target.value })}
                  placeholder="Create password"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Business Type *</label>
                <select
                  value={buyerForm.business_type}
                  onChange={(e) => setBuyerForm({ ...buyerForm, business_type: e.target.value })}
                  className="input-field"
                >
                  <option value="Wholesaler">Wholesaler</option>
                  <option value="Retailer">Retailer / Supermarket</option>
                  <option value="Exporter">Exporter</option>
                  <option value="Food Processor">Food Processor</option>
                  <option value="FPO / Cooperative">FPO / Cooperative</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Location / City *</label>
                <input
                  type="text"
                  required
                  value={buyerForm.location}
                  onChange={(e) => setBuyerForm({ ...buyerForm, location: e.target.value })}
                  placeholder="e.g. Bengaluru, Karnataka"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Preferred Language</label>
                <select
                  value={buyerForm.preferred_language}
                  onChange={(e) => setBuyerForm({ ...buyerForm, preferred_language: e.target.value })}
                  className="input-field"
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName} ({l.name})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Creating Buyer Account...' : 'Create Buyer Account & Open Live Bidding'}
                </button>
              </div>
            </form>
          )}

          <p className="mt-5 text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-agri-700 hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </MainLayout>
  );
}
