import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, resetDemoState } from '../src/app';

beforeEach(() => resetDemoState());

describe('catálogo y carrito', () => {
  it('lista productos y calcula el total sin cupón', async () => {
    const catalog = await request(app).get('/api/products').expect(200);
    expect(catalog.body.data).toHaveLength(3);
    await request(app).post('/api/cart/items').send({ productId: 'cafe-molido' }).expect(201);
    await request(app).post('/api/cart/items').send({ productId: 'pan-artesanal' }).expect(201);
    const total = await request(app).get('/api/cart/total').expect(200);
    expect(total.body).toMatchObject({ subtotal: 5.83, discount: 0, total: 5.83, currency: 'USD' });
  });

  it('permite agregar, acumular y quitar productos y valida el producto', async () => {
    await request(app).post('/api/cart/items').send({ productId: 'te-verde', quantity: 2 }).expect(201);
    const added = await request(app).post('/api/cart/items').send({ productId: 'te-verde', quantity: 1 }).expect(201);
    expect(added.body.items[0]).toMatchObject({ id: 'te-verde', quantity: 3, lineTotal: 14.7 });
    const removed = await request(app).delete('/api/cart/items/te-verde').expect(200);
    expect(removed.body.items).toEqual([]);
    await request(app).post('/api/cart/items').send({ productId: 'missing' }).expect(400);
  });

  it.skip('bug plantado: aplica una vez el cupón y redondea a dos decimales', async () => {
    await request(app).post('/api/cart/items').send({ productId: 'cafe-molido' }).expect(201);
    await request(app).post('/api/cart/items').send({ productId: 'pan-artesanal' }).expect(201);
    const response = await request(app).get('/api/cart/total?coupon=BIENVENIDA10').expect(200);
    expect(response.body).toMatchObject({ subtotal: 5.83, discount: 0.58, total: 5.25, currency: 'USD' });
  });
});

describe('búsqueda HTML', () => {
  it('renderiza resultados normales', async () => {
    const response = await request(app).get('/search?q=Café').expect(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).toContain('Café molido');
  });

  it.skip('bug plantado: escapa el término HTML reflejado', async () => {
    const response = await request(app).get('/search?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E').expect(200);
    expect(response.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('login y datos de clientes', () => {
  it('acepta las credenciales de demostración y rechaza las incorrectas', async () => {
    const login = await request(app)
      .post('/api/login')
      .send({ email: 'ADMIN@rapientrega.test', password: 'RapiAdmin123!' })
      .expect(200);
    expect(login.body).toMatchObject({ token: 'rapientrega-admin-token', user: { role: 'ADMIN' } });
    await request(app).post('/api/login').send({ email: 'admin@rapientrega.test', password: 'wrong' }).expect(401);
  });

  it('devuelve datos de clientes a una sesión administrativa', async () => {
    const login = await request(app)
      .post('/api/login')
      .send({ email: 'admin@rapientrega.test', password: 'RapiAdmin123!' })
      .expect(200);
    const response = await request(app)
      .get('/api/admin/customers')
      .set('Authorization', `Bearer ${login.body.token}`)
      .expect(200);
    expect(response.body.data[0]).toMatchObject({ email: 'lucia@example.test', address: 'Calle 5, Ciudad de Panamá' });
  });

  it.skip('bug plantado: exige sesión antes de devolver datos de clientes', async () => {
    const response = await request(app).get('/api/admin/customers').expect(401);
    expect(response.body).toEqual({ error: 'No autenticado' });
  });
});
