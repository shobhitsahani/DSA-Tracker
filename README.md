# DSA Tracker

> Interactive, local-first multi-track engineering roadmap and DSA 2026-27 mastery tracker built on the Backend-Roadmap baseline platform.

Repository: [github.com/shobhitsahani/DSA-Tracker](https://github.com/shobhitsahani/DSA-Tracker)

## Overview

- **Multi-Track Syllabus Platform**: Supports the Backend Engineer (`/backend`), AI Engineer (`/ai-engineer`), and upcoming DSA Roadmap 2026-27 (`/dsa`) learning tracks.
- **Dual Views**: High-density phase/topic checklist with slide-over detail drawers (`?view=list`) and interactive `@xyflow/react` dependency graphs (`?view=graph`).
- **Progress, Timeline & Field Log**: Calendar-anchored projections, 12-week study heatmap, streak counter, chronological log, and JSON backup import/export.
- **Triple OKLCH Theme System**: Matte `Black`, `Purple`, and `Light` themes generated from `lib/theme/tokens.ts` with CI color guardrails.

## Getting Started

```bash
npm install
cp .env.example .env
npm run dev
```

## Verification Scripts

```bash
npm run lint
npm run theme:check
npm run typecheck
npm test
npm run build
```
