import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Car, Check, FileDown, Keyboard, Lightbulb, MessageCircle, Shuffle, Square, Trash2, Volume2 } from "lucide-react";
import type { Sentence, SentenceAnswer } from "@arabic/lesson-types";
import { useLang } from "../../shared/i18n";
import { recordScore } from "../../shared/progress";
import { freshShuffle } from "../../shared/shuffle";
import { Seg } from "../../shared/Seg";
import { useLesson } from "../../lessons/LessonLayout";
import { checkAnswer, type CheckResult } from "./check";
import { HebrewKeyboard } from "./HebrewKeyboard";
import { addPoint, isPoint } from "./nikud";
import { loadAttempts, MARK, reportGroups, reportText, saveAttempts, type Attempts, type ReportGroup } from "./report";
import { whatsappUrl } from "../../shared/teacher";
import { unlockAudio } from "../practice/handsFree";
import { useSentenceHandsFree } from "./useSentenceHandsFree";

/** Same 1-10 scale as word practice */
const SCORES = { exact: 9, letters: 7, wrong: 3 } as const;
/** Progress key of a sentence, kept apart from the words' keys */
export const sentenceKey = (id: string) => `sentence:${id}`;

/** One shared player, so clips never overlap */
const player = typeof Audio !== "undefined" ? new Audio() : null;
const play = (src?: string) => { if (player && src) { player.src = src; player.play().catch(() => {}); } };

