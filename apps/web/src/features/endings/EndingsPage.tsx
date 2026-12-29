import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Check, Eye, Keyboard, RotateCcw, Tags, Volume2 } from "lucide-react";
import type { EndingNoun, Person, SentenceAnswer } from "@arabic/lesson-types";
import { useLang } from "../../shared/i18n";
import { recordScore } from "../../shared/progress";
import { Picker } from "../../shared/Picker";
import { Seg } from "../../shared/Seg";
import { useLesson } from "../../lessons/LessonLayout";
import { checkAnswer, type CheckResult } from "../sentences/check";
import { HebrewKeyboard } from "../sentences/HebrewKeyboard";
import { deleteBack, typeKey, type Edit } from "../sentences/nikud";
import { loadAttempts, saveAttempts } from "../sentences/report";
import { SCORES, sentenceKey } from "../sentences/score";

/** One shared player, so clips never overlap */
const player = typeof Audio !== "undefined" ? new Audio() : null;
const play = (src?: string) => { if (player && src) { player.src = src; player.play().catch(() => {}); } };

/** The הטיות tables of the slides: one noun, a row for each person, write the noun with its ending */
export function EndingsPage() {
  const { lesson } = useLesson();
  const { t, loc, lang } = useLang();
  const [params, setParams] = useSearchParams();
  const [keyboard, setKeyboard] = useState(() => localStorage.getItem("hebrewKeyboard") !== "off");
  const [showEndings, setShowEndings] = useState(true);

  const nouns = lesson.endings?.nouns ?? [];
  const sets = (lesson.sentenceSets ?? []).filter((s) => nouns.some((n) => n.set === s.id));
  if (!nouns.length) {
    return (
      <section className="practice">
        <div className="card">
          <p>{t("end_none")}</p>
          <Link className="btn" to={`/${lesson.id}/practice`}>{t("go_home")}</Link>
        </div>
      </section>
    );
  }

  // The noun lives in the URL (?noun=beit), and its set follows from it
  const noun = nouns.find((n) => n.id === params.get("noun")) ?? nouns[0];
  const setNoun = (id: string) => setParams({ noun: id }, { replace: true });
  const move = (by: number) => setNoun(nouns[(nouns.indexOf(noun) + by + nouns.length) % nouns.length].id);

  const toggleKeyboard = () => {
    localStorage.setItem("hebrewKeyboard", keyboard ? "off" : "on");
    setKeyboard(!keyboard);
  };

  return (
    <section className="practice sentences endings">
      <div className="controls">
        <Seg className="set-pick" value={noun.set} onChange={(s) => setNoun(nouns.find((n) => n.set === s)!.id)}
          options={sets.map((s) => ({ value: s.id, label: loc(s) }))} />
        <Picker value={noun.id} onChange={setNoun} dir={lang === "he" ? "rtl" : "ltr"} ariaLabel={t("end_noun")}
          options={nouns.filter((n) => n.set === noun.set).map((n) => ({ value: n.id, label: `${n.word.hebrew_letters} · ${n.hebrew}` }))} />
        <button className={`hf-toggle ${showEndings ? "on" : ""}`} aria-pressed={showEndings} onClick={() => setShowEndings(!showEndings)}>
          <Tags className="icon" /> {t("end_show_endings")}
        </button>
        <button className={`hf-toggle ${keyboard ? "on" : ""}`} aria-pressed={keyboard} onClick={toggleKeyboard}>
          <Keyboard className="icon" /> {t("sent_keyboard")}
        </button>
      </div>
      <div className="practice-main">
        {/* a new noun starts with an empty table */}
        <EndingTable key={noun.id} noun={noun} persons={lesson.endings!.persons} position={`${nouns.indexOf(noun) + 1} / ${nouns.length}`}
          keyboard={keyboard} showEndings={showEndings} onMove={move} />
        <p className="rec-hint"><Link to={`/${lesson.id}/sentences?set=${noun.set}`}>{t("end_one_by_one")}</Link></p>
      </div>
    </section>
  );
}

