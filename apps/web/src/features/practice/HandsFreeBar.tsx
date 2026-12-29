import { Layers, Plus, Square } from "lucide-react";
import { useLang } from "../../shared/i18n";

/** Hands-free settings (delay, build-up) and the stop button, plus the offer to add more words */
export function HandsFreeBar({ delay, onDelay, buildUp, onToggleBuildUp, activeCount, totalCount, onStop, offerMore, onAddMore, onDeclineMore }: {
  delay: number;
  onDelay: (n: number) => void;
  buildUp: boolean;
  onToggleBuildUp: () => void;
  /** Words in play now, out of all the words in the round */
  activeCount: number;
  totalCount: number;
  onStop: () => void;
  offerMore: boolean;
  onAddMore: () => void;
  onDeclineMore: () => void;
}) {
  const { t } = useLang();
  return (
    <>
      <div className="hf-bar">
        <div className="hf-opts">
          <label>
            {t("hf_delay")}
            <input type="number" min={1} max={60} value={delay} onChange={(e) => onDelay(Number(e.target.value))} />
          </label>
          <button className={`hf-toggle ${buildUp ? "on" : ""}`} aria-pressed={buildUp}
            title={t("hf_build_title")} onClick={onToggleBuildUp}>
            <Layers className="icon" /> {t("hf_build")}
            {buildUp && ` · ${activeCount} / ${totalCount}`}
          </button>
        </div>
        <button className="btn hf-stop" onClick={onStop}><Square className="icon filled" /> {t("hf_stop")}</button>
      </div>

      {offerMore && (
        <div className="hf-more">
          <span>{t("hf_more_q")}</span>
          <div className="row">
            <button className="btn primary" onClick={onAddMore}><Plus className="icon" /> {t("hf_more_yes")}</button>
            <button className="btn" onClick={onDeclineMore}>{t("hf_more_no")}</button>
          </div>
        </div>
      )}
    </>
  );
}
