import { useMemo } from 'react';

const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const SHORT = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];

/** When customers search: weekday × hour (Algiers time). Answers « when should my ads run? ». */
const HeatmapCard = ({ cells = [], loading }) => {
  const { grid, max, peak } = useMemo(() => {
    const g = Array.from({ length: 7 }, () => Array(24).fill(0));
    let best = null;
    cells.forEach(({ dayOfWeek, hour, count }) => {
      if (dayOfWeek >= 1 && dayOfWeek <= 7 && hour >= 0 && hour < 24) {
        g[dayOfWeek - 1][hour] = count;
        if (!best || count > best.count) best = { dayOfWeek, hour, count };
      }
    });
    return { grid: g, max: Math.max(1, ...g.flat()), peak: best };
  }, [cells]);

  return (
    <section className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6">
      <h3 className="text-base font-semibold text-gray-900">Quand vos clients cherchent</h3>
      <p className="mt-0.5 text-sm text-gray-500">
        {peak
          ? `Le plus d’activité : le ${DAYS[peak.dayOfWeek - 1]} vers ${peak.hour} h. Un bon créneau pour lancer une publicité ou un message WhatsApp.`
          : 'Pas encore assez de recherches pour voir les heures de pointe.'}
      </p>
      {loading ? (
        <div className="mt-4 h-40 rounded-lg bg-gray-100 animate-pulse" />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="border-separate" style={{ borderSpacing: 3 }}>
            <caption className="sr-only">Nombre de recherches par jour de la semaine et par heure</caption>
            <thead>
              <tr>
                <th />
                {Array.from({ length: 24 }, (_, h) => (
                  <th key={h} scope="col" className="w-5 text-[10px] font-normal text-gray-400">
                    {h % 3 === 0 ? `${h}h` : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.map((row, d) => (
                <tr key={d}>
                  <th scope="row" className="pr-2 text-left text-xs font-normal text-gray-500">
                    {SHORT[d]}
                  </th>
                  {row.map((count, h) => (
                    <td
                      key={h}
                      title={`${DAYS[d]} ${h} h : ${count} recherche${count > 1 ? 's' : ''}`}
                      className="h-5 w-5 rounded-[4px]"
                      style={{ backgroundColor: count === 0 ? '#f3f4f6' : `rgba(37, 99, 235, ${0.15 + 0.85 * (count / max)})` }}
                    >
                      <span className="sr-only">{`${DAYS[d]} ${h} h : ${count}`}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default HeatmapCard;
