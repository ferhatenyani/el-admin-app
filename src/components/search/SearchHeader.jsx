import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { PERIOD_OPTIONS } from './searchUi';

const SearchHeader = ({ days, onDaysChange, onExport }) => {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExport();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl sm:rounded-2xl shadow-xl p-4 sm:p-6 md:p-8 text-white">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="max-w-xl">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold mb-1 sm:mb-2">Recherches</h1>
          <p className="text-blue-100 text-xs sm:text-sm md:text-base">
            Ce que vos clients cherchent sur le site, et ce qu’il faut faire pour qu’ils le trouvent.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div role="group" aria-label="Période analysée" className="flex items-center gap-1 bg-white/15 backdrop-blur-sm rounded-lg p-1">
            {PERIOD_OPTIONS.map(({ days: d, label }) => (
              <button
                key={d}
                type="button"
                aria-pressed={days === d}
                onClick={() => onDaysChange(d)}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                  days === d ? 'bg-white text-blue-700 shadow' : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-medium disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-white"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Exporter (CSV)
          </button>
        </div>
      </div>
    </div>
  );
};

export default SearchHeader;
