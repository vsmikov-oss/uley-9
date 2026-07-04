---
name: Uley-9
colors:
  surface: '#131314'
  surface-dim: '#131314'
  surface-bright: '#3a393a'
  surface-container-lowest: '#0e0e0f'
  surface-container-low: '#1c1b1c'
  surface-container: '#201f20'
  surface-container-high: '#2a2a2b'
  surface-container-highest: '#353436'
  on-surface: '#e5e2e3'
  on-surface-variant: '#baccb0'
  inverse-surface: '#e5e2e3'
  inverse-on-surface: '#313031'
  outline: '#85967c'
  outline-variant: '#3c4b35'
  surface-tint: '#2ae500'
  primary: '#efffe3'
  on-primary: '#053900'
  primary-container: '#39ff14'
  on-primary-container: '#107100'
  inverse-primary: '#106e00'
  secondary: '#e6feff'
  on-secondary: '#003739'
  secondary-container: '#00f4fe'
  on-secondary-container: '#006c71'
  tertiary: '#fff9f8'
  on-tertiary: '#67001d'
  tertiary-container: '#ffd3d5'
  on-tertiary-container: '#c3003f'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#79ff5b'
  primary-fixed-dim: '#2ae500'
  on-primary-fixed: '#022100'
  on-primary-fixed-variant: '#095300'
  secondary-fixed: '#63f7ff'
  secondary-fixed-dim: '#00dce5'
  on-secondary-fixed: '#002021'
  on-secondary-fixed-variant: '#004f53'
  tertiary-fixed: '#ffdadb'
  tertiary-fixed-dim: '#ffb2b8'
  on-tertiary-fixed: '#40000f'
  on-tertiary-fixed-variant: '#91002d'
  background: '#131314'
  on-background: '#e5e2e3'
  surface-variant: '#353436'
typography:
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.04em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: 0.05em
  body-lg:
    fontFamily: Space Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
    letterSpacing: 0em
  body-md:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
    letterSpacing: 0.01em
  label-caps:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: 0.15em
  mono-data:
    fontFamily: Space Grotesk
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1'
    letterSpacing: 0.02em
spacing:
  unit: 4px
  gutter: 16px
  margin: 24px
  container-max: 1440px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 32px
---

## Brand & Style

This design system is engineered to evoke a high-stakes, industrial cyberpunk atmosphere. The aesthetic centers on a "Heads-Up Display" (HUD) visual language, prioritizing technical precision and data density over traditional whitespace. 

The style blends **Brutalism** with **Retro-Futurism**. It utilizes raw, unrefined structural elements—like exposed grids and heavy borders—paired with digital artifacts such as scanlines and chromatic aberration. The emotional goal is to make the user feel like an elite operator interfacing with a powerful, clandestine mainframe. High contrast and luminescent accents are used to ensure critical data is immediately legible against deep-space backgrounds.

## Colors

The palette is built on a foundation of "True Black" and "Obsidian Charcoal" to maximize the perceived luminosity of the accent colors. 

- **Primary (Neon Green):** Used for "Active" states, successful operations, and primary data streams. It represents the "Go" signal of the system.
- **Secondary (Turquoise):** Used for informational overlays, auxiliary data, and interactive elements that are not currently prioritized.
- **Tertiary (Cyber Pink/Red):** Reserved strictly for warnings, errors, and critical system failures.
- **Surface Tones:** Backgrounds utilize `#000000` for deep immersion, while `#121212` and `#1A1A1C` are used for container surfaces to create subtle structural separation.

All accent colors must be applied with an outer glow (bloom) effect to simulate light emission from a CRT or holographic display.

## Typography

This design system exclusively employs **Space Grotesk** to maintain a cohesive technical aesthetic. The typeface's geometric construction and idiosyncratic "tech" details (like the arched 'r') reinforce the cyberpunk narrative.

- **Headlines:** Should be tight and impactful. Use the 'lg' size for major terminal headers.
- **Labels:** Use `label-caps` for all metadata, button text, and small UI annotations to mimic industrial labeling.
- **Data Display:** Numerical values and technical readouts should use the `mono-data` style to ensure vertical alignment in tabular views.
- **Visual Treatment:** Apply a subtle text-shadow of the primary color at 20% opacity to mimic phosphor bleed on all headlines.

## Layout & Spacing

The layout is built on a rigid **12-column grid** that feels structural and architectural. This design system favors density over whitespace; elements should feel packed and efficient, like a cockpit instrument panel.

- **Rhythm:** All spacing is derived from a 4px baseline unit. 
- **The "Scanner" Overlay:** Every main view must be overlaid with a fixed-position scanline pattern (1px horizontal lines at 4px intervals with 5% opacity).
- **Framing:** Use "Corner Brackets" (L-shaped borders) instead of full enclosures where possible to maintain an open HUD feel.
- **Padding:** Containers should use generous internal padding (24px+) but maintain tight external margins (8px or 16px) to maximize screen real estate.

## Elevation & Depth

In this design system, depth is conveyed through **luminance and translucency** rather than traditional shadows.

1.  **Level 0 (Floor):** Pure black `#000000`. This is the void of the terminal.
2.  **Level 1 (Panels):** Charcoal `#121212` with a 1px solid border of `#333333`.
3.  **Level 2 (Active Modals):** Translucent charcoal with a backdrop blur of 12px. These elements must have a 1px glowing border of the primary or secondary color.
4.  **The Glow:** Shadows are replaced by "Neon Bloom." Use `box-shadow` with 0px blur and high spread to create a hard-edged light spill, or 10px-20px blur for a soft atmospheric glow.
5.  **Scanline Layer:** A top-level SVG filter that adds subtle noise and flickering to mimic an analog signal.

## Shapes

The shape language of this design system is **aggressive and sharp**. All UI elements—buttons, cards, and input fields—must have a `0px` border-radius to emphasize a cold, digital, and military-grade aesthetic.

To add visual interest without rounding, use **chamfered corners** (angled 45-degree cuts) on primary action buttons and header containers. This can be achieved via CSS `clip-path`. These "notched" corners are the primary signature of the Uley-9 visual language.

## Components

- **Buttons:** Sharp-edged with a 1px solid border. Hover states trigger a full color fill of the primary neon green with black text. Include a "glitch" animation on hover (a rapid 2px horizontal offset).
- **Inputs:** Underlined or fully boxed with 0px radius. Use the `mono-data` typography. Focused inputs should have a pulsing glow.
- **Gauges & Progress Bars:** Use segmented blocks rather than smooth fills to indicate progress (e.g., a bar made of 10 distinct rectangles). 
- **Chips/Status Tags:** All-caps text. Success states use a "Ghost" style (border only), while critical states are solid blocks of color.
- **Cards:** Must include "Technical Metadata" in the corners (e.g., a random hex code or timestamp in 8px font) to reinforce the HUD theme.
- **Terminal Feed:** A dedicated component for scrolling system logs, using the secondary turquoise color and a slightly smaller font size for high information density.
- **Data Grid:** High-contrast borders between all cells. No zebra-striping; use border highlights for row selection.