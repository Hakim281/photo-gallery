import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const prefersStillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function introMotion(root) {
  if (prefersStillness()) return () => {};
  const context = gsap.context(() => {
    gsap.from('.hero h1 span', {yPercent: 105, duration: 1, ease: 'expo.out', stagger: 0.09});
  }, root);
  return () => context.revert();
}

// Photos rise into place as they scroll in. Only transforms move, so a photo is
// never left invisible if a trigger does not fire.
export function gridMotion(root) {
  if (prefersStillness()) return () => {};
  const context = gsap.context(() => {
    gsap.utils.toArray('.print img').forEach(image => {
      gsap.from(image, {
        y: 44,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: {trigger: image.parentElement, start: 'top 96%'}
      });
    });
  }, root);
  return () => context.revert();
}
