---
name: Uley-9 Protocol
colors:
  surface: '#131318'
  surface-dim: '#131318'
  surface-bright: '#39383e'
  surface-container-lowest: '#0e0e13'
  surface-container-low: '#1b1b20'
  surface-container: '#1f1f25'
  surface-container-high: '#2a292f'
  surface-container-highest: '#35343a'
  on-surface: '#e4e1e9'
  on-surface-variant: '#d5c0d7'
  inverse-surface: '#e4e1e9'
  inverse-on-surface: '#303036'
  outline: '#9d8ba0'
  outline-variant: '#514254'
  surface-tint: '#ecb1ff'
  primary: '#ecb1ff'
  on-primary: '#520070'
  primary-container: '#bf00ff'
  on-primary-container: '#ffffff'
  inverse-primary: '#9900ce'
  secondary: '#e1b6ff'
  on-secondary: '#451c63'
  secondary-container: '#5d347c'
  on-secondary-container: '#d2a3f3'
  tertiary: '#00dbe9'
  on-tertiary: '#00363a'
  tertiary-container: '#00848d'
  on-tertiary-container: '#000607'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#f9d8ff'
  primary-fixed-dim: '#ecb1ff'
  on-primary-fixed: '#320046'
  on-primary-fixed-variant: '#75009e'
  secondary-fixed: '#f2daff'
  secondary-fixed-dim: '#e1b6ff'
  on-secondary-fixed: '#2e004d'
  on-secondary-fixed-variant: '#5d347c'
  tertiary-fixed: '#7df4ff'
  tertiary-fixed-dim: '#00dbe9'
  on-tertiary-fixed: '#002022'
  on-tertiary-fixed-variant: '#004f54'
  background: '#131318'
  on-background: '#e4e1e9'
  surface-variant: '#35343a'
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
    letterSpacing: 0.01em
  label-caps:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1.0'
    letterSpacing: 0.15em
  mono-data:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1.2'
    letterSpacing: 0em
spacing:
  unit: 4px
  gutter: 16px
  margin: 24px
  container-padding: 32px
---

## Brand & Style

This design system is engineered for the 'Uley-9' dashboard, evoking a high-stakes, futuristic command-center atmosphere. The brand personality is technical, aggressive, and immersive, targeting users who require high-density information environments.

The visual style is a hybrid of **Glassmorphism** and **Cyberpunk-Minimalism**. It utilizes deep, dark surfaces contrasted against sharp, high-energy neon accents. The interface mimics a Head-Up Display (HUD), prioritizing functional aesthetics like data scanning, telemetry visuals, and tactical overlays. The emotional response is one of total control within a sophisticated, high-tech digital frontier.

## Colors

The palette is anchored by a deep slate/black foundation to maximize the luminosity of the accent colors.

- **Primary (Neon Purple):** Used for critical actions, active states, and primary data streams. It is the signature glow of the system.
- **Secondary (Deep Violet):** Used for subtle layering, background fills for containers, and hover states.
- **Tertiary (Tech Cyan):** Used sparingly as a semantic contrast color for successful status indicators or secondary data points.
- **Neutrals:** A range of ultra-dark slates (#0A0A0F to #1A1A24) provide the "ink-black" canvas necessary for light-emitting UI elements to pop.
- **Glows:** Every primary accent color is paired with a matching translucent glow effect (20-40% opacity) to simulate light emission on the dashboard.

## Typography

This design system exclusively utilizes **Space Grotesk** to maintain a technical, geometric consistency. 

- **Display & Headlines:** Set with tighter tracking for a high-impact, architectural feel.
- **Labels:** Heavily tracked (letter-spacing) and often uppercase to mimic serial numbers and military-grade instrumentation.
- **Data Points:** Numbers and telemetry should use medium weights to ensure legibility against glowing backgrounds. 
- **Hierarchy:** Established through weight and color (Primary Purple for headers, Muted Grey for metadata) rather than excessive size shifts.

## Layout & Spacing

The layout follows a **Fluid Grid** model with a 12-column structure, allowing the dashboard to scale across wide-screen command stations. 

The spacing rhythm is strictly mathematical, based on a 4px base unit. Negative space is used strategically to separate complex data clusters. Components should feel "locked" into the grid, emphasizing the systematic nature of the Uley-9 interface. Heavy use of inner padding within cards ensures that glowing borders do not interfere with content legibility.

## Elevation & Depth

Depth in this design system is achieved through **Tonal Layering** and **Luminous Outlines** rather than traditional shadows.

1.  **Base Level:** The deep black (#0A0A0F) background.
2.  **Muted Layer:** Semi-transparent dark surfaces (Background Blur 12px) for secondary panels.
3.  **Active Layer:** Components on this level feature a 1px solid border in Neon Purple with an outer 4px-8px "bloom" or blur effect.
4.  **Overlay Level:** Modals and tooltips use a more intense background blur and high-contrast purple borders to "float" above the dashboard.

## Shapes

The shape language is strictly **Sharp (0px)**. 

To reinforce the futuristic HUD aesthetic, the design system avoids rounded corners entirely. Instead, visual interest is created through "clipped" corners (45-degree angles) on buttons and containers, simulating advanced hardware components. All borders are crisp 1px lines, emphasizing precision and technical accuracy.

## Components

- **Buttons:** Sharp-edged blocks with a solid Neon Purple fill for primary actions. Text is black or dark purple for contrast. Ghost buttons feature 1px purple borders that glow on hover.
- **HUD Cards:** Containers with a 1px #BF00FF border. Include "corner brackets" or small "scanning" line animations to enhance the high-tech feel.
- **Inputs:** Dark backgrounds with a bottom-only border that illuminates fully when focused.
- **Progress Bars:** Segmented blocks rather than a solid line, pulsing with purple light to show active data loading.
- **Gauges & Telemetry:** Circular or semi-circular data visualizations using thin, glowing strokes to display system health and resource allocation.
- **Status Chips:** Small, rectangular tags with "Scanline" textures and uppercase labels.
- **Data Lists:** Zebra-striping using very subtle shifts in dark slate, with a vertical purple "active" indicator on the left edge of selected items.