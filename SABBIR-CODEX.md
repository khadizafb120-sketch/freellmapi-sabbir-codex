# Sabbir Codex — Private Customization of FreeLLMAPI

Status: **PRIVATE. Not published.** Kept private at the owner's decision;
the owner may publish it later, or not at all.

Customization credit: **Sabbir Codex** — Telegram: https://t.me/sabbir_codx
Original project: FreeLLMAPI (MIT License) — all original credit and the
license in `LICENSE` stay with its authors. This file only describes what
this private customization adds on top.

## What was added / changed

1. **Mobile-first all-in-one Studio** — `client/public/studio.html`
   Served as `/studio.html` (dev: `http://localhost:5173/studio.html`).
   Bottom tab bar built for phones, everything in one place so the user
   does not have to go to external apps:
   - **Chat** tab — chat/message with any chat model (`/v1/chat/completions`)
   - **Image** tab — image generation (`/v1/images/generations`)
   - **Audio** tab — text-to-speech / narration (`/v1/audio/speech`)
   - **Video** tab — video generation (`/v1/videos/generations`) when the
     router actually has a video model
   - **Documentary** tab — step workflow: topic → Bengali script (chat
     model) → narration (Audio tab) → scenes (Image/Video tabs) →
     downloadable plan file
   - **Models** tab — lists everything the visitor's own router serves
     (`/v1/models`), grouped by guessed modality
   The visitor enters **their own** unified key. No key is hardcoded and
   the page sends requests only to the router base URL the visitor sets
   (same origin + `/v1` by default).

2. **Skills system** — a Skills tab in the Studio:
   - Built-in starter skills in SKILL.md format (documentary-maker,
     youtube-script, coding-helper, bengali-writer, prompt-master,
     social-caption), each downloadable as a `*-SKILL.md` file.
   - Import your own `SKILL.md` / `.md` / `.txt`; it is parsed, listed
     and can be activated. Imported skills are kept in the browser's
     local storage on that device.
   - **Master Mode** combines every active skill into one system text;
     with Master Mode off, the most recently listed active skill wins.
     The combined text is stored locally and the Chat tab sends it as
     the system message on every chat request.
   - Limits: only the *instruction* part of a Claude/Codex-style
     SKILL.md works here. Skills that bundle scripts are **not**
     executed by this page (that needs a separate, safe execution
     environment). ChatGPT GPTs are not downloadable skill files and
     cannot be imported directly — only their instruction text, saved
     as a `.md` file, can.

3. **Branding** — the dashboard brand line in `client/src/App.tsx` now
   reads “FreeLLMAPI · Sabbir Codex”, and the Studio carries the Sabbir
   Codex credit and the Telegram channel button.

## Honest limits (do not oversell these)

- A feature works only if a free model for that modality is actually
  configured in the router. Free video models are rare; the Video tab
  surfaces the router's real error instead of faking success.
- “Documentary” is a guided workflow (script → voice → scenes → plan),
  not one-click finished film editing/stitching.
- There is **no shared/unlimited embedded API key**. Each user brings
  their own free provider keys through FreeLLMAPI as designed; free
  tiers have each provider's own quotas.
- The $19/yr premium in upstream FreeLLMAPI is only the live model
  catalog; the free router is fully used here and no premium is needed.

## Not done here

- The code was edited as text only in this workspace; dependencies were
  not installed and the app was not built/run here. First run should
  follow the upstream Termux/install docs, then open `/studio.html`.
- Nothing was pushed to GitHub. Putting this in the owner's GitHub as a
  **private** repo still needs the owner's GitHub username and their
  login/authorization.
