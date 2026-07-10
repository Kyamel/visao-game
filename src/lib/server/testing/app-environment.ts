/**
 * Stand-in for SvelteKit's `$app/environment` inside the Workers test pool.
 *
 * `dev = false` is deliberate: it forces `createDb()` down the D1 branch instead
 * of the `getPlatformProxy()` branch, so tests hit the binding the pool provides.
 */
export const dev = false;
export const building = false;
export const browser = false;
export const version = 'test';
