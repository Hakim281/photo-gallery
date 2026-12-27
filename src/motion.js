import {useEffect,useLayoutEffect,useRef} from 'react';

const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function closeViewer(setViewer){
  const gsap=window.gsap;
  const figure=document.querySelector('.viewer figure');
  if(!gsap||reduced()||!figure){setViewer(null);return}
  gsap.to(figure,{scale:.97,opacity:0,duration:.2,ease:'power2.in',overwrite:true,onComplete:()=>setViewer(null)});
}

export function useGalleryMotion({photos,filter,viewer,setFeature,featureJump}){
  const origin=useRef(null);
  const previousViewer=useRef(null);

  useEffect(()=>{
    function capture(e){
      const button=e.target.closest('.hero-tile,.photo-card,.wall-scene button,.feature-view');
      if(button){
        const image=button.querySelector('img')||document.querySelector('.feature-image img.show');
        if(image)origin.current=image.getBoundingClientRect();
      }
    }
    document.addEventListener('click',capture,true);
    return()=>document.removeEventListener('click',capture,true);
  },[]);

  useLayoutEffect(()=>{
    const gsap=window.gsap, ST=window.ScrollTrigger;
    if(!gsap||!ST||!photos.length)return;
    gsap.registerPlugin(ST);
    const media=gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)',()=>{
      const desktop=window.matchMedia('(min-width: 701px)').matches;
      const context=gsap.context(()=>{
        const intro=gsap.timeline({defaults:{ease:'power3.out'}});
        intro.from('.hero-copy .eyebrow',{y:8,opacity:0,duration:.45})
          .from('.hero-copy h1',{y:25,opacity:0,duration:.8},'-=.18')
          .from('.hero-copy p,.hero-copy .pill',{y:12,opacity:0,stagger:.09,duration:.5},'-=.48')
          .fromTo('.hero-tile',{clipPath:'inset(12% 0 12% 0)',opacity:.45},
            {clipPath:'inset(0% 0% 0% 0%)',opacity:1,stagger:{each:.075,from:'center'},duration:.9,clearProps:'clipPath,opacity'},'-=.45');
        gsap.to('.hero-mosaic',{y:desktop?45:12,ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:1}});
        gsap.utils.toArray('.section-head,.collections > .eyebrow,.collections > h2,.about > div,.closing > h2').forEach(el=>{
          gsap.from(el,{y:22,opacity:0,duration:.75,ease:'power2.out',scrollTrigger:{trigger:el,start:'top 92%',once:true}});
        });
        gsap.utils.toArray('.collection-images').forEach((el,i)=>{
          const images=el.querySelectorAll('img');
          if(!images.length)return;
          gsap.fromTo(images,{x:(n)=>(n?1:-1)*(35+i*3),y:(n)=>n?18:-14,rotation:(n)=>n?8:-7,opacity:.55},
            {x:0,y:0,rotation:0,opacity:1,duration:.8,stagger:.08,ease:'power3.out',
              scrollTrigger:{trigger:el,start:'top 92%',once:true},clearProps:'transform,opacity'});
        });        gsap.fromTo('.about > img',{clipPath:'circle(35% at 50% 50%)',scale:.98},
          {clipPath:'circle(75% at 50% 50%)',scale:1,ease:'none',scrollTrigger:{trigger:'.about',start:'top 90%',end:'center center',scrub:1}});
        if(desktop){
          const wall=document.querySelector('.wall-section');
          const track=wall?.querySelector('.wall-scene');
          if(wall&&track){
            wall.classList.add('motion-wall');
            const distance=()=>Math.max(0,track.scrollWidth-wall.clientWidth+parseFloat(getComputedStyle(wall).paddingLeft)*2);
            gsap.to(track,{x:()=>-distance(),rotationY:0,ease:'none',
              scrollTrigger:{trigger:wall,start:'top 78px',end:()=>'+='+Math.max(distance()*1.25,600),pin:true,scrub:1.1,anticipatePin:1,invalidateOnRefresh:true}});
            gsap.fromTo(wall.querySelectorAll('.wall-scene button'),{rotationY:-14,z:-90,opacity:.65},
              {rotationY:0,z:0,opacity:1,stagger:.045,ease:'none',scrollTrigger:{trigger:wall,start:'top 78px',end:()=>'+='+Math.max(distance(),600),scrub:1,invalidateOnRefresh:true}});
          }
          const feature=document.querySelector('.feature-section');
          const images=feature?.querySelectorAll('.feature-main');
          if(feature&&images?.length>1 && window.innerHeight>540){
            feature.classList.add('motion-feature');
            gsap.set(images,{opacity:1,clipPath:'inset(0 100% 0 0)',scale:1.04});
            gsap.set(images[0],{clipPath:'inset(0 0% 0 0)',scale:1});
            const sequence=gsap.timeline({scrollTrigger:{trigger:feature,start:'top 78px',end:()=>'+='+window.innerHeight*1.7,pin:true,scrub:1,anticipatePin:1,
              onUpdate:self=>setFeature(Math.min(images.length-1,Math.round(self.progress*(images.length-1))))}});
            sequence.to({}, {duration:.4});
            gsap.set(Array.from(images).slice(1),{opacity:0});
            const groups=feature.querySelectorAll('.feature-panels');
            groups.forEach((group,i)=>{
              const panels=group.querySelectorAll('.feature-panel');
              gsap.set(group,{zIndex:i+2});
              gsap.set(panels,{opacity:0});
              sequence.fromTo(panels,{
                x:(n)=>(n-1)*45*(i%2?-1:1),y:(n)=>n===1?25:-25,
                rotationY:(n)=>(n-1)*12,z:-60,opacity:0
              },{
                x:0,y:0,rotationY:0,z:0,opacity:1,duration:.8,
                stagger:.09,ease:'power2.inOut'
              }).to({}, {duration:.45});
            });
            featureJump.current=i=>{
              const st=sequence.scrollTrigger;
              if(st)window.scrollTo({top:st.start+(st.end-st.start)*i/(images.length-1),behavior:'smooth'});
            };
          }
        }
      });
      return()=>{
        context.revert();
        document.querySelector('.wall-section')?.classList.remove('motion-wall');
        document.querySelector('.feature-section')?.classList.remove('motion-feature');
        featureJump.current=null;
      };
    });
    const magnets=new Set();
    function move(e){
      if(e.pointerType==='touch'||reduced())return;
      const el=e.target.closest('.pill,.feature-view');
      if(!el)return;
      const r=el.getBoundingClientRect();
      magnets.add(el);
      gsap.to(el,{x:(e.clientX-r.left-r.width/2)*.16,y:(e.clientY-r.top-r.height/2)*.22,duration:.35,ease:'power2.out',overwrite:'auto'});
    }
    function out(e){
      const el=e.target.closest('.pill,.feature-view,.hero-tile,.photo-card');
      if(!el||el.contains(e.relatedTarget))return;
      if(magnets.has(el)){gsap.to(el,{x:0,y:0,duration:.65,ease:'power3.out',overwrite:'auto'});magnets.delete(el)}
      ['--rx','--ry','--mx','--my'].forEach(v=>el.style.removeProperty(v));
    }
    document.addEventListener('pointermove',move,{passive:true});
    document.addEventListener('pointerout',out,{passive:true});
    let live=true;
    document.fonts?.ready.then(()=>{if(live)ST.refresh()});
    return()=>{
      live=false;media.revert();
      document.removeEventListener('pointermove',move);document.removeEventListener('pointerout',out);
      magnets.forEach(el=>gsap.killTweensOf(el));
    };
  },[photos,setFeature,featureJump]);

  useLayoutEffect(()=>{
    const gsap=window.gsap,ST=window.ScrollTrigger;
    if(!gsap||!ST||reduced())return;
    const ctx=gsap.context(()=>{
      gsap.utils.toArray('.photo-card').forEach((el,i)=>{
        gsap.fromTo(el,{y:24,x:i%2?12:-12,scale:i%7===0 ? .78 : .97,opacity:.5},
          {y:0,x:0,scale:1,opacity:1,duration:.7,ease:'power2.out',clearProps:'transform,opacity',
            scrollTrigger:{trigger:el,start:'top 96%',once:true}});
        const frame=el.querySelector('.photo-frame');
        if(frame)gsap.fromTo(frame,{clipPath:i%7===0?'circle(18% at 50% 50%)':i%2?'inset(0 0 0 22%)':'inset(0 22% 0 0)'},{clipPath:i%7===0?'circle(75% at 50% 50%)':'inset(0 0% 0 0%)',duration:1,ease:'power2.inOut',clearProps:'clipPath',scrollTrigger:{trigger:el,start:'top 95%',once:true}});
      });
    });
    ST.refresh();
    return()=>ctx.revert();
  },[filter,photos]);

  useLayoutEffect(()=>{
    const gsap=window.gsap;
    if(!viewer){previousViewer.current=null;return}
    const figure=document.querySelector('.viewer figure');
    if(!gsap||!figure||reduced()){previousViewer.current=viewer;return}
    const image=figure.querySelector('img');
    const rect=image?.getBoundingClientRect();
    const from=origin.current;
    if(!previousViewer.current&&from&&rect?.width&&rect.height){
      gsap.fromTo(figure,{x:from.left-rect.left,y:from.top-rect.top,scaleX:from.width/rect.width,scaleY:from.height/rect.height,transformOrigin:'top left',opacity:.65},
        {x:0,y:0,scaleX:1,scaleY:1,opacity:1,duration:.6,ease:'power3.inOut',clearProps:'transform,opacity'});
    }else{
      gsap.fromTo(figure,{x:20,scale:.985,opacity:0},{x:0,scale:1,opacity:1,duration:.4,ease:'power2.out',clearProps:'transform,opacity'});
    }
    gsap.fromTo('.viewer button',{opacity:0,scale:.9},{opacity:1,scale:1,stagger:.04,duration:.3,clearProps:'transform,opacity'});
    previousViewer.current=viewer;
    return()=>{gsap.killTweensOf(figure)};
  },[viewer]);

  useEffect(()=>{
    const watched=new Map();
    function scan(){
      document.querySelectorAll('.photo-frame img,.hero-tile img').forEach(img=>{
        if(watched.has(img)||img.complete)return;
        const parent=img.parentElement;
        parent.classList.add('is-loading');
        const finish=()=>parent.classList.remove('is-loading');
        img.addEventListener('load',finish);img.addEventListener('error',finish);
        watched.set(img,finish);
      });
    }
    scan();
    const observer=new MutationObserver(scan);
    const grid=document.querySelector('.photo-grid');
    if(grid)observer.observe(grid,{childList:true,subtree:true});
    return()=>{
      observer.disconnect();
      watched.forEach((finish,img)=>{
        img.removeEventListener('load',finish);img.removeEventListener('error',finish);finish();
      });
    };
  },[photos]);

  useEffect(()=>mountPhotoFrames(),[photos]);
}

