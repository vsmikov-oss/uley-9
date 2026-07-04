---
name: Cyber-Tactical HUD
colors:
  surface: '#131408'
  surface-dim: '#131408'
  surface-bright: '#3a3a2b'
  surface-container-lowest: '#0e0f04'
  surface-container-low: '#1c1c0f'
  surface-container: '#202013'
  surface-container-high: '#2a2b1d'
  surface-container-highest: '#353627'
  on-surface: '#e5e3ce'
  on-surface-variant: '#c8c8ab'
  inverse-surface: '#e5e3ce'
  inverse-on-surface: '#313123'
  outline: '#929277'
  outline-variant: '#474832'
  surface-tint: '#c5cf00'
  primary: '#ffffff'
  on-primary: '#303300'
  primary-container: '#e1ed00'
  on-primary-container: '#636900'
  inverse-primary: '#5d6300'
  secondary: '#ddfcff'
  on-secondary: '#00363a'
  secondary-container: '#00f1fe'
  on-secondary-container: '#006a70'
  tertiary: '#ffffff'
  on-tertiary: '#123539'
  tertiary-container: '#c5e9ed'
  on-tertiary-container: '#496a6e'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e1ed00'
  primary-fixed-dim: '#c5cf00'
  on-primary-fixed: '#1b1d00'
  on-primary-fixed-variant: '#464a00'
  secondary-fixed: '#74f5ff'
  secondary-fixed-dim: '#00dbe7'
  on-secondary-fixed: '#002022'
  on-secondary-fixed-variant: '#004f54'
  tertiary-fixed: '#c5e9ed'
  tertiary-fixed-dim: '#aacdd1'
  on-tertiary-fixed: '#002022'
  on-tertiary-fixed-variant: '#2b4c4f'
  background: '#131408'
  on-background: '#e5e3ce'
  surface-variant: '#353627'
typography:
  display-lg:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.04em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: 0.02em
  body-rg:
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
  code-sm:
    fontFamily: Space Grotesk
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1.4'
    letterSpacing: 0.05em
spacing:
  unit: 4px
  gutter: 16px
  margin: 24px
  container-max: 1440px
---

## Brand & Style

This design system is built on a "High-Fidelity Cyber-Tactical" aesthetic. It targets users in high-stakes environments—science, technology, and advanced data monitoring—where information density must be balanced with immediate legibility. The style is a hybrid of **High-Contrast Bold** and **Brutalism**, utilizing aggressive colors and structural lines to simulate an Augmented Reality (AR) or Heads-Up Display (HUD) experience.

The emotional response is one of precision, urgency, and technical empowerment. The UI feels less like a webpage and more like a terminal interface. It employs "Scanline" aesthetics, micro-glitch transitions, and data-heavy layering to create a sense of depth within a digital cockpit.

## Colors

The palette is anchored by a deep **Dark Slate** (#10141a) to maximize the "glow" effect of the interface elements. 

- **Primary (Hazard Yellow):** Use #F2FF00 for critical interactive elements, primary call-to-actions, and status indicators that require immediate attention.
- **Secondary (Neon Cyan):** Use #00F2FF for supportive data visualizations, active states, and decorative "HUD" accents like corner brackets or scanlines.
- **Accent Layering:** Layer Cyan shadows or borders behind Yellow elements to create a "chromatic aberration" effect, suggesting high-energy projection.
- **Utility:** Use a saturated Red (#FF003C) exclusively for critical system failures or high-priority warnings.

## Typography

This design system utilizes **Space Grotesk** across all levels to maintain a cohesive, technical feel. 

- **Headlines:** Use Bold or SemiBold weights. Implement a slight outer glow (0 0 8px) in the element's primary color to simulate a luminous display.
- **Labels:** Always use Uppercase with increased letter spacing for a "readout" effect. This is essential for metadata and secondary technical specs.
- **Data Points:** Numbers should often be emphasized with a heavier weight than accompanying text to facilitate rapid scanning of metrics.

## Layout & Spacing

The layout follows a **Fixed 12-Column Grid** with high-density spacing. The rhythm is based on a 4px module to maintain a "tight" technical feel.

- **Asymmetry:** Encourage slightly asymmetrical layouts where sidebars contain heavy diagnostic data while the main stage remains open.
- **Framing:** Use structural "corner brackets" and thin 1px borders to define regions instead of using heavy background fills.
- **Margins:** Keep global margins tight (24px) to emphasize the feeling of a screen-filling command center.

## Elevation & Depth

Depth is not created through shadows, but through **Tonal Layering** and **Luminescence**.

- **Level 0 (Floor):** The Dark Slate (#10141a) background.
- **Level 1 (Panels):** Surfaces slightly lighter than the background (#1c232b) with 1px Cyan or Yellow borders at 20% opacity.
- **Level 2 (Active Elements):** High-opacity borders and "Inner Glow" effects.
- **Level 3 (Overlay/HUD):** Floating elements use "Backdrop Blur" (12px) and a subtle Scanline pattern overlay (1px horizontal lines at 5% opacity).
- **Z-Axis:** Elements appear "closer" based on their brightness and glow intensity rather than shadow size.

## Shapes

The shape language is strictly **Sharp (0px)**. 

- **Geometry:** Avoid all rounded corners. Use 45-degree "clipped corners" (dog-eared) for buttons and card headers to reinforce the futuristic, military-grade hardware aesthetic.
- **Borders:** Use 1px or 2px solid strokes. For interactive elements, use "incomplete borders" (e.g., only top-left and bottom-right corners are framed).

## Components

- **Buttons:** Sharp 0px corners. Primary buttons are solid #F2FF00 with black text. On hover, they should trigger a Cyan (#00F2FF) outer glow or a slight "glitch" horizontal shift.
- **Input Fields:** 1px Cyan borders. Placeholder text should look like a command prompt (e.g., `_INPUT_FIELD`).
- **Chips/Status Tags:** Use the "Label-Caps" typography. Enclose in a high-contrast border. Status "ONLINE" uses Cyan; "CRITICAL" uses Red.
- **Cards:** Transparent backgrounds with 1px borders. Use "Corner Brackets" (L-shaped graphics) in the four corners to define the boundary.
- **Lists:** Separate items with a 1px dashed line (Primary Yellow at 30% opacity).
- **Checkboxes:** Square, sharp-edged boxes. When checked, use an 'X' shape instead of a checkmark for a more technical look.
- **Additional Components:**
    - **Data Readouts:** Small scrolling text tickers for "system logs."
    - **Progress Bars:** Segmented bars (e.g., 10 distinct blocks) instead of a smooth continuous fill.