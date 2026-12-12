// The ways signatures get into Tripwire, end to end against a real instance.
//
// Every test here creates its own fixtures under the ZZQ prefix and removes
// them afterwards through the same remove payload the UI sends, so the
// preview's real data is untouched and a failed run leaves nothing behind
// that the next run will not clear.
const { test } = require("@playwright/test");
const { login, clientSigIds, removeSigsByPrefix, chooseType, setClipboard, expect } = require("./helpers");

const SYSTEM = process.env.E2E_SYSTEM || "Perimeter";
const PREFIX = "zzq";

test.describe("signatures", () => {
	test.beforeEach(async ({ page }) => {
		await login(page, SYSTEM);
		await removeSigsByPrefix(page, PREFIX);
	});
	test.afterEach(async ({ page }) => {
		await removeSigsByPrefix(page, PREFIX).catch(() => {});
	});

	test("the Add button's tooltip goes when its dialog opens, and does not come back over it", async ({ page }) => {
		const tip = page.locator(".jBox-Tooltip:not(.validation-tooltip):visible");
		// Shown already, and then only just opening: both are gone.
		await page.hover("#add-signature");
		await expect(tip).toHaveText("Add a signature by hand");
		await page.waitForTimeout(400);
		for (const pause of [0, 700]) {
			await page.click("#add-signature");
			await expect(page.locator(".ui-dialog:visible .ui-dialog-title")).toHaveText(/Add Signature/);
			await expect(tip).toHaveCount(0);
			await page.waitForTimeout(700);
			await expect(tip).toHaveCount(0);
			await page.locator(".ui-dialog:visible").getByRole("button", { name: "Cancel" }).click();
			await page.mouse.move(5, 5);
			await page.waitForTimeout(pause);
		}
		// And it still opens on the next hover.
		await page.hover("#add-signature");
		await expect(tip).toHaveText("Add a signature by hand");
	});

	test("add a signature by hand: typed into the dialog, saved with Enter", async ({ page }) => {
		await page.click("#add-signature");
		const dlg = page.locator(".ui-dialog:visible");
		await expect(dlg.locator(".ui-dialog-title")).toHaveText(/Add Signature/);

		// Typed, not filled: this is the path the single-key shortcuts could
		// interfere with, and the path a person actually uses.
		await page.locator("#dialog-signature input[name=signatureID_Alpha]").click();
		await page.keyboard.type("ZZQ");
		await page.keyboard.press("Tab");
		await page.keyboard.type("101");
		await chooseType(page, "Data");
		await page.locator("#dialog-signature input[name=signatureName]").click();
		await page.keyboard.type("E2E data site");
		await page.keyboard.press("Enter");

		await expect(dlg).toBeHidden();
		await expect(page.locator("#sigTable tbody td:first-child", { hasText: /ZZQ-101/i })).toBeVisible();
		expect(await clientSigIds(page)).toContain("zzq101");
	});

	test("add a signature by hand: the Add button", async ({ page }) => {
		await page.click("#add-signature");
		const dlg = page.locator(".ui-dialog:visible");
		await page.fill("#dialog-signature input[name=signatureID_Alpha]", "ZZQ");
		await page.fill("#dialog-signature input[name=signatureID_Numeric]", "102");
		await chooseType(page, "Combat");
		await page.fill("#dialog-signature input[name=signatureName]", "E2E combat site");
		await dlg.getByRole("button", { name: "Add", exact: true }).click();

		await expect(dlg).toBeHidden();
		expect(await clientSigIds(page)).toContain("zzq102");
	});

	test("paste probe-scanner results with Ctrl-V anywhere on the page", async ({ page, context }) => {
		const scan = [
			"ZZQ-201\tCosmic Signature\tRelic Site\tE2E relic\t100.0%\t2.31 AU",
			"ZZQ-202\tCosmic Signature\tGas Site\tE2E gas\t100.0%\t4.10 AU",
			"ZZQ-203\tCosmic Signature\t\t\t12.5%\t9.00 AU"
		].join("\n");
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await setClipboard(page, scan);

		// Nothing focused, Ctrl-V: paste.js focuses #clipboard and parses.
		await page.locator("body").click({ position: { x: 5, y: 400 } });
		await page.keyboard.press(process.platform === "darwin" ? "Meta+V" : "Control+V");

		await page.waitForFunction(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).filter(s => /^zzq20/i.test(s.signatureID)).length >= 3, null, { timeout: 15000 });
		const ids = await clientSigIds(page);
		expect(ids).toEqual(expect.arrayContaining(["zzq201", "zzq202", "zzq203"]));
		const relic = await page.evaluate(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).find(s => /zzq201/i.test(s.signatureID)));
		expect(relic.type).toBe("relic");
		expect(relic.name).toBe("E2E relic");
	});

	test("the Paste scan button ingests the clipboard", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await setClipboard(page, "ZZQ-301\tCosmic Signature\tData Site\tE2E button paste\t100.0%\t1.00 AU");
		await page.click("#paste-signatures");
		await page.waitForFunction(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq301/i.test(s.signatureID)), null, { timeout: 15000 });
		expect(await clientSigIds(page)).toContain("zzq301");
	});

	test("a pasted signature updates rather than duplicates", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await setClipboard(page, "ZZQ-401\tCosmic Signature\t\t\t10.0%\t5.00 AU");
		await page.click("#paste-signatures");
		await page.waitForFunction(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq401/i.test(s.signatureID)), null, { timeout: 15000 });
		await setClipboard(page, "ZZQ-401\tCosmic Signature\tOre Site\tE2E ore\t100.0%\t5.00 AU");
		await page.click("#paste-signatures");
		await page.waitForFunction(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq401/i.test(s.signatureID) && s.type === "ore"), null, { timeout: 15000 });
		const matches = (await clientSigIds(page)).filter(id => id === "zzq401");
		expect(matches).toHaveLength(1);
	});

	test("undo removes what was just added", async ({ page }) => {
		await page.click("#add-signature");
		await page.fill("#dialog-signature input[name=signatureID_Alpha]", "ZZQ");
		await page.fill("#dialog-signature input[name=signatureID_Numeric]", "501");
		await chooseType(page, "Ore");
		await page.locator(".ui-dialog:visible").getByRole("button", { name: "Add", exact: true }).click();
		await page.waitForFunction(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq501/i.test(s.signatureID)));
		await expect(page.locator("#undo")).not.toHaveClass(/disabled/);
		await page.click("#undo");
		await page.waitForFunction(() => !Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq501/i.test(s.signatureID)), null, { timeout: 15000 });
	});
});

