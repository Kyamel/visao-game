<script lang="ts">
  import Panel from '$lib/components/ui/Panel.svelte';
</script>

<Panel>
  <h3>Como funciona:</h3>

  <ul class="rules">
    <li>Sem login, cada run entra apenas no leaderboard arcade.</li>
    <li>Com conta autenticada, apenas sua melhor run entra nos placares rankeados.</li>
    <li>Um email UFOP verificado também libera o leaderboard institucional.</li>
  </ul>
</Panel>

<style>
  .rules {
    margin-top: 16px;
    padding-left: 16px;
  }

  .rules li + li {
    margin-top: 8px;
  }
</style>
