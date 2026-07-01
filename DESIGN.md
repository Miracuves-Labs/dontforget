---
name: "Don't Forget"
description: "A beautiful, fast task manager. Sharp, premium, focused."
colors:
  primary: "#6c5ce7"
  neutral-bg: "#f8f8fc"
  neutral-surface: "#ffffff"
  neutral-sidebar: "#f6f6fa"
  neutral-border: "#e4e4ec"
  neutral-hover: "#f4f4f8"
  ink: "#1a1a2e"
  ink-secondary: "#4a4a6a"
  ink-tertiary: "#8e8ea0"
  ink-quiet: "#b0b0c0"
  danger: "#e17055"
  success: "#00b894"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(40px, 5vw, 44px)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  heading:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(22px, 3vw, 28px)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.05em"
    textTransform: "uppercase"
rounded:
  sm: "6px"
  md: "10px"
  lg: "16px"
  full: "9999px"
spacing:
  unit: "4px"
  scale:
    - "0"
    - "4px"
    - "8px"
    - "12px"
    - "16px"
    - "20px"
    - "24px"
    - "32px"
    - "40px"
    - "48px"
    - "60px"
    - "80px"
    - "120px"
components:
  button:
    padding: "7px 16px"
    fontWeight: 500
    borderRadius: "6px"
  input:
    padding: "9px 14px"
    border: "1.5px solid #e4e4ec"
    borderRadius: "6px"
  card:
    padding: "16px 18px"
    borderRadius: "10px"
    border: "1px solid #e4e4ec"
  sidebar:
    width: "260px"
    background: "#f6f6fa"
    padding: "4px 8px"
    itemPadding: "6px 8px"
    itemBorderRadius: "6px"
  notionPage:
    maxWidth: "780px"
    padding: "40px 48px 120px"
---

# Overview

Don't Forget is a product-first task management app. Its visual language prioritizes clarity over decoration. The design uses a warm-tinted neutral palette anchored by a purple accent, generous whitespace, and subtle shadows for depth. The result should feel like a well-crafted tool — quiet, capable, and trustworthy.

**The One-Pattern Rule.** Every interactive element uses the same hover/focus/active mechanics. Checkboxes, sidebar items, buttons, and task rows all reveal themselves the same way: a subtle background tint on hover, a color shift on active, a focus ring on keyboard navigation. When everything works the same way, nothing surprises the user.

**The No-Glass Rule.** Transparency, backdrop blur, and frosted effects are forbidden. Depth comes from shadows and layered backgrounds, not from simulated translucency. Glassmorphism is the most recognizable sign of "AI-generated" design and is strictly prohibited.

## Elevation

Depth is created through shadows, never through blur or translucency. Three levels:

- **Resting (flat):** panels, sidebar, cards — sit directly on the canvas with a 1px border and no shadow.
- **Subtle lift:** `0 1px 3px rgba(26,26,46,0.06)` — hovered cards, raised buttons, dropdowns.
- **Elevated:** `0 4px 14px rgba(26,26,46,0.08)` — modals, active cards, popovers.

## Reduced Motion

All animations use `@media (prefers-reduced-motion: reduce)` to strip down to a 100ms crossfade or instant transition.

# Colors

The palette divides into three groups: neutrals (the vast majority of surface area), accent (sparingly used for primary actions and active states), and semantic (for status feedback).

- **Primary (purple):** `#6c5ce7` — primary buttons, active sidebar items, focus rings, checkboxes, links.
- **Primary hover:** `#5a4bd1` — button hover state.
- **Primary subtle:** `rgba(108,92,231,0.08)` — selected item backgrounds, badge backgrounds.

**The 80-20 Rule.** Neutrals cover 80% of the interface; accent covers at most 20%. The accent should never overwhelm. If a screen reads as "purple," the accent has been overused.

## Neutral Palette

Neutrals are tinted slightly cool (blue undertone at ~240° hue) to contrast with the warm cream that will eventually replace them. The scale runs from ink (near-black for body text) to canvas (the page background):

| Token | Value | Usage |
|-------|-------|-------|
| Canvas | `#f8f8fc` | Page background |
| Surface | `#ffffff` | Cards, inputs, dialogs |
| Sidebar | `#f6f6fa` | Sidebar background |
| Hover | `#f4f4f8` | Hover states on interactive items |
| Border | `#e4e4ec` | Borders, dividers, horizontal rules |
| Ink muted | `#b0b0c0` | Placeholder text, disabled states |
| Ink tertiary | `#8e8ea0` | Secondary labels, metadata |
| Ink secondary | `#4a4a6a` | Body text alternative, descriptions |
| Ink | `#1a1a2e` | Body text, headings |

## Semantic

- **Danger:** `#e17055` — destructive actions, delete buttons, error states.
- **Success:** `#00b894` — completed states, confirmation feedback.
- **Danger subtle:** `#fde8e0` — error message backgrounds.

# Typography

Don't Forget uses a single system font stack. No custom fonts, no web fonts, no performance cost.

