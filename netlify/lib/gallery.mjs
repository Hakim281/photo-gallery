import {getStore} from '@netlify/blobs';
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {categories,initial} from '../../src/seed.js';

const MAX_BYTES=3*1024*1024;
// Strong consistency: an upload must be visible to the next visitor straight away.
const store=()=>getStore({name:'gallery',consistency:'strong'});

export const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
class Problem extends Error{constructor(status,message){super(message);this.status=status}}
export const handle=work=>async(req,context)=>{
  try{return await work(req,context)}
  catch(error){
    if(error instanceof Problem)return json({error:error.message},error.status);
    console.error(error);
    return json({error:'The gallery could not complete that. Please try again.'},500);
  }
};

const seeds=()=>initial.map(({src,...p},i)=>({...p,id:String(p.id),src,order:i}));

// Every photo is its own record, so two people saving at once cannot overwrite each other's uploads.
export async function listPhotos(){
  const s=store();
  const {blobs}=await s.list({prefix:'records/'});
  const saved=await Promise.all(blobs.map(b=>s.get(b.key,{type:'json'})));
  const all=new Map(seeds().map(p=>[p.id,p]));
  for(const record of saved)if(record)all.set(record.id,record);
  return [...all.values()].filter(p=>!p.deleted).sort((a,b)=>a.order-b.order);
}
async function findPhoto(id){
  const photo=await store().get('records/'+id,{type:'json'})||seeds().find(p=>p.id===id);
  if(!photo||photo.deleted)throw new Problem(404,'That photograph no longer exists.');
  return photo;
}

function text(body,name,max,fallback){
  const value=body[name];
  return typeof value==='string'?value.trim().slice(0,max):fallback;
}
// Trust the file's first bytes, never the name or type the sender claims.
function imageType(bytes){
  if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'image/jpeg';
  if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
  if(bytes.toString('latin1',0,4)==='RIFF'&&bytes.toString('latin1',8,12)==='WEBP')return 'image/webp';
  return null;
}
// Photographs arrive as base64 text inside the JSON request.
async function saveImage(encoded){
  if(!encoded)return null;
  if(typeof encoded!=='string'||encoded.length>Math.ceil(MAX_BYTES/3)*4)throw new Problem(413,'That photograph is too large.');
  const bytes=Buffer.from(encoded,'base64');
  const type=imageType(bytes);
  if(!type)throw new Problem(415,'Only JPEG, PNG or WebP photographs can be uploaded.');
  const key=randomUUID();
  await store().set('images/'+key,new Blob([bytes],{type}),{metadata:{type}});
  return {src:'/api/image/'+key,fingerprint:createHash('sha256').update(bytes).digest('hex')};
}
async function readBody(req){
  // Stops another website from posting into the gallery through a visitor's browser.
  const origin=req.headers.get('origin');
  if(origin&&new URL(origin).host!==new URL(req.url).host)throw new Problem(403,'Uploads are only accepted from this website.');
  if(!req.headers.get('content-type')?.startsWith('application/json'))throw new Problem(415,'The upload could not be read.');
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=='object')throw new Problem(400,'The upload could not be read.');
  return body;
}
function category(value){
  if(!categories.includes(value))throw new Problem(400,'Choose a collection from the list.');
  return value;
}

export async function addPhoto(req){
  const body=await readBody(req);
  const collection=category(body.category);
  const image=await saveImage(body.image);
  if(!image)throw new Problem(400,'Choose a photograph to upload.');
  const id=randomUUID(),now=Date.now();
  const photo={id,...image,title:text(body,'title',120,'')||'Untitled',description:text(body,'description',600,''),
    category:collection,place:'Shared archive',
    date:new Date(now).toLocaleDateString('en',{month:'long',year:'numeric'}),order:now};
  await store().setJSON('records/'+id,photo);
  return photo;
}
export async function editPhoto(id,req){
  const photo=await findPhoto(id);
  const body=await readBody(req);
  const image=await saveImage(body.image);
  // The previous image file is kept in storage, so a bad replacement can be recovered.
  const next={...photo,...image,
    title:text(body,'title',120,photo.title)||photo.title,
    description:text(body,'description',600,photo.description),
    category:category(body.category??photo.category)};
  await store().setJSON('records/'+id,next);
  return next;
}
export async function deletePhoto(id,req){
  const secret=Netlify.env.get('OWNER_PASSCODE');
  if(!secret)throw new Problem(403,'Deleting is switched off until the owner sets a passcode.');
  const digest=v=>createHash('sha256').update(v).digest();
  let given='';
  try{given=decodeURIComponent(req.headers.get('x-owner-passcode')||'')}catch{}
  if(!timingSafeEqual(digest(given),digest(secret)))throw new Problem(403,'Incorrect owner passcode.');
  const photo=await findPhoto(id);
  // Marked as deleted rather than erased; this also hides sample photographs.
  await store().setJSON('records/'+id,{...photo,deleted:true});
}
export async function readImage(key){
  if(!/^[0-9a-f-]{36}$/.test(key))throw new Problem(404,'Not found.');
  const entry=await store().getWithMetadata('images/'+key,{type:'arrayBuffer'});
  if(!entry)throw new Problem(404,'Not found.');
  return new Response(entry.data,{headers:{'Content-Type':entry.metadata.type,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=31536000, immutable'}});
}
