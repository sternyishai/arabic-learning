import { useEffect, useRef } from "react";
import type { Word, WordForm } from "@arabic/lesson-types";
import { useLang } from "../../shared/i18n";

/** The answer area of the card: the answer once it is shown, and a placeholder until then */
export function AnswerView({ word, form, meaning, shown, reverse, handsFree, countdown }: {
  word: Word | null;
  /** The form being asked (singular or plural) */
  form: WordForm | null | undefined;
  meaning: string | undefined;
  shown: boolean;
  /** Arabic → Hebrew: the answer is the Hebrew meaning */
  reverse: boolean;
  handsFree: boolean;
  countdown: number | null;
}) {
  const { t } = useLang();
  // On a short phone screen a tall answer can start under the buttons stuck to the bottom: bring it
  // into view (.answer's scroll-margin leaves room for them). Does nothing when it is already visible.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown) ref.current?.scrollIntoView({ block: "nearest" });
  }, [shown, form]);
  return (
    <div className="answer" ref={ref}>
      {shown && reverse && meaning ? (
        <div className="meaning" lang="he">{meaning}</div>
      ) : shown && form && handsFree && word ? (
        <div className="hf-forms">
          <HandsFreeForm label={t("singular")} form={word.singular} />
          {word.plural && <HandsFreeForm label={t("plural")} form={word.plural} />}
        </div>
      ) : shown && form ? (
        <div className="options">
          {[form, ...(form.also ?? [])].map((f, i) => (
            <div className="option" key={f.arabic}>
              <div className="ar">{f.arabic}</div>
              <div className="he" lang="he">{f.hebrew_letters}</div>
              <div className="lat">{f.latin}</div>
              {f.audio && <audio key={f.audio} controls autoPlay={i === 0} src={f.audio} />}
            </div>
          ))}
        </div>
      ) : handsFree ? (
        <div className="hidden-answer hf-count">
          {countdown != null ? `${t("hf_answer_in")} ${countdown}…` : t("hf_listen")}
        </div>
      ) : (
        <div className="hidden-answer">{t("try_memory")}</div>
      )}
    </div>
  );
}

/** One form of the answer in hands-free mode: big, no controls (the page plays it).  */
function HandsFreeForm({ label, form }: { label: string; form: WordForm }) {
  return (
    <div className="hf-form">
      <div className="hf-label">{label}</div>
      {[form, ...(form.also ?? [])].map((f) => (
        <div className="option" key={f.arabic}>
          <div className="ar">{f.arabic}</div>
          <div className="he" lang="he">{f.hebrew_letters}</div>
          <div className="lat">{f.latin}</div>
        </div>
      ))}
    </div>
  );
}
