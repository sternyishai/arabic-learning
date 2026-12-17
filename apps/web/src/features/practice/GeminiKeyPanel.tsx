import { useState } from "react";
import { useLang } from "../../shared/i18n";
import { DEFAULT_MODEL, saveGeminiSettings, type GeminiSettings } from "./gemini";

export function GeminiKeyPanel({ settings, onSave }: { settings: GeminiSettings; onSave: (s: GeminiSettings) => void }) {
  const { t } = useLang();
  const [key, setKey] = useState(settings.key);
  const [model, setModel] = useState(settings.model);
  const save = (s: GeminiSettings) => { saveGeminiSettings(s); onSave(s); };
  return (
    <form className="key-panel" onSubmit={(e) => { e.preventDefault(); save({ key: key.trim(), model: model.trim() || DEFAULT_MODEL }); }}>
      <p>{t("gemini_key_intro")}</p>
      <div className="row">
        <input type="password" dir="ltr" autoComplete="off" placeholder={t("gemini_key_placeholder")} value={key} onChange={(e) => setKey(e.target.value)} />
        <input dir="ltr" style={{ flex: "0 1 180px" }} aria-label={t("gemini_model")} title={t("gemini_model")} value={model} onChange={(e) => setModel(e.target.value)} />
        <button className="btn primary" disabled={!key.trim()}>{t("save")}</button>
        {settings.key && (
          <button type="button" className="btn" onClick={() => { setKey(""); save({ key: "", model }); }}>{t("gemini_remove_key")}</button>
        )}
      </div>
    </form>
  );
}
