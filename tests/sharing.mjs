// Run `OWNER_PASSCODE=test-pass pnpm dev --port 5189` first. Uses only the local test store.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const url=process.env.SITE_URL||'http://localhost:5189/';
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const errors=[];
async function visitor(width=1280){
  const page=await (await browser.newContext({viewport:{width,height:800}})).newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.locator('.photo-card').first().waitFor();
  return page;
}
const openStudio=page=>page.getByRole('button',{name:'Add or edit photographs'}).click();
const card=(page,name)=>page.locator('.photo-card').filter({hasText:name});
const loaded=async(page,name)=>{
  const img=card(page,name).locator('img');
  await img.scrollIntoViewIfNeeded();
  await page.waitForFunction(el=>el.complete&&el.naturalWidth>0,await img.elementHandle());
  return img.getAttribute('src');
};
const title='Shared '+Date.now();
try{
  const a=await visitor();
  await openStudio(a);
  await a.getByRole('button',{name:'Add photographs'}).click();
  await a.locator('input[type=file]').setInputFiles(path.join(root,'public/photos/2.jpg'));
  await a.getByRole('textbox',{name:'Title'}).fill(title);
  await a.getByRole('button',{name:'Save photographs'}).click();
  await a.getByText('1 photograph(s) added.',{exact:false}).waitFor();

  const b=await visitor(390);
  const first=await loaded(b,title);
  assert.ok(first.startsWith('/api/image/'));
  console.log('PASS: a second visitor sees the upload');

  await card(b,title).click();
  await b.getByRole('button',{name:'Edit photo',exact:true}).click();
  await b.getByRole('textbox',{name:'Title'}).fill(title+' edited');
  await b.locator('.admin-panel input[type=file]').setInputFiles(path.join(root,'public/photos/7.jpg'));
  await b.waitForFunction(()=>document.querySelector('.edit-preview')?.src.startsWith('blob:'));
  await b.getByRole('button',{name:'Save changes'}).click();
  await b.getByText('Changes saved for everyone.').waitFor();
  await a.reload();
  assert.notEqual(await loaded(a,title+' edited'),first);
  console.log('PASS: edits and a replaced picture reach the first visitor');

  await openStudio(a);
  const row=a.locator('.manage-list > div').filter({hasText:title});
  a.once('dialog',d=>d.accept('wrong'));
  await row.getByRole('button',{name:'Delete',exact:true}).click();
  await a.getByText('Incorrect owner passcode.').waitFor();
  a.once('dialog',d=>d.accept('test-pass'));
  await row.getByRole('button',{name:'Delete',exact:true}).click();
  await a.getByText('Photograph deleted.').waitFor();
  await b.reload();
  await b.locator('.photo-card').first().waitFor();
  assert.equal(await card(b,title).count(),0);
  console.log('PASS: only the passcode can delete');

  const post=(headers)=>fetch(new URL('/api/photos',url),{method:'POST',headers:{'content-type':'application/json',...headers},
    body:JSON.stringify({category:'Adventures',image:Buffer.from('<svg onload=alert(1)>').toString('base64')})});
  assert.equal((await post()).status,415);
  assert.equal((await post({origin:'https://other.example'})).status,403);
  console.log('PASS: non-images and other-site posts are refused');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
