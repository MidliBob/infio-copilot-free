/**
 * Formats the slider tooltip label: the numeric value followed by its unit
 * suffix ("120", "120 tok/s"). The suffix is optional - without it the label is
 * just the number.
 */
export function formatSliderValue(value: number, suffix?: string): string {
	return `${String(value)}${suffix ?? ""}`;
}
