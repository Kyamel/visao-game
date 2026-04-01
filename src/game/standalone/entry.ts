import '$lib/tokens.css';
import '$lib/styles.css';
import { mount } from 'svelte';
import StandaloneApp from '../Standalonegame.svelte';

function resolveAssetBaseUrl(): string {
  if (document.currentScript instanceof HTMLScriptElement && document.currentScript.src) {
    return new URL('./', document.currentScript.src).toString();
  }
  return new URL('./assets/', window.location.href).toString();
}

mount(StandaloneApp, {
  target: document.getElementById('app')!,
  props: {
    assetBaseUrl: resolveAssetBaseUrl(),
    offline: true
  }
});
