(() => {
  'use strict';
  const log = window.SC6106Sessions;
  const selectAll = document.getElementById('select-all-sessions');
  const deleteButton = document.getElementById('delete-sessions');
  const list = document.getElementById('session-list');
  const summary = document.getElementById('session-summary');
  const message = document.getElementById('session-message');
  const selected = new Set();
  let rows = [];

  function updateSelection() {
    if (!selectAll) return;
    const count = selected.size;
    selectAll.disabled = rows.length === 0;
    selectAll.checked = count > 0 && count === rows.length;
    selectAll.indeterminate = count > 0 && count < rows.length;
    deleteButton.disabled = count === 0;
    deleteButton.textContent = count ? `Delete Selected (${count})` : 'Delete Selected';
  }

  function render() {
    list.replaceChildren();
    try {
      rows = log.read();
      summary.textContent = rows.length ? `Sessions: ${rows.length}` : 'No sessions recorded.';
    } catch {
      rows = [];
      summary.textContent = 'Session history is unavailable in this browser.';
    }

    const keys = new Set(rows.map(row => row.key));
    for (const key of selected) {
      if (!keys.has(key)) selected.delete(key);
    }

    for (const row of rows) {
      const item = document.createElement('li');
      const details = document.createElement('div');
      const title = document.createElement('strong');
      const started = new Date(row.startedAt).toLocaleString('en-US');
      title.textContent = `Started: ${started}`;
      details.append(title);
      const state = row.exited ? 'Exited' : Date.now() - row.lastSeen >= log.timeout ? 'Timed out' : 'Recent';
      for (const text of [
        `Last visit: ${new Date(row.lastSeen).toLocaleString('en-US')} · ${state}`,
        `${row.visits} page ${row.visits === 1 ? 'visit' : 'visits'} · First: ${row.firstPage} · Last: ${row.lastPage}`,
      ]) {
        const line = document.createElement('span');
        line.textContent = text;
        details.append(line);
      }
      if (selectAll) {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = selected.has(row.key);
        checkbox.setAttribute('aria-label', `Select session started ${started}`);
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selected.add(row.key);
          else selected.delete(row.key);
          updateSelection();
        });
        item.append(checkbox);
      }
      item.append(details);
      list.append(item);
    }
    updateSelection();
  }

  selectAll?.addEventListener('change', () => {
    selected.clear();
    if (selectAll.checked) {
      for (const {key} of rows) selected.add(key);
    }
    render();
  });
  deleteButton?.addEventListener('click', () => {
    let deleted = 0;
    try {
      for (const key of selected) {
        log.remove(key);
        deleted++;
      }
      message.textContent = `Deleted ${deleted} ${deleted === 1 ? 'session' : 'sessions'}.`;
    } catch {
      message.textContent = `Deleted ${deleted}. The remaining sessions could not be deleted.`;
    }
    message.hidden = false;
    render();
  });
  window.addEventListener('pageshow', render);
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith(log.prefix)) render();
  });
})();
