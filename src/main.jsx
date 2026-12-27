import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {useGalleryMotion,closeViewer} from './motion.js';
import {usePhotoArchive} from './usePhotoArchive.js';
import {prepareImage} from './galleryApi.js';
import {categories} from './seed.js';
function Icon({name,size=20}){const paths={arrow:'M4 12h15m-6-6 6 6-6 6',up:'M12 20V4m-6 6 6-6 6 6',lock:'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z',close:'M6 6l12 12M18 6 6 18',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',menu:'M3 8h18M3 16h18',upload:'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',expand:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6'};return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>}
function App(){
const archive=usePhotoArchive();
const {photos,loading,busy,error}=archive;
const [filter,setFilter]=useState('All photographs'),[viewer,setViewer]=useState(null),[admin,setAdmin]=useState(''),[menu,setMenu]=useState(false),[active,setActive]=useState('Gallery'),[pending,setPending]=useState([]),[edit,setEdit]=useState(null),[notice,setNotice]=useState(''),[feature,setFeature]=useState(0);
const wall=useRef(null), featureRef=useRef(null), input=useRef(null), featureJump=useRef(null);
const pendingRef=useRef([]), preparation=useRef(0), preparingRef=useRef(false);
const [preparing,setPreparing]=useState(false);
useEffect(()=>()=>{preparation.current++;pendingRef.current.forEach(p=>URL.revokeObjectURL(p.src))},[]);
useGalleryMotion({photos,filter,viewer,setFeature,featureJump});
const shown=filter==='All photographs'?photos:photos.filter(p=>p.category===filter);
const current=photos.find(p=>p.id===viewer);

useEffect(()=>{document.body.style.overflow=(viewer||admin)?'hidden':'';return()=>{document.body.style.overflow=''}},[viewer,admin]);
function step(n){if(!shown.length)return;let i=shown.findIndex(p=>p.id===viewer);if(i<0)i=shown.findIndex(p=>p.id===current?.id);setViewer(shown[(i+n+shown.length)%shown.length].id)}
useEffect(()=>{function key(e){if(e.key==='Escape'){if(viewer)closeViewer(setViewer);if(admin&&!busy)closeAdmin();setMenu(false)}if(viewer&&e.key==='ArrowRight')step(1);if(viewer&&e.key==='ArrowLeft')step(-1)}window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)});
useEffect(()=>{const obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');if(e.target.dataset.nav)setActive(e.target.dataset.nav)}}),{threshold:.12});document.querySelectorAll('[data-reveal],[data-nav]').forEach(e=>obs.observe(e));return()=>obs.disconnect()},[]);
function go(id){setMenu(false);document.getElementById(id)?.scrollIntoView({behavior:'smooth'})}
function selectCategory(c){setFilter(c);go('gallery')}
function pointer(e){if(e.pointerType==='touch')return;let r=e.currentTarget.getBoundingClientRect();let x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;e.currentTarget.style.setProperty('--rx',(0.5-y)*5+'deg');e.currentTarget.style.setProperty('--ry',(x-.5)*5+'deg');e.currentTarget.style.setProperty('--mx',x*100+'%');e.currentTarget.style.setProperty('--my',y*100+'%')}
function replacePending(items){pendingRef.current=items;setPending(items)}
function clearPending(){
  preparation.current++;preparingRef.current=false;setPreparing(false);
  pendingRef.current.forEach(p=>URL.revokeObjectURL(p.src));replacePending([]);
}
function closeAdmin(){clearPending();setAdmin('');setNotice('');archive.clearError()}
function removePending(index){
  const items=pendingRef.current;
  if(items[index])URL.revokeObjectURL(items[index].src);
  replacePending(items.filter((_,i)=>i!==index));
}
async function readFiles(files){
  if(preparingRef.current||busy)return;
  const selected=Array.from(files);
  const token=++preparation.current;
  preparingRef.current=true;setPreparing(true);setNotice('');
  let skipped=0,failed=0;
  try{
    for(const file of selected){
      if(token!==preparation.current)return;
      if(!file.type.startsWith('image/')){skipped++;continue}
      try{
        const prepared=await prepareImage(file);
        if(token!==preparation.current)return;
        const item={file:prepared,src:URL.createObjectURL(prepared),title:file.name.replace(/\.[^.]+$/,''),category:categories[0],description:''};
        replacePending([...pendingRef.current,item]);
      }catch{failed++}
    }
    if(skipped||failed)setNotice([skipped?skipped+' unsupported file(s) skipped.':'',failed?failed+' file(s) could not be read.':''].filter(Boolean).join(' '));
  }finally{
    if(token===preparation.current){preparingRef.current=false;setPreparing(false)}
  }
}
async function savePending(){
  if(!pendingRef.current.length||busy||preparing)return;
  setNotice('');
  try{
    const count=await archive.add([...pendingRef.current],item=>{URL.revokeObjectURL(item.src);replacePending(pendingRef.current.filter(p=>p!==item))});
    clearPending();setAdmin('dashboard');
    setNotice(count+' photograph(s) added. Everyone with the link can now see them.');
  }catch{/* The error is shown and unsent previews stay in the form. */}
}
function startEdit(photo){clearPending();archive.clearError();setNotice('');setEdit({...photo,file:null,preview:''});setViewer(null);setAdmin('edit')}
async function replaceImage(file){
  if(!file)return;
  setPreparing(true);setNotice('');
  try{
    const prepared=await prepareImage(file);
    setEdit(current=>{if(current?.preview)URL.revokeObjectURL(current.preview);return current&&{...current,file:prepared,preview:URL.createObjectURL(prepared)}});
  }catch(e){setNotice(e.message)}
  finally{setPreparing(false)}
}
async function saveEdit(){
  if(!edit||busy||preparing)return;
  try{await archive.edit(edit.id,edit);if(edit.preview)URL.revokeObjectURL(edit.preview);setAdmin('dashboard');setNotice('Changes saved for everyone.')}catch{}
}
async function deleteExisting(id){
  if(busy)return;
  const passcode=window.prompt('Deleting removes this photograph for everyone. Enter the owner passcode:');
  if(!passcode)return;
  setNotice('');
  try{await archive.remove(id,passcode);setNotice('Photograph deleted.')}catch{}
}
function openPhoto(id){setFilter('All photographs');setViewer(id)}
const featurePhotos=[photos[0],photos[4]||photos[0],photos[7]||photos[0]].filter(Boolean);
return <>
<header className="header"><div className="header-inner"><button className="mobile-toggle" aria-label="Open navigation" onClick={()=>setMenu(!menu)}><Icon name="menu"/></button><nav className={menu?'nav open':'nav'}>{['Gallery','Collections','About'].map(n=><button className={active===n?'active':''} key={n} onClick={()=>go(n.toLowerCase())}>{n}</button>)}</nav><button className="brand" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})} aria-label="Out of Pocket Gallery 2026 home">OUT OF POCKET GALLERY 2026<span>®</span></button><button className="admin-entry" onClick={()=>setAdmin('dashboard')} aria-label="Add or edit photographs"><Icon name="upload" size={17}/><span>Add photos</span></button></div></header>
<main>
<section className="hero" id="top"><div className="hero-copy"><div className="eyebrow"><i/> THE PERSONAL PHOTO ARCHIVE <i/></div><h1>Life, Captured in <em>Moments.</em></h1><p>A collection of memories, experiences and beautiful moments worth remembering.</p><button className="pill" onClick={()=>go('gallery')}>Explore Gallery <Icon name="arrow" size={17}/></button></div>
<div className="hero-mosaic">{loading&&<p className="hero-storage-status" role="status">Loading photographs…</p>}{error&&!photos.length&&<div className="hero-storage-status" role="alert">{error} <button onClick={archive.retry}>Retry</button></div>}{[photos[5],photos[0],photos[4],photos[2],photos[6]].filter(Boolean).map((p,i)=><button key={p.id} className={'hero-tile tile-'+i} onPointerMove={pointer} onClick={()=>openPhoto(p.id)}><img src={p.src} alt={p.title} fetchPriority={i===1?'high':'auto'}/><span>{p.title} <Icon name="expand" size={14}/></span></button>)}</div>
<div className="hero-foot"><span>01 / THE ARCHIVE</span><span>SCROLL TO DISCOVER <b>↓</b></span></div></section>
<section id="gallery" className="section gallery" data-nav="Gallery">{error&&!admin&&photos.length>0&&<div className="storage-status" role="alert">{error} <button onClick={archive.retry}>Retry</button></div>}<div className="section-head"><div><div className="eyebrow">01 / THE ARCHIVE</div><h2>{filter=== 'All photographs'?'The Gallery':filter}</h2></div><p>A personal selection of places, people and passing moments.</p></div>
<div className="filters" aria-label="Filter photographs">{['All photographs',...categories].map(c=><button key={c} className={filter===c?'selected':''} onClick={()=>setFilter(c)}>{c}</button>)}</div>
<div className="photo-grid">{shown.map((p,i)=><button key={p.id} className={'photo-card shape-'+(i%7)} onPointerMove={pointer} onClick={()=>setViewer(p.id)}><div className="photo-frame"><img src={p.src} alt={p.title} loading="lazy"/><span className="shine"/><span className="expand"><Icon name="expand" size={18}/></span></div><div className="photo-meta"><span>{p.title}</span><small>{p.date}</small></div></button>)}</div>{!loading&&!shown.length&&<p>No photographs in this collection yet.</p>}</section>
<section id="collections" className="section collections" data-nav="Collections"><div className="eyebrow">02 / CURATED SERIES</div><h2>Memory Collections</h2><p className="intro">A different way to wander through the archive.</p><div className="collection-list">{categories.map((c,i)=>{let ps=photos.filter(p=>p.category===c);return <button className="collection-row" key={c} onClick={()=>selectCategory(c)}><span className="index">0{i+1}</span><div className="collection-images">{ps.slice(0,2).map(p=><img key={p.id} src={p.src} alt="" loading="lazy"/>)}</div><div><h3>{c}</h3><small>{ps.length} photographs</small></div><Icon name="arrow"/></button>})}</div></section>
<section className="wall-section" ref={wall}><div className="eyebrow">03 / IMMERSIVE EXHIBITION</div><h2>The Memory Wall</h2><div className="wall-scene">{photos.slice(0,8).map((p,i)=><button key={p.id} style={{'--depth':i%3}} onClick={()=>openPhoto(p.id)}><img src={p.src} alt={p.title} loading="lazy"/></button>)}</div></section>
<section className="feature-section" ref={featureRef}><div className="eyebrow">04 / FEATURED MEMORY</div><div className="feature-image">{featurePhotos.map((p,i)=><img key={i} className={'feature-main '+(feature===i?'show':'')} src={p.src} alt={p.title} loading="lazy"/>)}{featurePhotos.slice(1).map((p,i)=><div className="feature-panels" key={p.id} aria-hidden="true">{[0,1,2].map(n=><div className="feature-panel" key={n} style={{'--panel':n}}><img src={p.src} alt="" loading="lazy"/></div>)}</div>)}<button className="feature-view" onClick={()=>featurePhotos[feature]&&openPhoto(featurePhotos[feature].id)}>View photograph <Icon name="arrow"/></button></div><h2>{['One moment. A thousand feelings.','Some days stay with us forever.','Collected moments. Timeless memories.'][feature]}</h2><div className="dots">{featurePhotos.map((p,i)=><button key={i} aria-label={'Show featured memory '+(i+1)} className={feature===i?'on':''} onClick={()=>{if(featureJump.current)featureJump.current(i);else setFeature(i)}}/>)}</div></section>
<section className="section about" id="about" data-nav="About"><img src="/photos/11.jpg" alt="A portrait from the archive" loading="lazy"/><div><div className="eyebrow">05 / ABOUT THE ARCHIVE</div><h2>A life in photographs.</h2><p>Out of Pocket Gallery began as a place to keep the little things close. The long drives, familiar faces and fleeting light that might otherwise slip away.</p><p>Every photograph here is part of an ongoing personal collection, gathered one moment at a time.</p></div></section>
<section className="closing"><div className="closing-art" aria-hidden="true">{photos.slice(1,5).map(p=><img key={p.id} src={p.src} alt="" loading="lazy"/>)}</div><div className="eyebrow">A NOTE TO REMEMBER</div><h2>Every Moment Deserves<br/>To Be Remembered.</h2><p>Life happens in moments. Here, they live a little longer.</p><button className="pill" onClick={()=>go('gallery')}>Back to Gallery <Icon name="arrow" size={17}/></button></section>
</main><footer><span>OUT OF POCKET GALLERY 2026</span><button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>Back to top <Icon name="up" size={15}/></button></footer>
{current&&<div className="overlay viewer" role="dialog" aria-modal="true" aria-label="Photograph viewer"><button className="close" onClick={()=>closeViewer(setViewer)} aria-label="Close viewer"><Icon name="close"/></button><button className="prev" onClick={()=>step(-1)} aria-label="Previous photograph"><Icon name="left"/></button><figure key={current.id}><img src={current.src} alt={current.title}/><figcaption><strong>{current.title}</strong><span>{current.description || current.place} · {current.date}</span></figcaption><button className="viewer-edit" onClick={()=>startEdit(current)}>Edit photo</button></figure><button className="next" onClick={()=>step(1)} aria-label="Next photograph"><Icon name="right"/></button></div>}
{admin&&<div className="overlay admin-overlay" role="dialog" aria-modal="true" aria-label="Gallery studio"><div className="admin-panel"><button className="admin-close" onClick={()=>{if(!busy)closeAdmin()}} aria-label="Close administration"><Icon name="close"/></button><div className="eyebrow">OUT OF POCKET GALLERY 2026 / SHARED STUDIO</div>
<><h2>{admin==='upload'?'Add photographs':admin==='edit'?'Edit photograph':'Gallery studio'}</h2>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
{admin==='dashboard'&&<><p>Everyone with the link sees the same photographs. What you add or change here is public.</p><button className="pill" onClick={()=>{clearPending();archive.clearError();setAdmin('upload');setNotice('')}}><Icon name="upload"/> Add photographs</button><div className="manage-list">{photos.map(p=><div key={p.id}><img src={p.src} alt=""/><span>{p.title}<small>{p.category}</small></span><button onClick={()=>startEdit(p)}>Edit</button><button disabled={busy} onClick={()=>deleteExisting(p.id)}>Delete</button></div>)}</div></>}
{admin==='upload'&&<><div className="drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();readFiles(e.dataTransfer.files)}}><Icon name="upload"/><p>Drop images here or choose files</p><button disabled={preparing||busy} onClick={()=>input.current.click()}>Choose images</button>{preparing&&<p role="status">Preparing previews…</p>}<input ref={input} hidden type="file" accept="image/*" multiple onChange={e=>{readFiles(e.target.files);e.target.value=''}}/></div>{pending.map((p,i)=><div className="upload-item" key={i}><img src={p.src} alt="Preview"/><Fields value={p} onChange={v=>replacePending(pendingRef.current.map((x,j)=>j===i?v:x))}/><button disabled={busy} onClick={()=>removePending(i)}>Remove</button></div>)}<button className="pill" disabled={!pending.length||busy||preparing} onClick={savePending}>{busy?'Saving…':'Save photographs'}</button><button disabled={busy} onClick={()=>{clearPending();archive.clearError();setAdmin('dashboard')}}>Cancel</button></>}
{admin==='edit'&&edit&&<><img className="edit-preview" src={edit.preview||edit.src} alt=""/><label>Replace photograph<input type="file" accept="image/*" onChange={e=>{replaceImage(e.target.files[0]);e.target.value=''}}/></label><Fields value={edit} onChange={setEdit}/><button className="pill" disabled={busy||preparing} onClick={saveEdit}>{busy?'Saving…':'Save changes'}</button><button disabled={busy} onClick={()=>{clearPending();archive.clearError();setAdmin('dashboard')}}>Cancel</button></>}</></div></div>}
</>}
function Fields({value,onChange}){return <div className="fields"><label>Title<input value={value.title} onChange={e=>onChange({...value,title:e.target.value})}/></label><label>Description<textarea value={value.description||''} onChange={e=>onChange({...value,description:e.target.value})}/></label><label>Collection<select value={value.category} onChange={e=>onChange({...value,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label></div>}
createRoot(document.getElementById('root')).render(<App/>);









