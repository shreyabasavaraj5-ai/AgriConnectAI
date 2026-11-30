import React from 'react';
import MainLayout from '../layouts/MainLayout';
import EquipmentStorePanel from '../components/EquipmentStorePanel';

export default function EquipmentMarketplacePage() {
  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <span className="badge bg-agri-100 text-agri-800">Verified Agri Inputs & Machinery</span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Agricultural Equipment Marketplace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Shop certified seeds, bio-fertilizers, solar irrigation kits, and farm tools with company-sponsored discounts & reward point redemption.
          </p>
        </div>
        <EquipmentStorePanel />
      </div>
    </MainLayout>
  );
}
