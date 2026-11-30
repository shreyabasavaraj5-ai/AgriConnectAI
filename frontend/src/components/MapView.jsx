import React from 'react';
import { ExternalLink, MapPin } from 'lucide-react';

export default function MapView({ latitude = 12.9716, longitude = 77.5946, label = 'Farm / Market Location' }) {
  const lat = Number(latitude || 12.9716);
  const lng = Number(longitude || 77.5946);
  const delta = 0.08;
  const bbox = `${lng - delta}%2C${lat - delta}%2C${lng + delta}%2C${lat + delta}`;
  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`;
  const externalUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=12/${lat}/${lng}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <MapPin className="h-4 w-4 text-agri-700" />
          <span>{label}</span>
        </div>
        <a
          href={externalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 hover:underline"
        >
          OpenStreetMap <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <iframe
        title={label}
        src={embedUrl}
        className="h-52 w-full border-0"
        loading="lazy"
      />
    </div>
  );
}
