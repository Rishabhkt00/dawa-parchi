import {
  Clock,
  Coffee,
  Droplets,
  Info,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import '../styles/label.css';
import type { ConfirmedSnapshot, FoodKey, LabelSize, RouteKey, TimeOfDay } from '../types/medication';
import {
  formatDoseEn,
  formatDoseHi,
  formatDurationEn,
  formatDurationHi,
  formatFrequencyEn,
  formatFrequencyHi,
} from '../utils/formatters';

interface LabelProps {
  snapshot: ConfirmedSnapshot;
  size: LabelSize;
}

const FOOD_EN: Record<FoodKey, string> = {
  before_food: 'Before food',
  after_food: 'After food',
  with_food: 'With food',
  empty_stomach: 'Empty stomach',
};

const FOOD_HI: Record<FoodKey, string> = {
  before_food: 'खाने से पहले',
  after_food: 'खाने के बाद',
  with_food: 'खाने के साथ',
  empty_stomach: 'खाली पेट',
};

const TIME_ICONS: Record<TimeOfDay, React.ReactNode> = {
  morning: <Clock className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />,
  afternoon: <Clock className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />,
  evening: <Clock className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />,
  night: <Clock className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />,
};

const TIME_EN: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
};

const TIME_HI: Record<TimeOfDay, string> = {
  morning: 'सुबह',
  afternoon: 'दोपहर',
  evening: 'शाम',
  night: 'रात',
};

const ROUTE_EN: Record<RouteKey, string> = {
  both_eyes: 'In both eyes',
  right_eye: 'In the right eye',
  left_eye: 'In the left eye',
  both_ears: 'In both ears',
  nose: 'In the nose',
  skin: 'Apply on the skin',
};

const ROUTE_HI: Record<RouteKey, string> = {
  both_eyes: 'दोनों आँखों में',
  right_eye: 'दाहिनी आँख में',
  left_eye: 'बाईं आँख में',
  both_ears: 'दोनों कानों में',
  nose: 'नाक में',
  skin: 'त्वचा पर लगाएं',
};

export function Label({ snapshot, size }: LabelProps) {
  const { instruction, labelLanguage: lang, confirmedAt } = snapshot;
  const isHi = lang === 'hi';
  const is80 = size === '80mm';

  const { medicineName, strength, dose, route, frequency, times, food, duration, extra, warning } =
    instruction;

  const confirmedDate = new Date(confirmedAt).toLocaleString('en-IN', {
    dateStyle: 'short',
    timeStyle: 'short',
    hour12: true,
  });

  return (
    <div
      className={`dp-label${is80 ? ' dp-label--80mm' : ''}`}
      lang={lang}
      data-testid="dp-label"
      data-label-size={size}
    >
      <div className="dp-label__inner">
        {/* Brand bar */}
        <div className="dp-label__brand">
          <span>Dawa Parchi</span>
          <span>{size}</span>
        </div>

        {/* Medicine name + strength */}
        <div className="dp-label__section">
          <h2 className="dp-label__name">{medicineName.value}</h2>
          {strength.value && (
            <p className="dp-label__strength">
              {strength.value.text ??
                (strength.value.amount !== null
                  ? `${strength.value.amount}${strength.value.unit ? ` ${strength.value.unit}` : ''}`
                  : null)}
            </p>
          )}
        </div>

        {/* Dose */}
        {dose.value && (
          <div className="dp-label__section">
            <p className="dp-label__field-heading">{isHi ? 'खुराक' : 'Dose'}</p>
            <p className="dp-label__dose">
              {isHi ? formatDoseHi(dose.value) : formatDoseEn(dose.value)}
            </p>
          </div>
        )}

        {/* Times of day chips */}
        {times.value && times.value.length > 0 && (
          <div className="dp-label__section">
            <div className="dp-label__chips">
              {times.value.map((t) => (
                <span key={t} className="dp-label__chip">
                  {TIME_ICONS[t]}
                  <span lang={lang}>{isHi ? TIME_HI[t] : TIME_EN[t]}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Frequency */}
        {frequency.value && (
          <div className="dp-label__section">
            <p className="dp-label__line" lang={lang}>
              {isHi ? formatFrequencyHi(frequency.value) : formatFrequencyEn(frequency.value)}
            </p>
          </div>
        )}

        {/* Food timing */}
        {food.value && (
          <div className="dp-label__section">
            <div className="dp-label__food-row">
              <Coffee className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />
              <span lang={lang}>{isHi ? FOOD_HI[food.value] : FOOD_EN[food.value]}</span>
            </div>
          </div>
        )}

        {/* Route */}
        {route.value && (
          <div className="dp-label__section">
            <div className="dp-label__food-row">
              <Droplets className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />
              <span lang={lang}>{isHi ? ROUTE_HI[route.value] : ROUTE_EN[route.value]}</span>
            </div>
          </div>
        )}

        {/* Duration */}
        {duration.value && (
          <div className="dp-label__section">
            <p className="dp-label__field-heading">{isHi ? 'अवधि' : 'Duration'}</p>
            <p className="dp-label__duration" lang={lang}>
              {isHi ? formatDurationHi(duration.value) : formatDurationEn(duration.value)}
            </p>
          </div>
        )}

        {/* Extra */}
        {extra.value && (extra.value.phrases.length > 0 || extra.value.customText?.trim()) && (
          <div className="dp-label__section">
            <p className="dp-label__field-heading">{isHi ? 'ध्यान दें' : 'Note'}</p>
            {extra.value.phrases.includes('shake_well') && (
              <p className="dp-label__note" lang={lang}>
                {isHi ? 'उपयोग से पहले अच्छी तरह हिलाएं' : 'Shake well before use'}
              </p>
            )}
            {extra.value.phrases.includes('use_as_instructed') && (
              <p className="dp-label__note" lang={lang}>
                {isHi ? 'केवल निर्देशानुसार उपयोग करें' : 'Use only as instructed'}
              </p>
            )}
            {extra.value.customText?.trim() && (
              <p className="dp-label__note">{extra.value.customText.trim()}</p>
            )}
          </div>
        )}

        {/* Warning */}
        {warning.value && (
          <div className="dp-label__section">
            <div className="dp-label__food-row">
              <ShieldAlert className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />
              <span className="dp-label__note">{warning.value.customText}</span>
            </div>
          </div>
        )}

        {/* Footer */}
        <div>
          <div className="dp-label__food-row" style={{ gap: '1mm' }}>
            <Printer className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />
            <Info className="dp-label__icon" aria-hidden="true" strokeWidth={2.5} />
          </div>
          <p className="dp-label__footer">Confirmed by pharmacist · {confirmedDate}</p>
          <p className="dp-label__footer">Not a prescription. Not clinical advice.</p>
        </div>
      </div>
    </div>
  );
}
