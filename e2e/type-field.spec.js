// Draygon asked for a hole's statics at the top of the Type list, for pilots
// who work from the keyboard; Scott added K162, the commonest pick of all in
// the corp's own data, which the list left out.
const { test } = require("@playwright/test");
const { login, chooseType, expect } = require("./helpers");

test.use({ serviceWorkers: "block" });

const TYPE = "#dialog-signature input[name=wormholeType]", OTHER = "#dialog-signature input[name=wormholeType2]", LEADS = "#dialog-signature [name=leadsTo]";
const list = page => page.evaluate(() => [...document.querySelectorAll(".ui-autocomplete")].filter(e => e.getBoundingClientRect().height).flatMap(e => [...e.querySelectorAll("li")].map(l => l.innerText.replace(/\s+/g, " ").trim())));
const codes = async page => (await list(page)).map(t => t.split(":")[0]);
const buttons = (page, side) => page.locator("#wormholeTypeQuickSelect" + side + " button").allInnerTexts();

// Nothing here is saved: a signature write is counted and answered here
async function open(page, system) {
	const writes = [];
	await page.route("**/options.php", (route, req) => req.method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : route.continue());
	await page.route("**/refresh.php*", (route, req) => /signatures(\[|%5B)(add|update|remove)/.test(req.postData() || "") ? (writes.push(req.postData()), route.abort()) : route.continue());
	await login(page, system);
	await page.click("#add-signature");
	await chooseType(page, "Wormhole");
	await page.waitForFunction(() => !$("#dialog-signature #site, #dialog-signature #wormhole").is(":animated"));
	return writes;
}

async function leads(page, name) {
	await page.locator(LEADS).fill(name);
	await page.locator(LEADS).dispatchEvent("change");
	await page.keyboard.press("Escape").catch(() => {});
}

test("the Type list: statics first and marked, then K162", async ({ page }) => {
	await open(page, "J101346");
	await page.locator("#dialog-signature [data-autocomplete=sigTypeFrom] .custom-combobox-toggle").click();
	await expect.poll(async () => (await codes(page)).slice(0, 4)).toEqual(["A239", "D382", "K162", "E545"]);
	const rows = await list(page);
	expect(rows.map(r => /static$/.test(r)).slice(0, 4)).toEqual([true, true, false, false]);
	expect(rows.length).toBe(22);
});

test("typing: a static comes first, and K162 before the other Ks", async ({ page }) => {
	await open(page, "J101346");
	await page.locator(TYPE).click();
	await page.keyboard.type("d");
	await expect.poll(async () => (await codes(page))[0]).toBe("D382");
	expect((await codes(page)).length).toBe(4);
	await page.locator(TYPE).fill("");
	await page.keyboard.type("k");
	await expect.poll(async () => (await codes(page))[0]).toBe("K162");
});

// Down opens the list and highlights; `pick` is the key that takes D382
async function pickByKeyboard(page, pick) {
	await page.fill("#dialog-signature [name=signatureID_Alpha]", "ZZQ");
	await page.fill("#dialog-signature [name=signatureID_Numeric]", "771");
	await page.locator(TYPE).focus();
	await page.keyboard.press("ArrowDown");
	await expect.poll(async () => (await codes(page))[0]).toBe("A239");
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press(pick);
	await expect(page.locator(TYPE)).toHaveValue("D382");
	await expect(page.locator(OTHER)).toHaveValue("K162");
	expect(await list(page)).toEqual([]);
}

test("by keyboard: Enter picks and saves in one press, with where it leads", async ({ page }) => {
	const writes = await open(page, "J101346");
	await pickByKeyboard(page, "Enter");
	await expect.poll(() => writes.length).toBe(1);
	const sent = new URLSearchParams(writes[0]);
	const value = end => [...sent.entries()].filter(([k]) => k.startsWith("signatures[add]") && k.endsWith(end)).map(([, v]) => v);
	expect(value("[wormhole][type]")).toEqual(["D382"]);
	const class2 = await page.evaluate(() => String(appData.genericSystemTypes.indexOf("Class-2")));
	expect(value("[systemID]"), "this system, and Class-2 from the type alone").toEqual(["31000640", class2]);
});

test("by keyboard: Tab picks and stays in the editor", async ({ page }) => {
	const writes = await open(page, "J101346");
	await pickByKeyboard(page, "Tab");
	await page.waitForTimeout(500);
	expect(writes).toEqual([]);
	await expect(page.locator("#dialog-signature")).toBeVisible();
});

test("buttons: the statics and K162, narrowed by where it leads", async ({ page }) => {
	await open(page, "J101346");
	expect(await buttons(page, "From")).toEqual(["A239", "D382", "K162"]);
	expect(await buttons(page, "To")).toEqual([]);

	await page.locator("#wormholeTypeQuickSelectFrom button", { hasText: "D382" }).click();
	await expect(page.locator(TYPE)).toHaveValue("D382");
	await expect(page.locator(OTHER)).toHaveValue("K162");

	// The gap between two buttons is not a button; it used to blank the field
	await page.evaluate(() => document.getElementById("wormholeTypeQuickSelectFrom").dispatchEvent(new MouseEvent("click", { bubbles: true })));
	await expect(page.locator(TYPE)).toHaveValue("D382");

	await leads(page, "Low-Sec");
	expect(await buttons(page, "From")).toEqual(["A239", "J492", "K162"]);
});

test("K162 here: the other side offers its own system's statics", async ({ page }) => {
	await open(page, "Perimeter");
	expect(await buttons(page, "From"), "no statics in known space").toEqual(["K162"]);
	await page.locator("#wormholeTypeQuickSelectFrom button").click();
	await expect(page.locator(TYPE)).toHaveValue("K162");

	const hole = await page.evaluate(() => { const id = Object.keys(tripwire.systems).find(id => { const s = systemAnalysis.analyse(id).statics || []; return s.length === 2 && s.includes("B274"); }); return { name: tripwire.systems[id].name, statics: systemAnalysis.analyse(id).statics }; });
	await leads(page, hole.name);
	expect(await buttons(page, "To"), "of its two, the one that leads to high-sec").toContain("B274");
	expect(await buttons(page, "To")).not.toContain(hole.statics.find(s => s !== "B274"));
	expect(await buttons(page, "To")).not.toContain("K162");
	await page.locator(OTHER).fill("");
	await page.locator(OTHER).press("ArrowDown");
	await expect.poll(async () => (await list(page))[0]).toMatch(/^B274: .*static$/);
	await page.keyboard.press("Escape");
	await page.locator("#wormholeTypeQuickSelectTo button", { hasText: "B274" }).click();
	await expect(page.locator(OTHER)).toHaveValue("B274");
	await expect(page.locator(TYPE)).toHaveValue("K162");
});

test("the buttons are the system's own each time the editor opens", async ({ page }) => {
	await open(page, "J101346");
	await page.locator(".ui-dialog-buttonpane:visible button", { hasText: "Cancel" }).click();
	await page.evaluate(() => tripwire.systemChange(30000144));
	await page.waitForTimeout(1500);
	await page.click("#add-signature");
	await chooseType(page, "Wormhole");
	expect(await buttons(page, "From")).toEqual(["K162"]);
});

test("the buttons sit on the Type field's own line", async ({ page }) => {
	await open(page, "J101346");
	const field = await page.locator(TYPE).boundingBox();
	for (const box of await page.locator("#wormholeTypeQuickSelectFrom button").evaluateAll(all => all.map(b => { const r = b.getBoundingClientRect(); return { x: r.x, middle: r.y + r.height / 2 }; }))) {
		expect(box.x).toBeGreaterThan(field.x + field.width);
		expect(box.middle).toBeGreaterThan(field.y);
		expect(box.middle).toBeLessThan(field.y + field.height);
	}
});

test("six statics and K162 stay inside the editor", async ({ page }) => {
	await open(page, "Azdaja Redoubt");
	expect((await buttons(page, "From")).length).toBe(7);
	const over = await page.evaluate(() => { const d = document.querySelector("#dialog-signature").getBoundingClientRect(); return [...document.querySelectorAll("#wormholeTypeQuickSelectFrom button")].filter(b => { const r = b.getBoundingClientRect(); return r.right > d.right || !r.width; }).length; });
	expect(over).toBe(0);
});
