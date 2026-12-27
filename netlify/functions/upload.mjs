import {handle,json,addPhoto} from '../lib/gallery.mjs';
export default handle(async req=>json({photo:await addPhoto(req)},201));
export const config={path:'/api/photos',method:'POST',rateLimit:{windowLimit:30,windowSize:60,aggregateBy:['ip','domain']}};
