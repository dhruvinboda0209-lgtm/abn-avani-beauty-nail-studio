function sanitizeValue(value) {
  if (value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (typeof value === 'object') {
    const clean = {};
    for (const [rawKey, rawVal] of Object.entries(value)) {
      // Strip MongoDB operators ($...) and dot-notation keys to stop NoSQL injection
      if (rawKey.startsWith('$') || rawKey.includes('.')) {
        continue;
      }
      clean[rawKey] = sanitizeValue(rawVal);
    }
    return clean;
  }

  if (typeof value === 'string') {
    // Strip ASCII control characters except tabs/newlines
    return Array.from(value)
      .filter((ch) => {
        const code = ch.charCodeAt(0);
        return code >= 32 || code === 9 || code === 10 || code === 13;
      })
      .join('');
  }

  return value;
}

export function sanitizeRequestInputs(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  if (req.query && typeof req.query === 'object') {
    for (const key of Object.keys(req.query)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete req.query[key];
      } else {
        req.query[key] = sanitizeValue(req.query[key]);
      }
    }
  }
  next();
}
