import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import Contribute from './Contribute.jsx';
import Photo from './Photo.jsx';
import Studio from './Studio.jsx';
import Viewer from './Viewer.jsx';
import {gridMotion, introMotion, prefersStillness} from './motion.js';
import {usePhotoArchive} from './usePhotoArchive.js';

function PrintTable({photos, ready}) {
  const host = useRef(null);
  const newest = photos.slice(0, 5);
  const signature = newest.map(photo => photo.id).join();
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let dispose;
    // Three.js loads after the page, and the hero still reads without it.
    import('./printTable.js')
      .then(({createPrintTable}) => {
        if (!cancelled) dispose = createPrintTable(host.current, newest, prefersStillness());
      })
      .catch(() => host.current?.classList.add('flat'));
    return () => { cancelled = true; dispose?.(); };
  }, [signature, ready]);
  return <div className="table" ref={host} aria-hidden="true" />;
}

function Grid({photos, onOpen}) {
  const root = useRef(null);
  const signature = photos.map(photo => photo.id).join();
  useLayoutEffect(() => gridMotion(root.current), [signature]);
  return (
    <div className="grid" ref={root}>
      {photos.map(photo => {
        const ratio = photo.width && photo.height ? Math.min(2.6, Math.max(0.55, photo.width / photo.height)) : 1.3;
        return (
          <figure className="print" key={photo.id} style={{'--ratio': ratio}}>
            <button type="button" onClick={() => onOpen(photo.id)}>
              <Photo photo={photo} width={900} loading="lazy" />
            </button>
            {(photo.caption || photo.by) && (
              <figcaption>{photo.caption}{photo.by && <span> {photo.by}</span>}</figcaption>
            )}
          </figure>
        );
      })}
    </div>
  );
}

export default function App() {
  const archive = usePhotoArchive();
  const {status, photos, moments, error} = archive;
  const [panel, setPanel] = useState(null); // contribute or studio
  const [filter, setFilter] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [studioKey, setStudioKey] = useState('');
  const hero = useRef(null);
  useLayoutEffect(() => introMotion(hero.current), []);

  const moment = moments.find(item => item.id === filter);
  const shown = moment ? photos.filter(photo => photo.momentId === moment.id) : photos;
  const loaded = status === 'ready' || photos.length > 0;

  return <>
    <section className="hero" ref={hero}>
      <div className="words">
        <h1><b><span>Out of</span></b> <b><span>Pocket</span></b></h1>
        <p>A shared gallery for 2026. Look through the photos, then add the ones sitting on your phone.</p>
        <button type="button" className="button" onClick={() => setPanel('contribute')}>Contribute</button>
      </div>
      <PrintTable photos={photos} ready={status !== 'loading'} />
    </section>

    <main>
      {moments.length > 0 && (
        <nav className="moments" aria-label="Moments">
          <button type="button" aria-pressed={!moment} onClick={() => setFilter(null)}>Everything <sup>{photos.length}</sup></button>
          {moments.map(item => (
            <button type="button" key={item.id} aria-pressed={item === moment} onClick={() => setFilter(item.id)}>
              {item.title} <sup>{photos.filter(photo => photo.momentId === item.id).length}</sup>
            </button>
          ))}
        </nav>
      )}
      {moment?.note && <p className="note">{moment.note}</p>}

      {status === 'error' && (
        <div className="notice" role="alert">
          <p>{error}</p>
          <button type="button" className="button dark" onClick={archive.reload}>Try again</button>
        </div>
      )}
      {status === 'loading' && !photos.length && (
        <div className="grid" role="status" aria-label="Loading photos">
          {[1.5, 0.75, 1.3, 1, 1.6].map(ratio => <div className="print blank" key={ratio} style={{'--ratio': ratio}} />)}
        </div>
      )}
      {loaded && shown.length > 0 && <Grid photos={shown} onOpen={setOpenId} />}
      {status === 'ready' && !shown.length && (
        <div className="notice">
          <h2>{moment ? 'Nothing in this moment yet' : 'No photos yet'}</h2>
          <p>{moment ? 'Add the first photo to it.' : 'Publish the first one and it appears here for everyone.'}</p>
          <button type="button" className="button dark" onClick={() => setPanel('contribute')}>Add a photo</button>
        </div>
      )}
    </main>

    <footer className="site">
      <p>Out of Pocket Gallery 2026</p>
      <button type="button" className="link" onClick={() => setPanel('studio')}>Manage gallery</button>
    </footer>

    {panel === 'contribute' && (
      <Contribute
        moments={moments} initialMoment={moment?.id}
        onPhoto={archive.savePhoto} onMoment={archive.saveMoment}
        onClose={target => { setPanel(null); if (target !== undefined) setFilter(target || null); }}
      />
    )}
    {panel === 'studio' && <Studio archive={archive} studioKey={studioKey} onUnlock={setStudioKey} onClose={() => setPanel(null)} />}
    {openId && <Viewer photos={shown} id={openId} moments={moments} onMove={setOpenId} onClose={() => setOpenId(null)} />}
  </>;
}
