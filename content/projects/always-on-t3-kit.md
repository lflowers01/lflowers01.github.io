---
title: Always-On T3 Kit
date: '2026-12-16'
tag: Agent setup
status: Released v0.1.0
summary: A Windows starter kit for running multi-agent T3 Code 24/7, with a control plane, skills, and live visualizer.
role: Design and development
repo: https://github.com/lflowers01/always-on-t3-kit
image: /assets/projects/always-on-t3-kit.webp
image_alt: Pixel-art Office View showing the Executive Suite, active Always-On T3 Kit worker desks, host memory status, and an open Control Plane & Watchdog inspector
draft: false
---

## The problem

Long coding runs fall apart if they stop every time you close your laptop. I wanted a spare Windows laptop on my desk to run T3 Code 24/7 over my private Tailscale network so I could kick off multi-agent jobs from my main PC or my phone and come back to tested branches.

## What it does

Always-On T3 Kit configures a Windows 10 or 11 machine in one of two modes. Server mode runs T3 headless on port `3773` with automatic recovery after reboots and sleep. Desktop mode adds the same workspace templates, skills, and local tools alongside the regular T3 Code app without changing Windows power settings.

- A Python control plane (`boss_ctl.py` and `fleet_ctl.py`) with shadow-git checkpoints, RAM and disk pressure checks, and isolated worker wrappers.
- Windows Scheduled Tasks for headless server startup, a health watchdog, an optional laptop battery guard, and a watcher that closes idle Electron windows after an hour to free RAM.
- 22 bundled workflow, code-review, and UI skills, pairing my [ZERG and Relentless Goal](https://github.com/lflowers01/zerg-relentless-god-mode) orchestration skills with permissive MIT and Apache-2.0 skills from Ponytail, Impeccable, and Lauren Tan's `pstack`.
- The [Agent Tree Visualizer](/projects/agent-tree-visualizer) on port `8448` and an optional warm Chrome CDP browser controller on port `9222`.
- A two-layer PII and secret scanner (`scan_pii.py`) that runs locally and in GitHub Actions before pushes.

## Companion pieces

The starter kit stays generic and MIT-licensed so anyone can fork it without touching personal credentials. Around it, I built companion services for my own two-machine workflow:

- **Remote Connector Relay.** A Python HTTP/1.1 and SSE reverse proxy that keeps a signed-in model session bound to `127.0.0.1` on one host while a second PC connects over Tailscale using SHA-256-hashed bearer tokens, per-client rate limits, and 25-second SSE keepalives.
- **Local mail and Drive MCP servers.** Multi-account TypeScript MCP connectors for Gmail, Google Drive, and Outlook. Refresh tokens and session state stay encrypted with `age` or Windows DPAPI, and outbound mail or public file shares return a dry-run preview until confirmed.

## Setup

Clone the repo on Windows, open it in T3 Code, Claude Code, or Codex, and ask the agent to read `docs/AGENT_SETUP_PROMPT.md`. It asks which mode you want before editing `~/.always-on-t3/config.toml` or registering scheduled tasks. You also need a local [`emulated-antigravity`](https://github.com/lflowers01/emulated-antigravity) proxy or your own model provider configured separately.

## Where it stands

Version 0.1.0 is published on GitHub under the MIT license, with sanitization and host-operation tests in `pytest`. The relay and mail/Drive MCP connectors run locally while I finish stripping personal configuration before publishing their repos.
