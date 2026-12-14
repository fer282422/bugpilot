import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';

describe('página web de la tienda', () => {
  it('sirve la tienda estática con el botón de reporte', async () => {
    const response = await request(app).get('/').expect(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).toContain('RapiEntrega');
    expect(response.text).toContain('Reportar bug');
    expect(response.text).toContain('BIENVENIDA10');
  });

  it('sirve la hoja de estilos y el script de la tienda', async () => {
    await request(app).get('/styles.css').expect(200).expect('Content-Type', /text\/css/);
    await request(app).get('/app.js').expect(200).expect('Content-Type', /javascript/);
  });
});
