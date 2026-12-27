import { useLang } from "../../shared/i18n";
import type { GeminiRating } from "./gemini";

/** Gemini's score and feedback on a recording */
export function GeminiResult({ rating }: { rating: GeminiRating }) {
  const { t } = useLang();
  return (
    <div className="result">
      <div className={`score ${rating.score >= 8 ? "good" : rating.score >= 6 ? "mid" : "bad"}`}>{rating.score}/10</div>
      <div className="bubble" dir="auto">
        {t("gemini_heard")}: {rating.heard} {rating.correct_word ? "" : t("gemini_wrong_word")}
        {"\n"}✓ {rating.good}{"\n"}→ {rating.fix}
      </div>
    </div>
  );
}
