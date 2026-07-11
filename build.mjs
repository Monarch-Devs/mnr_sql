import { build } from 'esbuild'

await build({
	entryPoints: ['src/index.ts'],
	outfile: 'server/server.js',
	bundle: true,
	platform: 'node',
	target: 'node22',
	format: 'cjs',
	minify: true,
	keepNames: true,
	sourcemap: false,
	legalComments: 'none'
})

console.log('mnr_sql -> server/server.js built')