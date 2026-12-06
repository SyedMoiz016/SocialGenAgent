export function classNames(...values) {
  return values.filter(Boolean).join(" ");
}

export function compactNumber(value) {
  return Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
