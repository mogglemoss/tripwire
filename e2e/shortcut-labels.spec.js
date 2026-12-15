// James: the Paste scan badge showed the Mac command key on Windows, while
// every other label said Ctrl, on a Mac too. Each pilot sees their own key.
const { test } = require("@playwright/test");
const { login, expect } = require("./helpers");

test.use({ serviceWorkers: "block" });

const SYSTEMS = [
	{ name: "Windows", platform: "Win32", key: "Ctrl+", other: "⌘" },
	{ name: "Linux", platform: "Linux x86_64", key: "Ctrl+", other: "⌘" },
	{ name: "a Mac", platform: "MacIntel", key: "⌘", other: "Ctrl+" }
];

for (const s of SYSTEMS) {
	test("shortcut labels show the key on " + s.name, async ({ page }) => {
		await page.addInitScript(platform => {
			Object.defineProperty(navigator, "platform", { get: () => platform });
			Object.defineProperty(navigator, "userAgentData", { get: () => undefined });
			// No clipboard to read, so the button falls back to its message
			Object.defineProperty(navigator, "clipboard", { get: () => undefined });
		}, s.platform);
		await login(page, "Perimeter");

		await expect(page.locator("#paste-signatures kbd")).toHaveText(s.key + "V");
		await expect(page.locator("#paste-signatures")).toHaveAttribute("data-tooltip", "Paste probe scanner results. " + s.key + "V anywhere on the page does the same.");
		await expect(page.locator("#undo")).toHaveAttribute("data-tooltip", "Undo (" + s.key + "Z)");
		await expect(page.locator("#redo")).toHaveAttribute("data-tooltip", "Redo (" + s.key + "Y)");

		// The tooltip as it opens, not only the attribute behind it
		await page.locator("#paste-signatures").hover();
		await expect(page.locator(".jBox-wrapper.hint-tooltip:visible")).toContainText(s.key + "V anywhere");

		await page.locator("#paste-signatures").click();
		await expect(page.getByText("Press " + s.key + "V now to paste your scan results.")).toBeVisible();
		await page.evaluate(() => document.activeElement.blur());

		// The shortcut list, and the palette's own column
		await page.keyboard.press("?");
		const keys = await page.locator("#cmd-help th").allTextContents();
		expect(keys).toEqual(["/", s.key + "K", "?", "Esc", s.key + "Z", s.key + "Y", s.key + "A", s.key + "C"]);
		await page.keyboard.press("Escape");
		await page.keyboard.press("/");
		await page.fill("#cmd-input", "undo");
		await expect(page.locator("#cmd-list .cmd-keys")).toHaveText([s.key + "Z"]);

		// Zooming takes the Ctrl key itself, on a Mac too
		await expect(page.locator("label[for='scrollWithoutCtrl']")).toContainText("Ctrl + scroll");
		expect(await page.locator("[data-tooltip*='" + s.other + "']").count(), "no label left with the other key").toBe(0);
	});
}
