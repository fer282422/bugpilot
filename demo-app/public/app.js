'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const money = new Intl.NumberFormat('es-PA', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

const state = {
  cart: [],
  coupon: null,
  token: sessionStorage.getItem('rapientrega.token'),
  user: JSON.parse(sessionStorage.getItem('rapientrega.user') ?? 'null'),
  customersLoaded: false,
};

let toastTimer = null;

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

function setStatus(element, message, kind) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('is-error', kind === 'error');
  element.classList.toggle('is-success', kind === 'success');
}

async function api(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('No pudimos contactar a la tienda. Verifica que el servidor de la demo esté activo.');
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const error = body && body.error;
    const message =
      typeof error === 'string'
        ? error
        : error && typeof error.message === 'string'
          ? error.message
          : `La tienda respondió con un error (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return body;
}

function switchView(name) {
  $$('.view').forEach((view) => {
    view.hidden = view.id !== `view-${name}`;
  });
  $$('.nav-link').forEach((link) => {
    const active = link.dataset.view === name;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'clientes') loadCustomers();
}

/* Catálogo ---------------------------------------------------------------- */
function renderProducts(products) {
  const grid = $('#product-grid');
  grid.replaceChildren();
  for (const product of products) {
    const card = document.createElement('article');
    card.className = 'product-card';
    card.dataset.testid = `product-${product.id}`;

    const head = document.createElement('div');
    head.className = 'product-head';
    const avatar = document.createElement('span');
    avatar.className = 'product-avatar';
    avatar.textContent = product.name.charAt(0).toUpperCase();
    avatar.setAttribute('aria-hidden', 'true');
    const info = document.createElement('div');
    const name = document.createElement('h3');
    name.className = 'product-name';
    name.textContent = product.name;
    const sku = document.createElement('p');
    sku.className = 'product-sku';
    sku.textContent = `SKU ${product.id}`;
    info.append(name, sku);
    head.append(avatar, info);

    const foot = document.createElement('div');
    foot.className = 'product-foot';
    const price = document.createElement('span');
    price.className = 'product-price';
    price.textContent = money.format(product.price);
    const button = document.createElement('button');
    button.className = 'button button-secondary';
    button.type = 'button';
    button.textContent = 'Agregar';
    button.addEventListener('click', () => addToCart(product.id, button));
    foot.append(price, button);

    card.append(head, foot);
    grid.append(card);
  }
}

async function loadProducts() {
  const status = $('#catalog-status');
  try {
    const catalog = await api('/api/products');
    renderProducts(catalog.data);
    status.textContent = `${catalog.data.length} productos disponibles`;
  } catch (error) {
    status.textContent = '';
    showToast(error.message);
  }
}

async function addToCart(productId, button) {
  button.disabled = true;
  try {
    await api('/api/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, quantity: 1 }),
    });
    showToast('Producto agregado al carrito.');
    await loadCart();
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
}

/* Carrito ----------------------------------------------------------------- */
function renderCart() {
  const list = $('#cart-items');
  const empty = $('#cart-empty');
  list.replaceChildren();
  empty.hidden = state.cart.length > 0;

  for (const item of state.cart) {
    const line = document.createElement('li');
    line.className = 'cart-line';

    const avatar = document.createElement('span');
    avatar.className = 'product-avatar';
    avatar.textContent = item.name.charAt(0).toUpperCase();
    avatar.setAttribute('aria-hidden', 'true');

    const info = document.createElement('div');
    info.className = 'cart-line-info';
    const name = document.createElement('p');
    name.className = 'cart-line-name';
    name.textContent = item.name;
    const meta = document.createElement('p');
    meta.className = 'cart-line-meta';
    meta.textContent = `${item.quantity} × ${money.format(item.price)}`;
    info.append(name, meta);

    const total = document.createElement('span');
    total.className = 'cart-line-total';
    total.textContent = money.format(item.lineTotal);

    const remove = document.createElement('button');
    remove.className = 'icon-button';
    remove.type = 'button';
    remove.setAttribute('aria-label', `Quitar ${item.name} del carrito`);
    remove.textContent = '×';
    remove.addEventListener('click', () => removeFromCart(item.id));

    line.append(avatar, info, total, remove);
    list.append(line);
  }

  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  $('#cart-count').textContent = String(count);
}

function renderTotals(totals) {
  $('#total-subtotal').textContent = money.format(totals.subtotal);
  $('#total-discount').textContent = `−${money.format(totals.discount)}`;
  $('#total-amount').textContent = money.format(totals.total);
  $('#coupon-status').textContent = totals.coupon
    ? `Cupón ${totals.coupon} aplicado.`
    : 'Sin cupón aplicado.';
}

async function loadCart() {
  try {
    const [cart, totals] = await Promise.all([
      api('/api/cart'),
      api(`/api/cart/total${state.coupon ? `?coupon=${encodeURIComponent(state.coupon)}` : ''}`),
    ]);
    state.cart = cart.items;
    renderCart();
    renderTotals(totals);
  } catch (error) {
    showToast(error.message);
  }
}

async function removeFromCart(productId) {
  try {
    const cart = await api(`/api/cart/items/${encodeURIComponent(productId)}`, { method: 'DELETE' });
    state.cart = cart.items;
    await loadCart();
    showToast('Producto quitado del carrito.');
  } catch (error) {
    showToast(error.message);
  }
}

function bindCouponForm() {
  $('#coupon-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const value = $('#coupon').value.trim().toUpperCase();
    state.coupon = value || null;
    await loadCart();
  });
}

/* Búsqueda ---------------------------------------------------------------- */
function bindSearchChips() {
  $$('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const input = $('#search-input');
      input.value = chip.dataset.term ?? '';
      input.focus();
    });
  });
}

/* Clientes ---------------------------------------------------------------- */
async function loadCustomers() {
  const list = $('#customers-list');
  const empty = $('#customers-empty');
  const status = $('#customers-status');
  const notice = $('#customers-notice');
  list.replaceChildren();
  empty.hidden = true;

  status.textContent = state.token ? 'Sesión activa' : 'Sin sesión';
  status.className = state.token ? 'status-pill' : 'status-pill status-pill-warning';
  notice.textContent = state.token
    ? 'La vista consulta GET /api/admin/customers sin enviar el token de la sesión.'
    : 'Esta vista consulta GET /api/admin/customers sin credenciales y aun así recibe datos personales.';

  try {
    const response = await api('/api/admin/customers');
    state.customersLoaded = true;
    if (!response.data.length) {
      empty.hidden = false;
      return;
    }
    for (const customer of response.data) {
      const item = document.createElement('li');
      item.className = 'customer-card';
      const name = document.createElement('strong');
      name.textContent = customer.name;
      const email = document.createElement('span');
      email.textContent = customer.email;
      const address = document.createElement('span');
      address.textContent = customer.address;
      item.append(name, email, address);
      list.append(item);
    }
  } catch (error) {
    empty.hidden = false;
    empty.textContent = error.message;
  }
}

/* Cuenta ------------------------------------------------------------------ */
function renderSession() {
  const chip = $('#session-chip');
  const detail = $('#session-detail');
  const logout = $('#logout');

  if (state.token && state.user) {
    chip.hidden = false;
    chip.textContent = `${state.user.email} · ${state.user.role}`;
    detail.textContent = `Sesión activa como ${state.user.email} (${state.user.role}).`;
    logout.hidden = false;
  } else {
    chip.hidden = true;
    chip.textContent = '';
    detail.textContent = 'No hay una sesión activa.';
    logout.hidden = true;
  }
}

function bindLoginForm() {
  $('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = $('#login-status');
    const button = event.submitter;
    if (button) button.disabled = true;
    setStatus(status, 'Validando credenciales…');
    try {
      const session = await api('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: $('#login-email').value.trim(),
          password: $('#login-password').value,
        }),
      });
      state.token = session.token;
      state.user = session.user;
      sessionStorage.setItem('rapientrega.token', session.token);
      sessionStorage.setItem('rapientrega.user', JSON.stringify(session.user));
      renderSession();
      setStatus(status, 'Sesión iniciada correctamente.', 'success');
      if (!$('#view-clientes').hidden) loadCustomers();
    } catch (error) {
      setStatus(status, error.message, 'error');
    } finally {
      if (button) button.disabled = false;
    }
  });

  $('#logout').addEventListener('click', () => {
    state.token = null;
    state.user = null;
    sessionStorage.removeItem('rapientrega.token');
    sessionStorage.removeItem('rapientrega.user');
    renderSession();
    setStatus($('#login-status'), 'Sesión cerrada.');
    if (!$('#view-clientes').hidden) loadCustomers();
  });
}

function restoreSession() {
  renderSession();
}

/* Reporte de bugs --------------------------------------------------------- */
function openReportModal() {
  const modal = $('#report-modal');
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  setStatus($('#report-status'), '');
  $('#report-name').focus();
}

function closeReportModal() {
  $('#report-modal').hidden = true;
  document.body.style.overflow = '';
}

function bindReportForm() {
  $('#report-toggle').addEventListener('click', openReportModal);
  $('#report-close').addEventListener('click', closeReportModal);
  $('#report-cancel').addEventListener('click', closeReportModal);
  $('#report-modal').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) closeReportModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('#report-modal').hidden) closeReportModal();
  });

  $('#report-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = $('#report-submit');
    const status = $('#report-status');
    submit.disabled = true;
    submit.textContent = 'Enviando…';
    setStatus(status, '');

    try {
      const result = await api('/api/report-bug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: $('#report-name').value.trim(),
          description: $('#report-description').value.trim(),
          stepsToReproduce: $('#report-steps').value.trim(),
          priority: $('#report-priority').value,
          pageUrl: window.location.href,
          browser: navigator.userAgent,
        }),
      });
      setStatus(
        status,
        `Bug #${result.bug.id} creado en BugPilot. Asígnalo al Agente IA para que lo corrija.`,
        'success',
      );
      form.reset();
      showToast('Reporte enviado a BugPilot.');
      setTimeout(closeReportModal, 3600);
    } catch (error) {
      setStatus(
        status,
        `${error.message} Revisa que el backend de BugPilot esté en marcha y la configuración de la tienda.`,
        'error',
      );
    } finally {
      submit.disabled = false;
      submit.textContent = 'Enviar a BugPilot';
    }
  });
}

/* Inicio ------------------------------------------------------------------ */
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-view]');
  if (trigger && trigger.dataset.view) switchView(trigger.dataset.view);
});

bindCouponForm();
bindSearchChips();
bindLoginForm();
bindReportForm();
$('#checkout').addEventListener('click', () => {
  showToast('El pago no está disponible en esta demo.');
});

loadProducts();
loadCart();
restoreSession();
