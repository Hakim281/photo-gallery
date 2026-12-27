import {photoUrl, thumbUrl} from './sharedGalleryStore.js';

export default function Photo({photo, width, ...rest}) {
  const full = photoUrl(photo);
  return (
    <img
      src={thumbUrl(photo, width)}
      alt={photo.caption || (photo.by ? `Untitled photo by ${photo.by}` : 'Untitled photo')}
      width={photo.width || undefined}
      height={photo.height || undefined}
      onError={event => {
        const image = event.currentTarget;
        if (image.getAttribute('src') !== full) image.src = full;
      }}
      {...rest}
    />
  );
}
