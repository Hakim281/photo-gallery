import {handle,readImage} from '../lib/gallery.mjs';
export default handle(async(req,context)=>readImage(context.params.key));
export const config={path:'/api/image/:key',method:'GET'};
