<script lang="ts">
  import '$lib/tokens.css';
  import '$lib/styles.css';
  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href="/assets/visao/favicon.png" type="image/png" />
</svelte:head>

{@render children()}
