(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var page = document.body.getAttribute('data-page');

  /* ---------- helpers ---------- */
  function api(method, url, body) {
    var opts = { method: method, headers: { 'Accept': 'application/json' }, credentials: 'same-origin' };
    if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    }).catch(function () {
      return { ok: false, status: 0, data: { error: 'Cannot reach the server. Check your connection and try again.' } };
    });
  }

  function showAlert(type, message, note) {
    var box = $('alert');
    if (!box) return;
    box.className = 'alert ' + type;
    box.textContent = message;
    if (note) {
      var small = document.createElement('small');
      small.textContent = note;
      box.appendChild(small);
    }
    box.hidden = false;
  }
  function hideAlert() { var box = $('alert'); if (box) box.hidden = true; }

  function fieldError(id, message) {
    var input = $(id), err = $('e-' + id);
    if (!input) return;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      if (err) err.textContent = message;
    } else {
      input.removeAttribute('aria-invalid');
      if (err) err.textContent = '';
    }
  }
  function clearErrors(ids) { ids.forEach(function (id) { fieldError(id, ''); }); hideAlert(); }

  function busy(button, isBusy, label) {
    if (isBusy) {
      button.disabled = true;
      button.setAttribute('data-label', button.textContent);
      button.textContent = '';
      var spin = document.createElement('span');
      spin.className = 'spin';
      button.appendChild(spin);
      button.appendChild(document.createTextNode(label || 'Please wait'));
    } else {
      button.disabled = false;
      button.textContent = button.getAttribute('data-label') || label || 'Submit';
    }
  }

  var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); };
  var pwOk = function (v) { return v.length >= 8 && v.length <= 72; };

  // Show / hide password buttons
  Array.prototype.forEach.call(document.querySelectorAll('[data-toggle]'), function (btn) {
    btn.addEventListener('click', function () {
      var input = $(btn.getAttribute('data-toggle'));
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-pressed', String(show));
    });
  });

  // Password strength meter (signup + reset)
  var pw = $('password'), meter = $('strengthBar'), meterLabel = $('strengthLabel');
  if (pw && meter) {
    pw.addEventListener('input', function () {
      var v = pw.value, score = 0;
      if (v.length >= 8) score++;
      if (v.length >= 12) score++;
      if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score++;
      if (/\d/.test(v)) score++;
      if (/[^A-Za-z0-9]/.test(v)) score++;
      var pct = v ? Math.max(12, score * 20) : 0;
      var colors = ['#D6334A', '#D6334A', '#E08A1E', '#C9A400', '#6BB000', '#0E9F6E'];
      var words = ['', 'Too weak', 'Weak', 'Okay', 'Good', 'Strong'];
      meter.style.width = pct + '%';
      meter.style.background = colors[score] || colors[0];
      meterLabel.textContent = v ? words[score] || 'Too weak' : '';
    });
  }

  /* ---------- LOGIN ---------- */
  if (page === 'login') {
    var q = new URLSearchParams(location.search);
    if (q.get('verified') === '1') showAlert('ok', 'Email verified. You can log in now.');
    if (q.get('verified') === '0') showAlert('error', 'That verification link is invalid or already used.');
    if (q.get('reset') === '1') showAlert('ok', 'Password updated. Log in with your new password.');
    if (q.get('next') === 'dashboard') showAlert('info', 'Please log in to open your dashboard.');

    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(['email', 'password']);
      var email = $('email').value.trim(), password = $('password').value, bad = false;
      if (!emailOk(email)) { fieldError('email', 'Enter a valid email address.'); bad = true; }
      if (!password) { fieldError('password', 'Enter your password.'); bad = true; }
      if (bad) return;

      var btn = $('submit');
      busy(btn, true, 'Logging in');
      api('POST', '/api/login', { email: email, password: password }).then(function (r) {
        if (r.ok) { location.href = '/dashboard'; return; }
        busy(btn, false);
        showAlert('error', r.data.error || 'Login failed.');
      });
    });
  }

  /* ---------- SIGNUP ---------- */
  if (page === 'signup') {
    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var ids = ['username', 'email', 'password', 'confirm'];
      clearErrors(ids);
      var username = $('username').value.trim(), email = $('email').value.trim();
      var password = $('password').value, confirm = $('confirm').value, bad = false;

      if (username.length < 2) { fieldError('username', 'Enter your name (at least 2 characters).'); bad = true; }
      if (!emailOk(email)) { fieldError('email', 'Enter a valid email address.'); bad = true; }
      if (!pwOk(password)) { fieldError('password', 'Use 8 to 72 characters.'); bad = true; }
      if (confirm !== password) { fieldError('confirm', 'Passwords do not match.'); bad = true; }
      if (!$('terms').checked) { showAlert('error', 'Please agree to the Terms and Privacy Policy to continue.'); bad = true; }
      if (bad) return;

      var btn = $('submit');
      busy(btn, true, 'Creating account');
      api('POST', '/api/signup', { username: username, email: email, password: password }).then(function (r) {
        if (r.ok && r.data.loggedIn) { location.href = '/dashboard'; return; }
        busy(btn, false);
        if (r.ok) {
          $('form').reset();
          showAlert('ok', r.data.message || 'Account created. Check your email to verify it.', r.data.devNote);
          return;
        }
        showAlert('error', r.data.error || 'Signup failed.');
      });
    });
  }

  /* ---------- FORGOT PASSWORD ---------- */
  if (page === 'forgot') {
    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(['email']);
      var email = $('email').value.trim();
      if (!emailOk(email)) { fieldError('email', 'Enter a valid email address.'); return; }
      var btn = $('submit');
      busy(btn, true, 'Sending');
      api('POST', '/api/forgot-password', { email: email }).then(function (r) {
        busy(btn, false);
        if (r.ok) showAlert('ok', r.data.message, r.data.devNote);
        else showAlert('error', r.data.error || 'Request failed.');
      });
    });
  }

  /* ---------- RESET PASSWORD ---------- */
  if (page === 'reset') {
    var token = new URLSearchParams(location.search).get('token') || '';
    if (!token) {
      showAlert('error', 'This reset link is not valid. Please request a new one.');
      $('form').hidden = true;
    }
    $('form').addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(['password', 'confirm']);
      var password = $('password').value, confirm = $('confirm').value, bad = false;
      if (!pwOk(password)) { fieldError('password', 'Use 8 to 72 characters.'); bad = true; }
      if (confirm !== password) { fieldError('confirm', 'Passwords do not match.'); bad = true; }
      if (bad) return;
      var btn = $('submit');
      busy(btn, true, 'Saving');
      api('POST', '/api/reset-password', { token: token, password: password }).then(function (r) {
        if (r.ok) {
          showAlert('ok', 'Password updated. Taking you to login...');
          $('form').hidden = true;
          setTimeout(function () { location.href = '/login?reset=1'; }, 1400);
          return;
        }
        busy(btn, false);
        showAlert('error', r.data.error || 'Could not reset password.');
      });
    });
  }

  /* ---------- DASHBOARD ---------- */
  if (page === 'dashboard') {
    api('GET', '/api/dashboard').then(function (r) {
      if (r.status === 401) { location.href = '/login?next=dashboard'; return; }
      if (!r.ok) { showAlert('error', r.data.error || 'Could not load your account.'); return; }
      var u = r.data.user;
      $('hello').textContent = u.username;
      $('who').textContent = u.email;
      $('d-name').textContent = u.username;
      $('d-email').textContent = u.email;
      $('d-status').textContent = u.verified ? 'Verified' : 'Not verified';
      if (u.created_at) {
        var d = new Date(u.created_at.replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(u.created_at) ? '' : 'Z'));
        $('d-since').textContent = isNaN(d) ? '-' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
      } else {
        $('d-since').textContent = '-';
      }
      document.body.classList.add('ready');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-logout]'), function (btn) {
      btn.addEventListener('click', function () {
        btn.disabled = true;
        api('POST', '/api/logout').then(function () { location.href = '/login'; });
      });
    });
  }
})();