test.describe("the traps", () => {
	test.beforeEach(async ({ page }) => { await login(page, SYSTEM); await removeSigsByPrefix(page, PREFIX); });
	test.afterEach(async ({ page }) => { await removeSigsByPrefix(page, PREFIX).catch(() => {}); });

	test("the signature dialog remains inside the viewport when it expands", async ({ page }) => {
		const viewport = { width: 800, height: 600 };
		await page.setViewportSize(viewport);
		await page.click("#add-signature");
		await chooseType(page, "Wormhole");

		const dialog = page.locator(".ui-dialog:visible");
		await expect(dialog.locator("#wormhole")).toBeVisible();
		await page.waitForFunction(() => !$("#dialog-signature #site, #dialog-signature #wormhole").is(":animated"));
		const bounds = await dialog.boundingBox();

		expect(bounds.x).toBeGreaterThanOrEqual(0);
		expect(bounds.y).toBeGreaterThanOrEqual(0);
		expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
		expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
	});

	test("typing the id then Tab does not skip the numeric half", async ({ page }) => {
		await page.click("#add-signature");
		await page.locator("#dialog-signature input[name=signatureID_Alpha]").click();
		await page.keyboard.type("ZZQ");     // auto-advances to the numeric field
		await page.keyboard.press("Tab");     // the habitual Tab must not skip it
		await page.keyboard.type("601");
		await expect(page.locator("#dialog-signature input[name=signatureID_Numeric]")).toHaveValue("601");
		await chooseType(page, "Gas");
		await page.locator(".ui-dialog:visible").getByRole("button", { name: "Add", exact: true }).click();
		await page.waitForFunction(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq601/i.test(s.signatureID)), null, { timeout: 15000 });
	});

	test("a whole id pasted into the first field splits itself", async ({ page }) => {
		await page.click("#add-signature");
		await page.fill("#dialog-signature input[name=signatureID_Alpha]", "ZZQ-602");
		await expect(page.locator("#dialog-signature input[name=signatureID_Alpha]")).toHaveValue("ZZQ");
		await expect(page.locator("#dialog-signature input[name=signatureID_Numeric]")).toHaveValue("602");
	});

	test("Ctrl-V with the search box focused still ingests a scan", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await setClipboard(page, "ZZQ-701\tCosmic Signature\tCombat Site\tE2E from search\t100.0%\t1.00 AU");
		await page.click("#hdr-system");   // opens search and focuses its input
		await expect(page.locator("#searchSpan input")).toBeFocused();
		await page.keyboard.press(process.platform === "darwin" ? "Meta+V" : "Control+V");
		await page.waitForFunction(() => Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq701/i.test(s.signatureID)), null, { timeout: 15000 });
		await expect(page.locator("#searchSpan input")).toHaveValue("");
	});
});

