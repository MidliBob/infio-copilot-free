/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
	testEnvironment: 'node',
	// The suites are CPU-bound (ts-jest transforms + module loading) and there is
	// no reason to pin jest to a single thread anymore: the old --runInBand
	// workaround existed only for the 1 GB sandbox where jest-worker failed with
	// EPERM. 50% of the logical CPUs (4 workers on a 4c/8t dev box, 2 on the CI
	// runner) measured best on this project; see "Tests" in MAINTAINING.md.
	maxWorkers: '50%',
	// React 18 component suites (jsdom) need the act() environment flag.
	setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
	// A few components import through the tsconfig `baseUrl` root
	// ("src/contexts/AppContext"); jest resolves the same paths.
	moduleNameMapper: {
		'^src/(.*)$': '<rootDir>/src/$1',
	},
	transform: {
		'^.+.tsx?$': ['ts-jest', {}],
	},
}
