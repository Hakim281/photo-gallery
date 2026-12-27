import {useEffect, useRef, useState} from 'react';
import Dialog, {CloseButton} from './Dialog.jsx';
import {ACCEPT, prepareImage} from './prepareImage.js';
import {readBrowserPhotos} from './galleryStore.js';
import {createMoment, publishPhoto} from './sharedGalleryStore.js';

let nextKey = 0;

export default function Contribute({moments, initialMoment, onPhoto, onMoment, onClose}) {
  const [items, setItems] = useState([]);
  const [momentId, setMomentId] = useState(initialMoment || '');
  const [newTitle, setNewTitle] = useState('');
  const [newNote, setNewNote] = useState('');
  const [by, setBy] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const urls = useRef(new Set());

  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);

  const patch = (key, change) => setItems(list => list.map(item => (item.key === key ? {...item, ...change} : item)));

  async function add(entries) {
    setError('');
    setMessage('');
    for (const {file, caption = ''} of entries) {
      const key = ++nextKey;
      const name = file.name || 'Saved photo';
      try {
        const prepared = await prepareImage(file);
        const preview = URL.createObjectURL(prepared.file);
        urls.current.add(preview);
        setItems(list => [...list, {key, name, caption, preview, error: '', ...prepared}]);
      } catch (problem) {
        setError(`${name}: ${problem.message}`);
      }
    }
  }

  async function importOld() {
    setError('');
    try {
      const found = await readBrowserPhotos();
      if (found.length) await add(found);
      else setMessage('No saved photos were found in this browser at this address.');
    } catch (problem) {
      setError(problem.message || 'The saved photos could not be read.');
    }
  }

  async function publish(event) {
    event.preventDefault();
    if (!items.length) return setError('Choose at least one photo first.');
    setBusy(true);
    setError('');
    let target = momentId;
    let failed = 0;
    try {
      if (momentId === 'new') {
        const moment = await createMoment({title: newTitle, note: newNote});
        onMoment(moment);
        target = moment.id;
        setMomentId(moment.id); // a retry reuses this moment
      }
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
      return;
    }
    // One at a time keeps each request under the upload limit.
    for (const [index, item] of items.entries()) {
      setMessage(`Publishing ${index + 1} of ${items.length}`);
      try {
        onPhoto(await publishPhoto({...item, by, momentId: target}));
        setItems(list => list.filter(other => other.key !== item.key));
      } catch (problem) {
        failed += 1;
        patch(item.key, {error: problem.message});
      }
    }
    setBusy(false);
    setMessage('');
    if (failed) setError(`${failed} of ${items.length} not published. Fix the problem shown and publish again.`);
    else onClose(target);
  }

  return (
    <Dialog label="Contribute photos" className="sheet" onClose={() => onClose()} canClose={!busy}>
      <form onSubmit={publish}>
        <header>
          <h2>Contribute photos</h2>
          <CloseButton onClick={() => onClose()} disabled={busy} />
        </header>

        <div
          className={`drop${over ? ' over' : ''}`}
          onDragOver={event => { event.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={event => {
            event.preventDefault();
            setOver(false);
            if (!busy) add([...event.dataTransfer.files].map(file => ({file})));
          }}
        >
          <button type="button" className="button dark" onClick={() => input.current.click()} disabled={busy}>Choose photos</button>
          <p>or drop them here. JPEG, PNG, WebP, GIF or AVIF. Photos over 4 MB are made smaller.</p>
          <input
            ref={input} type="file" accept={ACCEPT} multiple hidden
            onChange={event => { add([...event.target.files].map(file => ({file}))); event.target.value = ''; }}
          />
        </div>
        <button type="button" className="link" onClick={importOld} disabled={busy}>Import photos from this browser</button>

        {items.length > 0 && (
          <ul className="queue">
            {items.map(item => (
              <li key={item.key}>
                <img src={item.preview} alt="" />
                <div>
                  <label>Caption
                    <textarea rows="2" maxLength="280" value={item.caption} disabled={busy} onChange={event => patch(item.key, {caption: event.target.value})} />
                  </label>
                  {item.error && <p className="error">{item.error}</p>}
                  <button type="button" className="link" disabled={busy} onClick={() => setItems(list => list.filter(other => other.key !== item.key))}>
                    Remove<span className="sr"> {item.name}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="fields">
          <label>Moment
            <select name="moment" value={momentId} disabled={busy} onChange={event => setMomentId(event.target.value)}>
              <option value="">No moment</option>
              {moments.map(moment => <option key={moment.id} value={moment.id}>{moment.title}</option>)}
              <option value="new">Create a new moment</option>
            </select>
          </label>
          <label>Your name (optional)
            <input name="by" maxLength="60" autoComplete="name" value={by} disabled={busy} onChange={event => setBy(event.target.value)} />
          </label>
          {momentId === 'new' && <>
            <label>Moment title
              <input name="momentTitle" required maxLength="60" value={newTitle} disabled={busy} onChange={event => setNewTitle(event.target.value)} />
            </label>
            <label>Moment note (optional)
              <input name="momentNote" maxLength="200" value={newNote} disabled={busy} onChange={event => setNewNote(event.target.value)} />
            </label>
          </>}
        </div>

        <footer>
          <p className="fine">Photos are public as soon as you publish. Files can include the location where they were taken.</p>
          <div role="status">{message}</div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" disabled={busy}>{busy ? 'Publishing' : items.length > 1 ? `Publish ${items.length} photos` : 'Publish photo'}</button>
        </footer>
      </form>
    </Dialog>
  );
}
