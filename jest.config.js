/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
	testEnvironment: 'node',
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