// The delete confirmation: says what and where, lists several, focuses the
// safe action, and deletes on Delete.
test.describe("delete confirmation", () => {
	const PREFIX = "ZZQ-8";
	test.beforeEach(async ({ page }) => { await login(page, "Perimeter"); await removeSigsByPrefix(page, PREFIX); });
	test.afterEach(async ({ page }) => { await removeSigsByPrefix(page, PREFIX).catch(() => {}); });

	async function pasteSigs(page, context, lines) {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await setClipboard(page, lines.join("\n"));
		await page.click("#paste-signatures");
		await page.waitForFunction((n) => (Object.values((tripwire.client && tripwire.client.signatures) || {}).filter(s => /zzq8/i.test(s.signatureID || "")).length) >= n, lines.length, { timeout: 15000 });
	}
	function row(page, id) { return page.locator("#sigTable tbody tr", { hasText: new RegExp(id, "i") }).first(); }

	test("one signature: lead names it and the system, Cancel is focused, Delete removes it", async ({ page, context }) => {
		await pasteSigs(page, context, ["ZZQ-801\tCosmic Signature\tRelic Site\tE2E delete me\t100.0%\t1.00 AU"]);
		await row(page, "ZZQ-801").click();
		await page.click("#delete-signature");
		const dialog = page.locator(".ui-dialog:visible");
		await expect(dialog).toBeVisible();
		await expect(dialog.locator(".ui-dialog-title")).toHaveText(/Delete signature/i);
		await expect(dialog.locator("#deleteSigLead")).toContainText("ZZQ-801");
		await expect(dialog.locator("#deleteSigLead")).toContainText("Perimeter");
		await expect(dialog.locator("#deleteSigList")).toBeHidden();
		await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
		await dialog.getByRole("button", { name: "Delete" }).click();
		await expect(dialog).toBeHidden();
		await page.waitForFunction(() => !Object.values((tripwire.client && tripwire.client.signatures) || {}).some(s => /zzq801/i.test(s.signatureID || "")), null, { timeout: 15000 });
	});

	test("several signatures: a count in the title and a chip per signature", async ({ page, context }) => {
		await pasteSigs(page, context, ["ZZQ-802\tCosmic Signature\tRelic Site\tE2E a\t100.0%\t1.00 AU", "ZZQ-803\tCosmic Signature\tGas Site\tE2E b\t100.0%\t2.00 AU"]);
		await row(page, "ZZQ-802").click();
		await row(page, "ZZQ-803").click({ modifiers: [process.platform === "darwin" ? "Meta" : "Control"] });
		await page.click("#delete-signature");
		const dialog = page.locator(".ui-dialog:visible");
		await expect(dialog.locator(".ui-dialog-title")).toHaveText(/Delete 2 signatures/i);
		await expect(dialog.locator("#deleteSigList li")).toHaveCount(2);
		await expect(dialog.locator("#deleteSigList")).toContainText("ZZQ-802");
		await expect(dialog.locator("#deleteSigList")).toContainText("ZZQ-803");
		await page.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
	});
});

