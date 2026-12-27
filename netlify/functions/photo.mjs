import {handle,json,editPhoto,deletePhoto} from '../lib/gallery.mjs';
export default handle(async(req,context)=>{
  const {id}=context.params;
  if(req.method==='DELETE'){await deletePhoto(id,req);return json({ok:true})}
  return json({photo:await editPhoto(id,req)});
});
export const config={path:'/api/photos/:id',method:['PATCH','DELETE'],rateLimit:{windowLimit:20,windowSize:60,aggregateBy:['ip','domain']}};
