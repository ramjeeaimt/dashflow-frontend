import { useEffect, useRef } from 'react';

// Shared modal behaviour: Escape closes the modal and the page behind it stops
// scrolling while it is open.
//
// Modals can be stacked (e.g. a confirm dialog over a details modal), so a
// module-level stack makes Escape close only the top-most one, and a counter
// keeps the body locked until the last modal closes.

const stack = [];
let lockCount = 0;
let savedOverflow = '';

const onKeyDown = (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || !stack.length) return;
  e.stopPropagation();
  stack[stack.length - 1].current?.();
};

const useModalBehavior = (isOpen, onClose) => {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;

    stack.push(closeRef);
    if (stack.length === 1) document.addEventListener('keydown', onKeyDown);

    if (lockCount === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    lockCount += 1;

    return () => {
      const i = stack.lastIndexOf(closeRef);
      if (i !== -1) stack.splice(i, 1);
      if (!stack.length) document.removeEventListener('keydown', onKeyDown);

      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) document.body.style.overflow = savedOverflow;
    };
  }, [isOpen]);
};

export default useModalBehavior;
