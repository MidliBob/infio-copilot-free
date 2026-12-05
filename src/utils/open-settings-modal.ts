import type { App } from 'obsidian'

import { OpenSettingsModal } from '../open-settings-modal'

/**
 * Calls one method of Obsidian's internal `app.setting` object. The API is not
 * declared in the public typings, so the object is read through Reflect and
 * every method is verified before it is applied.
 */
function callSettingsMethod(target: object, key: string, args: unknown[]): void {
	const method: unknown = Reflect.get(target, key)
	if (typeof method !== 'function') {
		throw new Error(`Obsidian setting API is missing ${key}()`)
	}
	Reflect.apply(method, target, args)
}

export function openSettingsTab(app: unknown): void {
	if (app === null || typeof app !== 'object') {
		throw new Error('Obsidian setting API is unavailable')
	}
	const setting: unknown = Reflect.get(app, 'setting')
	if (setting === null || typeof setting !== 'object') {
		throw new Error('Obsidian setting API is unavailable')
	}
	callSettingsMethod(setting, 'open', [])
	callSettingsMethod(setting, 'openTabById', ['infio-copilot-free'])
}

export function openSettingsModalWithError(app: App, errorMessage: string) {
	new OpenSettingsModal(app, errorMessage, () => {
		openSettingsTab(app)
	}).open()
}
