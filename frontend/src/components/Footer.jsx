import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, Sprout } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-agri-100 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-agri-600">
                <Sprout className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold">AgriConnect AI</span>
            </div>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed">
              An intelligent farmer-to-market direct trading and competitive live bidding platform built to eliminate middlemen and maximize farm realization.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/marketplace" className="hover:text-agri-400">Live Crop Marketplace</Link></li>
              <li><Link to="/market-intelligence" className="hover:text-agri-400">AI Market Intelligence</Link></li>
              <li><Link to="/equipment" className="hover:text-agri-400">Equipment Store</Link></li>
              <li><Link to="/assistant" className="hover:text-agri-400">Agri AI Assistant</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Accounts</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/register" className="hover:text-agri-400">Farmer Free Registration</Link></li>
              <li><Link to="/register?role=buyer" className="hover:text-agri-400">Buyer Business Registration</Link></li>
              <li><Link to="/login" className="hover:text-agri-400">Portal Login</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Contact & Support</h4>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-agri-400" />
                support@agriconnect.ai
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-agri-400" />
                1800-120-AGRI (Farmer Helpline)
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-agri-400" />
                Bengaluru AgriTech Hub, Karnataka
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} AgriConnect AI. Built for transparent agricultural trade.</p>
          <p>Multilingual support for 22 Scheduled Indian Languages & Browser Voice Interaction.</p>
        </div>
      </div>
    </footer>
  );
}
