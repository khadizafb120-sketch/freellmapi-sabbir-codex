# Sabbir Codex customization

Customization by **Sabbir Codex** — Telegram: https://t.me/sabbir_codx

This repository is based on FreeLLMAPI. The upstream project name and its MIT
license remain intact.

## Playground

- The signed-in dashboard opens directly at `/playground`.
- The Playground adapts its conversation history and settings panels for small
  screens while retaining the existing FreeLLMAPI dashboard design.
- Chat, image, audio, video, and documentary controls are available from the
  Playground. Media requests use the user's configured router and provider keys.
- Public GitHub repositories can be checked for `SKILL.md` files. A skill is
  previewed and only added to the session prompt after the user confirms.
- Imported instructions are not executed as scripts; external changes still
  require the user's explicit confirmation.
- Choosing **Auto** lets FreeLLMAPI route across available providers and use
  its existing fallback behavior when a provider is limited or unavailable.
- Login remains enabled for the dashboard and its keys/settings.

The dashboard is BYOK: users configure their own provider keys. No shared or
embedded API key is included.
