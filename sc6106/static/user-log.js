(() => {
  'use strict';
  const log = window.SC6106Activity;
  const filter = document.getElementById('activity-filter');
  const summary = document.getElementById('activity-summary');
  const list = document.getElementById('activity-list');

  function render() {
    list.replaceChildren();
    let entries;
    try {
      entries = log.read();
    } catch {
      summary.textContent = 'Activity history could not be read in this browser.';
      return;
    }

    const selected = filter.value;
    const visible = entries.filter(({type}) => selected === 'all'
      || type === selected || (selected === 'invoice' && type.startsWith('invoice-')));
    summary.textContent = visible.length
      ? `Showing ${visible.length} of ${entries.length} recorded activities.`
      : entries.length ? 'No activity matches this filter.' : 'No activity recorded yet.';

    for (const entry of visible) {
      const row = document.createElement('li');
      const title = document.createElement('strong');
      const time = document.createElement('span');
      title.textContent = log.label(entry.type);
      time.textContent = new Date(entry.time).toLocaleString();
      row.append(title, time);
      if (entry.hash) {
        const amount = document.createElement('span');
        amount.textContent = `${entry.amount} Sepolia ETH`;
        const link = document.createElement('a');
        link.href = `https://sepolia.etherscan.io/tx/${entry.hash}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'View transaction on Etherscan';
        row.append(amount, link);
      }
      list.append(row);
    }
  }

  filter.addEventListener('change', render);
  window.addEventListener('pageshow', render);
  window.addEventListener('storage', event => {
    if (event.key === log.key || event.key === null) render();
  });
  render();
})();
