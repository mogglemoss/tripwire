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

	// The list scrolls past two pilots; bring the three stand-ins into view
	await page.evaluate(() => { const box = document.getElementById("tracking"), a = box.querySelector(".tracking-clone[data-characterid='90000001']"); box.scrollTop = a.offsetTop - box.offsetTop; });

	// Charlie up one, above Bravo: stop inside the slot Bravo leaves, not
	// past it into Alpha. Bravo sits mid-list, clear of the edges
	// where the list scrolls itself during a drag.
	const from = await page.locator("#tracking > .tracking-clone[data-characterid='90000003'] .name").boundingBox();
	const to = await page.locator("#tracking > .tracking-clone[data-characterid='90000002']").boundingBox();
	await page.mouse.move(from.x + 10, from.y + 5);
	await page.mouse.down();
	await page.mouse.move(from.x + 10, from.y - 10, { steps: 5 });
	await page.mouse.move(from.x + 10, to.y + to.height * 0.6, { steps: 15 });
	await page.mouse.up();
	await expect.poll(() => listed(page)).toEqual(["90000001", "90000003", "90000002"]);
	const saved = await page.evaluate(() => options.tracking.order.filter(id => String(id).startsWith("9000000")));
	expect(saved).toEqual(["90000001", "90000003", "90000002"]);
	expect(posted.some(p => /"order":\["[^\]]*90000001","90000003","90000002"/.test(p)), "saved with the account").toBe(true);
	expect(await page.evaluate(() => options.tracking.active), "a drag is not a click").not.toBe("90000003");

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
