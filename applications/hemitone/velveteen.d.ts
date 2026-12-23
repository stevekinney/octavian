// The production build writes these modules into each generation, and `velveteen dev` supplies
// them to `worker.ts`; they do not exist in the source tree.
type ApplicationOptions = Parameters<
	typeof import('@lostgradient/velveteen/server').createApplication
>[0];

declare module '*/velveteen-manifest.js' {
	export const manifest: Extract<
		ApplicationOptions['generation'],
		{ manifest: unknown }
	>['manifest'];
}
declare module '*/velveteen-registry.js' {
	export const registry: NonNullable<ApplicationOptions['registry']>;
}
// Bun's bundler turns these imports into a stylesheet and a public URL.
declare module '*.worker.ts' {
	const url: string;
	export default url;
}
declare module '*.css';
declare module '*.svg' {
	const url: string;
	export default url;
}