// Life and mass as the EVE client says them: a wormhole walks down the
// ladder through the inline editor, the table follows, and the dialog
// reopens on the state the expiry implies.
test.describe("wormhole life and mass", () => {
	const PREFIX = "ZZQ-9";
	test.beforeEach(async ({ page }) => { await login(page, "Perimeter"); await removeSigsByPrefix(page, PREFIX); });
	test.afterEach(async ({ page }) => {
		// Wormhole rows are removed through the delete dialog, which knows to take the connection with them.
		await page.evaluate(() => { $("#sigTable tbody tr.selected").removeClass("selected"); $("#sigTable tbody tr").filter((i, tr) => /ZZQ-9/i.test(tr.textContent)).addClass("selected"); }).catch(() => {});
		if (await page.locator("#sigTable tbody tr.selected").count()) {
			await page.click("#delete-signature");
			await page.locator(".ui-dialog:visible").getByRole("button", { name: "Delete" }).click().catch(() => {});
		}
		await removeSigsByPrefix(page, PREFIX).catch(() => {});
	});

	test("inline picks set life and mass, the server sets the expiry, the dialog reopens on it", async ({ page }) => {
		await page.click("#add-signature");
		await page.locator("#dialog-signature input[name=signatureID_Alpha]").click();
		await page.keyboard.type("ZZQ"); await page.keyboard.type("901");
		await chooseType(page, "Wormhole");
		await page.waitForFunction(() => !$("#dialog-signature #site, #dialog-signature #wormhole").is(":animated"));
		await expect(page.locator("#dialog-signature label[for=wormholeLife1h]")).toHaveText("<1h");
		await expect(page.locator("#dialog-signature label[for=wormholeMassDestab]")).toHaveText("<50%");
		await page.locator(".ui-dialog:visible").getByRole("button", { name: "Add", exact: true }).click();
		const row = page.locator("#sigTable tbody tr", { hasText: /ZZQ-901/i }).first();
		await expect(row).toBeVisible();
		await expect(row.locator("td").nth(4)).toHaveText("Stable");

		const pick = async (label) => {
			await row.locator("td").nth(4).click();
			await page.locator("#inline-edit .inline-chip", { hasText: label }).click();
			await expect(row.locator("td").nth(4)).toHaveText(label, { timeout: 15000 });
		};
		// <1h is stored as its own life value, and the server gives the hole an hour.
		await pick("<1h");
		await expect(row.locator("td").nth(4)).toHaveClass(/eol-1h/);
		const left = await page.evaluate(() => {
			const s = Object.values(tripwire.client.signatures).find(x => /zzq901/i.test(x.signatureID || ""));
			return s && s.lifeLeft ? (moment.utc(s.lifeLeft).valueOf() - Date.now()) / 1000 : null;
		});
		expect(left).toBeGreaterThan(3000);
		expect(left).toBeLessThanOrEqual(3700);

		await pick("EOL");
		await row.click();
		await page.click("#edit-signature");
		await expect(page.locator("#dialog-signature input[name=wormholeLife][value=critical]")).toBeChecked();
		await page.keyboard.press("Escape");

		await row.locator("td").nth(5).click();
		await page.locator("#inline-edit .inline-chip", { hasText: "<10%" }).click();
		await expect(row.locator("td").nth(5)).toHaveText("<10%", { timeout: 15000 });
	});
});

test.describe("phone editing", () => {
	test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
	test("add and edit are reachable at phone width", async ({ page }) => {
		await login(page, "Perimeter");
		for (const id of ["#add-signature", "#paste-signatures", "#edit-signature", "#delete-signature", "#undo", "#redo"]) {
			await expect(page.locator(id), id).toBeVisible();
		}
		await expect(page.locator("#notesWidget #add-comment")).toBeVisible();
		await page.locator("#add-signature").tap();
		const dialog = page.locator(".ui-dialog:visible");
		await expect(dialog).toBeVisible();
		const box = await dialog.boundingBox();
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(391);
		await page.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
	});
});

// The leads-to quick bar: Triglavian and Drifter chips, and a click in the gap between chips is harmless.
test("quick bar: Drifter and Triglavian chips set leads-to; a gap click is harmless", async ({ page }) => {
	await login(page, "Perimeter");
	await page.click("#add-signature");
	await chooseType(page, "Wormhole");
	await page.waitForFunction(() => !$("#dialog-signature #site, #dialog-signature #wormhole").is(":animated"));
	const bar = page.locator("#leadsToQuickBar");
	await expect(bar.locator("button[value=Drifter]")).toBeVisible();
	await expect(bar.locator("button[value=Triglavian]")).toBeVisible();
	await bar.locator("button[value=Drifter]").click();
	await expect(page.locator("#dialog-signature [name=leadsTo]")).toHaveValue("Drifter");
	const threw = await page.evaluate(() => { try { document.getElementById("leadsToQuickBar").dispatchEvent(new MouseEvent("click", { bubbles: true })); return false; } catch (e) { return e.message; } });
	expect(threw).toBe(false);
	const box = await bar.boundingBox(); const dlg = await page.locator(".ui-dialog:visible").boundingBox();
	expect(box.x + box.width).toBeLessThanOrEqual(dlg.x + dlg.width);
	await page.keyboard.press("Escape");
});

