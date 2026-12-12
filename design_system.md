---
name: "LSEC Academic DocFlow"
description: "Crisp, trustworthy Thai academic document verification and multi-step e-signature design system for ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน."
---

## Overview

LSEC Academic DocFlow is designed for school administrators, teachers, homeroom leads, and parents at ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน (Lamphun Special Education Center). The system brings clarity, institutional trust, and zero-ambiguity status tracking to multi-step academic document approvals (IEP plans, student evaluations, academic memos, and official forms).

The aesthetic follows a **Crisp Document** direction: clean slate-teal surfaces, sharp 1px hairline borders, zero drop shadows, and generous editorial whitespace. Every screen prioritizes scannable Thai typography, clear role-based action queues, and unmistakable status differentiation between pending signatures, completed approvals, and documents returned for revision.

## Colors

The palette anchors on **Deep Slate Teal** (`#004349` / `#0F5C63`) for institutional authority and primary actions, paired with **Warm Ochre** (`#904D00` / `#D97707`) for pending attention states, **Forest Success** (`#006D30`) for completed approvals, and **Crimson** (`#BA1A1A`) for documents returned for revision.

- **Primary:** Deep Slate Teal for primary buttons, active navigation indicators, and current-step highlights.
- **Secondary / Warning:** Warm Ochre for "รอลงนาม" (awaiting signature) badges and priority action cues.
- **Success:** Forest Green for completed signature steps and verified documents.
- **Error:** Crimson for "ส่งกลับแก้ไข" (returned for revision) alerts and rejection reasons.
- **Surfaces:** Cool off-white `#F6F8F9` canvas with crisp `#FFFFFF` document cards separated by `#BFC8C9` hairline borders.

```yaml
colors:
  brand-teal: "#0F5C63"
  brand-ochre: "#D97706"
  light:
    primary: "#004349"
    on-primary: "#FFFFFF"
    primary-container: "#0F5C63"
    on-primary-container: "#FFFFFF"
    secondary: "#904D00"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFEDE3"
    on-secondary-container: "#4D2600"
    tertiary: "#5C310E"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFEDE4"
    on-tertiary-container: "#4E2504"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#930009"
    warning: "#904D00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC3"
    on-warning-container: "#2F1500"
    success: "#006D30"
    on-success: "#FFFFFF"
    success-container: "#C5FFCA"
    on-success-container: "#00210A"
    background: "#F6F8F9"
    on-background: "#101D23"
    surface: "#F6F8F9"
    surface-dim: "#DCE5E9"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#EDF2F4"
    surface-container: "#E4ECEF"
    surface-container-high: "#DCE5E9"
    surface-container-highest: "#D2DCE1"
    on-surface: "#101D23"
    surface-variant: "#DBE4E5"
    on-surface-variant: "#3F484A"
    outline: "#6F797A"
    outline-variant: "#BFC8C9"
    inverse-surface: "#253238"
    inverse-on-surface: "#E4F3FA"
    inverse-primary: "#90D1D9"
  dark:
    primary: "#90D1D9"
    on-primary: "#00363B"
    primary-container: "#0F5C63"
    on-primary-container: "#CAF9FF"
    secondary: "#FFB77D"
    on-secondary: "#4D2600"
    secondary-container: "#6E3900"
    on-secondary-container: "#FFDCC3"
    tertiary: "#FCB88B"
    on-tertiary: "#4E2504"
    tertiary-container: "#784723"
    on-tertiary-container: "#FFEDE4"
    error: "#FFB4AB"
    on-error: "#690004"
    error-container: "#930009"
    on-error-container: "#FFDAD5"
    warning: "#FFB77D"
    on-warning: "#4D2600"
    warning-container: "#6E3900"
    on-warning-container: "#FFDCC3"
    success: "#79DB8D"
    on-success: "#003916"
    success-container: "#005323"
    on-success-container: "#C5FFCA"
    background: "#07151A"
    on-background: "#D6E5EC"
    surface: "#07151A"
    surface-dim: "#07151A"
    surface-bright: "#2E3B41"
    surface-container-lowest: "#031015"
    surface-container-low: "#101D23"
    surface-container: "#142127"
    surface-container-high: "#1E2C31"
    surface-container-highest: "#29373C"
    on-surface: "#D6E5EC"
    surface-variant: "#3F484A"
    on-surface-variant: "#BFC8C9"
    outline: "#899294"
    outline-variant: "#3F484A"
    inverse-surface: "#D6E5EC"
    inverse-on-surface: "#253238"
    inverse-primary: "#21676F"
```

