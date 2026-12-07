import HelpTip from './HelpTip';
import Sparkline from './Sparkline';
import { describeDelta, formatNumber, formatPercent, periodPhrase, previousPhrase } from './searchUi';

const KpiCard = ({ title, value, sentence, help, delta, sparkline, sparkClass, loading, deltaHint }) => (
  <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-5 flex flex-col gap-2">
    <div className="flex items-center gap-1.5">
      <h3 className="text-sm font-medium text-gray-600">{title}</h3>
      <HelpTip>{help}</HelpTip>
    </div>
    {loading ? (
      <div className="h-8 w-24 rounded bg-gray-100 animate-pulse" />
    ) : (
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">{value}</p>
          {delta ? (
            <p className={`text-xs font-medium ${delta.className}`} title={deltaHint}>
              {delta.arrow} {delta.text} <span className="font-normal text-gray-400">vs {deltaHint}</span>
            </p>
          ) : (
            <p className="text-xs text-gray-400">Pas de comparaison possible</p>
          )}
        </div>
        <Sparkline values={sparkline} className={sparkClass} />
      </div>
    )}
    <p className="text-xs text-gray-500 leading-relaxed">{sentence}</p>
  </div>
);

/** The four numbers that matter, each explained in one sentence and compared with the previous period. */
const KpiCards = ({ overview, days, loading }) => {
  const prev = previousPhrase(days);
  const searches = overview?.searches;
  const rate = overview?.successRatePct;
  const unmet = overview?.unmet;
  const fresh = overview?.newTerms;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
      <KpiCard
        title="Recherches"
        loading={loading}
        value={formatNumber(searches?.value)}
        delta={describeDelta(searches?.deltaPct)}
        deltaHint={prev}
        sparkline={searches?.sparkline}
        sparkClass="text-blue-500"
        sentence={`Nombre de recherches lancées par vos clients ${periodPhrase(days)}.`}
        help="Une même personne qui retape le même mot dans les 30 minutes n’est comptée qu’une fois. Les recherches faites depuis l’admin ne sont pas comptées."
      />
      <KpiCard
        title="Taux de réussite"
        loading={loading}
        value={formatPercent(rate?.value)}
        delta={describeDelta(rate?.deltaPct, { kind: 'pts' })}
        deltaHint={prev}
        sparkline={rate?.sparkline}
        sparkClass="text-emerald-500"
        sentence={`Sur 100 recherches, ${Math.round(rate?.value ?? 100)} ont trouvé au moins un livre.`}
        help="Part des recherches qui affichent au moins un résultat. Chaque synonyme ajouté ou livre créé depuis « À traiter » le fait monter."
      />
      <KpiCard
        title="Demandes non satisfaites"
        loading={loading}
        value={formatNumber(unmet?.value)}
        delta={describeDelta(unmet?.deltaPct, { goodWhenUp: false })}
        deltaHint={prev}
        sparkline={unmet?.sparkline}
        sparkClass="text-rose-500"
        sentence="Recherches sans résultat, ou dont tous les livres trouvés sont en rupture ou masqués."
        help="Recherches sans résultat, plus les recherches qui ne trouvent que des livres en rupture ou masqués. Cette seconde partie porte sur les 50 termes les plus cherchés (onglet « Demande vs stock »). La courbe ne montre que les recherches sans résultat."
      />
      <KpiCard
        title="Nouveaux termes"
        loading={loading}
        value={formatNumber(fresh?.value)}
        delta={describeDelta(fresh?.deltaPct)}
        deltaHint={prev}
        sentence={`Termes que personne n’avait jamais cherchés avant, apparus ${periodPhrase(days)}.`}
        help="Un nouveau terme peut signaler une nouveauté en librairie, un sujet d’actualité ou une publicité qui fait parler d’un livre."
      />
    </div>
  );
};

export default KpiCards;
