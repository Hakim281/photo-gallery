import {useCallback,useEffect,useRef,useState} from 'react';
import {listPhotos,addPhoto,updatePhoto,deletePhoto} from './galleryApi.js';

const REFRESH_MS=30000;

export function usePhotoArchive(){
  const [photos,setPhotos]=useState([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const snapshot=useRef('');
  const latest=useRef(0);

  // Only update when something changed, so the scroll animations are not rebuilt for nothing.
  const refresh=useCallback(async()=>{
    const request=++latest.current;
    const next=await listPhotos();
    if(request!==latest.current)return;
    const text=JSON.stringify(next);
    if(text!==snapshot.current){snapshot.current=text;setPhotos(next)}
    setError('');
  },[]);
  const load=useCallback(()=>refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false)),[refresh]);

  // Pick up other people's uploads and edits.
  useEffect(()=>{
    load();
    const check=()=>{if(document.visibilityState==='visible')refresh().catch(()=>{})};
    const timer=setInterval(check,REFRESH_MS);
    document.addEventListener('visibilitychange',check);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',check)};
  },[load,refresh]);

  async function change(operation){
    setBusy(true);setError('');
    try{
      const result=await operation();
      await refresh().catch(()=>{});
      return result;
    }catch(e){
      await refresh().catch(()=>{});
      setError(e.message);
      throw e;
    }finally{setBusy(false)}
  }
  return {photos,loading,busy,error,clearError:()=>setError(''),retry:load,
    // One request per photograph; onSaved lets the form drop each one as it lands.
    add:(items,onSaved)=>change(async()=>{for(const item of items){await addPhoto(item);onSaved(item)}return items.length}),
    edit:(id,fields)=>change(()=>updatePhoto(id,fields)),
    remove:(id,passcode)=>change(()=>deletePhoto(id,passcode))};
}
