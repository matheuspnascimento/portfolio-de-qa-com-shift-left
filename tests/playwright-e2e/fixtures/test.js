import { test as base, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ApiClient } from './api-client.js';
import { App } from '../pages/app.js';

/**
 * Semeia a sessão no sessionStorage. O addInitScript roda a CADA navegação; o marcador
 * impede que o token seja regravado depois de um logout (ou de um 401).
 */
export async function signIn(page, user) {
  await page.addInitScript(
    ({ token, name }) => {
      if (window.sessionStorage.getItem('e2e.seeded')) return;
      window.sessionStorage.setItem('e2e.seeded', '1');
      window.sessionStorage.setItem('lojaqa.token', token);
      window.sessionStorage.setItem('lojaqa.userName', name);
    },
    { token: user.token, name: user.name },
  );
}

export const test = base.extend({
  api: async ({ request }, use) => {
    await use(new ApiClient(request));
  },
  user: async ({ api }, use) => {
    await use(await api.createUser());
  },
  app: async ({ page }, use) => {
    await use(new App(page));
  },
  /** App já autenticado como `user`. */
  loggedApp: async ({ page, user }, use) => {
    await signIn(page, user);
    await use(new App(page));
  },
  createProduct: async ({ api }, use) => {
    await use((options) => api.createProduct(options));
  },
  /** Falha apenas em violações serious/critical de WCAG 2.1 A/AA (CA09.1). */
  checkA11y: async ({ page }, use) => {
    await use(async (screen) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const blocking = violations
        .filter((v) => ['serious', 'critical'].includes(v.impact))
        .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')) }));
      expect.soft(blocking, `acessibilidade: ${screen}`).toEqual([]);
    });
  },
});

export { expect };
