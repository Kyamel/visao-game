const spriteModules = import.meta.glob('./assets/sprites/**/*.svg', {
	query: '?url&no-inline',
	import: 'default',
	eager: true
});

const audioModules = import.meta.glob('./assets/audio/**/*.{mp3,wav}', {
	query: '?url&no-inline',
	import: 'default',
	eager: true
});

// Maps the relative path used in BootScene (e.g. 'sprites/animations/ghost/ghost_0.svg')
// to the Vite-hashed URL (e.g. '/_app/immutable/assets/ghost_0-a1b2c3d4.svg').
export const assetManifest: Record<string, string> = {};

for (const [path, url] of Object.entries({ ...spriteModules, ...audioModules })) {
	// './assets/sprites/animations/ghost/ghost_0.svg' → 'sprites/animations/ghost/ghost_0.svg'
	assetManifest[path.slice('./assets/'.length)] = url as string;
}
