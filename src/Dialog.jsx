import {useEffect, useRef} from 'react';

export default function Dialog({label, className = '', onClose, canClose = true, children, ...rest}) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    document.documentElement.classList.add('dialog-open');
    return () => {
      dialog.close();
      document.documentElement.classList.remove('dialog-open');
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={className}
      onCancel={event => { event.preventDefault(); if (canClose) onClose(); }}
      onClick={event => { if (event.target === ref.current && canClose) onClose(); }}
      {...rest}
    >
      {children}
    </dialog>
  );
}

export function CloseButton(props) {
  return (
    <button type="button" className="close" aria-label="Close" {...props}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2" /></svg>
    </button>
  );
}
