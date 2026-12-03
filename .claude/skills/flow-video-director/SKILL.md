---
name: flow-video-director
description: Plan and improve daily soft-selling Reels for The Park Townhouse rendered by Google Flow (Omni/Veo). Use whenever working on video generation, Reels storyboards, Flow video prompts, video formats/rotation, cinematography (lighting, angles, camera moves), architecture consistency between video and carousel, or when judging video prompt quality. Also use before changing server/video-director/*, video-composer.ts, or the video branch of content-media-worker.ts.
---

# Flow Video Director

Daily Reels must feel like a premium short film, sell the *feeling* of living there (soft selling), and show the **exact same houses** as the carousel. Code decides structure; the LLM only polishes narration inside strict limits.

## Single sources of truth (read these, do not duplicate them)
- `server/video-director/bible.ts` — architecture lock (same as carousel), interior lock, negative list, cluster facts (clubhouse = Nagoya only), soft-selling rules, hard-sell word filter, persona hidden meanings & soft end lines, duration limits (18-30 s).
- `server/video-director/cinematography.ts` — frames (composition + lens), one-camera-move library, lighting recipes, ambience.
- `server/video-director/formats.ts` — 35 daily formats (2-4 shots each: frame, move, light, action, emotion, narration seed).
- `server/video-director/director.ts` — format choice (cluster fit, brief topic, persona, funnel, 7-day rotation), narration polish + proofreading, Flow prompt compiler, storyboard checker, subtitles.
- Plan & research: `docs/poster-engine/plan-video-director.md`.

## Rules that matter (and why)
- Narration: one reflective sentence per clip, <= 15 words, no prices/numbers/promo/booking — viewers scroll past ads, they stop for feelings. Prices live in the caption only.
- People only from behind, in silhouette, or as hands — AI faces look fake and break trust.
- No text, letters, signage or logos in the picture — AI lettering is misspelled; all text is added by ffmpeg.
- Repeat the architecture lock in every exterior clip and attach the facade reference that already exists in the Flow project — Flow guidance: repeat essential details per clip and never contradict the inputs.
- Exactly one camera move per clip, verticals straight — multiple moves read as amateur and warp buildings.
- Clubhouse/pool/mini golf only for Nagoya — it is the only cluster that has it.

## Adding or changing a format
1. Add it to `formats.ts` with 2-4 shots using existing frame/move/light ids; write narration seeds in natural Indonesian.
2. Run `bun test tests/video-director.test.ts` (every format must pass the checker for every allowed cluster).
3. If the brief topic should map to it, extend `TOPICS` in `director.ts`.

## Evaluating (skill-creator style, no Flow credits)
- `scripts/video_director_eval.ts` plans storyboards for 10 briefs and has an LLM judge score soft selling, emotional arc, cinematography, architecture consistency and factual compliance — new director vs the old hard-coded scenes. Bundle with `bun build --target=node --packages external` and run on the server (9router is only reachable there).
- Baseline 2026-12-02: old 1.4 / 1.8 / 3.1 / 3.0 / 1.3 -> new 5.0 / 5.0 / 5.0 / 5.0 / 4.9, 10 unique formats, 0 violations.

## Rendering (credits!)
- Real Flow renders cost credits and need the user's approval. `HERMES_MEDIA_PAUSED=true` blocks all media jobs until a pilot is reviewed.
- flow_engine must select video sub-mode "Bahan" and attach the reference for video clips (patch: `docs/poster-engine/flow_engine_video_reference.patch`).
