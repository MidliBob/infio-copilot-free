// React 18 requires this flag for act(...) outside react-dom's own test
// renderer; component suites run under @jest-environment jsdom.
globalThis.IS_REACT_ACT_ENVIRONMENT = true
