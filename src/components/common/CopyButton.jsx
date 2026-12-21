import { useEffect, useRef, useState } from 'react';
import { Copy, Check } from 'lucide-react';

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or the page not allowed to use the clipboard
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
};

/** Small « Copier » button: puts `text` in the clipboard and says « Copié » for a moment. */
const CopyButton = ({ text, what, className = '' }) => {
  const [state, setState] = useState('idle');
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = await copyText(String(text));
    setState(ok ? 'done' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 1500);
  };

  const done = state === 'done';
  return (
    <button
      type="button"
      onClick={handleClick}
      title={`Copier ${what}`}
      aria-label={`Copier ${what}`}
      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-md border text-xs font-semibold whitespace-nowrap flex-shrink-0 transition-colors ${
        done
          ? 'border-green-300 bg-green-50 text-green-700'
          : 'border-gray-300 bg-white text-gray-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
      } ${className}`}
    >
      {done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
      <span aria-live="polite">{done ? 'Copié' : state === 'failed' ? 'Échec' : 'Copier'}</span>
    </button>
  );
};

export default CopyButton;
