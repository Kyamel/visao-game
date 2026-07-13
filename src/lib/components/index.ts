/**
 * The generic component library, in four namespaces (Obsidian-style):
 * containers (layout and grouping surfaces), navigation (moving around),
 * controls (inputs and actions) and feedback (status and information).
 *
 * Pages and views compose the UI from these: `import { Panel, Button } from
 * '$lib/components'`. Feature-specific blocks live in `$lib/views`, not here.
 *
 * Components *inside* the library import their siblings by relative path, never
 * through this barrel — that would be a cycle.
 */

/* containers */
export { default as Container } from './containers/Container.svelte';
export { default as DataTable } from './containers/DataTable.svelte';
export { default as List } from './containers/List.svelte';
export { default as ListItem } from './containers/ListItem.svelte';
export { default as Panel } from './containers/Panel.svelte';
export { default as PageSection } from './containers/PageSection.svelte';
export { default as SectionHeading } from './containers/SectionHeading.svelte';
export { default as Stack } from './containers/Stack.svelte';
export { default as StatGrid } from './containers/StatGrid.svelte';

/* controls */
export { default as Button } from './controls/Button.svelte';
export { default as Pagination } from './controls/Pagination.svelte';
export { default as ShareButton } from './controls/ShareButton.svelte';

/* controls (cont.) */
export { default as Field } from './controls/Field.svelte';
export { default as IconButton } from './controls/IconButton.svelte';

/* feedback */
export { default as EmptyState } from './feedback/EmptyState.svelte';
export { default as LoadingSpinner } from './feedback/LoadingSpinner.svelte';
export { default as Notice } from './feedback/Notice.svelte';
export { default as RankBadge } from './feedback/RankBadge.svelte';
export { default as StatusChip } from './feedback/StatusChip.svelte';
export { default as StatusMessage } from './feedback/StatusMessage.svelte';

/* navigation */
export { default as Brand } from './navigation/Brand.svelte';
export { default as NavItem } from './navigation/NavItem.svelte';
export { default as SkipLink } from './navigation/SkipLink.svelte';
