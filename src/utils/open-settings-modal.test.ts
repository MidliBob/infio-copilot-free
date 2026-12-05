jest.mock('../open-settings-modal', () => ({
	OpenSettingsModal: jest.fn(),
}))

import { openSettingsTab } from './open-settings-modal'

describe('openSettingsTab', () => {
	it('opens the settings tab through the internal app.setting API', () => {
		const calls: string[] = []
		const setting = {
			open: (): void => { calls.push('open') },
			openTabById: (id: string): void => { calls.push(`tab:${id}`) },
		}

		openSettingsTab({ setting })

		expect(calls).toEqual(['open', 'tab:infio-copilot-free'])
	})

	it('throws when the internal setting API is absent', () => {
		expect(() => { openSettingsTab({}) }).toThrow('Obsidian setting API is unavailable')
		expect(() => { openSettingsTab(null) }).toThrow('Obsidian setting API is unavailable')
	})

	it('throws when a required setting method is missing', () => {
		expect(() => { openSettingsTab({ setting: {} }) }).toThrow('missing open()')
		expect(() => {
			openSettingsTab({ setting: { open: (): void => undefined } })
		}).toThrow('missing openTabById()')
	})
})
