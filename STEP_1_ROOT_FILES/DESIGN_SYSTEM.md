# EDUVANCE AI — Design System Specification (`DESIGN_SYSTEM.md`)

**Visual Identity:** **EDUVANCE — INTELLIGENCE IN MOTION**  
**Brand Position:** The Intelligence Layer for Your Entire Academic World.

## 1. Color Tokens (`frontend/src/index.css`)
| Role | Dark Theme | Light Theme | Usage |
|---|---|---|---|
| `--edv-bg` | `#090B12` | `#FAFBFD` | Primary canvas background |
| `--edv-bg-secondary` | `#0E111B` | `#F3F5FA` | Nested sub-panels, table headers, subtle rows |
| `--edv-sidebar` | `#0B0E17` | `#FFFFFF` | Persistent navigation chrome |
| `--edv-surface` | `#141927` | `#FFFFFF` | Primary elevated cards and panels |
| `--edv-surface-alt` | `#1A2131` | `#F1F4F9` | Secondary interactive surfaces |
| `--edv-input` | `#0E111B` | `#F8FAFC` | Form inputs, selects, textareas |
| `--edv-border` | `#242C3E` | `#E2E8F0` | Structural borders & hairline dividers |
| `--edv-text` | `#F4F5FA` | `#0F172A` | Primary headings & readable body copy |
| `--edv-text-secondary` | `#A0A8BA` | `#475569` | Secondary descriptions & labels |
| `--edv-muted` | `#717B91` | `#64748B` | Captions, table metadata, timestamps |
| `--edv-accent` | `#8B7CFF` | `#635BFF` | Primary brand actions & active states |
| `--edv-accent-secondary` | `#56C7F2` | `#0284C7` | Telemetry highlights & secondary badges |

Semantic Status Tokens: Success (`#35C98B`), Warning (`#F2B45D`), Error (`#F27685`).

## 2. Typography Scale
- **Display Font (`Plus Jakarta Sans`)**: Hero headings (`36px–60px`, tight tracking `-0.025em`), page titles (`22px–24px`), card headers (`14px–16px`).
- **UI & Long-Form Reading (`Inter`)**: Body copy (`14px`, line-height `1.6`), form controls (`12px–14px`), micro-labels (`11px`, uppercase `0.06em`).
- **Tabular & Code (`JetBrains Mono`)**: Metrics (`tabular-nums`), confidence scores, marks, keyboard shortcuts (`Ctrl+K`), DOIs.

## 3. Motion Principles (`frontend/src/lib/motion.ts`)
- Micro-interactions: `140ms` (`fast`)
- Standard panel/route reveals: `220ms` (`base`)
- Product frame transitions: `280ms` (`slow`)
- Curve: `[0.22, 1, 0.36, 1]`
- Accessibility: `<MotionConfig reducedMotion="user">` disables motion for `prefers-reduced-motion`. Zero particles, cursor glow, or decorative spinning objects.

## 4. Core Component Primitives (`frontend/src/components/ui.tsx`)
`Card`, `PageHeader`, `Breadcrumbs`, `Badge`, `StatusPill`, `Button`, `StatTile`, `Tabs`, `DataTable`, `EmptyState`, `ErrorBanner`, `LoadingBlock`, `SkeletonCard`, and `ErrorBoundary` (`frontend/src/components/ErrorBoundary.tsx`).
