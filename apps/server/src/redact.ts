const SENSITIVE_KEY = /password|token|secret|mfa|authorization|cookie|hash/i;
const REDACTED = "[REDACTED]";
const MAX_DEPTH = 6;

export const redact = (value: unknown, depth = 0): unknown => {
  if (depth > MAX_DEPTH || value === null || typeof value !== "object") return value;
  if (value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SENSITIVE_KEY.test(key) ? REDACTED : redact(item, depth + 1),
    ]),
  );
};
