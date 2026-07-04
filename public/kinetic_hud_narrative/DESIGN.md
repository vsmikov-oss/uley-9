---
name: Kinetic HUD Narrative
colors:
  surface: '#10141a'
  surface-dim: '#10141a'
  surface-bright: '#353940'
  surface-container-lowest: '#0a0e14'
  surface-container-low: '#181c22'
  surface-container: '#1c2026'
  surface-container-high: '#262a31'
  surface-container-highest: '#31353c'
  on-surface: '#dfe2eb'
  on-surface-variant: '#c8c8ab'
  inverse-surface: '#dfe2eb'
  inverse-on-surface: '#2d3137'
  outline: '#929277'
  outline-variant: '#474832'
  surface-tint: '#c5cf00'
  primary: '#ffffff'
  on-primary: '#303300'
  primary-container: '#e1ed00'
  on-primary-container: '#636900'
  inverse-primary: '#5d6300'
  secondary: '#fff9ef'
  on-secondary: '#3a3000'
  secondary-container: '#ffdb3c'
  on-secondary-container: '#725f00'
  tertiary: '#ffffff'
  on-tertiary: '#2c3137'
  tertiary-container: '#dee3eb'
  on-tertiary-container: '#60656c'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e1ed00'
  primary-fixed-dim: '#c5cf00'
  on-primary-fixed: '#1b1d00'
  on-primary-fixed-variant: '#464a00'
  secondary-fixed: '#ffe16d'
  secondary-fixed-dim: '#e9c400'
  on-secondary-fixed: '#221b00'
  on-secondary-fixed-variant: '#544600'
  tertiary-fixed: '#dee3eb'
  tertiary-fixed-dim: '#c2c7ce'
  on-tertiary-fixed: '#171c22'
  on-tertiary-fixed-variant: '#42474e'
  background: '#10141a'
  on-background: '#dfe2eb'
  surface-variant: '#31353c'
typography:
  display-lg:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: 0.05em
  body-base:
    fontFamily: Space Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
    letterSpacing: 0em
  label-caps:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: 0.15em
  code-data:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1.4'
    letterSpacing: 0.02em
spacing:
  unit: 4px
  gutter: 24px
  margin: 32px
  container-gap: 16px
---

## Brand & Style

This design system is engineered for high-stakes environments, demanding a UI that feels like a mission-critical tactical interface. The brand personality is hyper-technical, precise, and alert. It targets power users who require rapid data synthesis through a digital-first, industrialized lens.

The visual style is a hybrid of **High-Contrast HUD** and **Glassmorphism**. It utilizes a "layered-glass" approach where information is projected onto a dark, obsidian void. The aesthetic is defined by geometric patterns—specifically hexagonal lattices and scanning lines—that create a sense of structural integrity. Every interaction should feel like a hardware trigger, evoking a sense of urgency and technical sophistication.

## Colors

The palette is anchored in a monochromatic dark spectrum to ensure maximum contrast for the functional "bee-like" accents. 

- **Backgrounds:** Use the Deep Obsidian (#0a0e14) for the primary canvas. Layered containers use subtle variations of slate to create depth without breaking the dark-room immersion.
- **Accents:** Neon Yellow (#F2FF00) is the primary action color, reserved for interactive elements, primary status indicators, and critical data points.
- **Warnings:** Use the Secondary Gold (#FFD700) for secondary call-to-actions or cautionary alerts.
- **Illumination:** All primary colors should be implemented with a subtle "bloom" or outer glow (0-4px blur) to simulate a light-emitting phosphor display.

## Typography

This design system exclusively employs **Space Grotesk** to leverage its technical, geometric architecture. 

- **Headlines:** Should feel structural and authoritative. Use wide tracking on secondary headers to mimic readout displays.
- **Data Labels:** Always use the `label-caps` style. This reinforces the "instrument panel" feel and ensures readability at small scales.
- **Body Text:** Keep weights at 400 for long-form content to ensure the monolinear nature of the font doesn't cause visual fatigue.
- **Styling:** Treat text as a UI component. Use "brackets" or "prefix codes" (e.g., [01] Title) to enhance the technical aesthetic.

## Layout & Spacing

The layout philosophy follows a **Rigid Fluid Grid**. While the system responds to screen size, it adheres to a strict 12-column structure with visible grid-lines or corner markers to maintain a "blueprint" feel.

- **Rhythm:** An 8px base grid is used for component sizing, with a 4px micro-grid for internal element alignment.
- **Modules:** Information should be grouped into discrete "Bays" (cards). Use 16px or 24px gaps between modules to allow the background obsidian to act as a structural void.
- **Padding:** Maintain generous internal padding within modules (24px+) to prevent the dense technical details from feeling cluttered.

## Elevation & Depth

Depth is conveyed through **Luminescent Layering** rather than traditional shadows. In a dark HUD, light is the primary indicator of height.

- **Tonal Layers:** Surfaces closer to the user are slightly lighter (Slate #1a1f26) and may feature a subtle 10% opacity increase.
- **Inner Glows:** Use 1px inner borders with low-opacity Neon Yellow to suggest a "lit" edge for active panels.
- **Glassmorphism:** Use background blurs (10px–20px) on floating modals or dropdowns to maintain context of the underlying data while providing a focused interactive surface.
- **Scanlines:** A global overlay of horizontal scanlines at 2% opacity provides a tactile, "screen-based" depth to the entire UI.

## Shapes

The shape language is strictly **Geometric and Sharp**. 

- **Corners:** Standard buttons and containers use 0px radius. To add character, use "Chamfered Corners" (clipped 45-degree angles) on primary containers and buttons.
- **Lattices:** Hexagonal patterns should be used sparingly as background textures or as "honeycomb" progress indicators to tie into the bee-inspired narrative.
- **Lines:** Use hair-line borders (0.5pt to 1pt) for all containers. Avoid thick strokes which can make the UI feel heavy rather than precise.

## Components

- **Buttons:** Rectangular with chamfered corners. Default state is a ghost-border with yellow text; Hover state triggers a solid Neon Yellow fill with Black text and a subtle outer glow.
- **Cards (Data Bays):** Framed with "Corner Brackets" (L-shaped accents). The top-left corner should include a small metadata label in `label-caps`.
- **Inputs:** Underline-only style with a flickering cursor. On focus, the underline glows Neon Yellow and a vertical "scanning" bar briefly flashes across the field.
- **Checkboxes/Radios:** Square and sharp. Selected states use a "crosshair" or "X" mark rather than a checkmark to maintain the technical tone.
- **Progress Bars:** Segmented into blocks (e.g., 10 segments for 100%). Each segment fills with Neon Yellow to create a digital "loading" effect.
- **Additional Elements:** Include "Data Strips" (small scrolling tickers) and "System Pips" (circular status lights that pulse slowly to indicate system vitality).