function EndingTable({ noun, persons, position, keyboard, showEndings, onMove }: {
  noun: EndingNoun; persons: Person[]; position: string; keyboard: boolean; showEndings: boolean; onMove: (by: number) => void;
}) {
  const { lesson, progress, setProgress } = useLesson();
  const { t, lang } = useLang();
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, CheckResult>>({});
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  /** Rows already scored: the first check of an attempt is the one that counts */
  const scored = useRef(new Set<string>());
  const fields = useRef<Record<string, HTMLInputElement | null>>({});
  /** The row the on-screen keyboard types in */
  const [active, setActive] = useState(persons[0].id);

  const sentenceId = (person: string) => `${noun.id}-${person}`;
  // the same forms, with their clips, are sentences of the lesson
  const answersOf = (person: string): SentenceAnswer[] =>
    lesson.sentences?.find((s) => s.id === sentenceId(person))?.answers ?? noun.forms[person];

  const change = (person: string, text: string) => {
    setInputs({ ...inputs, [person]: text });
    const { [person]: _, ...rest } = results;
    setResults(rest);
  };
  const edit = (apply: (text: string, start: number, end: number) => Edit) => {
    const el = fields.current[active];
    const text = inputs[active] ?? "";
    const r = apply(text, el?.selectionStart ?? text.length, el?.selectionEnd ?? text.length);
    change(active, r.text);
    el?.focus({ preventScroll: true });
    requestAnimationFrame(() => { el?.setSelectionRange(r.caret, r.caret); });
  };

  const check = (ids: string[]) => {
    const filled = ids.filter((id) => inputs[id]?.trim());
    if (!filled.length) return;
    const checked = { ...results };
    const attempts = loadAttempts(lesson.id);
    let next = progress;
    for (const id of filled) {
      const r = checkAnswer(inputs[id], answersOf(id).map((a) => a.hebrew_letters));
      checked[id] = r;
      attempts[sentenceId(id)] = { input: inputs[id], level: r.level };
      // a row whose answer was already on screen does not count
      if (!scored.current.has(id) && !shown.has(id)) next = recordScore(next, sentenceKey(sentenceId(id)), SCORES[r.level]);
      scored.current.add(id);
    }
    setResults(checked);
    setShown(new Set([...shown, ...filled]));
    saveAttempts(lesson.id, attempts);
    if (next !== progress) setProgress(next);
  };

  const onKeyDown = (e: React.KeyboardEvent, person: string) => {
    if (e.key !== "Enter" || !inputs[person]?.trim()) return;
    e.preventDefault();
    check([person]);
    const r = checkAnswer(inputs[person], answersOf(person).map((a) => a.hebrew_letters));
    play(answersOf(person)[r.answer].audio);
    const after = persons.slice(persons.findIndex((p) => p.id === person) + 1);
    const next = after.find((p) => !inputs[p.id]?.trim());
    if (next) fields.current[next.id]?.focus();
  };

  const clear = () => {
    setInputs({}); setResults({}); setShown(new Set()); scored.current.clear();
    fields.current[persons[0].id]?.focus({ preventScroll: true });
  };

  const right = Object.values(results).filter((r) => r.level === "exact").length;
  const checkedCount = Object.keys(results).length;

  return (
    <div className="card">
      <div className="prompt">
        <div className="label">{t("end_prompt")}</div>
        <div className="round">{position}</div>
        <div className="hebrew" lang="he">{noun.word.hebrew_letters}</div>
        <div><bdi lang="he">{noun.hebrew}</bdi> · <bdi lang="ar">{noun.word.arabic}</bdi> · <bdi>{noun.word.latin}</bdi></div>
      </div>

      <div className="end-rows" dir="rtl">
        {persons.map((p) => {
          const result = results[p.id];
          const answers = answersOf(p.id);
          const main = answers[result?.answer ?? 0];
          const others = answers.filter((a) => a !== main);
          return (
            <div className={`end-row ${result?.level ?? ""}`} key={p.id}>
              <label className="end-who" htmlFor={`end-${p.id}`}>
                <span className="of" lang="he">{p.of}</span>
                <span className="sub">{lang === "en" ? <bdi>{p.en}</bdi> : <><bdi lang="he">{p.hebrew}</bdi> · <bdi lang="he">{p.pronoun.hebrew_letters}</bdi></>}</span>
              </label>
              {showEndings && <span className="end-suffix" lang="he">־{p.ending}</span>}
              <input id={`end-${p.id}`} ref={(el) => { fields.current[p.id] = el; }} className="end-field" dir="rtl" lang="he"
                value={inputs[p.id] ?? ""} inputMode={keyboard ? "none" : "text"} enterKeyHint="next"
                autoComplete="off" autoCorrect="off" spellCheck={false}
                onFocus={(e) => { setActive(p.id); e.target.scrollIntoView({ block: "nearest" }); }} onChange={(e) => change(p.id, e.target.value)} onKeyDown={(e) => onKeyDown(e, p.id)} />
              {shown.has(p.id) ? (
                <div className="end-answer">
                  {result && <span className="verdict">{t(`sent_${result.level}`)}</span>}
                  <span className="he" lang="he">{main.hebrew_letters}</span>
                  <span lang="ar">{main.arabic}</span>
                  <bdi className="lat">{main.latin}</bdi>
                  {main.audio && <button className="play-btn" title="▶" aria-label="▶" onClick={() => play(main.audio)}><Volume2 className="icon" /></button>}
                  {others.map((a) => <span className="lat" key={a.hebrew_letters}>{t("end_also")}: <bdi lang="he">{a.hebrew_letters}</bdi></span>)}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* stays in view under the rows, whichever one is being filled */}
      {keyboard && <div className="end-keyboard">
        <HebrewKeyboard onKey={(c) => edit((text, start, end) => typeKey(text, start, end, c))} onBackspace={() => edit(deleteBack)} />
      </div>}

      {checkedCount > 0 && <div className="status" role="status">{t("end_score").replace("{n}", String(right)).replace("{total}", String(checkedCount))}</div>}

      <div className="actions">
        <button className="btn primary" onClick={() => check(persons.map((p) => p.id))} disabled={!Object.values(inputs).some((v) => v.trim())}>
          <Check className="icon" /> {t("end_check_all")}
        </button>
        <button className="btn" onClick={() => setShown(new Set(persons.map((p) => p.id)))} disabled={shown.size === persons.length}>
          <Eye className="icon" /> {t("end_show_all")}
        </button>
        <button className="btn" onClick={clear}><RotateCcw className="icon" /> {t("end_clear")}</button>
      </div>
      <div className="actions">
        <button className="btn" onClick={() => onMove(-1)}><ArrowLeft className="icon flip-rtl" /> {t("end_prev")}</button>
        <button className="btn" onClick={() => onMove(1)}>{t("end_next")} <ArrowRight className="icon flip-rtl" /></button>
      </div>
      <div className="kbd-hint">{t("end_kbd")}</div>
      <p className="rec-hint">{t("sent_check_note")}</p>
    </div>
  );
}
