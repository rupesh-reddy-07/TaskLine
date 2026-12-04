const accountForm = byId('account-form');
const profileForm = byId('profile-form');
const demoAccountsKey = 'taskline.demo.accounts.v1';
let account = null;
let sampleMode = false;
let registerMode = false;

async function demoPassword(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 600000, hash: 'SHA-256' }, key, 256
  );
  return Array.from(new Uint8Array(bits)).join(',');
}

async function accountRequest(method, suffix = '', body) {
  const options = { method };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/account' + suffix, options);
  if (!response.ok) {
    const errors = { 400: 'Check the information you entered.', 401: 'Incorrect email or password.', 409: 'This email is already registered.' };
    const error = new Error(errors[response.status] ?? 'The account service is unavailable. Try again.');
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

function accountMode(register) {
  registerMode = register;
  byId('register-tab').classList.toggle('active', register);
  byId('login-tab').classList.toggle('active', !register);
  byId('register-tab').setAttribute('aria-pressed', register);
  byId('login-tab').setAttribute('aria-pressed', !register);
  byId('name-label').hidden = !register;
  accountForm.elements.displayName.required = register;
  accountForm.elements.password.minLength = register ? 8 : 1;
  accountForm.elements.password.autocomplete = register ? 'new-password' : 'current-password';
  byId('account-title').textContent = byId('account-submit').textContent = register ? 'Create account' : 'Log in';
  showMessage(byId('account-error'));
}

async function demoSignIn(input, register) {
  const readAccounts = () => JSON.parse(localStorage.getItem(demoAccountsKey) ?? '[]');
  if (register) {
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await demoPassword(input.password, salt);
    const accounts = readAccounts();
    if (accounts.some(item => item.email === input.email)) throw new Error('This email is already registered.');
    const created = { email: input.email, name: input.name, focusMinutes: 25, salt, hash };
    localStorage.setItem(demoAccountsKey, JSON.stringify([...accounts, created]));
    return created;
  }
  const found = readAccounts().find(item => item.email === input.email);
  if (!found || found.hash !== await demoPassword(input.password, found.salt)) {
    throw new Error('Incorrect email or password.');
  }
  return found;
}

function showLogin() {
  account = null;
  sampleMode = false;
  tasks = [];
  byId('workspace-page').hidden = byId('sidebar').hidden = true;
  byId('account-page').hidden = false;
  accountMode(location.hash === '#register');
}

async function enterWorkspace(profile, sample = false) {
  account = profile;
  sampleMode = sample;
  byId('account-page').hidden = true;
  byId('workspace-page').hidden = byId('sidebar').hidden = false;
 
  byId('search').value = byId('priority-filter').value = '';
  byId('profile-name').textContent = profile.name;
  profileForm.elements.displayName.value = profile.name;
  profileForm.elements.email.value = profile.email;
  profileForm.elements.focusMinutes.value = profile.focusMinutes;
  showMessage(byId('profile-feedback'));
  resetTimer();
  view = 'today';
  try {
    tasks = await loadTasks();
    showMessage(byId('notice'));
  } catch (error) {
    tasks = [];
    showMessage(byId('notice'), 'Could not load tasks. ' + error.message);
  }
  render();
}

byId('login-tab').addEventListener('click', () => { location.hash = 'login'; accountMode(false); });
byId('register-tab').addEventListener('click', () => { location.hash = 'register'; accountMode(true); });
window.addEventListener('hashchange', () => { if (!account) accountMode(location.hash === '#register'); });
accountForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = byId('account-submit');
  const register = registerMode;
  const data = new FormData(accountForm);
  const input = { email: data.get('email').trim().toLowerCase(), password: data.get('password') };
  if (register) input.name = data.get('displayName').trim();
  if (register && !input.name) return showMessage(byId('account-error'), 'Enter your name.');
  submit.disabled = true;
  try {
    const profile = DEMO ? await demoSignIn(input, register) : await accountRequest('POST', register ? '/register' : '/login', input);
    if (DEMO) sessionStorage.setItem('taskline.demo.session', profile.email);
    accountForm.reset();
    await enterWorkspace(profile);
  } catch (error) {
    showMessage(byId('account-error'), error.message);
  } finally {
    submit.disabled = false;
  }
});

byId('try-demo').addEventListener('click', () => {
  sessionStorage.setItem('taskline.demo.session', 'sample');
  enterWorkspace({ name: 'Demo user', email: 'demo@example.test', focusMinutes: 25 }, true);
});

profileForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = profileForm.querySelector('button[type="submit"], button:not([type])');
  const settings = {
    name: profileForm.elements.displayName.value.trim(),
    focusMinutes: Number(profileForm.elements.focusMinutes.value)
  };
  if (!settings.name) return showMessage(byId('profile-feedback'), 'Enter your name.');
  button.disabled = true;
  try {
    if (DEMO) {
      account = { ...account, ...settings };
      if (sampleMode) {
        localStorage.setItem('taskline.demo.sample-profile', JSON.stringify(account));
      } else {
        const accounts = JSON.parse(localStorage.getItem(demoAccountsKey) ?? '[]');
        localStorage.setItem(demoAccountsKey, JSON.stringify(accounts.map(item => item.email === account.email ? account : item)));
      }
    } else {
      account = await accountRequest('PUT', '', settings);
    }
    if (!timerEnd && !focusTaskId && !timerPaused) resetTimer();
    byId('profile-name').textContent = account.name;
    showMessage(byId('profile-feedback'), 'Profile saved.');
  } catch (error) {
    showMessage(byId('profile-feedback'), error.message);
  } finally {
    button.disabled = false;
  }
});

byId('logout').addEventListener('click', async () => {
  const button = byId('logout');
  button.disabled = true;
  try {
    if (DEMO) sessionStorage.removeItem('taskline.demo.session');
    else await accountRequest('POST', '/logout', {});
    resetTimer();
    location.hash = 'login';
    showLogin();
  } catch (error) {
    showMessage(byId('profile-feedback'), error.message);
  } finally {
    button.disabled = false;
  }
});

async function start() {
  byId('demo-access').hidden = !DEMO;
  try {
    if (DEMO) {
      const session = sessionStorage.getItem('taskline.demo.session');
      if (session === 'sample') {
        const sampleProfile = JSON.parse(localStorage.getItem('taskline.demo.sample-profile'));
        return enterWorkspace(sampleProfile ?? { name: 'Demo user', email: 'demo@example.test', focusMinutes: 25 }, true);
      }
      const stored = JSON.parse(localStorage.getItem(demoAccountsKey) ?? '[]').find(item => item.email === session);
      if (stored) return enterWorkspace(stored);
    } else {
      return await enterWorkspace(await accountRequest('GET'));
    }
  } catch (error) {
    showLogin();
    if (error.status !== 401) showMessage(byId('account-error'), error.message);
    return;
  }
  showLogin();
}

start();
