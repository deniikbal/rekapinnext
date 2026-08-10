# Taste — Design

- Dislikes "AI template" aesthetics: asks for redesigns so pages don't look like generic AI-generated admin dashboards. Confidence: 0.9
- Considers these generic AI tells to be avoided: gradient stat cards, hardcoded rainbow/colorful badges, card-inside-card compositions, filler description copy, gender/persona-coded avatar colors. Confidence: 0.7
- Prefers flat, calm, typographic layouts where data/table is the hero, with a single accent color and design tokens from the app's house style instead of hardcoded colors. Confidence: 0.7
- Prefers date filters to offer quick previous/next (day) navigation buttons alongside the date picker, so users don't have to open the picker to shift dates. Confidence: 0.5
- Search controls (input, toolbar) must remain visible and accessible even when search returns zero results, so users can modify or clear their query without reloading the page. Confidence: 0.85
- Loading states during search/filter must be scoped to the content area only (e.g., skeleton or inline spinner in the list area) — never replace the entire page including the toolbar with a full-page spinner, or the search input becomes inaccessible. Confidence: 0.8
- Prefers client-side search/filter via `useMemo` over server-side API calls per keystroke when the dataset fits in a single fetch (e.g., `limit=100`), for instant responsiveness. Confidence: 0.7
- Prefers visual separators (thin `h-px` lines using the `bg-border` token) between header and body sections in dialogs/cards to create clearer visual hierarchy. Confidence: 0.6
- Prefers filter shortcuts (e.g., month dropdown) to complement — not replace — manual input controls (e.g., date pickers). Both should coexist: the shortcut as a convenience, the manual inputs for granular/cross-boundary queries. Confidence: 0.8
- Prefers natural sort order (`Intl.Collator` with `numeric: true`) for alphanumeric strings (e.g., class names, room numbers) so that "X-2" comes before "X-10" rather than lexicographic "X-1, X-10, X-2". Confidence: 0.7
- In page toolbars, prefers the search input positioned on the left and filter dropdowns placed to its right. Confidence: 0.5
- Prefers auto-save (instant persistence) on toggle/select interactions — changing a status, option, or selection should immediately fire a save to the server rather than requiring a separate "Simpan"/"Save" button. Confidence: 0.7
- Prefers sonner (`toast.success`, `toast.error`) as the designated toast notification library across the app rather than custom-built toast components. Confidence: 0.7
- Prefers success toast notifications with green color (via sonner `richColors`) and centered text (`classNames: { content: "text-center" }`). Confidence: 0.6
- Avoids nesting interactive elements (e.g., no `<button>` inside `<button>`). When a list row needs both a primary click-to-open action and secondary action buttons, the row wrapper becomes a `<div role="button">` (or similar non-interactive element) and secondary actions use standalone `<button>` elements with `e.stopPropagation()` to prevent event bubbling. Confidence: 0.6
- Prefers cards to have clearly visible shadows/depth (using the app's shadow design tokens, e.g., `shadow-card`, with hover states like `hover:shadow-card-hover` on interactive stat cards) rather than border-only flat cards; the "flat, calm" aesthetic does not mean zero depth. Confidence: 0.7
