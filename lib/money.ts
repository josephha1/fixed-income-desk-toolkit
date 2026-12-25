/** "$1.23 million", "−$5,714". Input is in dollars. */
export function dollars(value: number): string {
  const size = Math.abs(value), sign = value < -0.5 ? "−" : "";
  if (size >= 999_500) return `${sign}$${(size / 1e6).toFixed(2)} million`;
  return `${sign}$${Math.round(size).toLocaleString("en-US")}`;
}
export const signed = (value: number, digits = 0) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`;
