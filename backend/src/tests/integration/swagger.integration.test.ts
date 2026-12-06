import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../app';

describe('GET /api/docs', () => {
  it('serves the OpenAPI document through Swagger UI', async () => {
    const response = await request(app).get('/api/docs').redirects(1).expect(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).toContain('Swagger UI');
    const initializer = await request(app).get('/api/docs/swagger-ui-init.js').expect(200);
    expect(initializer.text).toContain('BugPilot API');
    await request(app).get('/api/docs/swagger-ui.css').expect(200);
  });
});
