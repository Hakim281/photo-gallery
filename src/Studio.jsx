import {useState} from 'react';
import Dialog, {CloseButton} from './Dialog.jsx';
import Photo from './Photo.jsx';
import {deleteItem, unlockStudio, updateItem} from './sharedGalleryStore.js';

function Row({kind, item, studioKey, onSaved, onDeleted, children}) {
  const [state, setState] = useState('idle'); // idle, confirm, busy, saved
  const [error, setError] = useState('');

  async function run(work, done) {
    setState('busy');
    setError('');
    try {
      done(await work());
    } catch (problem) {
      setError(problem.message);
      setState('idle');
    }
  }

  return (
    <form
      className="row" aria-label={item.caption || item.title || 'Untitled photo'}
      onChange={() => setState('idle')}
      onSubmit={event => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        run(() => updateItem(kind, item.id, data), saved => { onSaved(saved); setState('saved'); });
      }}
    >
      {children}
      <div className="actions">
        <button className="button dark" disabled={state === 'busy'}>{state === 'saved' ? 'Saved' : 'Save'}</button>
        {!studioKey ? null : state === 'confirm' ? <>
          <button type="button" className="button danger" onClick={() => run(() => deleteItem(kind, item.id, studioKey), onDeleted)}>Delete for good</button>
          <button type="button" className="link" onClick={() => setState('idle')}>Keep</button>
        </> : (
          <button type="button" className="link" disabled={state === 'busy'} onClick={() => setState('confirm')}>Delete {kind}</button>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </form>
  );
}

// The key is held in memory by App and is gone after a page reload.
export default function Studio({archive, studioKey, onUnlock, onClose}) {
  const {photos, moments, savePhoto, saveMoment, drop} = archive;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function unlock(event) {
    event.preventDefault();
    const key = new FormData(event.currentTarget).get('key');
    setBusy(true);
    setError('');
    try {
      await unlockStudio(key);
      onUnlock(key);
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
  }

  return (
    <Dialog label="Edit gallery" className="sheet" onClose={onClose}>
      <header>
        <h2>Edit gallery</h2>
        <CloseButton onClick={onClose} />
      </header>
      <p className="fine">Anyone with the link can edit. Changes show for everyone.</p>
        <h3>Photos</h3>
        {!photos.length && <p>No photos have been published yet.</p>}
        {photos.map(photo => (
          <Row key={photo.id} kind="photo" item={photo} studioKey={studioKey} onSaved={savePhoto} onDeleted={() => drop('photo', photo.id)}>
            <Photo photo={photo} width={320} loading="lazy" />
            <div className="fields">
              <label className="wide">Caption<textarea name="caption" rows="2" maxLength="280" defaultValue={photo.caption} /></label>
              <label>Name<input name="by" maxLength="60" defaultValue={photo.by} /></label>
              <label>Moment
                <select name="momentId" defaultValue={moments.some(m => m.id === photo.momentId) ? photo.momentId : ''}>
                  <option value="">No moment</option>
                  {moments.map(moment => <option key={moment.id} value={moment.id}>{moment.title}</option>)}
                </select>
              </label>
            </div>
          </Row>
        ))}
        <h3>Moments</h3>
        <p className="fine">Deleting a moment keeps its photos in the gallery.</p>
        {moments.map(moment => (
          <Row key={moment.id} kind="moment" item={moment} studioKey={studioKey} onSaved={saveMoment} onDeleted={() => drop('moment', moment.id)}>
            <div className="fields">
              <label>Title<input name="title" required maxLength="60" defaultValue={moment.title} /></label>
              <label>Note<input name="note" maxLength="200" defaultValue={moment.note} /></label>
            </div>
          </Row>
        ))}
        {studioKey ? <p className="fine">Deleting is unlocked until you reload the page.</p> : (
          <form className="unlock" onSubmit={unlock}>
            <label>Studio key (only needed to delete)
              <input name="key" type="password" required autoComplete="current-password" />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button dark" disabled={busy}>Unlock deleting</button>
          </form>
        )}
    </Dialog>
  );
}
