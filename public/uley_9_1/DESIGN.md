---
name: Uley-9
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
  on-surface-variant: '#b9cacb'
  inverse-surface: '#dfe2eb'
  inverse-on-surface: '#2d3137'
  outline: '#849495'
  outline-variant: '#3a494b'
  surface-tint: '#00dbe7'
  primary: '#e1fdff'
  on-primary: '#00363a'
  primary-container: '#00f2ff'
  on-primary-container: '#006a71'
  inverse-primary: '#00696f'
  secondary: '#96d0d8'
  on-secondary: '#00363c'
  secondary-container: '#074f56'
  on-secondary-container: '#85bfc7'
  tertiary: '#fff5f5'
  on-tertiary: '#67001d'
  tertiary-container: '#ffcfd2'
  on-tertiary-container: '#c0003e'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#74f5ff'
  primary-fixed-dim: '#00dbe7'
  on-primary-fixed: '#002022'
  on-primary-fixed-variant: '#004f54'
  secondary-fixed: '#b1edf5'
  secondary-fixed-dim: '#96d0d8'
  on-secondary-fixed: '#001f23'
  on-secondary-fixed-variant: '#074f56'
  tertiary-fixed: '#ffdadb'
  tertiary-fixed-dim: '#ffb2b8'
  on-tertiary-fixed: '#40000f'
  on-tertiary-fixed-variant: '#91002d'
  background: '#10141a'
  on-background: '#dfe2eb'
  surface-variant: '#31353c'
typography:
  headline-lg:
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
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
    letterSpacing: 0em
  data-mono:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1'
    letterSpacing: 0.1em
  label-caps:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: 0.2em
spacing:
  unit: 4px
  gutter: 16px
  margin: 24px
  container-padding: 32px
---

## Brand & Style

The design system is engineered for high-density information environments, evoking the atmosphere of a tactical orbital command center. The personality is cold, analytical, and hyper-efficient, targeting users who require immediate situational awareness and deep data immersion. 

The aesthetic identity is a fusion of **Glassmorphism** and **HUD-style** design. It prioritizes legibility in low-light environments through high-frequency neon accents and translucent, layered interfaces. Visual interest is generated through light emission—specifically glow effects and scanline textures—rather than physical depth. The emotional response is one of precision, authority, and technological advancement.

## Colors

The palette for this design system is anchored in "Deep Space Black" to maximize the contrast of luminous data points. The primary color is a vibrant **Neon Cyan**, used for interactive elements, critical data paths, and primary glows. 

The secondary color is a **Subdued Teal**, used for decorative framing and lower-priority structural elements. A tertiary **Cyber Red** is reserved exclusively for warnings, system errors, and high-priority alerts. Neutral tones are derived from cool grays with a slight blue tint to maintain a cohesive, "chilled" electronic feel. All interactive states should utilize varying intensities of the cyan glow rather than shifting hue.

## Typography

Typography in this design system is divided between human-readable narrative text and technical telemetry. **Space Grotesk** is used for headlines and data labels to provide a geometric, cutting-edge technical feel. For telemetry and numerical readouts, the use of `label-caps` and `data-mono` ensures that the interface feels like a programmed terminal.

**Inter** is utilized for body copy and long-form descriptions to ensure maximum readability against dark, translucent backgrounds. All technical labels must be presented in uppercase with increased letter spacing to emulate traditional military HUD displays.

## Layout & Spacing

This design system utilizes a **fluid grid** model designed for ultra-wide displays and multi-monitor setups. The spacing rhythm is based on a strict 4px module, ensuring that even the most complex data dashboards remain aligned and structurally sound.

Layouts should be modular, with "panes" of information that can scale to fit available screen real estate. Gutters are kept tight at 16px to maintain a high information density, while larger margins are used only at the outermost edges of the interface to prevent "screen bleed." Components should utilize internal padding that mirrors the overall grid rhythm to maintain mathematical harmony.

## Elevation & Depth

Depth is communicated through **Glassmorphism** and light emission rather than traditional shadows. Higher elevation levels are indicated by increased background blur (backdrop-filter) and higher opacity of the glass surface.

- **Base Layer:** Pure #020808 black.
- **Surface Layer:** 10% opacity cyan tint with a 12px backdrop blur.
- **Floating/Active Layer:** 20% opacity cyan tint with a 20px backdrop blur and a 1px solid primary border.
- **Glows:** Active components emit a soft `drop-shadow` or `box-shadow` using the primary cyan color with a 15-20px spread and 30% opacity. This "bloom" effect simulates a high-intensity monitor glow.

## Shapes

The shape language of the design system is **Sharp (0)**. To reinforce the technical, military-grade aesthetic, rounded corners are avoided entirely. All containers, buttons, and input fields must have 90-degree angles.

Visual complexity is added through "chamfered" corners (45-degree cuts) on primary containers and HUD-style corner brackets. These brackets should be 1px lines that frame the corners of important modules, reinforcing the "targeting reticle" visual metaphor common in high-tech interfaces.

## Components

- **Buttons:** Rectangular with a 1px primary cyan border. Hover states trigger a full primary color fill with black text and a strong outer glow. 
- **Input Fields:** Bottom-border only or a 1px subtle teal border. On focus, the border turns neon cyan with a pulse animation.
- **Cards/Modules:** Use a "Glass-Panel" style with a 1px border at 20% opacity. Add decorative HUD brackets at the corners of high-priority modules.
- **Chips/Status Indicators:** Small, rectangular blocks. Use "scanning" animations (a horizontal line moving vertically) for active or loading states.
- **Data Visualizations:** Use thin 1px lines for charts. Avoid solid fills; use gradients that fade from 40% primary opacity to 0% opacity.
- **Progress Bars:** Segmented blocks rather than a solid bar to emphasize the digital/discrete nature of the data.