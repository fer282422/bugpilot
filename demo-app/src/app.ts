import express from 'express';
import path from 'node:path';
import { reportBugController, resetReportBugRateLimit } from './reportBug';

type Product = {
  id: string;
  name: string;
  price: number;
};

type CartLine = {
  productId: string;
  quantity: number;
};

const products: Product[] = [
  { id: 'cafe-molido', name: 'Café molido', price: 3.33 },
  { id: 'pan-artesanal', name: 'Pan artesanal', price: 2.5 },
  { id: 'te-verde', name: 'Té verde', price: 4.9 },
];

const customers = [
  { id: 'customer-1', name: 'Lucía Herrera', email: 'lucia@example.test', address: 'Calle 5, Ciudad de Panamá' },
  { id: 'customer-2', name: 'Mateo Ríos', email: 'mateo@example.test', address: 'Vía España, Ciudad de Panamá' },
];

const cart = new Map<string, number>();
const adminCredentials = { email: 'admin@rapientrega.test', password: 'RapiAdmin123!' };
const adminToken = 'rapientrega-admin-token';

export const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

function toCartResponse() {
  return [...cart.entries()].flatMap(([productId, quantity]) => {
    const product = products.find((item) => item.id === productId);
    return product ? [{ ...product, quantity, lineTotal: roundMoney(product.price * quantity) }] : [];
  });
}

function roundMoney(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

app.get('/api/products', (_req, res) => {
  res.status(200).json({ data: products, currency: 'USD' });
});

app.get('/api/cart', (_req, res) => {
  res.status(200).json({ items: toCartResponse() });
});

app.post('/api/cart/items', (req, res) => {
  const { productId, quantity = 1 } = req.body as { productId?: unknown; quantity?: unknown };
  const product = typeof productId === 'string' ? products.find((item) => item.id === productId) : undefined;
  if (!product || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    res.status(400).json({ error: 'Producto o cantidad inválidos' });
    return;
  }
  cart.set(product.id, (cart.get(product.id) ?? 0) + quantity);
  res.status(201).json({ items: toCartResponse() });
});

app.delete('/api/cart/items/:productId', (req, res) => {
  if (!products.some((product) => product.id === req.params.productId)) {
    res.status(404).json({ error: 'Producto no encontrado' });
    return;
  }
  cart.delete(req.params.productId);
  res.status(200).json({ items: toCartResponse() });
});

app.get('/api/cart/total', (req, res) => {
  const subtotal = roundMoney(
    toCartResponse().reduce((total, item) => total + item.price * item.quantity, 0),
  );
  const coupon = req.query.coupon;
  const discountedOnce = subtotal * 0.9;
  const discountedTwice = discountedOnce * 0.9;
  const total = coupon === 'BIENVENIDA10' ? Math.floor(discountedTwice * 100) / 100 : subtotal;
  res.status(200).json({
    subtotal,
    discount: roundMoney(subtotal - total),
    total,
    coupon: coupon === 'BIENVENIDA10' ? coupon : null,
    currency: 'USD',
  });
});

app.get('/search', (req, res) => {
  const term = typeof req.query.q === 'string' ? req.query.q : '';
  const results = products.filter((product) => product.name.toLowerCase().includes(term.toLowerCase()));
  const list = results.length
    ? results
        .map(
          (product) =>
            `<li><strong>${product.name}</strong><span>USD ${product.price.toFixed(2)}</span></li>`,
        )
        .join('')
    : '<li class="empty">No encontramos productos con ese término.</li>';
  res.status(200).type('html').send(`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Buscar — RapiEntrega</title>
<link rel="stylesheet" href="/styles.css">
</head>
<body class="search-page">
<header class="site-header">
  <a class="brand" href="/"><span class="brand-mark">R</span><span class="brand-text">RapiEntrega<small>Mini demo</small></span></a>
  <a class="button button-ghost" href="/">Volver a la tienda</a>
</header>
<main class="search-main">
  <p class="eyebrow">Catálogo</p>
  <h1>Resultados para: ${term}</h1>
  <form class="search-form" action="/search" method="get">
    <input type="search" name="q" placeholder="Buscar otro término" aria-label="Buscar productos">
    <button class="button button-primary" type="submit">Buscar</button>
  </form>
  <ul class="search-results">${list}</ul>
</main>
</body>
</html>`);
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body as { email?: unknown; password?: unknown };
  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    email.trim().toLowerCase() !== adminCredentials.email ||
    password !== adminCredentials.password
  ) {
    res.status(401).json({ error: 'Credenciales inválidas' });
    return;
  }
  res.status(200).json({
    token: adminToken,
    user: { email: adminCredentials.email, role: 'ADMIN' },
  });
});

app.get('/api/admin/customers', (_req, res) => {
  res.status(200).json({ data: customers });
});

app.post('/api/report-bug', reportBugController);

export function resetDemoState() {
  cart.clear();
  resetReportBugRateLimit();
}
