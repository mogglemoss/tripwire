// Chain tabs: the pencil edits the tab it sits on, and the New Tab and Edit Tab
// dialogs fit. A pilot hovered a tab that wasn't selected, clicked its pencil,
// and got the selected tab's settings (the pencil shows on any tab under the
// pointer, and the dialog always read the selected one). In Firefox the 300px
// dialogs wrapped the System radio above its field and scrolled.
const { test } = require("@playwright/test");
const { login, expect } = require("./helpers");

// The app's service worker would answer options.php itself, past page.route,
// and the test's save would land on the shared test account.
test.use({ serviceWorkers: "block" });

// Answer the saves here: the test account itself is never written
async function stubSaves(page) {
	const posted = [];
	await page.route("**/options.php", (route, req) => {
		if (req.method() !== "POST") { return route.continue(); }
		posted.push(decodeURIComponent(req.postData() || ""));
		return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
	});
	return posted;
}

async function clickPencil(page, i) {
	const tab = page.locator("#chainTabs .tab").nth(i);
	await tab.hover();
	await tab.locator(".editTab").click();
}

test("the pencil on a tab that isn't selected edits that tab", async ({ page }) => {
	const posted = await stubSaves(page);
	await login(page, "Perimeter");
	await page.waitForFunction(() => document.querySelectorAll("#chainTabs .tab").length >= 3);
	const { current, others } = await page.evaluate(() => {
		const tabs = [...document.querySelectorAll("#chainTabs .tab")];
		const current = tabs.findIndex(t => t.classList.contains("current"));
		return { current, others: tabs.map((t, i) => i).filter(i => i !== current) };
	});
	const [j, k] = others;
	const names = await page.evaluate(() => options.chain.tabs.map(t => t.name));

	await clickPencil(page, j);
	await expect(page.locator("#dialog-editTab .name")).toHaveValue(names[j]);

	// Another tab's pencil while the dialog is open shows that tab instead
	await clickPencil(page, k);
	await expect(page.locator("#dialog-editTab .name")).toHaveValue(names[k]);

	await page.fill("#dialog-editTab .name", "Renamed");
	await page.locator(".ui-dialog:has(#dialog-editTab)").getByRole("button", { name: "OK", exact: true }).click();
	await expect(page.locator("#dialog-editTab")).toBeHidden();

	const after = await page.evaluate(() => ({ names: options.chain.tabs.map(t => t.name), current: [...document.querySelectorAll("#chainTabs .tab")].findIndex(t => t.classList.contains("current")) }));
	expect(after.names[k]).toBe("Renamed");
	expect(after.names.filter((n, i) => i !== k)).toEqual(names.filter((n, i) => i !== k));
	expect(after.current, "the selected tab stays selected").toBe(current);
	await expect(page.locator("#chainTabs .tab").nth(k).locator(".name")).toHaveText("Renamed");
	expect(posted.some(p => p.includes("Renamed")), "the rename is saved").toBe(true);
});

// What the dialog draws: nothing scrolls, and the System radio sits beside its
// field. Run in Firefox too, where the fields are wider.
const fit = (id) => {
	const c = document.getElementById(id), r = s => c.querySelector(s).getBoundingClientRect();
	const radio = r("input[type=radio]"), sys = r(".sigSystemsAutocomplete");
	return {
		overflow: [c.scrollWidth - c.clientWidth, c.scrollHeight - c.clientHeight],
		radioBeside: Math.abs((radio.top + radio.bottom) / 2 - (sys.top + sys.bottom) / 2) < 4 && radio.right <= sys.left
	};
};

test("New Tab and Edit Tab fit, the System radio beside its field", async ({ page }) => {
	await stubSaves(page);
	await login(page, "Perimeter");
	await page.locator("#newTab").click();
	await expect(page.locator("#dialog-newTab")).toBeVisible();
	expect(await page.evaluate(fit, "dialog-newTab")).toEqual({ overflow: [0, 0], radioBeside: true });
	await page.locator(".ui-dialog:has(#dialog-newTab)").getByRole("button", { name: "Cancel", exact: true }).click();

	await clickPencil(page, 0);
	await expect(page.locator("#dialog-editTab")).toBeVisible();
	expect(await page.evaluate(fit, "dialog-editTab")).toEqual({ overflow: [0, 0], radioBeside: true });
});
