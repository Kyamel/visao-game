<script lang="ts">
  import Panel from '$lib/components/ui/Panel.svelte';
</script>

<Panel>
  <h3>Regras do email institucional</h3>
  <ul class="rules">
    <li>Contas autenticadas já podem entrar no leaderboard rankeado.</li>
    <li>O leaderboard institucional exige email <code>ufop.edu.br</code> verificado.</li>
    <li>Subdomínios como <code>@aluno.ufop.edu.br</code> também contam como UFOP.</li>
  </ul>
</Panel>

<style>
  .rules {
    margin: 0;
    padding-left: 18px;
  }

  .rules li + li {
    margin-top: 10px;
  }
</style>
