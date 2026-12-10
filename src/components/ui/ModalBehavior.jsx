import useModalBehavior from '../../hooks/useModalBehavior';

// Drop-in for pop-ups written inline in a page: render it while the pop-up is
// open to get Escape-to-close and background scroll lock.
//   {isOpen && <ModalBehavior onClose={() => setIsOpen(false)} />}
const ModalBehavior = ({ onClose }) => {
  useModalBehavior(true, onClose);
  return null;
};

export default ModalBehavior;
