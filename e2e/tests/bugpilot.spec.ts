import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const admin = { email: 'admin@bugpilot.dev', password: 'Admin123!', name: 'Admin BugPilot' };
const ana = { email: 'ana@bugpilot.dev', password: 'Dev12345!', name: 'Ana García' };

async function submitLogin(page: Page, email: string, password: string) {
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel(/^Contraseña/).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
}

async function signIn(page: Page, user: typeof admin) {
  await page.goto('/login');
  await submitLogin(page, user.email, user.password);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('banner')).toContainText(user.name);
}

async function createBug(page: Page, title: string, priority: 'CRITICA' | 'ALTA') {
  await page.goto('/bugs/new');
  await page.getByLabel('Título').fill(title);
  await page.getByLabel('Descripción').fill('Incidencia registrada durante la prueba E2E.');
  await page.getByLabel('Prioridad').selectOption(priority);
  await page.getByRole('button', { name: 'Crear bug' }).click();

  await expect(page).toHaveURL(/\/bugs\/\d+$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByLabel('Estado: Abierto')).toBeVisible();
  return new URL(page.url()).pathname;
}

test('flujo principal: admin crea y asigna, Ana resuelve y admin cierra', async ({
  page,
  browser,
  baseURL,
}) => {
  // AC-01.6, AC-04.5, AC-06.3, AC-08.1, AC-09.2, AC-09.3, AC-10.1,
  // AC-11.6, AC-12.5 y AC-13.5.
  test.setTimeout(60_000);
  const title = `Bug crítico E2E ${randomUUID()}`;
  const comment = 'Reproduje el problema y verifiqué la corrección en Chromium.';
  await signIn(page, admin);

  const bugPath = await createBug(page, title, 'CRITICA');
  await expect(page.getByLabel('Prioridad: Crítica')).toBeVisible();
  await page.getByLabel('Responsable').selectOption({ label: ana.name });
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('definition').filter({ hasText: ana.name })).toBeVisible();

  const anaContext = await browser.newContext({ baseURL });
  try {
    const devPage = await anaContext.newPage();
    await signIn(devPage, ana);
    await devPage.getByRole('link', { name: title }).click();
    await expect(devPage).toHaveURL(bugPath);
    const startWork = devPage.getByRole('button', { name: 'Pasar a En progreso' });
    await expect(startWork).toBeVisible();
    await expect(devPage.getByRole('button', { name: 'Editar', exact: true })).toHaveCount(0);
    await expect(devPage.getByLabel('Responsable')).toHaveCount(0);
    await expect(devPage.getByRole('button', { name: 'Cerrar bug' })).toHaveCount(0);

    await startWork.click();
    await devPage.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
    await expect(devPage.getByLabel('Estado: En progreso')).toBeVisible();

    const commentField = devPage.getByLabel('Nuevo comentario');
    await commentField.fill(comment);
    await devPage.getByRole('button', { name: 'Comentar', exact: true }).click();
    const postedComment = devPage.getByRole('listitem').filter({ hasText: comment });
    await expect(postedComment).toContainText(ana.name);
    await expect(postedComment.getByRole('time')).toBeVisible();
    await expect(commentField).toHaveValue('');

    await devPage.getByRole('button', { name: 'Marcar como resuelto' }).click();
    await devPage.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
    await expect(devPage.getByLabel('Estado: Resuelto')).toBeVisible();
  } finally {
    await anaContext.close();
  }

  const dashboardLink = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', {
    name: 'Dashboard',
  });
  const closedCount = page
    .getByRole('table', { name: 'Bugs por estado' })
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'Cerrado', exact: true }) })
    .getByRole('cell');
  const bugLink = page.getByRole('link', { name: title });

  await dashboardLink.click();
  const initialClosed = Number(await closedCount.innerText());
  await bugLink.click();
  await expect(page.getByLabel('Estado: Resuelto')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar bug' }).click();
  const closeDialog = page.getByRole('dialog', { name: 'Cerrar bug' });
  await closeDialog.getByRole('button', { name: 'Cerrar bug' }).click();
  await expect(page.getByLabel('Estado: Cerrado')).toBeVisible();

  await page.getByRole('tab', { name: 'Historial' }).click();
  const history = page.getByRole('tabpanel', { name: 'Historial' }).getByRole('listitem');
  for (const [change, actor] of [
    [`Asignado: (sin asignar) → ${ana.name}`, admin.name],
    ['Estado: Abierto → En progreso', ana.name],
    ['Estado: En progreso → Resuelto', ana.name],
    ['Estado: Resuelto → Cerrado', admin.name],
  ]) {
    const entry = history.filter({ hasText: change });
    await expect(entry).toContainText(actor);
    await expect(entry.getByRole('time')).toBeVisible();
  }

  await dashboardLink.click();
  await expect(closedCount).toHaveText(String(initialClosed + 1));
  await expect(bugLink).toHaveAttribute('href', bugPath);
  const recentBug = page.getByRole('listitem').filter({ has: bugLink });
  await expect(recentBug.getByLabel('Estado: Cerrado')).toBeVisible();
});

test('AC-09.1: Ana recibe el aviso 409 al intentar avanzar un bug sin asignar', async ({ page }) => {
  await signIn(page, ana);
  const bugPath = await createBug(page, `Bug sin asignar E2E ${randomUUID()}`, 'ALTA');
  await expect(page.getByRole('definition').filter({ hasText: /^Sin asignar$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Pasar a En progreso' }).click();

  const dialog = page.getByRole('dialog', { name: 'Cambiar estado' });
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        candidate.request().method() === 'PATCH' &&
        new URL(candidate.url()).pathname === `/api${bugPath}/status`,
    ),
    dialog.getByRole('button', { name: 'Confirmar' }).click(),
  ]);

  expect(response.status()).toBe(409);
  expect(await response.json()).toMatchObject({ error: { code: 'ASSIGNEE_REQUIRED' } });
  await expect(page.getByRole('alert')).toHaveText(/El bug debe estar asignado/);
  await expect(dialog).toBeVisible();
  await expect(page.getByLabel('Estado: Abierto')).toBeVisible();
});

test('AC-03.5: Ana vuelve al dashboard con un aviso al abrir /admin/users', async ({ page }) => {
  await signIn(page, ana);
  await page.goto('/admin/users');

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'No tienes permiso para acceder a esa sección.' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Usuarios', exact: true })).toHaveCount(0);
});

test('AC-03.4, AC-01.6: la ruta protegida exige sesión y el login inválido avisa', async ({
  page,
}) => {
  await page.goto('/bugs');
  await expect(page).toHaveURL('/login');
  await submitLogin(page, ana.email, 'Incorrecta123!');

  await expect(page.getByRole('alert')).toHaveText(/Credenciales inválidas/);
  await expect(page).toHaveURL('/login');
});
