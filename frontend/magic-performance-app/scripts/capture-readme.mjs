import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Run against the local Vite server. API fixtures stay inside this browser context.
const baseURL = process.env.SCREENSHOT_BASE_URL ?? 'http://127.0.0.1:4173';
if (!['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname)) {
  throw new Error('Screenshots must use a local development server.');
}
const output = fileURLToPath(new URL('../../../docs/screenshots/', import.meta.url));
await mkdir(output, { recursive: true });
const timestamp = '2026-11-30T12:00:00.000Z';
const member = {
  id: 'demo-member', role: 'member', email: 'alex@example.com',
  firstName: 'Alex', lastName: 'Demo', birthDate: '1995-06-15', avatarUrl: '',
  weeklyLimit: 3, isActive: true, createdAt: timestamp, updatedAt: timestamp,
  defaultSchedule: [{ day: 'monday', time: '18:00' }, { day: 'wednesday', time: '18:00' }],
};
const users = [member, ...['Sofía García', 'Lucas Pérez', 'Valentina López', 'Mateo Ruiz'].map((name, i) => ({
  ...member, id: `demo-${i}`, firstName: name.split(' ')[0], lastName: name.split(' ')[1],
  email: `member${i + 1}@example.com`,
}))];
const admin = { ...member, id: 'demo-admin', role: 'admin', firstName: 'Equipo', lastName: 'Demo', email: 'admin@example.com' };
const weeklySlots = {
  id: 'weekly-slots', type: 'weeklySlots', defaultCapacity: 12,
  availableSlots: { monday: ['08:00', '18:00', '19:00'], wednesday: ['08:00', '18:00', '19:00'], friday: ['08:00', '18:00'] },
};
const upcoming = ['2026-11-30', '2026-12-02'].map(date => ({
  date, time: '18:00', slotKey: `${date}|18:00`, movementType: 'enroll',
}));
const bookings = [2, 4, 6, 9, 11, 13, 16, 18, 20, 23, 25, 27, 30].map((day, i) => ({
  id: `booking-${i}`, date: `2026-11-${String(day).padStart(2, '0')}`,
  day: ['Lunes', 'Miércoles', 'Viernes'][i % 3], time: '18:00',
  status: day === 20 ? 'cancelled' : day === 30 ? 'confirmed' : 'completed',
}));

const browser = await chromium.launch({ channel: process.env.SCREENSHOT_CHANNEL || undefined });
try {
  for (const shot of [
    { name: 'login-mobile', path: '/login', mobile: true },
    { name: 'home-mobile', path: '/home', mobile: true, user: member },
    { name: 'activity-mobile', path: '/activity', mobile: true, user: member },
    { name: 'settings-dark-mobile', path: '/settings', mobile: true, user: member, dark: true },
    { name: 'home-desktop', path: '/home', user: member },
    { name: 'admin-users-desktop', path: '/admin/users', user: admin },
  ]) {
    const context = await browser.newContext({
      viewport: shot.mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 },
      deviceScaleFactor: 1, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires',
      isMobile: Boolean(shot.mobile), hasTouch: Boolean(shot.mobile), serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    await page.clock.setFixedTime(new Date(timestamp));
    await page.addInitScript(({ user, dark, timestamp }) => {
      if (user) sessionStorage.setItem('authenticatedUser', JSON.stringify(user));
      localStorage.setItem('magic-performance-settings', JSON.stringify({ theme: dark ? 'dark' : 'light' }));
      localStorage.setItem('pwa-banner-dismissed', String(new Date(timestamp).getTime()));
    }, { user: shot.user, dark: shot.dark, timestamp });
    await page.route('**/api/**', async route => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace(/^\/api/, '');
      let data;
      if (path === '/users/me/upcoming-bookings') data = upcoming;
      else if (path === '/users/me/bookings') data = bookings;
      else if (path === '/settings/weekly-slots') data = weeklySlots;
      else if (path === '/users') data = users;
      else if (path.startsWith('/notifications/') || path === '/exceptions') data = [];
      else if (path === '/roster/slots') data = Object.entries(weeklySlots.availableSlots).flatMap(([day, times]) => times.map(time => ({
        day, time, capacity: 12, totalUsers: users.length,
        enrolled: users.map(user => ({ id: user.id, name: `${user.firstName} ${user.lastName}` })),
      })));
      else if (path === `/users/${shot.user?.id}` || path === '/users/me') data = shot.user;
      else {
        failures.push(`Missing screenshot fixture: ${path}`);
        return route.fulfill({ status: 501, json: { error: 'Missing screenshot fixture' } });
      }
      await route.fulfill({ json: { data, timestamp, version: '1.0.0' } });
    });
    await page.goto(`${baseURL}${shot.path}`);
    if (shot.user) await page.locator('.MuiBottomNavigation-root').waitFor({ state: 'visible', timeout: 120_000 });
    else await page.getByRole('button', { name: /iniciar sesi[oó]n|ingresar/i }).waitFor({ state: 'visible', timeout: 120_000 });
    await page.getByRole('status', { name: 'Loading Magic Performance application' }).waitFor({ state: 'hidden' });
    await page.waitForLoadState('networkidle');
    if (shot.dark) {
      await page.getByRole('button', { name: 'Tema Oscuro' }).click();
      await page.locator('html.dark').waitFor();
    }
    await page.evaluate(() => document.fonts.ready);
    if (new URL(page.url()).pathname !== shot.path) throw new Error(`Unexpected redirect: ${page.url()}`);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push('Horizontal overflow');
    if (failures.length) throw new Error(`${shot.name}: ${failures.join('; ')}`);
    await page.screenshot({ path: `${output}/${shot.name}.png`, animations: 'disabled' });
    console.log(`Captured ${shot.name}`);
    await context.close();
  }
} finally {
  await browser.close();
}