// The auto-mapper draws a connection before anyone scans it. When a scan then
// arrives with a wormhole in it, the paste asks which placeholder it is and
// merges: the placeholder takes the scanned id, nothing is deleted.
test.describe("matching scanned holes to auto-mapped placeholders", () => {
	const FAR = 31000005;   // a J-system nothing else uses
	const bySig = (page, id) => page.evaluate((id) => Object.values(tripwire.client.signatures || {}).find(s => (s.signatureID || "").toLowerCase() === id) || null, id);
	const holesTo = (page, far) => page.evaluate((far) => { const sigs = tripwire.client.signatures || {}; return Object.values(tripwire.client.wormholes || {}).filter(w => { const a = sigs[w.initialID], b = sigs[w.secondaryID]; return a && b && ((a.systemID == viewingSystemID && b.systemID == far) || (b.systemID == viewingSystemID && a.systemID == far)); }).map(w => ({ id: w.id, local: sigs[w.initialID].systemID == viewingSystemID ? sigs[w.initialID] : sigs[w.secondaryID], other: sigs[w.initialID].systemID == viewingSystemID ? sigs[w.secondaryID] : sigs[w.initialID] })); }, far);
	async function cleanup(page) {
		const holes = await holesTo(page, FAR);
		const ids = holes.flatMap(h => [h.local.id, h.other.id]);
		if (ids.length) { await page.evaluate((ids) => new Promise((res) => tripwire.refresh("refresh", { signatures: { remove: ids }, systemID: viewingSystemID }, () => res(), () => setTimeout(res, 500))), ids); }
		await page.waitForFunction((far) => { const sigs = tripwire.client.signatures || {}; return !Object.values(tripwire.client.wormholes || {}).some(w => [sigs[w.initialID], sigs[w.secondaryID]].some(s => s && s.systemID == far)); }, FAR, { timeout: 15000 }).catch(() => {});
	}
	test.beforeEach(async ({ page, context }) => { await context.grantPermissions(["clipboard-read", "clipboard-write"]); await login(page, "Perimeter"); await cleanup(page); });
	test.afterEach(async ({ page }) => { await cleanup(page).catch(() => {}); });

	test("a scanned hole can claim the placeholder, and the next scan starts a new connection", async ({ page }) => {
		// An auto-mapped connection: no id on this side.
		await page.evaluate((far) => new Promise((res) => tripwire.refresh("refresh", { signatures: { add: [{ wormhole: { type: null, parent: "initial", life: "stable", mass: "stable" }, signatures: [{ systemID: viewingSystemID, type: "wormhole" }, { systemID: far, type: "wormhole" }] }], update: [] }, automap: { character: 0 }, systemID: viewingSystemID }, () => res(), () => setTimeout(res, 500))), FAR);
		await page.waitForFunction((far) => { const sigs = tripwire.client.signatures || {}; return Object.values(sigs).some(s => s.systemID == far && s.type === "wormhole"); }, FAR, { timeout: 15000 });
		const placeholder = (await holesTo(page, FAR))[0];
		expect(placeholder.local.signatureID || "").toBe("");

		await setClipboard(page, "ZZQ-311\tCosmic Signature\tWormhole\tUnstable Wormhole\t100.0%\t2.00 AU");
		await page.click("#paste-signatures");
		const dialog = page.locator(".ui-dialog:visible", { has: page.locator("#dialog-match-holes") });
		await expect(dialog).toBeVisible();
		await expect(dialog.locator("#matchHolesRows .match-sig")).toHaveText("ZZQ-311");
		await expect(dialog.locator("select")).toHaveValue(String(placeholder.id));   // one and one: preselected
		await dialog.getByRole("button", { name: "Import", exact: true }).click();
		await page.waitForFunction(() => Object.values(tripwire.client.signatures || {}).some(s => (s.signatureID || "").toLowerCase() === "zzq311"), null, { timeout: 15000 });
		const claimed = await bySig(page, "zzq311");
		expect(claimed.id).toBe(placeholder.local.id);          // the same row, now identified
		expect((await holesTo(page, FAR)).length).toBe(1);      // still one connection

		// No placeholder left: the next scanned hole is simply a new connection, no dialog.
		await setClipboard(page, "ZZQ-312\tCosmic Signature\tWormhole\tUnstable Wormhole\t100.0%\t3.00 AU");
		await page.click("#paste-signatures");
		await page.waitForFunction(() => Object.values(tripwire.client.signatures || {}).some(s => (s.signatureID || "").toLowerCase() === "zzq312"), null, { timeout: 15000 });
		await expect(page.locator("#dialog-match-holes")).toBeHidden();
		await page.evaluate(() => new Promise((res) => { const s = Object.values(tripwire.client.signatures).find(x => (x.signatureID || "").toLowerCase() === "zzq312"); const w = Object.values(tripwire.client.wormholes).find(w => w.initialID == s.id || w.secondaryID == s.id); const o = tripwire.client.signatures[w.initialID == s.id ? w.secondaryID : w.initialID]; tripwire.refresh("refresh", { signatures: { remove: [s.id, o.id] }, systemID: viewingSystemID }, () => res(), () => setTimeout(res, 500)); }));
	});

	test("Cancel imports nothing", async ({ page }) => {
		await page.evaluate((far) => new Promise((res) => tripwire.refresh("refresh", { signatures: { add: [{ wormhole: { type: null, parent: "initial", life: "stable", mass: "stable" }, signatures: [{ systemID: viewingSystemID, type: "wormhole" }, { systemID: far, type: "wormhole" }] }], update: [] }, automap: { character: 0 }, systemID: viewingSystemID }, () => res(), () => setTimeout(res, 500))), FAR);
		await page.waitForFunction((far) => Object.values(tripwire.client.signatures || {}).some(s => s.systemID == far && s.type === "wormhole"), FAR, { timeout: 15000 });
		await setClipboard(page, "ZZQ-313\tCosmic Signature\tWormhole\tUnstable Wormhole\t100.0%\t2.00 AU");
		await page.click("#paste-signatures");
		const dialog = page.locator(".ui-dialog:visible", { has: page.locator("#dialog-match-holes") });
		await expect(dialog).toBeVisible();
		await dialog.getByRole("button", { name: "Cancel" }).click();
		await expect(dialog).toBeHidden();
		await page.waitForTimeout(2500);
		expect(await bySig(page, "zzq313")).toBeNull();
		// and the importer is not stuck: a plain paste still lands
		await setClipboard(page, "ZZQ-314\tCosmic Signature\tRelic Site\tE2E after cancel\t100.0%\t1.00 AU");
		await page.click("#paste-signatures");
		await page.waitForFunction(() => Object.values(tripwire.client.signatures || {}).some(s => (s.signatureID || "").toLowerCase() === "zzq314"), null, { timeout: 15000 });
		await removeSigsByPrefix(page, "ZZQ-31");
	});
});

