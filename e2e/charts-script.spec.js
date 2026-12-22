// Google's chart script timed out once during a test run and nothing in
// Tripwire started: it was a script tag ahead of ours. Only the activity
// graph and the classic tree need it, so it now loads in the background.
const { test } = require("@playwright/test");
const { expect } = require("./helpers");

test.use({ serviceWorkers: "block" });

const GSTATIC = /www\.gstatic\.com\/charts\//;

// Nothing here is saved. `layout` is the pilot's saved map layout, written into
// the page before it starts, as only that exercises starting up in it.
async function open(page, layout) {
	const errors = [];
	page.on("pageerror", e => errors.push(e.message));
	await page.route("**/options.php", (route, req) => req.method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : route.continue());
	await page.route(/\/\?system=/, async route => {
		const response = await route.fetch();
		const html = await response.text(), changed = html.replace(/"renderer":"\w+"/, '"renderer":"' + layout + '"');
		if (!changed.includes('"renderer":"' + layout + '"')) { throw new Error("no saved layout in the page to replace"); }
		await route.fulfill({ response, body: changed });
	});
	await page.goto("/?system=Ienakkamon", { waitUntil: "commit" });
	return errors;
}

const started = page => page.waitForFunction(() => { try { return !!(tripwire.client && tripwire.timer && Object.keys(tripwire.client.signatures || {}).length); } catch (e) { return false; } }, null, { timeout: 8000 });
const cards = page => page.evaluate(() => [...document.querySelectorAll("#chainMap div.node")].filter(n => n.getBoundingClientRect().width).length);
const layoutNow = page => page.evaluate(() => document.getElementById("map-container") ? "ours" : document.querySelector("#chainMap table") ? "classic" : "none");
const note = page => page.locator("#activityGraph").getAttribute("data-empty");

test("blocked: Tripwire starts and works, and the graph says why it is missing", async ({ page }) => {
	await page.route(GSTATIC, route => route.abort());
	const errors = await open(page, "orgChartTop");
	await started(page);
	await expect.poll(() => cards(page)).toBeGreaterThan(1);
	await expect.poll(() => note(page)).toMatch(/unavailable: Google's chart script did not load/);
	await expect(page.locator("#sys-range"), "nothing for Week, 48h and 24h to change").toBeHidden();
	for (const site of ["Anoik", "Dotlan", "zKill"]) { await expect(page.locator("#infoLinks a", { hasText: site })).toBeVisible(); }

	// what else reaches for the graph: another system, the panel resized, a span
	await page.evaluate(() => { tripwire.systemChange(30000142); activity.redraw(); activity.time(168); activity.refresh(); activity.retheme(); });
	await expect.poll(() => page.locator("#infoSystem").innerText()).toBe("Jita");
	await expect(page.locator(".jBox-Notice", { hasText: "Classic tree" })).toHaveCount(0);
	await page.waitForTimeout(700);
	expect(errors).toEqual([]);
});

test("blocked, with the Classic tree chosen: another tree stands in, and the choice is kept", async ({ page }) => {
	await page.route(GSTATIC, route => route.abort());
	const errors = await open(page, "orgChart");
	await started(page);
	await expect.poll(() => cards(page)).toBeGreaterThan(1);
	expect(await layoutNow(page)).toBe("ours");
	await expect(page.locator(".jBox-Notice", { hasText: "Classic tree" })).toHaveCount(1);
	await page.evaluate(() => { chain.redraw(); chain.redraw(); });
	await expect(page.locator(".jBox-Notice", { hasText: "Classic tree" }), "said once").toHaveCount(1);
	expect(await page.evaluate(() => options.chain.renderer)).toBe("orgChart");
	expect(errors).toEqual([]);
});

for (const layout of ["orgChart", "orgChartTop"]) {
	test("never answering, then late, " + layout + ": no waiting on it, and it is used when it comes", async ({ page }) => {
		let release; const held = new Promise(r => { release = r; });
		await page.route(GSTATIC, async route => { await held; await route.continue(); });
		const errors = await open(page, layout);
		await started(page);	// well before the ten seconds it is given
		expect(await note(page)).toBeNull();
		await page.evaluate(() => activity.time(48));
		await expect.poll(() => note(page), { timeout: 15000 }).toMatch(/unavailable/);
		await expect.poll(() => cards(page)).toBeGreaterThan(1);
		expect(await layoutNow(page)).toBe("ours");

		release();
		await expect(page.locator("#activityGraph svg").first()).toBeVisible({ timeout: 15000 });
		expect(await note(page)).toBeNull();
		await expect(page.locator("#sys-range")).toBeVisible();
		expect(await page.evaluate(() => [activity.span, activity.options.hAxis.showTextEvery]), "the span picked while waiting").toEqual([48, 6]);
		await expect.poll(() => layoutNow(page)).toBe(layout === "orgChart" ? "classic" : "ours");
		await expect.poll(() => cards(page)).toBeGreaterThan(1);
		expect(errors).toEqual([]);
	});
}

test("leaving the Classic tree before the script comes: it does not wipe the new map", async ({ page }) => {
	let release; const held = new Promise(r => { release = r; });
	await page.route(GSTATIC, async route => { await held; await route.continue(); });
	const errors = await open(page, "orgChart");
	await started(page);
	await page.evaluate(() => { options.chain.renderer = "orgChartSide"; chain.redraw(); });
	await expect.poll(() => cards(page)).toBeGreaterThan(1);
	release();
	await expect(page.locator("#activityGraph svg").first()).toBeVisible({ timeout: 15000 });
	expect(await layoutNow(page)).toBe("ours");
	expect(await cards(page)).toBeGreaterThan(1);
	await page.evaluate(() => { options.chain.renderer = "orgChart"; chain.redraw(); });
	await expect.poll(() => layoutNow(page)).toBe("classic");
	await expect.poll(() => cards(page)).toBeGreaterThan(1);
	expect(errors).toEqual([]);
});
