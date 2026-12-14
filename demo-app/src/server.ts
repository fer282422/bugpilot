import { app } from './app';

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, () => {
  const address = server.address();
  if (address && typeof address !== 'string') {
    process.stdout.write(`RapiEntrega Mini está disponible en http://localhost:${address.port}.\n`);
  }
});
