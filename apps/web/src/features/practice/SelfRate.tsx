import { ArrowRight, Check, Minus, X } from "lucide-react";
import { useLang } from "../../shared/i18n";

export type SelfRating = "miss" | "almost" | "got";

/** "How did you do?" buttons; once rated, a confirmation with a button to the next word */
export function SelfRate({ rated, onRate, onNext }: { rated: boolean; onRate: (r: SelfRating) => void; onNext: () => void }) {
  const { t } = useLang();
  return (
    <div className="self-rate">
      {!rated ? (
        <>
          <div className="q">{t("self_q")}</div>
          <div className="row">
            <button className="btn miss" onClick={() => onRate("miss")}><X className="icon" /> {t("self_miss")}</button>
            <button className="btn almost" onClick={() => onRate("almost")}><Minus className="icon" /> {t("self_almost")}</button>
            <button className="btn got" onClick={() => onRate("got")}><Check className="icon" /> {t("self_got")}</button>
          </div>
        </>
      ) : (
        <div className="saved">
          {t("saved")}
          <button className="btn primary" onClick={onNext}>{t("next_word")} <ArrowRight className="icon flip-rtl" /></button>
        </div>
      )}
    </div>
  );
}
