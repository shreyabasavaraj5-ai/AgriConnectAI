import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, Shield, Sprout, Store, UserCheck } from 'lucide-react';
import MainLayout from '../layouts/MainLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthAPI, extractErrorMessage } from '../services/api';

const DEMO_ACCOUNTS = {
  farmer: { identifier: 'farmer@agriconnect.ai', password: 'Farmer@123', label: 'Demo Farmer (Ramesh Gowda)' },
  buyer: { identifier: 'buyer@agriconnect.ai', password: 'Buyer@123', label: 'Demo Buyer (Vikram Mehta)' },
  admin: { identifier: 'admin@agriconnect.ai', password: 'Admin@123', label: 'Demo Administrator' },
};

export default function LoginPage() {
  const [role, setRole] = useState('farmer');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { setSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fillDemo = (targetRole) => {
    setRole(targetRole);
    setIdentifier(DEMO_ACCOUNTS[targetRole].identifier);
    setPassword(DEMO_ACCOUNTS[targetRole].password);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter both your email/mobile number and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await AuthAPI.login({ identifier: identifier.trim(), password, role });
      setSession(res);
      showToast(`Welcome back, ${res.user.full_name}!`, 'success');
      if (res.user.role === 'farmer') navigate('/farmer');
      else if (res.user.role === 'buyer') navigate('/buyer');
      else navigate('/admin');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Invalid login credentials.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="card p-6 sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-agri-100 text-agri-800">
              <KeyRound className="h-6 w-6" />
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">Sign In to AgriConnect AI</h1>
            <p className="mt-1 text-sm text-slate-500">Select your account role to access your dashboard</p>
          </div>

          {/* Role Switcher */}
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
            {[
              { id: 'farmer', label: 'Farmer', icon: Sprout },
              { id: 'buyer', label: 'Buyer', icon: Store },
              { id: 'admin', label: 'Admin', icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
                    active ? 'bg-white text-agri-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Quick Demo Autofill */}
          <div className="mt-4 rounded-xl border border-agri-200 bg-agri-50/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-bold text-agri-900 flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5" />
                  Quick Demo Credentials
                </p>
                <p className="text-agri-700 mt-0.5">{DEMO_ACCOUNTS[role].label}</p>
              </div>
              <button
                type="button"
                onClick={() => fillDemo(role)}
                className="rounded-lg bg-agri-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-agri-800"
              >
                Use Demo
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Email or Mobile Number
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. farmer@agriconnect.ai or 9845011223"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="input-field"
                required
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitting ? 'Signing in...' : `Login as ${role.charAt(0).toUpperCase() + role.slice(1)}`}
            </button>
          </form>

          {role !== 'admin' && (
            <p className="mt-5 text-center text-xs text-slate-600">
              New to AgriConnect AI?{' '}
              <Link to={`/register?role=${role}`} className="font-bold text-agri-700 hover:underline">
                Create a free {role} account
              </Link>
            </p>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
