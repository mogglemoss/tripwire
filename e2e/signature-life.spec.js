// How long a signature lives when nobody has said: a wormhole of unknown type
// takes the default wormhole lifetime (24 hours), everything else the default
// signature lifetime (72 hours). Corp found pasted holes sitting on the map for
// three days, long after they had collapsed.
const { test } = require("@playwright/test");
const { login, expect, chooseType, setClipboard, removeSigsByPrefix } = require("./helpers");

// The app's service worker would answer options.php itself, past page.route,
// and a settings save would land on the shared test account.
test.use({ serviceWorkers: "block" });

const PREFIX = "ZZQ-5";
const HOUR = 60 * 60;

async function stubSaves(page) {
	const posted = [];
	await page.route("**/options.php", (route, req) => {
		if (req.method() !== "POST") { return route.continue(); }
		posted.push(decodeURIComponent(req.postData() || ""));
		return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
	});
	return posted;
}

// Life fields of the client's signatures with this id, and of a wormhole's far side
async function lifeOf(page, id) {
	return page.evaluate((id) => {
		const sigs = Object.values(tripwire.client.signatures || {});
		const sig = sigs.find(s => (s.signatureID || "").toLowerCase() === id);
		if (!sig) { return null; }
		const hole = Object.values(tripwire.client.wormholes || {}).find(w => w.initialID == sig.id || w.secondaryID == sig.id);
		const far = hole ? tripwire.client.signatures[hole.initialID == sig.id ? hole.secondaryID : hole.initialID] : null;
		const span = s => (moment.utc(s.lifeLeft).valueOf() - moment.utc(s.lifeTime).valueOf()) / 1000;
		return { type: sig.type, lifeLength: +sig.lifeLength, span: span(sig), far: far ? { lifeLength: +far.lifeLength, span: span(far) } : null };
	}, id);
}

async function paste(page, context, lines, ids) {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await setClipboard(page, lines.join("\n"));
	await page.click("#paste-signatures");
	await page.waitForFunction((ids) => ids.every(id => Object.values(tripwire.client.signatures || {}).some(s => (s.signatureID || "").toLowerCase() === id)), ids, { timeout: 15000 });
}

test.describe("default lifetimes", () => {
	test.beforeEach(async ({ page }) => { await stubSaves(page); await login(page, "Perimeter"); await removeSigsByPrefix(page, PREFIX); });
	test.afterEach(async ({ page }) => { await removeSigsByPrefix(page, PREFIX).catch(() => {}); });

	test("a pasted wormhole lives 24 hours, both sides; a pasted site 72", async ({ page, context }) => {
		await paste(page, context, [
			"ZZQ-501\tCosmic Signature\tWormhole\tUnstable Wormhole\t100.0%\t2.00 AU",
			"ZZQ-502\tCosmic Signature\tRelic Site\tE2E relic\t100.0%\t3.00 AU"
		], ["zzq501", "zzq502"]);
		const hole = await lifeOf(page, "zzq501"), site = await lifeOf(page, "zzq502");
		expect(hole).toMatchObject({ type: "wormhole", lifeLength: 24 * HOUR, span: 24 * HOUR });
		expect(hole.far).toEqual({ lifeLength: 24 * HOUR, span: 24 * HOUR });
		expect(site).toMatchObject({ lifeLength: 72 * HOUR, span: 72 * HOUR });
	});

	test("a signature that a later scan shows is a wormhole gets the wormhole lifetime from now", async ({ page, context }) => {
		await paste(page, context, ["ZZQ-503\tCosmic Signature\t\t\t10.0%\t4.00 AU"], ["zzq503"]);
		expect(await lifeOf(page, "zzq503")).toMatchObject({ lifeLength: 72 * HOUR });
		await setClipboard(page, "ZZQ-503\tCosmic Signature\tWormhole\tUnstable Wormhole\t100.0%\t4.00 AU");
		await page.click("#paste-signatures");
		await page.waitForFunction(() => Object.values(tripwire.client.signatures || {}).some(s => (s.signatureID || "").toLowerCase() === "zzq503" && s.type === "wormhole"), null, { timeout: 15000 });
		const life = await lifeOf(page, "zzq503");
		expect(life.lifeLength, "24 hours plus the minute or so it was unknown").toBeGreaterThanOrEqual(24 * HOUR);
		expect(life.lifeLength).toBeLessThan(24 * HOUR + 5 * 60);
		expect(life.far.span).toBe(life.span);
	});

	test("the pilot's own wormhole lifetime is used", async ({ page, context }) => {
		await page.evaluate(() => { options.signatures.wormholeLife = "16"; });	// this page only: saves are answered here
		await paste(page, context, ["ZZQ-504\tCosmic Signature\tWormhole\tUnstable Wormhole\t100.0%\t2.00 AU"], ["zzq504"]);
		expect(await lifeOf(page, "zzq504")).toMatchObject({ lifeLength: 16 * HOUR });
	});
});

// The rule for a signature that was something else first, without waiting a day
test("a long-known signature becoming a wormhole: from now, never on the spot, never longer", async ({ page }) => {
	await stubSaves(page);
	await login(page, "Perimeter");
	const r = await page.evaluate(() => {
		const ago = h => moment.utc(Date.now() - h * 3600 * 1000).format("YYYY-MM-DD HH:mm:ss");
		const L = s => Math.round(signatureLife.becomingWormhole(s) / 3600);
		return {
			fresh: L({ lifeTime: ago(0), lifeLength: 72 * 3600 }),
			old: L({ lifeTime: ago(30), lifeLength: 72 * 3600 }),	// 30 hours in, 24 more
			nearlyGone: L({ lifeTime: ago(70), lifeLength: 72 * 3600 }),	// had 2 hours left: keeps them
			never: signatureLife.becomingWormhole({ lifeTime: ago(5), lifeLength: 0 })
		};
	});
	expect(r).toEqual({ fresh: 24, old: 54, nearlyGone: 72, never: undefined });
});

test("Settings: Default wormhole lifetime saves; the Add dialog starts at it for a wormhole", async ({ page }) => {
	const posted = await stubSaves(page);
	await login(page, "Perimeter");

	await page.click("#settings");
	await page.click("#optionsAccordion [role=tab][data-tab=signatures]");
	await expect(page.locator("#dialog-options #wormholeLife")).toHaveValue("24");
	await expect(page.locator("label[for=pasteLife]")).toContainText("Default signature lifetime");
	await page.selectOption("#dialog-options #wormholeLife", "48");
	await page.locator(".ui-dialog:visible").getByRole("button", { name: "Save", exact: true }).click();
	expect(posted.some(p => /"wormholeLife":"48"/.test(p)), "saved").toBe(true);
	await page.evaluate(() => { options.signatures.wormholeLife = 24; });

	const picker = () => page.evaluate(() => parseInt($("#dialog-signature #durationPicker").val(), 10) / 3600);
	await page.click("#add-signature");
	await chooseType(page, "Wormhole");
	expect(await picker()).toBe(24);
	await chooseType(page, "Relic");
	expect(await picker(), "back to the signature default").toBe(72);
	// A duration the pilot set stays when the type changes
	await page.evaluate(() => $("#dialog-signature #durationPicker").val(5 * 3600).change());
	await chooseType(page, "Wormhole");
	expect(await picker()).toBe(5);
	await page.keyboard.press("Escape");
});
