import {handle,json,listPhotos} from '../lib/gallery.mjs';
export default handle(async()=>json({photos:await listPhotos()}));
export const config={path:'/api/photos',method:'GET'};
