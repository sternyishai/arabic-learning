# Which models can hear audio and compare two clips?

Research for issue #8 (map: #7). Checked on 2026-12-21 against official docs, pricing pages and source code. Prices are in USD and change often, so check the linked pages again before you rely on them.

**Question.** Which models accept **audio input**, can take **two clips in one request** (teacher clip + learner clip), handle **spoken Arabic** (ideally Levantine), and can return **structured JSON**? For each: how it is called, whether it runs locally, cost per grade, latency, and limits.

**Cost assumption for one grade.** Two clips of 2–6 s each (4–12 s of audio in total), about 300 tokens of text prompt and about 150 output tokens. Thinking or reasoning tokens are billed as output and are **not** included. Turn thinking off or down to keep cost and latency low.

**Latency.** No provider publishes latency figures for short audio requests. Every latency cell below is **unverified** and needs measuring in the bake-off.

---

## TL;DR

| Model | Audio in? | Two clips in one request? | Arabic? | Local? | Rough cost per grade |
|---|---|---|---|---|---|
| `gemini-3.5-flash-lite` | Yes | Probably (not stated in docs) | Not stated for audio; test it | No (cloud, has a free tier) | ~$0.0006 |
| `gemini-3.1-flash-lite` | Yes | Probably (not stated) | Not stated; test it | No (free tier) | ~$0.0005 |
| `gemini-3.8-flash` (current default in the repo) | Yes (already used with audio in the repo) | Probably (not stated) | Not stated; test it | No (free tier) | ~$0.001 (rises to ~$0.002 from 2027-01-01) |
| `gemini-helium` | Yes | Probably (not stated) | Not stated; test it | No (free tier) | ~$0.002 |
| `gemma4:e4b` / `gemma4:e2b` (Ollama) | Yes | Probably (code takes a list; not tested) | Not stated for audio; 35+ languages for text | **Yes** | $0 (your own hardware) |
| `nemotron3:33b` (Ollama) | Yes (in Ollama's audio test list) | Unverified | Not stated | Yes, but 21–28 GB | $0 |
| `gpt-audio-mini` / `gpt-6.3-astra` (OpenAI) | Yes | Unverified (Astra's limits mention several "recordings") | Not stated | No | ~$0.002–0.01 (token rate partly unverified) |
| Claude (Haiku 5.5, Sonnet, Opus, Fable) | **No.** Text and image only | n/a | n/a (text only) | No | Only usable after a speech-to-text step |

**Shortlist for the bake-off:** `gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-helium` (cloud), `gemma4:e4b` via Ollama (local), and `gpt-audio-mini` as the non-Google cloud check. Add a **speech-to-text + Claude Haiku 5.5** pipeline as the baseline, to see how much hearing the audio adds over reading a transcript.

---

## 1. Google Gemini (Gemini API)

**Audio input: yes.** The Gemini API audio guide (https://aistudio.google.com/docs/audio; the old URL `ai.google.dev/gemini-api/docs/audio` redirects there):

- Formats: WAV, MP3, AIFF, AAC, OGG, FLAC, MPEG, M4A, L16, Opus, ALAW, MULAW, WebM.
- Inline base64 for "small audio files under 20MB total request size". Above that, use the Files API. "Maximum request size is 20 MB total (including prompts and all files)."
- "32 tokens per second of audio (1 minute = 1,920 tokens)". Audio is downsampled to 16 Kbps and mixed down to one channel. Up to 9.5 hours per prompt.
- Optional `start_offset` / `end_offset` clipping, billed only for the clipped part.

**How it is called.** The repo calls the REST `generateContent` endpoint with an `inlineData` part (`audio/wav`) plus `generationConfig.responseMimeType: "application/json"` and `responseSchema`. See `libs/python/arabic_core/graders.py` (`GEMINI_MODEL` defaults to `gemini-3.8-flash`) and `apps/web/src/features/practice/gemini.ts`. The newer docs show an Interactions API (`client.interactions.create(model=..., input=[{type:"text"}, {type:"audio", data, mime_type}])`) and structured output via `response_format` with `mime_type: application/json` and `schema` (https://aistudio.google.com/docs/structured-output).

**Two clips in one request: not stated.** The audio guide neither confirms nor rules out more than one audio part per prompt, and all its examples use one clip. The request format is a list of parts and the only stated limit is the 20 MB total, so two short clips should fit, but this is **unverified**. Test it first in the bake-off. The safe pattern is a text label before each clip ("Teacher clip:", "Learner clip:").

**Structured JSON: yes.** The repo already uses audio with `responseSchema` on `gemini-3.8-flash`. The structured-output page does not mention multimodal input specifically. Constrained decoding ignores some schema keywords (`minLength`, `maxLength`, `allOf`, …); `minItems` and `maxItems` are enforced.

**Arabic: not confirmed for audio.** No current Gemini page lists the languages supported for audio understanding. The Gemini 3.5 Transcribe model docs claim 85+ locales, and the Google Cloud copy lists Arabic (Egypt) `ar-EG` as "Experimental" (https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/gemini/3-5-transcribe). Nothing official mentions Levantine or Palestinian Arabic, so this is **unverified** and must be tested with the lesson clips.

**Local: no.** Cloud only. The free tier is "Free of charge" for the models below (https://aistudio.google.com/docs/pricing).

**Models that accept audio and pricing** (Standard paid tier, per 1M tokens, from https://aistudio.google.com/docs/pricing; input modalities from https://aistudio.google.com/docs/models):

| Model ID | Status | Input price (audio) | Output price (incl. thinking) | Est. per grade* |
|---|---|---|---|---|
| `gemini-3.5-flash-lite` | Stable; "fastest, most cost-effective" | $0.30 (one rate for text/image/video/audio) | $2.50 | ~$0.0006 |
| `gemini-3.1-flash-lite` | Stable | $0.50 audio ($0.25 text) | $1.50 | ~$0.0005 |
| `gemini-3.8-flash` | Stable | $0.75 through 2026-12-31, $1.50 from 2027-01-01 (no separate audio rate listed) | $3.75 → $7.50 | ~$0.001 → ~$0.002 |
| `gemini-helium` | Recommended for new projects together with 3.5 Flash-Lite. Input listed as "Text, image, audio, video, documents" | $1.50 (no separate audio rate listed) | $7.50 | ~$0.002 |
| `gemini-4-neon` / `gemini-4-carbon` | Audio input listed; **no free tier** | $3.00 / $4.00 (no separate audio rate listed) | $15 / $20 | ~$0.004 / ~$0.005 |

\*Per grade: 128–384 audio tokens + ~300 text tokens in, ~150 tokens out, thinking excluded. Where the pricing page gives one input rate with no audio line, I assumed it covers audio; that is **unverified**. Batch pricing is half price but does not suit a live Quiz.

Not suitable: the `*-live*` models (streaming sessions, $3/M audio input), the `*-transcribe*` models (they return transcripts, not grades) and the `*-tts` models (audio output).

## 2. Anthropic Claude: no audio input

The models overview says: "All current models support **text and image input**, text output, multilingual capabilities, vision, and tool use" (https://platform.claude.com/docs/en/about-claude/models/overview). The pricing page has no audio line (https://platform.claude.com/docs/en/about-claude/pricing). **No Claude model can hear a clip.**

Claude can still act as the judge in a two-step pipeline: speech-to-text first, then Claude compares transcripts. That is cheap: **Claude Haiku 5.5** (`claude-haiku-5-5`) costs $0.10 / MTok input and $0.50 / MTok output for prompts up to 100k tokens, so ~$0.0001 per grade on top of the speech-to-text cost. Haiku 5.5 is billed as "Fastest" in the comparative latency row. Claude supports structured output through tool use or JSON schemas. See section 6 for what the transcript step loses.

## 3. Ollama (local)

**Audio input: yes, for some models.** Ollama documents audio for Gemma 4 E2B ("which supports audio input") on its audio page, but that page only covers the `/v1/audio/transcriptions` endpoint and `ollama run gemma4:e2b ./audio.wav "prompt"` (https://docs.ollama.com/capabilities/audio). The source code shows audio also works in chat:

- **Native `/api/chat`:** audio bytes go in the message's `images` array. The server sniffs the bytes and treats WAV (`RIFF…WAVE`) or MP3 (ID3 / frame sync) as audio (`llm/media.go` `DetectMediaKind`, `server/routes.go`; https://github.com/ollama/ollama). Ollama's integration test `runAudioTranscriptionModel` sends a WAV in `Images` on `/api/chat`. The public API page lists only `images` and does not mention audio (https://docs.ollama.com/api/chat). So this works per the source code but is **not documented**.
- **OpenAI-compatible `/v1/chat/completions`:** accepts `{"type":"input_audio","input_audio":{"data":"<b64>","format":"wav"}}` (`openai/openai.go`; `docs/openapi.yaml`: "Supported audio-input models can accept input_audio"). The public OpenAI-compat page does not list it (https://docs.ollama.com/openai).
- **Structured JSON: yes.** `format` takes `"json"` or a JSON schema on `/api/chat` (https://docs.ollama.com/api/chat).
- **Formats:** in chat, only WAV and MP3 are detected as audio. The web recorder's WebM/Opus must be converted. The repo already converts to 16 kHz WAV.
- **Two clips:** `images` is a list and the OpenAI adapter turns each `input_audio` part into its own message part, so two clips should work. No Ollama test or doc covers two audio clips, so this is **unverified**.

**Which Ollama models have audio.** Ollama's release audio test list is `nemotron3:33b`, `gemma4:e2b` and `gemma4:e4b` (`integration/reg_release_test.go`). The Ollama audio category (https://ollama.com/search?c=audio) also lists `lfm3-audio`, `lfm3-omni`, `nemotron-3.5-bolt`, `medgemma2` and others. The library pages are inconsistent: the tag tables show only "Text, Image" even for `gemma4`, while its info table lists E2B/E4B as "Text, Image, Audio" (https://ollama.com/library/gemma4).

### Gemma 4 E2B / E4B

- Model card (https://gemma.ai/models/gemma-4/model-card/): audio on **E2B, E4B and 12B Unified** only. "Audio supports a maximum length of 30 seconds", which is fine for 2–6 s clips. Tasks are ASR and speech translation. The card advises putting audio **after** the text. Text supports 35+ languages out of the box; **no audio language list and no mention of Arabic**. Benchmarks: FLEURS E4B 0.08 and E2B 0.09; CoVoST E4B 35.54 and E2B 33.47.
- Sizes in Ollama: `gemma4:e2b` 4.6–7.5 GB and `gemma4:e4b` 6.6–9.5 GB, with MLX variants for Apple silicon (https://ollama.com/library/gemma4). Whether the Ollama `gemma4:12b` tag has audio is **unverified**: it is not in Ollama's audio test list.
- Cost: $0 per grade. Latency depends on the machine (**unverified**).
- Note: these models are built for transcription and translation. Whether they can **judge pronunciation against a reference clip** is the main thing the bake-off must find out.

### Nemotron 3 Nano Omni (`nemotron3:33b`)

In Ollama's audio test list. 21–28 GB, so it needs a high-memory machine. Arabic support is not stated (https://ollama.com/library/nemotron3). This is an optional extra candidate.

### Gemma 3n

Ollama lists it as "Text, Image" only, with audio mentioned only as an intended use (https://ollama.com/library/gemma3n). Gemma 4 E2B/E4B replace it here.

### Qwen2-Audio / Qwen3-Omni (not on Ollama)

**Qwen3-Omni-30B-A3B** lists **Arabic** among its 19 speech input languages and is Apache-2.0. It runs through Transformers or vLLM, and the vLLM example sets `limit_mm_per_prompt={'audio': 3}`, which suggests up to three clips per prompt. But it needs about **69–79 GB of GPU memory** for even 15 s of input (BF16; https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct), and there is no official Ollama build. That is not practical for a small local backend. I did not research Qwen2-Audio in depth: it is an older model with no official Ollama build either.

## 4. OpenAI

**Audio input: yes.** Pricing per 1M tokens (https://developers.openai.com/api/docs/pricing):

| Model | Audio input | Text output |
|---|---|---|
| `gpt-audio-mini` | $10 | $2.40 |
| `gpt-audio` / `gpt-audio-1.5` | $32 | $10 |
| `gpt-6.3-astra` (audio understanding, Responses API) | $8 | $40 |
| `gpt-realtime*` | $10–32 | — (streaming, not a fit) |
| `gpt-4o-transcribe` / `-mini-transcribe` | $6 / $3 | transcripts only |

- **Responses API:** "Only GPT-6.3 Astra currently supports audio understanding in the Responses API." Formats are wav, mp3, m4a, webm, ogg and pcm. Up to 20 minutes per recording and 64 MiB of decoded audio per request "across all recordings", which suggests several clips are allowed (**unverified**). For billing, count 1,200 input tokens per minute (~20 tokens/s) (https://developers.openai.com/api/docs/guides/audio-understanding). Estimate for 4–12 s of audio: ~$0.0005–0.002 for audio plus ~$0.006 for 150 output tokens, so **~$0.007–0.01 per grade** (text input price not checked).
- **Chat Completions:** `input_audio` part with base64 `data` and `format: "wav"`; the doc example uses `gpt-audio-1.5` (https://developers.openai.com/api/docs/guides/audio-chat-completions). The docs do not cover multiple audio parts, structured outputs with audio models, or the audio token rate for `gpt-audio-mini`. Rough guess at 10–20 tokens/s: **~$0.002–0.003 per grade (unverified)**.
- **Arabic: not stated** on these pages. **Local: no.**

## 5. Mistral Voxtral (optional extra)

Mistral's chat completions accept `{"type":"input_audio","input_audio": <base64>}`. The example uses `voxtral-small-transcribe-3-0` (https://docs.mistral.ai/capabilities/audio/). I could **not verify** multiple clips, structured output with audio, Arabic support (the languages page returned 404), pricing, or open weights. Not shortlisted.

## 6. What a speech-to-text step loses

Claude and any other text-only model can only grade a transcript. For **pronunciation** grading, that loses most of the signal:

- **ASR snaps to valid words.** A speech recognizer's language model "corrects" a near-miss into the nearest real word, often spelled the MSA way. The transcript can look right when the pronunciation was wrong.
- **Sounds that matter in Arabic and are hard for a Hebrew speaker** disappear or get normalized: emphatics (ص ط ض ظ vs س ت د ذ), ع vs ء/א, ح vs ه, ق realized as glottal stop in Palestinian speech, and long vs short vowels. Unvowelled Arabic script often cannot record vowel length or quality at all.
- **Prosody is lost:** stress, rhythm, intonation and hesitation are not in plain text.
- **No comparison with the teacher clip:** a transcript pipeline compares learner text with the expected text, not the learner's audio with the teacher's audio, so "sounds like the teacher" cannot be judged.
- **Dialect risk:** ASR trained mostly on MSA or Egyptian Arabic may mis-transcribe Palestinian forms, which reads as a learner error.

What it keeps: whether the learner said the **right words** (good for full sentences and word order), and it is cheap and swappable. That makes a transcript pipeline (e.g. Gemma 4 E2B via Ollama `/v1/audio/transcriptions` or Gemini 3.5 Transcribe, then Claude Haiku 5.5) a useful **baseline and fallback**, but not a pronunciation grader.

## 7. Shortlist for the bake-off

1. **`gemini-3.8-flash`**: already wired into both graders and known to work with audio and `responseSchema`. Only change: add the teacher clip as a second labelled part. ~$0.001 per grade (doubles in 2027), free tier.
2. **`gemini-3.5-flash-lite`**: cheapest stable Gemini with one rate that includes audio. ~$0.0006 per grade, free tier, "fastest".
3. **`gemini-helium`**: Google's recommended newer model, to check whether a stronger model grades better. ~$0.002 per grade, free tier.
4. **`gemma4:e4b` (and `e2b`) via Ollama**: the only practical **local** option. Audio in through `/api/chat` `images` or `/v1/chat/completions` `input_audio`, JSON through `format`. $0. Clips must be WAV or MP3 and ≤ 30 s. The biggest unknowns are Arabic quality and whether it can judge rather than just transcribe.
5. **`gpt-audio-mini`** (or `gpt-6.3-astra`): the non-Google cloud check. ~$0.002–0.01 per grade (partly unverified).
6. **Baseline: speech-to-text + Claude Haiku 5.5**: measures what hearing the audio adds. Not a pronunciation grader.

## Open items the bake-off must settle (could not verify from docs)

- **Two audio parts in one request**: not stated by Gemini, OpenAI or Ollama docs. Test with the teacher clip and learner clip as labelled parts.
- **Levantine or Palestinian Arabic** audio quality: no provider documents it. Gemini lists Arabic only as experimental `ar-EG` for transcription; Gemma 4 gives no audio language list.
- **Latency** for 2–6 s clips: no official numbers. Measure end to end, with thinking off or low.
- Whether Gemini rates without a separate audio line (`gemini-3.8-flash`, `gemini-helium`) cover audio at the listed input price.
- `gpt-audio-mini` audio token rate and support for structured outputs with audio models.
- Whether the Ollama `gemma4:12b` tag supports audio (the model card says 12B Unified does; Ollama's tests cover only e2b/e4b).
