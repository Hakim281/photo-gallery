// Drives the real interface in isolated browser profiles against the local file store.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const port = 5199;
const url = `http://localhost:${port}`;
const key = 'test-studio-key';
const chrome = [
  process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
].find(file => file && existsSync(file));
assert(chrome, 'Chrome was not found. Set CHROME_PATH.');

const data = await mkdtemp(path.join(tmpdir(), 'gallery-test-'));
let server;

async function start() {
  server = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], {
    cwd: root, env: {...process.env, GALLERY_DEV_DIR: data, GALLERY_ADMIN_KEY: key}, stdio: ['ignore', 'ignore', 'inherit']
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${url}/api/gallery`).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('The dev server did not start.');
}
const stop = () => new Promise(resolve => { server.once('exit', resolve); server.kill(); });

const step = async (name, run) => { await run(); console.log(`ok  ${name}`); };
const browser = await chromium.launch({executablePath: chrome});

async function profile() {
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => { console.error(error); process.exitCode = 1; });
  await page.goto(url);
  return page;
}
const png = async (page, color) => Buffer.from(await page.evaluate(fill => {
  const canvas = Object.assign(document.createElement('canvas'), {width: 600, height: 400});
  const context = canvas.getContext('2d');
  context.fillStyle = fill;
  context.fillRect(0, 0, 600, 400);
  return canvas.toDataURL('image/png').split(',')[1];
}, color), 'base64');

try {
  await start();
  const alice = await profile();
  const bob = await profile();

  await step('a visitor publishes photos with captions and a new moment', async () => {
    await alice.getByRole('button', {name: 'Contribute', exact: true}).click();
    await alice.locator('input[type=file]').setInputFiles([
      {name: 'one.png', mimeType: 'image/png', buffer: await png(alice, '#38605a')},
      {name: 'two.png', mimeType: 'image/png', buffer: await png(alice, '#c98b5a')}
    ]);
    await alice.locator('.queue textarea').nth(1).fill('Second ferry');
    await alice.locator('.queue textarea').nth(0).fill('First ferry');
    await alice.locator('[name=moment]').selectOption('new');
    await alice.locator('[name=momentTitle]').fill('Harbour');
    await alice.locator('[name=by]').fill('Wanjiru');
    await alice.getByRole('button', {name: 'Publish 2 photos'}).click();
    await alice.locator('.print figcaption', {hasText: 'Second ferry'}).waitFor();
    assert.equal(await alice.locator('dialog').count(), 0);
  });

  await step('another browser sees them, with working images', async () => {
    await bob.reload();
    await bob.locator('.print figcaption', {hasText: 'First ferry'}).waitFor();
    await bob.getByRole('button', {name: /Harbour/}).click();
    assert.equal(await bob.locator('.print').count(), 2);
    await bob.waitForFunction(() => [...document.querySelectorAll('.print img')].every(i => i.naturalWidth === 600));
  });

  await step('the viewer opens and moves with the keyboard', async () => {
    await bob.locator('.print button').first().click();
    const before = await bob.locator('.viewer .caption').textContent();
    await bob.keyboard.press('ArrowRight');
    assert.notEqual(await bob.locator('.viewer .caption').textContent(), before);
    await bob.keyboard.press('Escape');
    await bob.locator('.viewer').waitFor({state: 'detached'});
  });

  await step('the server refuses deletes without the key, fake images and oversized files', async () => {
    const {photos: [photo]} = await (await fetch(`${url}/api/gallery`)).json();
    assert.equal((await fetch(`${url}/api/gallery?photo=${photo.id}`, {method: 'DELETE'})).status, 401);
    const send = bytes => {
      const form = new FormData();
      form.set('image', new Blob([bytes], {type: 'image/png'}), 'x.png');
      return fetch(`${url}/api/gallery?action=photo`, {method: 'POST', body: form});
    };
    assert.equal((await send('<script>alert(1)</script>')).status, 415);
    assert.equal((await send(new Uint8Array(4 * 1024 * 1024 + 1))).status, 413);
    assert.equal((await fetch(`${url}/api/gallery?image=../../package.json`)).status, 404);
  });

  await step('anyone can edit, and deleting needs the right key', async () => {
    await bob.getByRole('button', {name: 'Edit gallery'}).click();
    const edited = bob.getByRole('form', {name: 'First ferry'});
    await edited.locator('[name=caption]').fill('Morning ferry');
    await edited.getByRole('button', {name: 'Save'}).click();
    await bob.getByRole('form', {name: 'Morning ferry'}).getByRole('button', {name: 'Saved'}).waitFor();
    assert.equal(await bob.getByRole('button', {name: 'Delete photo'}).count(), 0);
    await bob.locator('[name=key]').fill('wrong');
    await bob.getByRole('button', {name: 'Unlock deleting'}).click();
    await bob.getByText('That studio key is not right.').waitFor();
    await bob.locator('[name=key]').fill(key);
    await bob.getByRole('button', {name: 'Unlock deleting'}).click();
    const doomed = bob.getByRole('form', {name: 'Second ferry'});
    await doomed.getByRole('button', {name: 'Delete photo'}).click();
    await doomed.getByRole('button', {name: 'Delete for good'}).click();
    await doomed.waitFor({state: 'detached'});
  });

  await step('photos saved in this browser can be imported for review', async () => {
    await alice.evaluate(() => new Promise((resolve, reject) => {
      const open = indexedDB.open('old-gallery', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('photos', {keyPath: 'id'});
      open.onerror = reject;
      open.onsuccess = () => document.createElement('canvas').toBlob(blob => {
        const tx = open.result.transaction('photos', 'readwrite');
        tx.objectStore('photos').put({id: 1, caption: 'From the old site', blob});
        tx.oncomplete = () => { open.result.close(); resolve(); };
      });
    }));
    await alice.getByRole('button', {name: 'Contribute', exact: true}).click();
    await alice.getByRole('button', {name: 'Import photos from this browser'}).click();
    await alice.waitForFunction(() => document.querySelector('.queue textarea')?.value === 'From the old site');
    assert.equal((await (await fetch(`${url}/api/gallery`)).json()).photos.length, 1, 'import must not publish');
  });

  await step('everything survives a server restart', async () => {
    await stop();
    await start();
    const carol = await profile();
    await carol.locator('.print figcaption', {hasText: 'Morning ferry'}).waitFor();
    await carol.getByRole('button', {name: /Harbour/}).waitFor();
    assert.equal(await carol.locator('.print').count(), 1);
  });
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server.exitCode === null) await stop();
  await rm(data, {recursive: true, force: true});
}
