import { useId, useState } from 'react';
import { HelpCircle } from 'lucide-react';

/** "?" icon that explains a number in plain words, on hover or keyboard focus. */
const HelpTip = ({ children, label = 'Qu’est-ce que ça veut dire ?' }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        className="text-gray-300 hover:text-gray-500 focus-visible:text-gray-600 focus-visible:outline-2 focus-visible:outline-blue-500 rounded-full"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute z-30 left-1/2 -translate-x-1/2 top-6 w-64 rounded-lg bg-gray-900 px-3 py-2 text-xs leading-relaxed text-white shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  );
};

export default HelpTip;
