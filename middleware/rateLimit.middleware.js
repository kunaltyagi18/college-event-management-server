const buckets = new Map();

const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, value] of buckets) {
    if (value.resetAt <= now) buckets.delete(key);
  }
}, 60_000);
cleanup.unref();

exports.rateLimit = ({ windowMs = 15 * 60 * 1000, max = 10, message = 'Too many requests. Please try again later.' } = {}) => (req, res, next) => {
  const key = `${req.ip}:${req.baseUrl}${req.path}`;
  const now = Date.now();
  const current = buckets.get(key);
  const entry = current && current.resetAt > now ? current : { count: 0, resetAt: now + windowMs };
  entry.count += 1;
  if (!current && buckets.size >= 10000) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey) buckets.delete(oldestKey);
  }
  buckets.set(key, entry);
  res.setHeader('RateLimit-Limit', max);
  res.setHeader('RateLimit-Remaining', Math.max(0, max - entry.count));
  if (entry.count > max) return res.status(429).json({ success: false, message });
  next();
};
