// Three from corp, 2026-12-14:
// - the Tracking list ran oldest character first (by character ID) and could
//   not be changed: drag a pilot to reorder it, saved with the account;
// - a panel divider under the Tracking popup drew over it and took the mouse;
// - a card's system name showed nothing on hover, while the signature label
//   under it underlined, so pilots opened the signature dialog by mistake.
const { test } = require("@playwright/test");
const { login, expect } = require("./helpers");

// The app's service worker would answer options.php itself, past page.route,
// and the test's save would land on the shared test account.
test.use({ serviceWorkers: "block" });

async function stubSaves(page) {
	const posted = [];
	await page.route("**/options.php", (route, req) => {
		if (req.method() !== "POST") { return route.continue(); }
		posted.push(decodeURIComponent(req.postData() || ""));
		return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
	});
	return posted;
}

// Three stand-in pilots in the list; nothing here reaches the server
const FAKES = [{ characterID: "90000001", characterName: "Test Alpha" }, { characterID: "90000002", characterName: "Test Bravo" }, { characterID: "90000003", characterName: "Test Charlie" }];
const listed = page => page.evaluate(() => [...document.querySelectorAll("#tracking > .tracking-clone")].map(e => e.dataset.characterid).filter(id => id.startsWith("9000000")));

const card = (page, id) => page.locator("#tracking > .tracking-clone[data-characterid='" + id + "']").boundingBox();
// The stand-ins and the drop gap, in list order, the dragged card left out
const listedWithGap = page => page.evaluate(() => [...document.querySelectorAll("#tracking > .tracking-clone:not(.tracking-dragging), #tracking > .tracking-gap")].map(e => e.dataset.characterid || "GAP").filter(id => id === "GAP" || id.startsWith("9000000")));

// The list scrolls past the account's own pilots; bring the stand-ins into view
async function showStandIns(page) {
	await page.evaluate(() => { const box = document.getElementById("tracking"), a = box.querySelector(".tracking-clone[data-characterid='90000001']"); box.scrollTop = a.offsetTop - box.offsetTop; });
}

async function openTracking(page) {
	await page.click("#user");
	await expect(page.locator("#tracking")).toBeVisible();
}

test("drag a pilot to reorder the Tracking list; the order is saved, and a click still tracks", async ({ page }) => {
	const posted = await stubSaves(page);
	await login(page, "Perimeter");
	await page.evaluate((fakes) => { options.tracking.order = []; fakes.forEach(c => tracking.add(c)); }, FAKES);
	await openTracking(page);
	expect(await listed(page)).toEqual(["90000001", "90000002", "90000003"]);

	await showStandIns(page);

	// Charlie up one, above Bravo: the card moves once Charlie's middle passes
	// Bravo's, wherever on Charlie it was taken hold of
	const c = await card(page, "90000003"), bv = await card(page, "90000002");
	const x = c.x + 20, y = c.y + 6;	// near Charlie's top edge
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y - 20, { steps: 4 });
	expect(await listedWithGap(page), "20px up is not past Bravo's middle").toEqual(["90000001", "90000002", "GAP"]);
	await page.mouse.move(x, y - (c.y - bv.y) - 25, { steps: 10 });
	expect(await listedWithGap(page)).toEqual(["90000001", "GAP", "90000002"]);
	await page.mouse.up();
	await expect.poll(() => listed(page)).toEqual(["90000001", "90000003", "90000002"]);
	const saved = await page.evaluate(() => options.tracking.order.filter(id => String(id).startsWith("9000000")));
	expect(saved).toEqual(["90000001", "90000003", "90000002"]);
	expect(posted.some(p => /"order":\["[^\]]*90000001","90000003","90000002"/.test(p)), "saved with the account").toBe(true);
	expect(await page.evaluate(() => options.tracking.active), "a drag is not a click").not.toBe("90000003");

	// The grip shows, and a click on it doesn't track that pilot
	const grip = page.locator("#tracking > .tracking-clone[data-characterid='90000001'] .tracking-grip");
	await expect(grip).toBeVisible();
	const was = await page.evaluate(() => String(options.tracking.active));
	await grip.click();
	expect(await page.evaluate(() => String(options.tracking.active))).toBe(was);

	// A plain click makes that pilot the tracked one
	await page.locator("#tracking > .tracking-clone[data-characterid='90000002'] .name").click();
	expect(await page.evaluate(() => String(options.tracking.active))).toBe("90000002");
});