export function SentencesPage() {
  const { lesson, progress, setProgress } = useLesson();
  const { t, loc, lang } = useLang();
  const all = lesson.sentences ?? [];
  const sets = lesson.sentenceSets ?? [];

  // The set lives in the URL (?set=sheet), like the topic on the practice page
  const [params, setParams] = useSearchParams();
  const set = sets.some((s) => s.id === params.get("set")) ? params.get("set")! : sets[0]?.id ?? "";
  const setSet = (v: string) => setParams((p) => { p.set("set", v); return p; }, { replace: true });

  const inSet = useMemo(() => all.filter((s) => s.set === set), [all, set]);
  /** null = the teacher's order, where each sentence builds on the ones before */
  const [order, setOrder] = useState<Sentence[] | null>(null);
  const list = order ?? inSet;
  const [index, setIndex] = useState(0);
  const sentence: Sentence | undefined = list[index];

  const [input, setInput] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [shown, setShown] = useState(false);
  /** 0 = no hint, 1 = grammar rules, 2 = rules and words */
  const [hint, setHint] = useState(0);
  const [saved, setSaved] = useState(false);
  const [keyboard, setKeyboard] = useState(() => localStorage.getItem("hebrewKeyboard") !== "off");
  const field = useRef<HTMLTextAreaElement>(null);
  /** The last answer checked for each sentence, to send to the teacher */
  const [attempts, setAttempts] = useState<Attempts>(() => loadAttempts(lesson.id));
  useEffect(() => { setAttempts(loadAttempts(lesson.id)); }, [lesson.id]);
  const keepAttempts = (a: Attempts) => { setAttempts(a); saveAttempts(lesson.id, a); };
  // after a check, editing the text and pressing Enter checks again
  const inputChanged = useRef(false);
  useEffect(() => { inputChanged.current = false; }, [result]);

  const [handsFree, setHandsFree] = useState(false);
  /** Goes up whenever a sentence starts over, which starts the next hands-free step */
  const [turn, setTurn] = useState(0);

  const reset = () => { setTurn((n) => n + 1); setInput(""); setResult(null); setShown(false); setHint(0); setSaved(false); };
  useEffect(() => { setOrder(null); setIndex(0); reset(); }, [set]);

  const go = (i: number) => {
    if (!list.length) return;
    setIndex((i + list.length) % list.length);
    reset();
    field.current?.focus({ preventScroll: true });
  };
  const { delay, setDelay, countdown, replay } = useSentenceHandsFree({
    on: handsFree, sentence, turn, shown, onReveal: () => setShown(true), onDone: () => go(index + 1),
  });
  const toggleHandsFree = () => {
    if (!handsFree) { player?.pause(); unlockAudio(); } // from the tap, so the page may play sound by itself later
    reset();
    setHandsFree(!handsFree);
  };
  const shuffle = () => {
    setOrder(order ? null : freshShuffle(inSet, (s) => s.id, [inSet]));
    setIndex(0); reset();
  };

  const toggleKeyboard = () => {
    localStorage.setItem("hebrewKeyboard", keyboard ? "off" : "on");
    setKeyboard(!keyboard);
  };

  /** Puts text at the caret; a point goes on the letter before it, replacing its vowel */
  const insert = (text: string) => {
    const el = field.current;
    const start = el?.selectionStart ?? input.length, end = el?.selectionEnd ?? input.length;
    const r = text.length === 1 && isPoint(text) && start === end
      ? addPoint(input, start, text)
      : { text: input.slice(0, start) + text + input.slice(end), caret: start + text.length };
    setInput(r.text); setResult(null);
    requestAnimationFrame(() => { el?.setSelectionRange(r.caret, r.caret); });
  };
  const backspace = () => {
    const el = field.current;
    const start = el?.selectionStart ?? input.length, end = el?.selectionEnd ?? input.length;
    const from = start === end ? Math.max(0, start - 1) : start;
    setInput(input.slice(0, from) + input.slice(end)); setResult(null);
    requestAnimationFrame(() => { el?.setSelectionRange(from, from); });
  };

  const check = () => {
    if (!sentence || !input.trim()) return;
    const r = checkAnswer(input, sentence.answers.map((a) => a.hebrew_letters));
    setResult(r); setShown(true);
    keepAttempts({ ...attempts, [sentence.id]: { input, level: r.level } });
    // the first check of an attempt is the one that counts
    if (!saved) { setProgress(recordScore(progress, sentenceKey(sentence.id), SCORES[r.level])); setSaved(true); }
    play(sentence.answers[r.answer].audio);
  };
  const reveal = () => {
    setShown(true);
    if (sentence) play(sentence.answers[0].audio);
  };

  // Enter in the field checks; once checked, Enter moves on
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    if (result && result.level !== "wrong" && !inputChanged.current) go(index + 1);
    else check();
  };

  if (!all.length) {
    return (
      <section className="practice sentences">
        <div className="card">
          <p>{t("sent_none")}</p>
          <Link className="btn" to={`/${lesson.id}/practice`}>{t("go_home")}</Link>
        </div>
      </section>
    );
  }

  const groups = reportGroups(lesson, attempts);
  const title = `${t("sent_report_title")} · ${loc(lesson.title)} · ${new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB")}`;
  const best = result ? sentence?.answers[result.answer] : undefined;
  const p = sentence ? progress[sentenceKey(sentence.id)] : undefined;

  return (
    <section className="practice sentences">
      <div className="controls">
        <Seg className="set-pick" value={set} onChange={setSet} options={sets.map((s) => ({ value: s.id, label: loc(s) }))} />
        <button className={`hf-toggle ${order ? "on" : ""}`} aria-pressed={!!order} onClick={shuffle}>
          <Shuffle className="icon" /> {t("sent_shuffle")}
        </button>
        {!handsFree && <button className={`hf-toggle ${keyboard ? "on" : ""}`} aria-pressed={keyboard} onClick={toggleKeyboard}>
          <Keyboard className="icon" /> {t("sent_keyboard")}
        </button>}
        <button className={`hf-toggle ${handsFree ? "on" : ""}`} aria-pressed={handsFree}
          title={t("sent_hf_title")} onClick={toggleHandsFree}>
          <Car className="icon" /> {t("hands_free")}
        </button>
      </div>

      <div className="practice-main">
        {handsFree && (
          <div className="hf-bar">
            <label>
              {t("hf_delay")}
              <input type="number" min={1} max={60} value={delay} onChange={(e) => setDelay(Number(e.target.value))} />
            </label>
            <button className="btn hf-stop" onClick={toggleHandsFree}><Square className="icon filled" /> {t("hf_stop")}</button>
          </div>
        )}
        <div className="card">
          {sentence && (
            <>
              <div className="prompt">
                <div className="label">{t(handsFree ? "sent_hf_prompt" : "sent_prompt")}</div>
                <div className="round">{index + 1} / {list.length}{p ? ` · ${"★".repeat(p.box)}${"☆".repeat(4 - p.box)}` : ""}</div>
                <div className="hebrew sent-he" lang="he">{sentence.hebrew}</div>
              </div>

              {!handsFree && <><div className="sent-input">
                <textarea ref={field} className="sent-field" dir="rtl" lang="he" rows={2} value={input}
                  inputMode={keyboard ? "none" : "text"} autoComplete="off" autoCorrect="off" spellCheck={false}
                  placeholder={t("sent_placeholder")}
                  onChange={(e) => { setInput(e.target.value); inputChanged.current = true; }}
                  onKeyDown={onKeyDown} />
                {keyboard && <HebrewKeyboard onKey={(c) => { insert(c); inputChanged.current = true; }} onBackspace={() => { backspace(); inputChanged.current = true; }} />}
              </div>

              <div className="actions">
                <button className="btn" onClick={() => setHint(Math.min(2, hint + 1))} disabled={hint >= 2}>
                  <Lightbulb className="icon" /> {t(hint ? "sent_more_hint" : "sent_hint")}
                </button>
                <button className="btn primary" onClick={check} disabled={!input.trim()}><Check className="icon" /> {t("sent_check")}</button>
                <button className="btn" onClick={reveal} disabled={shown}>{t("show_answer")}</button>
              </div></>}

              {handsFree && !shown && (
                <div className="answer">
                  <div className="hidden-answer hf-count">
                    {countdown != null ? `${t("hf_answer_in")} ${countdown}…` : t("hf_listen")}
                  </div>
                </div>
              )}

              {hint > 0 && (
                <div className="sent-hints">
                  {sentence.rules.length > 0 && (
                    <ul className="rules">
                      {sentence.rules.map((id) => lesson.rules?.[id]).filter((r) => r).map((r) => (
                        <li key={r!.example}><span dir="auto">{loc(r!)}</span> <span className="ex" lang="he" dir="rtl">{r!.example}</span></li>
                      ))}
                    </ul>
                  )}
                  {hint > 1 && (
                    <div className="chips">
                      {Object.entries(sentence.words).map(([he, ar]) => (
                        <span className="chip" key={he}><bdi lang="he">{he}</bdi><bdi className="h" lang="he">{ar}</bdi></span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {result && (
                <div className={`sent-result ${result.level}`}>
                  <div className="verdict">{t(`sent_${result.level}`)}</div>
                  <div className="diff" lang="he" dir="rtl">
                    {result.words.map((w, i) => w.status ? <span key={i} className={`w ${w.status}`}>{w.text}</span> : <span key={i}>{w.text}</span>)}
                  </div>
                  {result.level !== "exact" && <div className="legend">{t("sent_legend")}</div>}
                </div>
              )}

              {shown && (
                <div className="answer sent-answers">
                  {/* the closest answer first */}
                  {(best ? [best, ...sentence.answers.filter((a) => a !== best)] : sentence.answers).map((a) => (
                    <AnswerView key={a.hebrew_letters} a={a} canPlay={!handsFree} />
                  ))}
                  <p className="rec-hint">{t("sent_check_note")}</p>
                </div>
              )}
            </>
          )}

          <div className={`actions ${handsFree ? "hf-actions" : ""}`}>
            <button className="btn" onClick={() => go(index - 1)}><ArrowLeft className="icon flip-rtl" /> {t("sent_prev")}</button>
            {handsFree && <button className="btn primary" onClick={replay} disabled={!shown}><Volume2 className="icon" /> {t("hf_again")}</button>}
            <button className="btn" onClick={() => go(index + 1)}>{t("sent_next")} <ArrowRight className="icon flip-rtl" /></button>
          </div>
          {!handsFree && <div className="kbd-hint">{t("sent_kbd")}</div>}
        </div>

        <SendPanel groups={groups} title={title}
          onClear={() => { if (confirm(t("sent_clear_confirm"))) keepAttempts({}); }}
          text={() => reportText(title, groups, loc, { mine: t("sent_mine"), answer: t("sent_answer") })} />
      </div>
      {groups.length > 0 && createPortal(<PrintSheet groups={groups} title={title} lang={lang} />, document.body)}
    </section>
  );
}

function AnswerView({ a, canPlay }: { a: SentenceAnswer; canPlay: boolean }) {
  return (
    <div className="option">
      <div className="he" lang="he">{a.hebrew_letters}</div>
      <div className="ar" lang="ar">
        {a.arabic}
        {canPlay && a.audio && <button className="play-btn" title="▶" aria-label="▶" onClick={() => play(a.audio)}><Volume2 className="icon" /></button>}
      </div>
      <div className="lat">{a.latin}</div>
    </div>
  );
}

/** Sends the answers written so far to the teacher: WhatsApp, or print / save as PDF */
function SendPanel({ groups, title, text, onClear }: { groups: ReportGroup[]; title: string; text: () => string; onClear: () => void }) {
  const { t } = useLang();
  const count = groups.reduce((n, g) => n + g.rows.length, 0);
  if (!count) return null;
  return (
    <div className="card send-panel">
      <div className="send-head">
        <strong>{t("sent_send_title")}</strong>
        <span className="muted">{t("sent_send_count").replace("{n}", String(count))}</span>
      </div>
      <div className="send-actions">
        <a className="btn whatsapp" href={whatsappUrl(text())} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="icon" /> {t("sent_whatsapp")}
        </a>
        <button className="btn" onClick={() => { const old = document.title; document.title = title; window.print(); document.title = old; }}>
          <FileDown className="icon" /> {t("sent_pdf")}
        </button>
        <button className="btn ghost" onClick={onClear} title={t("sent_clear")} aria-label={t("sent_clear")}>
          <Trash2 className="icon" />
        </button>
      </div>
      <p className="rec-hint">{t("sent_pdf_note")}</p>
    </div>
  );
}

/** Only shown when printing: the answers as a worksheet for the teacher */
function PrintSheet({ groups, title, lang }: { groups: ReportGroup[]; title: string; lang: string }) {
  const { t, loc } = useLang();
  return (
    <div className="print-sheet" dir={lang === "he" ? "rtl" : "ltr"}>
      <h1>{title}</h1>
      {groups.map((g) => (
        <section key={g.set.en}>
          <h2>{loc(g.set)}</h2>
          <table>
            <thead><tr><th>#</th><th>{t("sent_q")}</th><th>{t("sent_mine")}</th><th></th><th>{t("sent_answer")}</th></tr></thead>
            <tbody>
              {g.rows.map(({ n, sentence, attempt }) => (
                <tr key={sentence.id}>
                  <td>{n}</td>
                  <td lang="he" dir="rtl">{sentence.hebrew}</td>
                  <td lang="he" dir="rtl" className="big">{attempt.input.trim()}</td>
                  <td>{MARK[attempt.level]}</td>
                  <td>
                    <div lang="he" dir="rtl" className="big">{sentence.answers[0].hebrew_letters}</div>
                    <div lang="ar" dir="rtl">{sentence.answers[0].arabic}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
