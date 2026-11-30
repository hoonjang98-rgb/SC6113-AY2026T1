(() => {
  'use strict';
  const form = document.getElementById('welcome-form');
  const input = document.getElementById('username');
  const status = document.getElementById('status');

  form.addEventListener('submit', event => {
    event.preventDefault();
    const username = input.value.trim();
    if (!username) {
      status.textContent = 'Please enter your name.';
      status.className = 'status error';
      status.hidden = false;
      input.focus();
      return;
    }
    try {
      sessionStorage.setItem('sc6106.username.v1', username);
    } catch {
      // The username is only used for this welcome step.
    }
    window.location.assign('/main');
  });
})();
