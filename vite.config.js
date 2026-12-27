import {defineConfig,loadEnv} from 'vite';
import {Readable} from 'node:stream';
import path from 'node:path';
import {createGalleryHandler} from './server/gallery-api.js';
import {createFileStore} from './server/file-store.js';

export default defineConfig(({mode})=>{
  const env={...loadEnv(mode,process.cwd(),''),...process.env};
  const store=createFileStore(path.resolve(env.GALLERY_DEV_DIR||'.gallery-dev-data'));
  const handle=createGalleryHandler({
    getStorage:()=>store,
    getAdminKey:()=>env.GALLERY_ADMIN_KEY||'local-gallery-studio'
  });
  function middleware(server){
    server.middlewares.use(async(req,res,next)=>{
      if(req.url?.split('?')[0]!=='/api/gallery'){next();return}
      try{
        const init={method:req.method,headers:req.headers};
        if(!['GET','HEAD'].includes(req.method)){init.body=Readable.toWeb(req);init.duplex='half'}
        const response=await handle(new Request('http://localhost'+req.url,init));
        res.writeHead(response.status,Object.fromEntries(response.headers));
        if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
      }catch(error){console.error(error);res.writeHead(500);res.end('Gallery unavailable')}
    });
  }
  return {esbuild:{jsx:'automatic'},plugins:[{name:'local-gallery-api',configureServer:middleware,configurePreviewServer:middleware}]};
});
