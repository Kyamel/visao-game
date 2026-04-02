const loadedFamilies = new Set<string>();
let loadPromise: Promise<void> | null = null;

function canUseFontLoadingApi() {
  return typeof document !== 'undefined' && 'fonts' in document;
}

export async function ensureGameFontsLoaded() {
  if (!canUseFontLoadingApi()) return;
  if (loadPromise) return loadPromise;

  const families = ['Aquire', 'AquireBold'];
  loadPromise = (async () => {
    await Promise.all(
      families.map(async (family) => {
        if (loadedFamilies.has(family)) return;
        await document.fonts.load(`16px "${family}"`);
        loadedFamilies.add(family);
      })
    );
    await document.fonts.ready;
  })().catch((err) => {
    console.warn('[gameFonts] Nao foi possivel carregar fontes do jogo.', err);
  });

  return loadPromise;
}