- **Display (h1, hero):** 700 weight, clamp(40px, 5vw, 44px), -0.03em letter-spacing.
- **Heading (h2, page titles):** 600 weight, clamp(22px, 3vw, 28px), -0.02em letter-spacing.
- **Subheading (h3, section headings):** 600 weight, 20px.
- **Body:** 400 weight, 16px base, 1.5 line-height.
- **Small (13-14px):** secondary text, metadata, buttons.
- **Caption (11px):** sidebar labels, section headers — always uppercase, 0.05em tracking.

**The Single-Family Rule.** Using one family across all weights creates a quiet, consistent texture. No serif headings. No mono code snippets (unless actual code). The typography should never call attention to itself.

**Line Length.** Body text is capped at 65-75 characters per line. The notion-page container (780px max-width) enforces this.

# Iconography

Inline emoji are used for list icons and status indicators. No custom icon set. The product name, the "checked" checkbox, and the divider are SVG shapes drawn inline.

**The No-Icon-Font Rule.** No Font Awesome, Material Icons, or any icon font. Emoji and hand-drawn inline SVGs keep the interface feeling human and light.

# Spacing

Spacing follows a 4px unit scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 60, 80, 120.

**The Generous Padding Rule.** Content blocks have at least 16px of internal padding. The notion-page has 48px side padding. This keeps the interface from feeling cramped — a common failure in task management UIs.

**Vertical Rhythm.** Page sections are separated by 60-80px. Related elements (task rows within a list, sidebar items) are separated by 1-6px.

# Components

## Buttons

- **Primary:** Solid purple (`#6c5ce7`), white text, 6px radius, 14px font, 500 weight. Shadow on hover for subtle lift.
- **Ghost:** Transparent, grey text on rest, hover fills with `#f4f4f8`. For secondary/tertiary actions.
- **Transitions:** All states animate in 0.15s. No delays.

**The No-Outline Rule.** Outline buttons (bordered, no fill) are prohibited. Every button is either filled (primary) or nearly invisible until hovered (ghost). Outline buttons read as "2014 Bootstrap" and violate the calm confidence principle.

## Task Rows

- **Layout:** 22px drag handle (hidden by default, revealed on row hover), 18px circular checkbox, flexible content area, 22px delete button (hidden, revealed on hover).
- **Checkbox:** Circular (50% radius), 1.5px border, `#b0b0c0` rest state. Checked fills purple with white checkmark.
- **Hover:** Row background shifts to `#f4f4f8` on hover. Drag handle and delete button fade in at 0.12s.

**The Reveal-On-Hover Rule.** Secondary actions (drag, delete) are hidden by default and revealed when the user focuses on that row. This keeps the interface clean while maintaining full functionality.

## Sidebar

- **Width:** 260px fixed.
- **Background:** Directly inherits `neutral-sidebar` (`#f6f6fa`).
- **Header:** Logo + product name, 14px bold, 16px padding.
- **Labels:** 11px uppercase, 0.05em tracking.
- **Items:** 14px, 6px radius, hover gets `#f4f4f8` fill, active state is purple-tinted.
- **Footer:** New page button, separated by a full-width border.

## Cards (demo-card)

- **Usage:** List preview cards on the dashboard.
- **Style:** White fill, 1px border, 10px radius, 16-18px padding.
- **Hover:** Lifts 2px with shadow (`0 4px 14px rgba(26,26,46,0.08)`).

## Inputs

- **Style:** 1.5px border, `#e4e4ec` rest, `#6c5ce7` focus, 6px radius, 9px 14px padding.
- **Focus:** Border color shifts to purple. No glow, no oversized ring — just a clean border change.

## Top Bar

- **Height:** 45px. Sticky at top with backdrop blur and semi-transparent white background.
- **Breadcrumb:** 13px, grey text, listing the current location (Lists > List Name).

## Loading States

- **Skeleton:** `#f4f4f8` fill with a pulsing opacity animation (1.5s ease-in-out infinite). Used for initial page load placeholders.

## Empty States

- **Layout:** Centered, 40-48px icon, 16-17px heading, 14px body text, max-width 320px.
- **Tone:** Informative, not apologetic. "No tasks yet" not "There are no tasks in this list."

# Do's and Don'ts

**Do:**
- Use the purple accent sparingly (≤20% of any screen).
- Reveal actions on hover. Keep the default state clean.
- Use generous whitespace. Cramped UIs feel cheap.
- Use the single system font for everything.
- Let shadows, not blur, create depth.

**Don't:**
- Don't use gradient text on headings or logos — this is the hallmark of AI-generated design and is strictly prohibited.
- Don't use glassmorphism, backdrop blur, or translucent overlays.
- Don't use floating orbs, particles, or decorative gradients.
- Don't use outline buttons (bordered buttons with transparent fill).
- Don't use icon fonts (Font Awesome, Material Icons, etc.).
- Don't show delete/edit actions by default — hide them until hover.
- Don't exceed 3 font sizes on any single screen.
- Don't use numbered section markers (01, 02, 03) as decorative scaffolding.
- Don't use tiny uppercase tracked kickers/eyebrows above every section heading.