test("the saved order is used when the pilots arrive; new pilots go last", async ({ page }) => {
	await stubSaves(page);
	await login(page, "Perimeter");
	await page.evaluate((fakes) => { options.tracking.order = ["90000002", "90000003"]; fakes.forEach(c => tracking.add(c)); }, FAKES);
	expect(await listed(page)).toEqual(["90000002", "90000003", "90000001"]);
});

test("a pilot can be dragged to the very top and the very bottom", async ({ page }) => {
	// Kevin: the top card wouldn't budge. Held at the top of the list the
	// dragged card sat level with the first, middle to middle, never past it.
	await stubSaves(page);
	await login(page, "Perimeter");
	await page.evaluate((fakes) => { options.tracking.order = []; fakes.forEach(c => tracking.add(c)); }, FAKES);
	await openTracking(page);
	const all = () => page.evaluate(() => [...document.querySelectorAll("#tracking > .tracking-clone")].map(e => e.dataset.characterid));
	const start = await all();
	const box = await page.locator("#tracking").boundingBox();
	const dragTo = async (id, toward) => {
		const c = await card(page, id), x = c.x + 40, y = c.y + 15;
		await page.mouse.move(x, y);
		await page.mouse.down();
		// Past the list's end, inside the window: Playwright's Firefox drops a
		// release outside it
		const vh = page.viewportSize().height;
		await page.mouse.move(x, toward === "top" ? Math.max(2, box.y - 40) : Math.min(vh - 2, box.y + box.height + 40), { steps: 15 });
		await page.waitForTimeout(800);	// the list scrolls to that end while the card is held there
		await page.mouse.up();
	};
	await page.evaluate(() => { document.getElementById("tracking").scrollTop = 0; });
	await dragTo(start[1], "top");
	expect((await all())[0]).toBe(start[1]);
	await dragTo(start[1], "bottom");
	expect((await all()).slice(-1)[0]).toBe(start[1]);
	await dragTo(start[1], "top");
	expect((await all())[0], "back to the top from the bottom, the list scrolling all the way").toBe(start[1]);
});

test("a wheel scroll mid-drag keeps the card under the pointer, and it lands there", async ({ page }) => {
	await stubSaves(page);
	await login(page, "Perimeter");
	await page.evaluate((fakes) => { options.tracking.order = []; fakes.forEach(c => tracking.add(c)); }, FAKES);
	await openTracking(page);
	await showStandIns(page);
	const a = await card(page, "90000001");
	const x = a.x + 20, y = a.y + a.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y + 12, { steps: 3 });
	const held = () => page.evaluate(() => { const r = document.querySelector("#tracking .tracking-dragging").getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
	const before = await held();
	const scrolled = await page.evaluate(() => document.getElementById("tracking").scrollTop);
	await page.mouse.wheel(0, -60);
	await expect.poll(() => page.evaluate(() => document.getElementById("tracking").scrollTop)).toBeLessThan(scrolled);
	const after = await held();
	expect(Math.abs(after.top - before.top), "the card stays where the pointer holds it").toBeLessThan(2);
	// Drop it where it is: it lands in the gap under the pointer
	await page.mouse.move(x, y + 13);
	const gapAt = await listedWithGap(page);
	await page.mouse.up();
	expect(await listed(page)).toEqual(gapAt.map(id => id === "GAP" ? "90000001" : id).filter(id => id.startsWith("9000000")));
});

test("held near the bottom of the list, it scrolls", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await stubSaves(page);
	await login(page, "Perimeter");
	await page.evaluate((fakes) => { options.tracking.order = []; fakes.forEach(c => tracking.add(c)); }, FAKES);
	await openTracking(page);
	await page.evaluate(() => { document.getElementById("tracking").scrollTop = 0; });
	expect(await page.evaluate(() => { const t = document.getElementById("tracking"); return t.scrollHeight - t.clientHeight; }), "the list has somewhere to scroll").toBeGreaterThan(60);
	const box = await page.locator("#tracking").boundingBox();
	const first = await page.locator("#tracking > .tracking-clone").first().boundingBox();
	await page.mouse.move(first.x + 20, first.y + 20);
	await page.mouse.down();
	await page.mouse.move(first.x + 20, box.y + box.height - 8, { steps: 10 });
	await expect.poll(() => page.evaluate(() => document.getElementById("tracking").scrollTop)).toBeGreaterThan(40);
	await page.keyboard.press("Escape");
	await page.mouse.up();
	expect(await page.locator("#tracking .tracking-dragging, #tracking .tracking-gap").count(), "Escape puts it back").toBe(0);
});

