// Dedalus77 collapsed some systems, and anything done in Tripwire afterwards
// opened them again. With no chain tab selected there was nowhere to remember
// them. The right-click menu's Collapse could not open a system again there
// either, and in the classic tree it did nothing but throw.
const { test } = require("@playwright/test");
const { login, expect } = require("./helpers");

test.use({ serviceWorkers: "block" });

const ROOT = 30045313, BRANCH = 31000640;	// Ienakkamon, and J101346 under it with a hole of its own

// The cards on show. An unscanned hole's id ("0|693") is new at every draw.
const names = page => page.evaluate(() => [...document.querySelectorAll("#chainMap div.node")].filter(n => n.getBoundingClientRect().width).map(n => n.dataset.nodeid.replace(/\|.*/, "|")).sort());
const stored = page => page.evaluate(() => (options.chain.tabs[options.chain.active] || options.chain).collapsed);
const card = (page, id) => page.locator("#chainMap div.node[data-nodeid='" + id + "']").first();

async function open(page, layout, withTab) {
	const saved = [], errors = [];
	page.on("pageerror", e => errors.push(e.message));
	// Nothing here is saved: options.php POSTs are answered here
	await page.route("**/options.php", (route, req) => {
		if (req.method() !== "POST") { return route.continue(); }
		saved.push(JSON.parse(new URLSearchParams(req.postData()).get("options")));
		return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
	});
	await login(page, "Ienakkamon");
	await page.waitForFunction(() => chain.data.rawMap, null, { timeout: 15000 });
	const tab = await page.evaluate(([layout, withTab, root]) => {
		const tab = options.chain.tabs.findIndex(t => t && t.systemID == root);
		if (tab < 0) { throw new Error("the preview account has no Ienakkamon tab"); }
		options.chain.tabs[tab].collapsed = [];
		options.chain.collapsed = [];
		options.chain.renderer = layout;
		chain.useRenderer(layout);
		chain.setActiveTab(withTab ? tab : null);
		return tab;
	}, [layout, withTab, ROOT]);
	// The root and what hangs under it, not the whole mask or the lone root
	await expect.poll(async () => (await names(page)).join(), { timeout: 15000 }).toMatch(/30000194.*31000640/);
	await expect.poll(() => card(page, ROOT).evaluate(n => n.id)).toBe("node1");
	return { tab, all: await names(page), saved, errors };
}

async function menuCollapse(page, id) {
	await card(page, id).locator(".nodeSystem a").click({ button: "right" });
	await page.locator("#chainMenu [data-command='collapse'], .ui-menu li:visible").filter({ hasText: /^\s*Collapse\s*$/ }).first().click();
}

// A poll's worth of news, and a plain redraw
async function carryOn(page) {
	await page.evaluate(() => chain.redraw());
	await page.evaluate(() => { const d = $.extend(true, {}, chain.data); d.map = $.extend(true, {}, d.rawMap); chain.draw(d); });
	await page.locator("#show-viewing").click();
	await page.locator("#show-viewing").click();
}

