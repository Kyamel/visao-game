<script lang="ts">
  import { formatScore } from '$lib/client/format';

  let {
    runId,
    score,
    iconOnly = false,
    direction = 'up'
    , shareText
  }: {
    runId: string;
    score: number;
    iconOnly?: boolean;
    direction?: 'up' | 'down';
    shareText?: string;
  } = $props();

  let open = $state(false);
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout>;
  let triggerEl = $state<HTMLButtonElement | null>(null);
  let dropdownEl = $state<HTMLDivElement | null>(null);
  let dropdownStyle = $state('');

  const replayUrl = $derived(`${typeof window !== 'undefined' ? window.location.origin : ''}/replay/${runId}`);
  const computedShareText = $derived(shareText ?? `Fiz ${formatScore(score)} pts no Visão Game Challenge!`);

  function toggle() {
    if (!open && triggerEl) {
      open = true;
      requestAnimationFrame(() => {
        if (!triggerEl || !dropdownEl) return;
        const r = triggerEl.getBoundingClientRect();
        const d = dropdownEl.getBoundingClientRect();
        const spacing = 8;
        const maxLeft = Math.max(spacing, window.innerWidth - d.width - spacing);
        const left = Math.min(Math.max(r.left, spacing), maxLeft);

        if (direction === 'down') {
          dropdownStyle = `top:${r.bottom + spacing}px;left:${left}px;right:auto`;
        } else {
          dropdownStyle = `bottom:${window.innerHeight - r.top + spacing}px;left:${left}px;right:auto`;
        }
      });
      return;
    }
    open = !open;
  }
  function close() { open = false; }

  function copyLink() {
    navigator.clipboard.writeText(replayUrl).then(() => {
      copied = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { copied = false; }, 2200);
      close();
    });
  }

  function openWhatsApp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${computedShareText} ${replayUrl}`)}`, '_blank');
    close();
  }

  function openTwitter() {
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(computedShareText)}&url=${encodeURIComponent(replayUrl)}`, '_blank');
    close();
  }

  function openFacebook() {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(replayUrl)}`, '_blank');
    close();
  }

  function openLinkedIn() {
    window.open(`https://www.linkedin.com/sharing/share-offscreen/?url=${encodeURIComponent(replayUrl)}`, '_blank');
    close();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') close();
  }
</script>

<svelte:window onkeydown={onKeydown} />

<div class="share-root">
  <button bind:this={triggerEl} class="trigger" class:icon-only={iconOnly} type="button" onclick={toggle} aria-expanded={open} aria-haspopup="true" aria-label="Compartilhar">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3"/>
      <circle cx="6" cy="12" r="3"/>
      <circle cx="18" cy="19" r="3"/>
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
    </svg>
    {#if !iconOnly}Compartilhar{/if}
  </button>

  {#if open}
    <div class="backdrop" onclick={close} aria-hidden="true"></div>
    <div bind:this={dropdownEl} class="dropdown" style={dropdownStyle} role="menu">
      <button class="item" type="button" role="menuitem" onclick={copyLink}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
        </svg>
        Copiar link
      </button>

      <button class="item" type="button" role="menuitem" onclick={openWhatsApp}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/>
        </svg>
        WhatsApp
      </button>

      <button class="item" type="button" role="menuitem" onclick={openTwitter}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
        </svg>
        X / Twitter
      </button>

      <button class="item" type="button" role="menuitem" onclick={openFacebook}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
        </svg>
        Facebook
      </button>

      <button class="item" type="button" role="menuitem" onclick={openLinkedIn}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
        </svg>
        LinkedIn
      </button>
    </div>
  {/if}
</div>

{#if copied}
  <div class="toast" role="status" aria-live="polite">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
    Link copiado!
  </div>
{/if}

<style>
  .share-root {
    position: relative;
    display: inline-flex;
  }

  .trigger {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0 20px;
    min-height: 48px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(255, 255, 255, 0.06);
    color: inherit;
    font-size: 0.9rem;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s;
  }

  .trigger:hover {
    background: rgba(255, 255, 255, 0.1);
  }

  .trigger.icon-only {
    padding: 0;
    width: 40px;
    min-height: 40px;
    border-radius: 50%;
    gap: 0;
    justify-content: center;
  }

  .trigger svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }

  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
  }

  .dropdown {
    position: fixed;
    z-index: 50;
    min-width: 180px;
    background: #111d2e;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 12px;
    padding: 6px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  }


  .item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: rgba(244, 239, 229, 0.88);
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.12s;
    text-align: left;
  }

  .item:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #f4efe5;
  }

  .item svg {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    opacity: 0.85;
  }

  .toast {
    position: fixed;
    bottom: 28px;
    left: 50%;
    translate: -50% 0;
    z-index: 999;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 18px;
    border-radius: 999px;
    background: #1a3a1a;
    border: 1px solid rgba(100, 200, 100, 0.3);
    color: #7fdd7f;
    font-size: 0.88rem;
    font-weight: 700;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    animation: toast-in 0.18s ease;
    pointer-events: none;
  }

  .toast svg {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
  }

  @keyframes toast-in {
    from { opacity: 0; translate: -50% 8px; }
    to   { opacity: 1; translate: -50% 0; }
  }
</style>