## Typography

A **Warm Academic** Thai pairing built for long-form legibility and clear hierarchy:
- **Prompt** (`headline`): Clean geometric Thai letterforms for page titles, section headers, and KPI numerals.
- **Noto Sans Thai** (`body` / `label`): Neutral, highly legible Thai humanist sans-serif for table rows, signer roles, status pills, and revision notes.
- **IBM Plex Mono** (`mono`): Tabular monospace for document reference codes (e.g., `DOC-2569-0142`) and timestamps.

```yaml
typography:
  display-lg:
    fontFamily: "Prompt"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.25px
  display-lg-mobile:
    fontFamily: "Prompt"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Prompt"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Prompt"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Prompt"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Noto Sans Thai"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Noto Sans Thai"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Noto Sans Thai"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Noto Sans Thai"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Noto Sans Thai"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Noto Sans Thai"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop application uses a **Centered Max-Width Shell (`max-w-[1360px]`)** with spacious `32px` page padding and `20px` section gaps (`Spacious Editorial` rhythm). All spacing values follow a strict `4px` base grid.

- **Top Navigation Bar:** Full-width sticky header (`64px` height) with school crest, primary route tabs, and active role perspective switcher.
- **Content Grid:** 12-column responsive CSS Grid for summary strips and action-queue cards, transitioning cleanly into full-width structured document tracking tables.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  gutter-2xl: 24px
  page-margin: 32px
  section: 32px
```

## Elevation & Depth

**Crisp Document** flat architecture:
- **Zero drop shadows** on cards, tables, buttons, and panels.
- Hierarchy is communicated strictly through **tonal surface steps** (`surface` `#F6F8F9` -> `surface-container-lowest` `#FFFFFF`) and **1px hairline borders** (`outline-variant` `#BFC8C9`).
- Interactive rows and clickable cards shift surface tone on hover (`hover:bg-light-surface-container-low`) and sharpen border contrast (`hover:border-light-outline`) rather than lifting with shadow.

## Shapes

Sharp, paper-inspired **Crisp Document** geometry:
- Cards, document containers, and table wrappers use `4px` (`DEFAULT`) corners.
- Buttons, inputs, and select controls use `4px` (`DEFAULT`) corners.
- Status badges and workflow step pills use `2px` (`sm`) or `9999px` (`full`) when representing compact signer step dots.

```yaml
rounded:
  sm: 2px
  DEFAULT: 4px
  md: 6px
  lg: 8px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, restrained, and functional. Interactive hover states and tab switches resolve within `120ms`, while drawers or filter transitions decelerate smoothly in `200ms`. No decorative loops or bouncing animations.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Polite, clear, official Thai academic administrative tone (สุภาพ ชัดเจน เป็นทางการแต่เข้าใจง่าย).
- **Action Labels:** Always use specific verb phrases naming the outcome: `เปิดตรวจและเซ็นเอกสาร`, `ดูเหตุผลส่งกลับ`, `ส่งเอกสารใหม่`, `ตั้งค่า Workflow`. Never generic `ตกลง` or `ยืนยัน` alone.
- **Role Names:** Consistent terminology across all screens: `ผู้ปกครอง`, `ครู`, `หัวหน้าห้องเรียน`, `หัวหน้าฝ่ายบริหารงานวิชาการ`, `รองฝ่ายบริหารงานวิชาการ`, `ผู้อำนวยการ`.
- **Dates & Codes:** Thai Buddhist Era short dates (e.g., `12 ธ.ค. 2569 • 10:30 น.`) and tabular monospace document IDs (`DOC-2569-0142`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
