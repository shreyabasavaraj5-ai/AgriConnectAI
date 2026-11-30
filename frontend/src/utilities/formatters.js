const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export function formatCurrency(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

export function getTimeRemaining(endDateStr) {
  if (!endDateStr) return 'Ended';
  const diff = new Date(endDateStr).getTime() - Date.now();
  if (diff <= 0) return 'Ended';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

export function resolveMediaUrl(url) {
  if (!url) return '/static/images/crop-rice.svg';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  // In Vite dev proxy, /static and /uploads proxy directly to backend; if VITE_API_BASE_URL is explicit, prepend it
  if (API_BASE && (url.startsWith('/uploads') || url.startsWith('/static'))) {
    return `${API_BASE}${url}`;
  }
  return url;
}
