import { createApp } from './app.js';

const port = Number(process.env.PORT || 3000);
const enableTestSupport = process.env.ENABLE_TEST_SUPPORT === 'true';
const password = process.env.ADMIN_PASSWORD;
const admin = password ? { email: process.env.ADMIN_EMAIL || 'admin@lojaqa.test', password } : undefined;

createApp({ enableTestSupport, admin }).listen(port, (error) => {
  if (error) throw error;
  console.log(`LojaQA em http://localhost:${port}`);
  if (enableTestSupport) console.log('Suporte a testes HABILITADO (não use em produção).');
});