// Each family of leads-to chips wraps as one: a pilot's narrower dialog left
// NS alone on a line after C1-C6 HS LS. Squeeze the bar until C1-C6 and the
// k-space bands can't share a line, and the three bands move down together.
test("quick bar: HS, LS and NS wrap together, never one alone", async ({ page }) => {
	await login(page, "Perimeter");
	await page.click("#add-signature");
	await chooseType(page, "Wormhole");
	await page.waitForFunction(() => !$("#dialog-signature #site, #dialog-signature #wormhole").is(":animated"));
	const lines = () => page.evaluate(() => {
		const top = v => Math.round(document.querySelector(`#leadsToQuickBar button[value="${v}"]`).getBoundingClientRect().top);
		return { c1: top("Class-1"), c6: top("Class-6"), hs: top("High-Sec"), ls: top("Low-Sec"), ns: top("Null-Sec"), trig: top("Triglavian"), drifter: top("Drifter") };
	});
	// As drawn: each group on one line, Trig and Drifter below the rest
	let l = await lines();
	expect([l.c6, l.ls, l.ns, l.drifter]).toEqual([l.c1, l.hs, l.hs, l.trig]);
	expect(l.trig).toBeGreaterThan(l.hs);

	// Room for C1-C6 and HS LS but not NS: the bands go down whole
	await page.evaluate(() => {
		const bar = document.getElementById("leadsToQuickBar"), r = s => bar.querySelector(s).getBoundingClientRect();
		const classes = r('button[value="Class-6"]').right - r('button[value="Class-1"]').left;
		const hsls = r('button[value="Low-Sec"]').right - r('button[value="High-Sec"]').left;
		// The space between the groups was 11px (3 + 8) and is 8 now: 13 leaves
		// room for C1-C6 HS LS in either, and not for NS too.
		bar.style.maxWidth = Math.ceil(classes + 13 + hsls) + "px";
	});
	l = await lines();
	expect(l.c6).toBe(l.c1);
	expect([l.ls, l.ns], "the bands stay on one line").toEqual([l.hs, l.hs]);
	expect(l.hs, "and below C1-C6").toBeGreaterThan(l.c1);
	expect(l.trig).toBeGreaterThan(l.hs);
	await page.keyboard.press("Escape");
});
