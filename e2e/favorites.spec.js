// James: the favorites list showed only its heading. It was placed against
// the whole grid (right: 17px), which put it at the far right of the page,
// under the Routes panel; it opens under its button now, above the panels.
const { test } = require("@playwright/test");
const { login, expect } = require("./helpers");

test.use({ serviceWorkers: "block" });

test("the favorites list opens under its button, in view, and a click elsewhere closes it", async ({ page }) => {
	// Nothing here is saved: options.php POSTs are answered here
	await page.route("**/options.php", (route, req) => req.method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : route.continue());
	await login(page, "Perimeter");
	await page.evaluate(() => { options.favorites = [30000142, 30002187]; });	// Jita, Amarr

	const toggle = page.locator("#favorite-dropdown-toggle");
	await toggle.click();
	const panel = page.locator("#favorite-panel");
	await expect(panel).toBeVisible();
	await expect(panel).toContainText("Jita");
	await expect(panel).toContainText("Amarr");

	const t = await toggle.boundingBox(), p = await panel.boundingBox();
	expect(Math.abs(p.x - t.x), "lined up with its button").toBeLessThan(6);
	expect(p.y - (t.y + t.height), "just under it").toBeGreaterThanOrEqual(0);
	expect(p.y - (t.y + t.height)).toBeLessThan(12);

	// Nothing covers it: every corner and the middle are the list itself
	const covered = await page.evaluate(() => {
		const el = document.getElementById("favorite-panel"), r = el.getBoundingClientRect();
		return [[r.left + 4, r.top + 4], [r.right - 4, r.top + 4], [r.left + 4, r.bottom - 4], [r.right - 4, r.bottom - 4], [r.left + r.width / 2, r.top + r.height / 2]]
			.filter(([x, y]) => !el.contains(document.elementFromPoint(x, y))).length;
	});
	expect(covered, "no part of the list is under another panel").toBe(0);

	// A click elsewhere closes it; the button opens it again
	await page.mouse.click(5, (await page.viewportSize()).height - 5);
	await expect(panel).toBeHidden();
	await toggle.click();
	await expect(panel).toBeVisible();
	await toggle.click();
	await expect(panel).toBeHidden();
});

test("with no favorites it says how to add one, in American spelling", async ({ page }) => {
	await page.route("**/options.php", (route, req) => req.method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : route.continue());
	await login(page, "Perimeter");
	await page.evaluate(() => { options.favorites = []; });
	await page.locator("#favorite-dropdown-toggle").click();
	await expect(page.locator("#favorite-panel")).toContainText("You have no favorites. Use the star to add a system.");
	await expect(page.locator("#system-favorite .bar-label")).toHaveText("Favorite");
});
