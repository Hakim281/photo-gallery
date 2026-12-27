async function call(path,options){
  let response;
  try{response=await fetch(path,options)}
  catch{throw new Error('Could not reach the gallery. Check your connection and retry.')}
  if(response.status===429)throw new Error('Too many changes at once. Wait a minute, then retry.');
  const body=await response.json().catch(()=>null);
  if(!response.ok||!body)throw new Error(body?.error||'The gallery server is unavailable. Please retry.');
  return body;
}

// Re-draws the picture in the browser before sending: keeps uploads under the
// server limit and drops hidden camera data such as GPS location.
export async function prepareImage(file){
  let bitmap;
  try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch{throw new Error('This image format is not supported. Use JPEG, PNG or WebP.')}
  const scale=Math.min(1,2200/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  for(const quality of [.86,.75,.6]){
    const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',quality));
    if(blob&&blob.size<=3*1024*1024)return blob;
  }
  throw new Error('This photograph is too large to upload.');
}

const toBase64=blob=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.split(',')[1]);
  reader.onerror=()=>reject(new Error('The photograph could not be read.'));
  reader.readAsDataURL(blob);
});
async function send(path,method,fields){
  const {title,description,category,file}=fields;
  const body=JSON.stringify({title,description,category,image:file?await toBase64(file):undefined});
  return call(path,{method,headers:{'Content-Type':'application/json'},body});
}
export const listPhotos=()=>call('/api/photos').then(body=>body.photos);
export const addPhoto=item=>send('/api/photos','POST',item);
export const updatePhoto=(id,fields)=>send('/api/photos/'+encodeURIComponent(id),'PATCH',fields);
export const deletePhoto=(id,passcode)=>call('/api/photos/'+encodeURIComponent(id),{method:'DELETE',headers:{'x-owner-passcode':encodeURIComponent(passcode)}});
