import { ShieldCheck, ShieldAlert, Activity } from 'lucide-react';
import { TRANSLATIONS, formatText } from '../utils/i18n';

const LEVEL_STYLES = {
  LOW: {
    bg: 'bg-white/95 border-emerald-200 text-emerald-800',
    badge: 'bg-emerald-100 text-emerald-700',
    icon: ShieldCheck,
  },
  MODERATE: {
    bg: 'bg-amber-50/95 border-amber-300 text-amber-900',
    badge: 'bg-amber-200 text-amber-900',
    icon: Activity,
  },
  HIGH: {
    bg: 'bg-orange-50/95 border-orange-400 text-orange-950',
    badge: 'bg-orange-500 text-white',
    icon: ShieldAlert,
  },
  CRITICAL: {
    bg: 'bg-red-600/95 border-red-300 text-white',
    badge: 'bg-white text-red-700',
    icon: ShieldAlert,
  },
};

const RiskStatusCard = ({ riskEvaluation, language = 'en' }) => {
  if (!riskEvaluation) return null;

  const t = TRANSLATIONS[language === 'th' ? 'th' : 'en'];
  const style = LEVEL_STYLES[riskEvaluation.level] || LEVEL_STYLES.LOW;
  const Icon = style.icon;
  const primaryReason = riskEvaluation.reasons?.[0];
  const reasonText = primaryReason
    ? formatText(t.riskReasons[primaryReason.key], primaryReason.vars)
    : t.riskReasons.safe;

  return (
    <div
      className={`backdrop-blur-md border-2 rounded-2xl shadow-xl px-4 py-3 max-w-xs w-full transition-colors ${style.bg}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="w-5 h-5 shrink-0" />
          <span className="font-bold text-sm">
            {t.riskScore}: {riskEvaluation.score}/100
          </span>
        </div>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${style.badge}`}>
          {t.riskLevels[riskEvaluation.level]}
        </span>
      </div>

      <p className="text-xs mt-1.5 opacity-90 line-clamp-2">{reasonText}</p>

      <div className="flex items-center justify-between text-[11px] opacity-80 mt-2 pt-1.5 border-t border-current/15">
        <span>
          {t.speedLabel}: {riskEvaluation.speedKmh} {t.kmh}
        </span>
        {riskEvaluation.routeHazardCount > 0 && (
          <span className="font-semibold">
            {formatText(t.routeHazards, { count: riskEvaluation.routeHazardCount })}
          </span>
        )}
      </div>
    </div>
  );
};

export default RiskStatusCard;