test.describe("on a touch screen", () => {
	test.use({ hasTouch: true });

	async function touch(page, type, x, y) {
		const cdp = page.__cdp || (page.__cdp = await page.context().newCDPSession(page));
		await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
	}

	test("press and hold picks a pilot up; a tap still tracks; a quick swipe doesn't drag", async ({ page, browserName }) => {
		test.skip(browserName !== "chromium", "touch is sent through Chromium's DevTools protocol");
		await stubSaves(page);
		await login(page, "Perimeter");
		await page.evaluate((fakes) => { options.tracking.order = []; fakes.forEach(c => tracking.add(c)); }, FAKES);
		await openTracking(page);
		await showStandIns(page);
		const c = await card(page, "90000003"), bv = await card(page, "90000002");
		// Near Charlie's top: its middle is close to the list's bottom edge,
		// where a held card scrolls the list
		const x = c.x + 20, y = c.y + 15;

		// A swipe that moves before the hold: no drag
		await touch(page, "touchStart", x, y);
		for (let i = 1; i <= 5; i++) { await touch(page, "touchMove", x, y - i * 8); }
		await page.waitForTimeout(450);
		expect(await page.locator("#tracking .tracking-dragging").count()).toBe(0);
		await touch(page, "touchEnd");
		expect(await listed(page)).toEqual(["90000001", "90000002", "90000003"]);

		// Press and hold, then drag Charlie above Bravo
		await showStandIns(page);
		await touch(page, "touchStart", x, y);
		await page.waitForTimeout(450);
		expect(await page.locator("#tracking .tracking-dragging").count(), "picked up after the hold").toBe(1);
		const dy = c.y - bv.y + 25;
		for (let i = 1; i <= 10; i++) { await touch(page, "touchMove", x, y - dy * i / 10); }
		await touch(page, "touchEnd");
		await expect.poll(() => listed(page)).toEqual(["90000001", "90000003", "90000002"]);

		// On the grip a finger drags at once, no hold: Charlie back below Bravo
		await page.waitForTimeout(100);
		const g = await page.locator("#tracking > .tracking-clone[data-characterid='90000003'] .tracking-grip").boundingBox();
		const b2 = await card(page, "90000002");
		const gx = g.x + g.width / 2;
		const cy = (await card(page, "90000003")).y + 30;
		await touch(page, "touchStart", gx, cy);
		expect(await page.locator("#tracking .tracking-dragging").count(), "picked up at once").toBe(1);
		for (let i = 1; i <= 10; i++) { await touch(page, "touchMove", gx, cy + (b2.height + 30) * i / 10); }
		await touch(page, "touchEnd");
		await expect.poll(() => listed(page)).toEqual(["90000001", "90000002", "90000003"]);

		// A tap tracks that pilot
		await page.waitForTimeout(100);
		const bv2 = await card(page, "90000002");
		await page.touchscreen.tap(bv2.x + 20, bv2.y + 20);
		await expect.poll(() => page.evaluate(() => String(options.tracking.active))).toBe("90000002");
	});
});

test("a panel divider under the Tracking popup doesn't take the mouse", async ({ page }) => {
	await stubSaves(page);
	await page.setViewportSize({ width: 1600, height: 1000 });
	await login(page, "Perimeter");
	await openTracking(page);
	// Put a column divider under the middle of the popup, as a layout with
	// panels higher up does, and ask what is under the pointer there
	const hit = await page.evaluate(() => {
		const c = document.getElementById("track").getBoundingClientRect(), h = [...document.querySelectorAll(".panel-handle-column")].pop(), g = h.offsetParent.getBoundingClientRect();
		h.style.left = Math.round(c.left + c.width / 2 - g.left) + "px"; h.style.top = Math.round(c.top - g.top) + "px"; h.style.height = Math.round(c.height) + "px";
		const r = h.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + 20);
		return { handle: at === h, inPopup: !!at.closest("#panel") };
	});
	expect(hit).toEqual({ handle: false, inPopup: true });
});

test("a card's system name underlines on hover, as its signature label does", async ({ page }) => {
	await stubSaves(page);
	await login(page, "Perimeter");
	const name = page.locator("#chainMap div.node .nodeSystem a").first();
	await expect(name).toBeVisible();
	const line = () => name.evaluate(a => getComputedStyle(a).textDecorationLine);
	expect(await line()).toBe("none");
	await name.hover();
	expect(await line()).toBe("underline");
});