for (const layout of ["orgChartTop", "orgChartSide", "radial", "orgChart"]) {
	for (const withTab of [true, false]) {
		test(layout + ", " + (withTab ? "a tab selected" : "no tab") + ": a collapsed system stays collapsed until opened", async ({ page }) => {
			const { tab, all, saved, errors } = await open(page, layout, withTab);

			for (const how of ["double-click", "menu"]) {
				const toggle = () => how === "menu" ? menuCollapse(page, BRANCH) : card(page, BRANCH).dblclick({ position: { x: 5, y: 5 } });
				await toggle();
				await expect.poll(async () => (await names(page)).length, { message: how + " collapses" }).toBe(all.length - 1);
				expect(await stored(page)).toEqual([BRANCH]);
				const last = saved[saved.length - 1].chain;
				expect((withTab ? last.tabs[tab] : last).collapsed, "saved with the account").toEqual([BRANCH]);

				await carryOn(page);
				expect((await names(page)).length, how + ": still collapsed after redraws").toBe(all.length - 1);

				await toggle();
				await expect.poll(() => names(page), { message: how + " opens it again" }).toEqual(all);
				expect(await stored(page)).toEqual([]);
				await carryOn(page);
				expect(await names(page)).toEqual(all);
			}
			expect(errors).toEqual([]);
		});
	}

	test(layout + ": a system inside a collapsed one keeps its own state", async ({ page }) => {
		const { all } = await open(page, layout, true);
		await menuCollapse(page, BRANCH);
		await menuCollapse(page, ROOT);
		await expect.poll(async () => (await names(page)).length).toBe(1);
		await carryOn(page);
		expect((await stored(page)).slice().sort()).toEqual([ROOT, BRANCH].sort());
		await card(page, ROOT).dblclick({ position: { x: 5, y: 5 } });
		await expect.poll(async () => (await names(page)).length).toBe(all.length - 1);
		expect(await stored(page)).toEqual([BRANCH]);
	});
}

test("with no tab, going to a collapsed system opens it; going anywhere else does not", async ({ page }) => {
	await open(page, "orgChartTop", false);
	await menuCollapse(page, BRANCH);
	await page.evaluate(() => tripwire.systemChange(30000194));	// Otsela, the far side of the root
	await expect.poll(() => page.evaluate(() => document.querySelector("#chainMap div.node").dataset.nodeid), { timeout: 15000 }).toBe("30000194");
	expect(await stored(page)).toEqual([BRANCH]);
	await page.evaluate(id => tripwire.systemChange(id), BRANCH);
	await expect.poll(() => page.evaluate(() => document.querySelector("#chainMap div.node").dataset.nodeid), { timeout: 15000 }).toBe(String(BRANCH));
	await expect.poll(async () => (await names(page)).length, { timeout: 15000 }).toBeGreaterThan(1);
	expect(await stored(page)).toEqual([]);
});

test("a tab's collapsed systems are its own", async ({ page }) => {
	const { tab, all } = await open(page, "orgChartTop", true);
	await menuCollapse(page, BRANCH);
	await page.evaluate(() => chain.setActiveTab(null));
	await expect.poll(() => names(page)).toEqual(all);
	await page.evaluate(tab => chain.setActiveTab(tab), tab);
	await expect.poll(async () => (await names(page)).length).toBe(all.length - 1);
});

// Found when ESI was down during a test run: the classic tree threw on the
// missing activity just before it saved, and the collapse was forgotten.
test("a collapse is saved while the activity data has not arrived", async ({ page }) => {
	await page.route(/universe\/system_(jumps|kills)/, route => route.abort());
	const { all, saved, errors } = await open(page, "orgChart", false);
	expect(await page.evaluate(() => chain.data.activity)).toBeFalsy();
	await card(page, BRANCH).dblclick({ position: { x: 5, y: 5 } });
	await expect.poll(async () => (await names(page)).length).toBe(all.length - 1);
	await expect.poll(() => saved[saved.length - 1].chain.collapsed).toEqual([BRANCH]);
	expect(errors).toEqual([]);
});

test("a system with nothing under it does not collapse", async ({ page }) => {
	await open(page, "orgChartTop", false);
	await card(page, 30000194).dblclick({ position: { x: 5, y: 5 } });
	expect(await stored(page)).toEqual([]);
});

test("collapsing keeps the viewed system's highlight and the activity dots", async ({ page }) => {
	await open(page, "orgChartTop", false);
	await menuCollapse(page, BRANCH);
	await expect.poll(() => stored(page)).toEqual([BRANCH]);
	expect(await page.locator("#chainMap .currentNode").count()).toBe(1);
	expect(await page.evaluate(() => { const on = () => document.querySelectorAll("#chainMap .nodeActivity span:not(.invisible)").length, shown = on(); chain.redraw(); return shown - on(); })).toBe(0);
});
