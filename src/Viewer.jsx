import Dialog, {CloseButton} from './Dialog.jsx';
import Photo from './Photo.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, {day: 'numeric', month: 'long', year: 'numeric'});

export default function Viewer({photos, id, moments, onMove, onClose}) {
  const index = photos.findIndex(photo => photo.id === id);
  const photo = photos[index];
  if (!photo) return null;
  const moment = moments.find(item => item.id === photo.momentId);
  const move = step => onMove(photos[(index + step + photos.length) % photos.length].id);

  return (
    <Dialog
      label="Photo" className="viewer" onClose={onClose}
      onKeyDown={event => {
        if (event.key === 'ArrowRight') move(1);
        if (event.key === 'ArrowLeft') move(-1);
      }}
    >
      <CloseButton onClick={onClose} />
      <div className="stage"><Photo key={photo.id} photo={photo} width={2000} /></div>
      <div className="details">
        <div>
          {photo.caption && <p className="caption">{photo.caption}</p>}
          <p className="fine">{[photo.by, moment?.title, dateFormat.format(new Date(photo.createdAt))].filter(Boolean).join(', ')}</p>
        </div>
        {photos.length > 1 && (
          <nav aria-label="Photos">
            <button type="button" onClick={() => move(-1)}>Previous</button>
            <span>{index + 1} / {photos.length}</span>
            <button type="button" onClick={() => move(1)}>Next</button>
          </nav>
        )}
      </div>
    </Dialog>
  );
}
