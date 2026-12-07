(() => {
  'use strict';
  const prefix = 'sc6106.session-log.v1.';
  const currentKey = 'sc6106.current-session.v1';
  const timeout = 30 * 60 * 1000;
  const pages = {
    welcome: 'Welcome', main: 'Main', transfer: 'Transfer Money', store: 'Store Money',
    transactions: 'Transaction', invoice: 'Invoice Tracker', setup: 'Contract setup',
    'user-log': 'User Log', 'delete-log': 'Delete Log', exit: 'Exit',
    'simple-vote': 'Simple Vote', 'simple-vote-setup': 'Simple Vote setup',
  };

  function recordVisit() {
    const page = document.body.dataset.page;
    if (!Object.hasOwn(pages, page)) return;
    const now = Date.now();
    try {
      let current = JSON.parse(sessionStorage.getItem(currentKey));
      const continuing = current && now - current.lastSeen < timeout;
      if (page === 'exit' && !continuing) {
        sessionStorage.removeItem(currentKey);
        return;
      }

      if (!continuing) current = {id: crypto.randomUUID(), lastSeen: now};
      const key = prefix + current.id;
      const previous = JSON.parse(localStorage.getItem(key));
      // A deleted active session stays deleted until the next session begins.
      if (!continuing || previous) {
        const entry = {
          startedAt: previous?.startedAt ?? now,
          lastSeen: now,
          firstPage: previous?.firstPage ?? pages[page],
          lastPage: pages[page],
          visits: (previous?.visits ?? 0) + 1,
          exited: page === 'exit',
        };
        localStorage.setItem(key, JSON.stringify(entry));
      }
      if (page === 'exit') sessionStorage.removeItem(currentKey);
      else sessionStorage.setItem(currentKey, JSON.stringify({id: current.id, lastSeen: now}));
    } catch {
      // Storage can be unavailable. Other site functions can still load.
    }
  }

  function read() {
    const entries = [];
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      try {
        const entry = JSON.parse(localStorage.getItem(key));
        if (entry && Number.isFinite(entry.startedAt) && Number.isFinite(entry.lastSeen)
            && Number.isSafeInteger(entry.visits)) entries.push({...entry, key});
      } catch {
        // A malformed entry should not prevent access to the remaining sessions.
      }
    }
    return entries.sort((left, right) => right.startedAt - left.startedAt);
  }

  window.addEventListener('pageshow', recordVisit);
  window.SC6106Sessions = Object.freeze({
    prefix, timeout, read,
    remove(key) {
      if (key.startsWith(prefix)) localStorage.removeItem(key);
    },
  });
})();
