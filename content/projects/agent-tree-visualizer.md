---
title: Agent Tree Visualizer
date: '2026-12-15'
tag: Agent setup
status: Bundled in v0.1.0
summary: A read-only live web view for multi-agent T3 Code runs, with Tree, Graph, and 2D pixel-art Office views.
role: Design and development
repo: https://github.com/lflowers01/always-on-t3-kit/tree/main/visualizer
image: /assets/projects/agent-tree-visualizer.webp
image_alt: Top-down 2D pixel-art Office View floorplan showing active and idle coding agents at desks with live status badges
draft: false
---

## The problem

When a coordinator thread spawns five or six worker subagents across two computers, terminal logs stop telling you what's actually happening. I wanted one browser tab I could check from my desk or my phone to see which agents are running, waiting on input, idle, or failed, without waking sleeping threads.

## What it does

Agent Tree Visualizer is a read-only local web app that streams live T3 Code thread and subagent state over Server-Sent Events (SSE). It switches between three views of the same hierarchy:

- **Office View.** A top-down 2D pixel RPG floorplan framed inside a dark monochrome HUD. Active agents sit at lit desk monitors, walk the aisles between tasks, update a shared live whiteboard, and dim or step away when idle.
- **Tree View.** A collapsible hierarchy that lays out horizontally on desktop and switches to a compact vertical tree on mobile.
- **Graph View.** A force-directed layout with drag-to-pin nodes, zoom-to-fit keyboard shortcuts, and live status and project filters.

Clicking any agent opens a side inspector with its model, parent chain, child count, status badge, and latest activity snippet.

## How it works

The server (`visualizer/server.py`) uses only the Python 3.11+ standard library. It opens the local T3 SQLite database in read-only mode, optionally polls a second machine over Tailscale without waking idle sessions, computes incremental snapshot revisions, and pushes diffs to up to 64 connected SSE clients.

Network binding is fail-closed. `validate_bind_host` accepts only loopback (`127.0.0.1` or `::1`) and Tailscale CGNAT addresses (`100.64.0.0/10`), rejecting `0.0.0.0`, LAN IPs, and wildcard hosts with an error. Every response ships with a strict `Content-Security-Policy` (`default-src 'self'`).

## Where it stands

The sanitized multi-machine version ships inside [`always-on-t3-kit/visualizer`](https://github.com/lflowers01/always-on-t3-kit/tree/main/visualizer) on default port `8448`, with a PowerShell installer for running it as a limited-privilege Windows Scheduled Task.
