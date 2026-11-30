import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Gavel, MapPin, TrendingUp } from 'lucide-react';
import { formatCurrency, getTimeRemaining, resolveMediaUrl } from '../utilities/formatters';

export default function ProductCard({ product, actionLabel = 'View & Bid' }) {
  const primaryImage = product.images?.[0]?.image_url;
  const isOpen = product.status === 'open';
  const currentBest = product.current_highest_bid > 0 ? product.current_highest_bid : null;

  return (
    <div className="card group flex flex-col overflow-hidden p-0">
      <div className="relative h-44 w-full overflow-hidden bg-agri-50">
        <img
          src={resolveMediaUrl(primaryImage)}
          alt={product.crop_name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <span
            className={`badge ${
              isOpen ? 'bg-agri-700 text-white' : 'bg-slate-800 text-white'
            }`}
          >
            {isOpen ? '● Live Open' : 'Closed / Sold'}
          </span>
          <span className="badge bg-white/90 text-slate-800 shadow-sm">
            {product.quality}
          </span>
        </div>
        <div className="absolute bottom-3 right-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm flex items-center gap-1">
          <Clock className="h-3 w-3 text-agri-300" />
          {isOpen ? getTimeRemaining(product.bidding_ends_at) : 'Deal Closed'}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-agri-700">
              {product.category}
            </span>
            <h3 className="text-base font-bold text-slate-900 line-clamp-1">
              {product.crop_name}
            </h3>
          </div>
          <span className="rounded-lg bg-earth-100 px-2 py-1 text-xs font-bold text-earth-700 shrink-0">
            {product.quantity} {product.unit}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-agri-600 shrink-0" />
          <span className="truncate">{product.location}</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
          <div>
            <p className="text-slate-500">Expected Price</p>
            <p className="font-bold text-slate-800">
              {formatCurrency(product.expected_price)}/{product.unit}
            </p>
          </div>
          <div>
            <p className="text-slate-500 flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-agri-600" />
              Highest Bid
            </p>
            <p className="font-bold text-agri-700">
              {currentBest ? `${formatCurrency(currentBest)}/${product.unit}` : 'No bids yet'}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
          <span className="flex items-center gap-1 font-medium text-slate-600">
            <Gavel className="h-3.5 w-3.5 text-earth-600" />
            {product.bid_count || 0} bids
          </span>
          <Link
            to={`/marketplace/${product.id}`}
            className="inline-flex items-center gap-1 rounded-lg bg-agri-700 px-3 py-1.5 font-semibold text-white hover:bg-agri-800 transition-colors"
          >
            {actionLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
