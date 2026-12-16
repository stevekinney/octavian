import { sveltekit } from '@sveltejs/kit/vite';
import { defaultClientConditions, defaultServerConditions, defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	resolve: {
		conditions: ['source', ...defaultClientConditions]
	},
	optimizeDeps: {
		include: [
			'vexflow/bravura',
			'@lostgradient/cinder/dropdown',
			'lucide-svelte/icons/activity',
			'lucide-svelte/icons/check',
			'lucide-svelte/icons/flame',
			'lucide-svelte/icons/play',
			'lucide-svelte/icons/rotate-ccw',
			'lucide-svelte/icons/square',
			'lucide-svelte/icons/x'
		]
	},
	build: {
		rolldownOptions: {
			output: {
				codeSplitting: {
					groups: [{ name: 'notation-fonts', test: /vexflow\/build\/esm\/src\/fonts\// }]
				}
			}
		}
	},
	ssr: {
		noExternal: ['lucide-svelte'],
		resolve: {
			conditions: ['source', ...defaultServerConditions]
		}
	}
});