// The DOM remains the interactive and accessible layer. WebGL supplies the
// photograph surfaces and their shallow physical frames when available.
function mountPhotoFrames(){
  const host=document.querySelector('.hero-mosaic');
  if(!host||!host.querySelector('.hero-tile')||reduced()||!matchMedia('(min-width: 701px) and (pointer: fine)').matches)return;
  let disposed=false,cleanup=()=>{};
  import('./vendor/three.module.js').then(THREE=>{
    if(disposed||!host.isConnected)return;
    let renderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})}
    catch{return}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    const canvas=renderer.domElement;
    canvas.className='photo-frame-canvas';
    canvas.setAttribute('aria-hidden','true');
    const scene=new THREE.Scene();
    const camera=new THREE.OrthographicCamera(0,1,1,0,.1,3000);
    camera.position.z=1000;
    scene.add(new THREE.AmbientLight(0xfff4df,1.8));
    const light=new THREE.DirectionalLight(0xfff3dd,2.2);
    light.position.set(-200,400,700);scene.add(light);
    const tiles=Array.from(host.querySelectorAll('.hero-tile'));
    const geometry=new THREE.PlaneGeometry(1,1);
    const boxGeometry=new THREE.BoxGeometry(1,1,1);
    const frameMaterial=new THREE.MeshStandardMaterial({color:0x514638,roughness:.7});
    let objects=[],raf=0,observer;
    function draw(){
      raf=0;
      if(disposed)return;
      const w=host.clientWidth,h=host.clientHeight;
      if(!w||!h)return;
      if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio())){
        renderer.setSize(w,h,false);
        camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      }
      let settling=false;
      objects.forEach((obj)=>{
        const {tile,img,group,plane,frame,texture}=obj;
        const tw=tile.offsetWidth,th=tile.offsetHeight;
        group.position.set(tile.offsetLeft+tw/2,h-tile.offsetTop-th/2,0);
        const style=tile.style;
        const rx=parseFloat(style.getPropertyValue('--rx'))||0,ry=parseFloat(style.getPropertyValue('--ry'))||0;
        group.rotation.set(rx*Math.PI/180,ry*Math.PI/180,0);
        plane.scale.set(tw,th,1);
        frame.scale.set(tw+2,th+2,3);
        frame.position.z=-2;
        const source=img.naturalWidth/img.naturalHeight, target=tw/th;
        const goal=tile.matches(':hover')?1.035:1;
        obj.zoom=(obj.zoom||1)+(goal-(obj.zoom||1))*.18;
        if(Math.abs(goal-obj.zoom)>.001)settling=true;
        const u=Math.min(1,target/source)/obj.zoom;
        const v=Math.min(1,source/target)/obj.zoom;
        texture.repeat.set(u,v);texture.offset.set((1-u)/2,(1-v)/2);
      });
      renderer.render(scene,camera);
      if(settling)schedule();
    }
    function schedule(){if(!raf)raf=requestAnimationFrame(draw)}
    function start(){
      if(disposed||objects.length||tiles.some(t=>!t.querySelector('img')?.naturalWidth))return;
      objects=tiles.map(tile=>{
        const img=tile.querySelector('img');
        const texture=new THREE.Texture(img);
        texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
        const material=new THREE.MeshBasicMaterial({map:texture});
        const plane=new THREE.Mesh(geometry,material),frame=new THREE.Mesh(boxGeometry,frameMaterial);
        const group=new THREE.Group();group.add(frame,plane);scene.add(group);
        return {tile,img,group,plane,frame,texture,material};
      });
      host.prepend(canvas);draw();host.classList.add('webgl-ready');
    }
    const imgs=tiles.map(t=>t.querySelector('img')).filter(Boolean);
    imgs.forEach(img=>img.addEventListener('load',start));
    host.addEventListener('pointermove',schedule);
    host.addEventListener('pointerout',schedule);
    observer=new ResizeObserver(schedule);observer.observe(host);
    function lost(){host.classList.remove('webgl-ready')}
    canvas.addEventListener('webglcontextlost',lost);
    start();
    cleanup=()=>{
      cancelAnimationFrame(raf);observer.disconnect();
      imgs.forEach(img=>img.removeEventListener('load',start));
      host.removeEventListener('pointermove',schedule);host.removeEventListener('pointerout',schedule);
      host.classList.remove('webgl-ready');canvas.remove();
      objects.forEach(o=>{o.texture.dispose();o.material.dispose()});
      geometry.dispose();boxGeometry.dispose();frameMaterial.dispose();renderer.dispose();
    };
  }).catch(()=>{});
  return()=>{disposed=true;cleanup()};
}






