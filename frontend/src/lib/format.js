export const categories = [
  ['DELAYED_FOOD', 'Delayed food'],
  ['COLD_FOOD', 'Cold food'],
  ['TASTE', 'Taste'],
  ['WAITER_SERVICE', 'Waiter service'],
  ['CLEANLINESS', 'Cleanliness'],
  ['PRICE', 'Price'],
  ['OTHER', 'Other'],
];

export function labelForCategory(value) {
  return categories.find(([key]) => key === value)?.[1] || value || '—';
}

export function errorMessage(error) {
  const data = error?.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (typeof data === 'string') return data;
  if (data && typeof data === 'object') {
    const first = Object.values(data).flat().find((item) => typeof item === 'string');
    if (first) return first;
  }
  return 'Something went wrong. Please try again.';
}

export function displayDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}
