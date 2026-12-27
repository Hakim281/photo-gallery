import {useCallback, useEffect, useState} from 'react';
import {loadGallery} from './sharedGalleryStore.js';

const replaceOrAdd = (items, item, atStart) =>
  items.some(other => other.id === item.id)
    ? items.map(other => (other.id === item.id ? item : other))
    : atStart ? [item, ...items] : [...items, item];

export function usePhotoArchive() {
  const [archive, setArchive] = useState({status: 'loading', photos: [], moments: [], error: ''});

  const reload = useCallback(async () => {
    setArchive(current => ({...current, status: 'loading', error: ''}));
    try {
      setArchive({status: 'ready', error: '', ...(await loadGallery())});
    } catch (error) {
      setArchive(current => ({...current, status: 'error', error: error.message}));
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const savePhoto = photo => setArchive(a => ({...a, photos: replaceOrAdd(a.photos, photo, true)}));
  const saveMoment = moment => setArchive(a => ({...a, moments: replaceOrAdd(a.moments, moment, false)}));
  const drop = (kind, id) =>
    setArchive(a => ({...a, [`${kind}s`]: a[`${kind}s`].filter(item => item.id !== id)}));

  return {...archive, reload, savePhoto, saveMoment, drop};
}
