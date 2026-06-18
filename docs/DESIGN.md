# BookHi visual system

## Direction

BookHi uses a restrained product interface inspired by library catalogues and reading tools rather than a decorative lifestyle template. The public home page contains no account books or personalized data. Personal reading content lives only in the authenticated dashboard and library.

The visual system deliberately avoids:

- beige and rust “calm app” palettes
- gradients and glass effects
- oversized serif display headings
- pill-shaped controls
- excessive rounded cards and shadows
- external font dependencies

## Typography

BookHi uses native system fonts so text renders quickly and consistently without waiting for Google Fonts.

- **Interface:** Aptos, Segoe UI Variable, Segoe UI, Helvetica, Arial
- **Long notes and reviews:** Charter, Iowan Old Style, Palatino, Georgia
- **Small labels and metadata:** Cascadia Mono, SFMono-Regular, Consolas

Serif typography is limited to reading notes and reviews, where it improves long-form readability. It is not used for navigation, buttons, headings, or marketing copy.

## Palette

| Token        | Value     | Use                                 |
| ------------ | --------- | ----------------------------------- |
| Background   | `#f4f5f6` | Application canvas                  |
| Surface      | `#ffffff` | Panels, forms, and navigation       |
| Primary text | `#17212b` | Headings and body text              |
| Muted text   | `#5f6b76` | Supporting copy                     |
| Border       | `#d8dde1` | Structural dividers                 |
| Accent       | `#0b6b57` | Primary actions and active states   |
| Accent hover | `#075344` | Interactive hover state             |
| Accent soft  | `#e4f1ed` | Selected and informational surfaces |
| Danger       | `#b42318` | Destructive actions and errors      |

## Component principles

- Structure comes from spacing and borders before shadows.
- The accent color is reserved for actions, links, progress, and active navigation.
- Buttons use compact corners and clear labels.
- Book covers retain realistic proportions and subtle spine-like corners.
- Dashboard statistics are functional data blocks rather than decorative cards.
- Public, private, and status labels use muted semantic colors.
- The root route is always a public product page; authenticated content remains under `/dashboard` and `/books`.
