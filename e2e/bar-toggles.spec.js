// Scott's chain was full of Perimeter cards and nothing showed why: the eye
// (add the system you are viewing under every known-space exit) was on, and
// looked the same as off. So did the star beside it, and the rocket and the
// anchor had only a faint tint. A toggle that is on is the accent color.
const { test } = require("@playwright/test");
const { login, expect } = require("./helpers");

test.use({ serviceWorkers: "block" });

const TOGGLES = ["show-viewing", "show-favorite", "hot-jump", "higgs-jump", "system-favorite"];

// Nothing here is saved: options.php POSTs are answered here
test.beforeEach(async ({ page }) => {
	await page.route("**/options.php", (route, req) => req.method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : route.continue());
});

for (const scheme of ["dark", "light"]) {
	test("a bar toggle shows when it is on, " + scheme, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await login(page, "Perimeter");
		const primary = await page.evaluate(() => { const e = document.createElement("i"); e.style.color = "var(--primary)"; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; });
		const away = async () => { await page.mouse.move(700, 450); await page.waitForTimeout(250); };	// past the hover and its fade

		for (const id of TOGGLES) {
			const button = page.locator("#" + id);
			const icon = () => button.evaluate(e => getComputedStyle(e, "::before").color);
			const on = () => button.evaluate(e => e.classList.contains("active"));
			if (await on()) { await button.click(); }
			await away();
			expect(await icon(), id + " off").not.toBe(primary);

			await button.click();
			expect(await on(), id + " is on").toBe(true);
			await page.waitForTimeout(250);
			expect(await icon(), id + " on, the pointer still on it").toBe(primary);
			await away();
			expect(await icon(), id + " on").toBe(primary);

			await button.click();
			await away();
			expect(await icon(), id + " off again").not.toBe(primary);
		}
	});
}

test("every bar toggle in the page has an on state", async ({ page }) => {
	await login(page, "Perimeter");
	// Whatever is added later too: the class is what marks a button as one
	const same = await page.evaluate(() => {
		const still = document.createElement("style");
		still.textContent = "*, *::before { transition: none !important; }";
		document.head.appendChild(still);
		const all = [...document.querySelectorAll(".controls .bar-btn.bar-toggle")];
		const bad = all.filter(e => {
			const was = e.classList.contains("active"), color = () => getComputedStyle(e).color;
			e.classList.remove("active"); const off = color();
			e.classList.add("active"); const on = color();
			e.classList.toggle("active", was);
			return on === off;
		}).map(e => e.id);
		return { count: all.length, bad };
	});
	expect(same.count).toBeGreaterThanOrEqual(6);
	expect(same.bad).toEqual([]);
});
