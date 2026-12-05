// @ts-check

import { App, Plugin, PluginSettingTab, Setting } from 'obsidian';

import { t } from './lang/helpers';
import { setDebugEnabled } from './utils/logger';
import { InfioSettings, parseInfioSettings } from './types/settings-mobile';

export class MobileSettingTab extends PluginSettingTab {
	plugin: Plugin

	constructor(app: App, plugin: Plugin) {
		super(app, plugin)
		this.plugin = plugin
	}

	display(): void {
		const { containerEl } = this
		containerEl.empty()

		new Setting(containerEl).setName(t('settings.Mobile.heading')).setHeading()

		// Mobile support lands with the phase-1 release; until then the
		// manifest declares isDesktopOnly and this tab is not reachable.
		const descEl = containerEl.createDiv()
		descEl.appendText(t('settings.Mobile.comingSoon'))
	}
}

export async function loadMobile(base: Plugin) {
	const loadSettings = async (): Promise<void> => {
		const settings = parseInfioSettings(await base.loadData())
		Reflect.set(base, 'settings', settings)
		setDebugEnabled(settings.debugMode)
		await base.saveData(settings)
	}

	const setSettings = async (newSettings: InfioSettings): Promise<void> => {
		Reflect.set(base, 'settings', newSettings)
		await base.saveData(newSettings)
	}

	Reflect.set(base, 'loadSettings', loadSettings)
	Reflect.set(base, 'setSettings', setSettings)

	await loadSettings()

	// Only settings tab
	base.addSettingTab(new MobileSettingTab(base.app, base))
}

export function unloadMobile(_base: Plugin) {
 	// nothing to cleanup in lite mobile
}


