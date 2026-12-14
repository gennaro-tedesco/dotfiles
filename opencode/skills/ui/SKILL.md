---
name: ui
description: >-
  Rules for any UI/UX work - building, changing, fixing or styling a frontend,
  component, page, layout, button, tab, panel, form, modal, menu, theme or CSS.
  Enforces symmetric and consistent layouts, reuse of existing elements, no
  hardcoded values (design tokens / variables only), and overflow-free text and
  elements, and shows a small ASCII sketch of the UI. Use this skill whenever
  the user asks for UI or UX features, frontend development, visual or layout
  changes, or UI bug fixes, even if they don't say "UI" explicitly (e.g. "add
  a settings tab", "the label is cut off", "make the cards look nicer").
compatibility: opencode
---

# UI

Apply these rules to every UI/UX change. They keep the interface consistent, maintainable and free of visual defects.

## 1. Symmetry and reuse

Repeated elements (buttons, tabs, cards, list items, icons, form fields) must look and behave the same and must be placed symmetrically: same size, same spacing, same alignment, same order of parts (icon → label → badge).

Before every change:

1. Search the codebase for existing elements similar to the one you need (components, CSS classes, styled components, templates).
1. If a similar element exists, reuse it. Extend it with a prop or variant only when reuse as-is is impossible.
1. Never invent a new element when a similar one exists. A second "almost identical" button is a defect.
1. Match the layout rules of sibling elements: same gaps, same grid / flex settings, same alignment axis. Groups of repeated elements share one container that controls spacing (`gap`), not per-item margins.

State in your answer which existing elements you reused, or why none was suitable.

## 2. No hardcoded values

Do not write literal colors, sizes, spacing, radii, font sizes, z-indexes, breakpoints, durations or strings directly in components or styles.

- Use the project's existing variables: CSS custom properties, theme / design tokens, SCSS/LESS variables, Tailwind config, constants files, i18n keys.
- Reuse an existing variable whenever one matches or is close. Do not add `--spacing-13px` next to `--spacing-md`.
- If no suitable variable exists, add a new one to the central place where the others live, with a name that follows the existing naming scheme, then refer to it.
- `0`, `100%`, `auto` and `inherit` are acceptable literals.

## 3. Overflow prevention

Content must stay inside its element. Check every element you add or change for these cases:

| Case                                            | Symptom                                                                  | Typical prevention                                                                                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text exceeds its container                      | Label runs past a margin into a neighboring element                      | `min-width: 0` on flex/grid children, `overflow-wrap: anywhere`, or truncate                                                                                     |
| Text exceeds a button / tab / badge             | Label crosses the border or is clipped mid-character                     | Single line: `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` plus a tooltip / `title`; or let the element grow (`min-width` instead of `width`) |
| Long description in a panel / card / modal      | Text flows below the panel or pushes the layout                          | `max-height` + `overflow: auto`, or multi-line clamp (`line-clamp`) with a "more" action                                                                         |
| Unbreakable strings (URLs, IDs, emails, hashes) | One long word breaks the layout                                          | `overflow-wrap: anywhere` or `word-break: break-all` for that element                                                                                            |
| Fixed size with variable content                | Element looks fine with test data, breaks with real data or translations | Prefer `min-*` / `max-*` sizes over fixed `width` / `height`                                                                                                     |
| Flex / grid children                            | Child refuses to shrink and overflows the row                            | `min-width: 0` (or `minmax(0, 1fr)` in grid)                                                                                                                     |
| Images and media                                | Image is wider than its container                                        | `max-width: 100%; height: auto`, or `object-fit`                                                                                                                 |
| Small viewports                                 | Horizontal scroll, overlapping elements                                  | Wrap (`flex-wrap`), responsive breakpoints from existing variables                                                                                               |
| Absolutely positioned / popovers                | Dropdown or tooltip goes off-screen or under another element             | Constrain to viewport, use the project's existing popover / z-index scale                                                                                        |

Test mentally (or in the app, when possible) with: very long text, a single long word, an empty value, translated text (~30-40% longer than English), and the narrowest supported viewport. Repeated elements with different label lengths must still look symmetric.

## 4. ASCII representation

When possible, include a small ASCII sketch of the resulting UI (or of the before/after) in your answer. Keep it short and focused on the changed area: layout, alignment and how overflow is handled.

```
+--------------------------------------------+
| [ General ] [ Security ] [ Notifications ] |
+--------------------------------------------+
| Name         [ John Doe                  ] |
| Description  [ A very long description...] |
|                          [Cancel] [ Save ] |
+--------------------------------------------+
```

## Checklist before finishing

- [ ] Existing similar elements were found and reused
- [ ] Repeated elements are symmetric and consistent
- [ ] No hardcoded values; existing variables reused, new ones added centrally
- [ ] All overflow cases above checked for the changed elements
- [ ] ASCII sketch included (when possible)
