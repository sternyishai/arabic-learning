import { Delete } from "lucide-react";
import { useLang } from "../../shared/i18n";

/** The Israeli keyboard layout, so the letters are where a Hebrew typist expects them */
const ROWS = [
  ["ק", "ר", "א", "ט", "ו", "ן", "ם", "פ"],
  ["ש", "ד", "ג", "כ", "ע", "י", "ח", "ל", "ך", "ף"],
  ["ז", "ס", "ב", "ה", "נ", "מ", "צ", "ת", "ץ", "׳"],
];

/** The points the teacher uses, with the sound each one makes */
export const POINTS: { mark: string; he: string; en: string }[] = [
  { mark: "\u05B7", he: "פתח · a", en: "patah · a" },
  { mark: "\u05B6", he: "סגול · e", en: "segol · e" },
  { mark: "\u05B4", he: "חיריק · i", en: "hiriq · i" },
  { mark: "\u05B9", he: "חולם · o", en: "holam · o" },
  { mark: "\u05BB", he: "קובוץ · u", en: "qubuts · u" },
  { mark: "\u05B0", he: "שווא", en: "sheva" },
  { mark: "\u05BC", he: "דגש", en: "dagesh" },
  { mark: "\u05C1", he: "שׁ (נקודה ימנית)", en: "shin dot" },
  { mark: "\u05B8", he: "קמץ · a", en: "qamats · a" },
  { mark: "\u05B5", he: "צירה · e", en: "tsere · e" },
];

/**
 * An on-screen Hebrew keyboard with nikud. A point goes on the letter before the caret.
 * Buttons use onMouseDown preventDefault, so the text field keeps focus (and its caret).
 */
export function HebrewKeyboard({ onKey, onBackspace }: { onKey: (text: string) => void; onBackspace: () => void }) {
  const { lang } = useLang();
  const keep = (e: React.MouseEvent) => e.preventDefault();
  return (
    <div className="hkb" dir="rtl" lang="he">
      <div className="hkb-row hkb-points">
        {POINTS.map((p) => (
          <button key={p.mark} className="hkb-key point" title={p[lang]} aria-label={p[lang]} onMouseDown={keep} onClick={() => onKey(p.mark)}>
            {"\u25CC" + p.mark}
          </button>
        ))}
      </div>
      {ROWS.map((row, i) => (
        <div className="hkb-row" key={i}>
          {row.map((c) => (
            <button key={c} className="hkb-key" onMouseDown={keep} onClick={() => onKey(c)}>{c}</button>
          ))}
        </div>
      ))}
      <div className="hkb-row">
        <button className="hkb-key wide" onMouseDown={keep} onClick={() => onKey("-")}>-</button>
        <button className="hkb-key space" aria-label="space" onMouseDown={keep} onClick={() => onKey(" ")}>␣</button>
        <button className="hkb-key wide" aria-label="backspace" onMouseDown={keep} onClick={onBackspace}><Delete className="icon" /></button>
      </div>
    </div>
  );
}
