export const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 1 });
export function compact(n: number) {
  for (const [d, s] of [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "k"],
  ] as const) {
    if (Math.abs(n) >= d)
      return (n / d).toFixed(n / d >= 100 ? 0 : 1).replace(/\.0$/, "") + s;
  }
  return Math.round(n).toLocaleString("en-US");
}
export const money = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n < 1 ? 2 : 0,
  });
export function timeLine(h: number) {
  if (h >= 1000) return Math.floor(h / 24) + " days without leaving the shell.";
  if (h >= 400) return Math.floor(h / 28) + " round-trip flights, NY to Tokyo.";
  if (h >= 150) return fmt(h / 40) + " full-time work weeks.";
  if (h >= 62) return fmt(h / 62) + " Breaking Bad runs.";
  if (h >= 12) return fmt(h / 12) + " extended Lord of the Rings runs.";
  return h < 1
    ? Math.round(h * 60) + " active minutes."
    : fmt(h) + " terminal hours.";
}
export function spendLine(usd: number) {
  if (usd >= 68400) return "Porsche 718 Cayman money in raw API list value.";
  if (usd >= 35000) return money(usd) + " in API value. New sports car money.";
  if (usd >= 12000)
    return money(usd) + " in API value. Used Honda Civic money.";
  if (usd >= 1999) return money(usd) + " in API value. M4 MacBook Pro money.";
  if (usd >= 340) return money(usd) + " in API value. AirPods Pro and dinner.";
  return (
    money(usd) +
    " in API value." +
    (usd >= 7 ? " " + Math.floor(usd / 7) + " iced matchas." : "")
  );
}
export function tokenLine(tokens: number) {
  if (tokens >= 1e9)
    return (
      fmt(tokens / 1e9) +
      " billion tokens. " +
      fmt(tokens / 6.3e9) +
      " English Wikipedias."
    );
  if (tokens >= 50e6)
    return (
      fmt(tokens / 1e6) +
      "M tokens. " +
      fmt(tokens / 1.44e6) +
      " Harry Potter runs."
    );
  return (
    fmt(tokens) +
    " tokens." +
    (tokens >= 105000 ? " " + fmt(tokens / 105000) + " novels." : "")
  );
}
