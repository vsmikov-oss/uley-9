---
name: Cyber-Tactical HUD
colors:
  surface: '#121314'
  surface-dim: '#121314'
  surface-bright: '#39393a'
  surface-container-lowest: '#0d0e0f'
  surface-container-low: '#1b1c1d'
  surface-container: '#1f2021'
  surface-container-high: '#292a2b'
  surface-container-highest: '#343536'
  on-surface: '#e4e2e3'
  on-surface-variant: '#baccb0'
  inverse-surface: '#e4e2e3'
  inverse-on-surface: '#303031'
  outline: '#85967c'
  outline-variant: '#3c4b35'
  surface-tint: '#2ae500'
  primary: '#efffe3'
  on-primary: '#053900'
  primary-container: '#39ff14'
  on-primary-container: '#107100'
  inverse-primary: '#106e00'
  secondary: '#ddfcff'
  on-secondary: '#00363a'
  secondary-container: '#00f1fe'
  on-secondary-container: '#006a70'
  tertiary: '#f9fafa'
  on-tertiary: '#2f3131'
  tertiary-container: '#dddddd'
  on-tertiary-container: '#606162'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#79ff5b'
  primary-fixed-dim: '#2ae500'
  on-primary-fixed: '#022100'
  on-primary-fixed-variant: '#095300'
  secondary-fixed: '#74f5ff'
  secondary-fixed-dim: '#00dbe7'
  on-secondary-fixed: '#002022'
  on-secondary-fixed-variant: '#004f54'
  tertiary-fixed: '#e2e2e2'
  tertiary-fixed-dim: '#c6c6c7'
  on-tertiary-fixed: '#1a1c1c'
  on-tertiary-fixed-variant: '#454747'
  background: '#121314'
  on-background: '#e4e2e3'
  surface-variant: '#343536'
typography:
  headline-xl:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: 0.05em
  body-md:
    fontFamily: Space Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: 0.15em
  code-xs:
    fontFamily: Space Grotesk
    fontSize: 10px
    fontWeight: '400'
    lineHeight: '1.2'
    letterSpacing: 0.05em
spacing:
  unit: 4px
  gutter: 16px
  margin: 32px
  container-max: 1440px
---

## Brand & Style

This design system is engineered for high-stakes digital environments, evoking the precision of a tactical Head-Up Display (HUD). The brand personality is analytical, clandestine, and high-performance, catering to users who require dense information visualization without sacrificing aesthetic intensity.

The visual style draws from **Brutalism** and **High-Contrast Tech**, characterized by rigid structural grids and "etched" graphical elements. It prioritizes functional density and a sense of "hardware-software fusion," where the UI feels like a projection onto an obsidian lens. The emotional response is one of total immersion—positioning the user as an elite operator within a complex data landscape.

## Colors

The palette is anchored by **Obsidian (#0A0B0C)**, a deep, near-black that provides the necessary contrast for luminous elements. The primary interaction color is **Neon Green (#39FF14)**, used for critical data, active states, and successful system pings. **Cyan (#00F2FF)** serves as the secondary accent, utilized for informational overlays, auxiliary data, and scanning animations.

Avoid solid fills where possible. Instead, use these colors as glowing strokes, gradients, or low-opacity glass layers. Functional states (Warning/Error) should utilize a high-octane red, but only sparingly to maintain the green/cyan dominance.

## Typography

The design system utilizes **Space Grotesk** exclusively. While geometric, its idiosyncratic terminal cuts provide a technical, monospaced feel that aligns with high-detail tech interfaces. 

Headlines should be bold and occasionally use wide letter-spacing to mimic radar readouts. All navigational labels and metadata must be set in **uppercase** with increased tracking to ensure legibility against dark, textured backgrounds. Use the "Code-XS" tier for micro-annotations, such as coordinate markers and system timestamps, to reinforce the "etched" look found in the reference avatars.

## Layout & Spacing

The layout philosophy follows a **Fixed Technical Grid**. A 12-column system is used for primary content, but it is overlaid by a global **micro-grid (8px)** visible as a subtle background pattern. 

Spacing is rhythmic and mathematically precise. Elements should align strictly to the grid to maintain a sense of engineered order. Use "safe zones" around critical HUD elements like the reticle or system status bars to prevent visual clutter. Margins are generous at the edges of the viewport (32px) to simulate a frame or helmet-visor perspective.

## Elevation & Depth

Depth is not conveyed through traditional soft shadows, but through **Luminous Layering** and **Tonal Stacking**.

1.  **Base Layer:** The Obsidian background with a global 1px scanline overlay and micro-grid.
2.  **Surface Layer:** Semi-transparent containers (5-10% opacity) with "etched" borders.
3.  **Active Layer:** Elements that utilize a "bloom" effect—a soft outer glow in the primary or secondary color to simulate light emission.
4.  **Temporal Layer:** Scanning lines, flickering noise, and data pulses that move across the UI to indicate life and processing.

Use backdrop blurs (10px–20px) on containers to create a "glassmorphic" HUD feel, ensuring content remains legible over complex backgrounds.

## Shapes

The shape language is **Aggressively Geometric**. Corners are kept at 0px roundedness to maintain a hardware-inspired aesthetic. 

To mimic the "etched line" style of the avatars, use **chamfered corners** (cut angles) instead of rounded ones for primary containers and buttons. These 45-degree cuts should be consistent (e.g., a 4px or 8px notch). Borders are thin (1px) but high-contrast, often featuring "broken" segments or corner brackets to emphasize the technical construction of the frame.

## Components

### Buttons & Interaction
Buttons should be rendered as hollow frames with neon strokes. Upon hover, the frame fills with a low-opacity glow, and the text "glitches" or shifts 1px. Use corner brackets or "crosshair" markers at the four corners of primary action buttons to draw focus.

### Inputs & Fields
Input fields should feature a "blinking caret" and monospaced type. The border of an active field should pulse slightly. Use micro-labels (e.g., "SYS_INPUT_V.01") in the top-right corner of the field to add technical detail.

### Data Visualization
Charts and graphs must use thin, 1px lines. Data points should be represented as glowing squares or crosses. Incorporate "ghost lines" (lines from previous data states) to provide a sense of history and movement.

### Information Cards
Cards are treated as "HUD Modules." They should have a header bar containing the title in uppercase and a small "module ID" (e.g., [M-09]). Incorporate "scanlines" as a texture within the card background to differentiate it from the base UI.

### Navigation
The primary navigation should feel like a system dock, featuring icons with "etched" line-art styles similar to the provided avatars. Active tabs are indicated by a solid neon underline and a subtle glow.