import React from 'react';
import MainLayout from '../layouts/MainLayout';
import MarketIntelligencePanel from '../components/MarketIntelligencePanel';

export default function MarketIntelligencePage() {
  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <span className="badge bg-agri-100 text-agri-800">AI Crop Price & Mandi Analytics</span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            AI Market Intelligence Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Analyze crop price trends, compare mandi demand, and identify the highest-paying markets.
          </p>
        </div>
        <MarketIntelligencePanel />
      </div>
    </MainLayout>
  );
}
