// Draygon: the type list ran off the bottom of the signature editor, which
// clips it, and Relic could not be picked. Scott: the fields did not line up.
const { test } = require("@playwright/test");
const { login, chooseType, expect } = require("./helpers");

test.use({ serviceWorkers: "block" });

const TYPES = ["Unknown", "Combat", "Wormhole", "Ore", "Data", "Gas", "Relic"];
const BUTTON = "#dialog-signature #signatureType .ui-selectmenu-button", ITEM = ".ui-selectmenu-menu .ui-menu-item";
const isOpen = page => page.evaluate(() => $("#dialog-signature").dialog("isOpen"));

// Nothing here is saved
async function open(page, type) {
	await page.route("**/options.php", (route, req) => req.method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : route.continue());
	await login(page, "J101346");
	await page.evaluate(t => { options.signatures.editType = t; }, type);
	await page.click("#add-signature");
	await expect(page.locator(BUTTON)).toBeVisible();
	await page.waitForFunction(() => !$("#dialog-signature #site, #dialog-signature #wormhole").is(":animated"));
}

// What a click would land on, for each type in the open list
const clickable = page => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(i => {
	const r = i.getBoundingClientRect(), y = r.top + r.height / 2;
	return r.height && [r.top + 2, y, r.bottom - 2].every(at => { const hit = document.elementFromPoint(r.left + r.width / 2, at); return hit && i.contains(hit); });
}).map(i => i.textContent.trim()), ITEM);

for (const [name, height, scale] of [["a normal window", 900, 1], ["a short one", 560, 1], ["90% scale", 900, 0.9], ["125% scale", 1000, 1.25]]) {
	test("the type list shows every type: " + name, async ({ page }) => {
		await page.setViewportSize({ width: 1400, height });
		await open(page, "unknown");
		await page.evaluate(s => applyUiScale(s), scale);
		await page.click(BUTTON);
		await expect.poll(() => clickable(page)).toEqual(TYPES);
		const [button, first] = [await page.locator(BUTTON).boundingBox(), await page.locator(ITEM).first().boundingBox()];
		expect(Math.abs(button.x - first.x), "in line with its button").toBeLessThan(4);
		expect(Math.abs(button.y + button.height - first.y), "right under it").toBeLessThan(8);
		await page.locator(ITEM, { hasText: "Relic" }).click();
		expect(await page.evaluate(() => $("#dialog-signature [name=signatureType]").val())).toBe("relic");
		expect(await isOpen(page)).toBe(true);
	});
}

test("no room below: the type list opens above its button", async ({ page }) => {
	await open(page, "unknown");
	await page.evaluate(() => { const d = $("#dialog-signature").closest(".ui-dialog"); d.css("top", window.innerHeight - 160); });
	await page.click(BUTTON);
	await expect.poll(() => clickable(page)).toEqual(TYPES);
	const [button, last] = [await page.locator(BUTTON).boundingBox(), await page.locator(ITEM).last().boundingBox()];
	expect(last.y + last.height).toBeLessThanOrEqual(button.y + 1);
});

for (const scale of [0.9, 1.25]) {
	test("Settings: a bookmark word's menu sits at its button at " + scale * 100 + "%", async ({ page }) => {
		await open(page, "unknown");
		await page.evaluate(s => { $("#dialog-signature").dialog("close"); applyUiScale(s); $("#settings").click(); }, scale);
		await page.evaluate(() => { const own = $("#bm-own"); own.parents().filter(":hidden").show(); if (!own.prop("checked")) { own.click(); } });
		const button = page.locator(".bm-meaning-button:visible").first();
		await button.scrollIntoViewIfNeeded();
		await button.click();
		const menu = page.locator(".bm-menu.ui-selectmenu-open");
		await expect(menu).toBeVisible();
		const [b, m] = [await button.boundingBox(), await menu.boundingBox()];
		expect(Math.abs(b.x + b.width - m.x - m.width), "their right sides").toBeLessThan(3);
		expect(Math.min(Math.abs(b.y + b.height - m.y), Math.abs(m.y + m.height - b.y)), "touching it, above or below").toBeLessThan(3);
	});
}

test("Escape closes the type list, and the next one the editor", async ({ page }) => {
	await open(page, "unknown");
	await page.fill("#dialog-signature [name=signatureID_Alpha]", "ZZQ");
	await page.click(BUTTON);
	await expect(page.locator(ITEM).first()).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.locator(ITEM).first()).toBeHidden();
	expect(await isOpen(page)).toBe(true);
	await expect(page.locator("#dialog-signature [name=signatureID_Alpha]")).toHaveValue("ZZQ");
	await page.keyboard.press("Escape");
	await expect.poll(() => isOpen(page)).toBe(false);
});

test("the fields start on one line, and the names end on one", async ({ page }) => {
	const edges = () => page.evaluate(() => {
		const rows = [...document.querySelectorAll("#dialog-signature .row")].filter(r => r.getBoundingClientRect().height);
		const box = e => { const r = e.getBoundingClientRect(); return [Math.round(r.left * 2) / 2, Math.round(r.right * 2) / 2]; };
		const controls = rows.map(r => [...r.querySelectorAll("input[type=text], .bdp-input, .mini-selector + label")].find(e => e.getBoundingClientRect().width > 1 && getComputedStyle(e).opacity !== "0"));
		const chips = document.querySelector("#leadsToQuickBar button");
		return { starts: [...controls, chips].filter(e => e && e.getBoundingClientRect().width).map(e => box(e)[0]),
			ends: [...document.querySelectorAll("#dialog-signature [name=signatureName], #dialog-signature [name=wormholeName], #dialog-signature [name=wormholeName2], #signatureType .ui-selectmenu-button")].filter(e => e.getBoundingClientRect().width).map(e => box(e)[1]) };
	});
	await open(page, "relic");
	let at = await edges();
	expect(at.starts.length).toBe(3);
	expect(new Set(at.starts).size, "starts " + at.starts).toBe(1);
	expect(new Set(at.ends).size, "ends " + at.ends).toBe(1);

	await chooseType(page, "Wormhole");
	await page.waitForFunction(() => !$("#dialog-signature #site, #dialog-signature #wormhole").is(":animated"));
	at = await edges();
	expect(at.starts.length).toBe(11);
	expect(new Set(at.starts).size, "starts " + at.starts).toBe(1);
	expect(at.ends.length).toBe(3);
	expect(new Set(at.ends).size, "ends " + at.ends).toBe(1);
});
