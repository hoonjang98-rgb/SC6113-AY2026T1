(() => {
  'use strict';
  const key = 'sc6106.user-log.v1';
  const limit = 100;
  const types = new Map([
    ['transfer', 'Transfer Money'],
    ['deposit', 'Store deposit'],
    ['withdrawal', 'Store withdrawal'],
    ['invoice-paid', 'Invoice marked as paid'],
    ['invoice-reset', 'Invoice reset to unpaid'],
  ]);

  function valid(entry) {
    if (!entry || !types.has(entry.type) || !Number.isFinite(entry.time)) return false;
    if (entry.type.startsWith('invoice-')) return !entry.hash && !entry.amount;
    return typeof entry.hash === 'string' && /^0x[\da-f]{64}$/i.test(entry.hash)
      && typeof entry.amount === 'string' && /^\d{1,60}(?:\.\d{1,18})?$/.test(entry.amount);
  }

  function read() {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) throw Error('Invalid activity log');
    return entries.filter(valid).slice(0, limit);
  }

  function record(type, hash, amount) {
    const entry = {type, time: Date.now(), hash, amount};
    if (!valid(entry)) return;
    try {
      const entries = read();
      if (hash && entries.some(item => item.hash?.toLowerCase() === hash.toLowerCase())) return;
      localStorage.setItem(key, JSON.stringify([entry, ...entries].slice(0, limit)));
    } catch {
      // A storage failure must not interrupt a confirmed transaction or invoice update.
    }
  }

  window.SC6106Activity = Object.freeze({key, read, record, label: type => types.get(type)});
})();
