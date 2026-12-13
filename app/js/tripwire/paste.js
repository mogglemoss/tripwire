// Handles pasting sigs from EVE
tripwire.pasteSignatures = function() {
    var processing = false;

    var rowParse = function(row) {
        var scanner = {};
        var columns = row.split("	"); // Split by tab
        var validScanGroups = {
            // English (en-us)
            "Cosmic Signature": "signature",
            "Cosmic Anomaly": "anomaly",

            // French (fr)
            "Signature cosmique": "signature",
            "Anomalie cosmique": "anomaly",

            // German (de)
            "Kosmische Anomalie": "anomaly",
            "Kosmische Signatur": "signature",

            // Japanese (ja)
            "宇宙の特異点": "anomaly",
            "宇宙のシグネチャ": "signature",

            // Korean (ko)
            "코즈믹 시그니처": "signature",
            "코즈믹 어노말리": "anomaly",

            // Russian (ru)
            "Скрытый сигнал": "signature",
            "Космическая аномалия": "anomaly",
        };

        var validTypes = {
            // English (en-us)
            "Combat Site": "Combat",
            "Data Site": "Data",
            "Gas Site": "Gas",
            "Ore Site": "Ore",
            "Relic Site": "Relic",
            "Wormhole": "Wormhole",

            // French (fr)
            "Site de combat": "Combat",
            "Site de données": "Data",
            "Site de collecte de gaz": "Gas",
            "Site de minerai": "Ore",
            "Site de reliques": "Relic",
            "Trou de ver": "Wormhole",

            // German (de)
            "Kampfgebiet": "Combat",
            "Datengebiet": "Data",
            "Gasgebiet": "Gas",
            "Mineraliengebiet": "Ore",
            "Reliktgebiet": "Relic",
            "Wurmloch": "Wormhole",

            // Japanese (ja)
            "戦闘サイト": "Combat",
            "データサイト": "Data",
            "ガスサイト": "Gas",
            "鉱石サイト": "Ore",
            "遺物サイト": "Relic",
            "ワームホール": "Wormhole",

            // Korean (ko)
            "전투 사이트": "Combat",
            "데이터 사이트": "Data",
            "가스 사이트": "Gas",
            "채광 사이트": "Ore",
            "유물 사이트": "Relic",
            "웜홀": "Wormhole",

            // Russian (ru)
            "Боевой район": "Combat",
            "Информационный район": "Data",
            "Газовый район": "Gas",
            "Астероидный район": "Ore",
            "Археологический район": "Relic",
            "Червоточина": "Wormhole",
        };

        for (var x in columns) {
            if (columns[x].match(/^([A-Z]{3}[-]\d{3})$/)) {
                scanner.id = columns[x].split("-");
                continue;
            }

            if (columns[x].match(/(\d([.|,]\d)?[ ]?(%))/) || columns[x].match(/(\d[.|,]?\d+\s?(UA|AU|AE|km|m|а.е.|км|м))/i)) { // Exclude scan % || AU
                continue;
            }

            if (validScanGroups[columns[x]]) {
                scanner.scanGroup = validScanGroups[columns[x]];
                continue;
            }

            if (validTypes[columns[x]]) {
                scanner.type = validTypes[columns[x]];
                continue;
            }

            if (columns[x] != "") {
                scanner.name = columns[x].trim();
            }
        }

        if (!scanner.id || scanner.id.length !== 2) {
            return false;
        }

        return scanner;
    }

    this.pasteSignatures.parsePaste = function(paste) {
        var paste = paste.split("\n");
        var payload = {"signatures": {"add": [], "update": []}, "systemID": viewingSystemID};
        var undo = [];
        var pendingHoles = [];   // scanned wormholes with no existing row: candidates for a placeholder
        processing = true;

        var convention = tripwire.pasteSignatures.convention(), bookmarks = [];
        for (var i in paste) {
            var scanner = rowParse(paste[i]);
            if (!scanner) {
                var bookmark = tripwire.bookmarks.parse(paste[i], convention);
                if (bookmark) { bookmarks.push(bookmark); }
                continue;
            }

            if (scanner.id) {
                var signature = $.map(tripwire.client.signatures, function(signature) { if (signature.signatureID && signature.signatureID.toUpperCase() == scanner.id[0] + scanner.id[1] && signature.systemID == viewingSystemID) return signature; })[0];
                if (signature) {
                    // Update signature (only non-wormholes can be updated to a wormhole)
                    if (scanner.type == "Wormhole" && signature.type != "wormhole") {
                        var wormhole = $.map(tripwire.client.wormholes, function(wormhole) { if (wormhole.initialID == signature.id || wormhole.secondaryID == signature.id) return wormhole; })[0] || {};
                        var otherSignature = wormhole.id ? (signature.id == wormhole.initialID ? tripwire.client.signatures[wormhole.secondaryID] : tripwire.client.signatures[wormhole.initialID]) : {};
                        payload.signatures.update.push({
                            "wormhole": {
                                "id": wormhole.id || null,
                                "type": wormhole.type || null,
                                "life": wormhole.life || "stable",
                                "mass": wormhole.mass || "stable"
                            },
                            "signatures": [
                                {
                                    "id": signature.id,
                                    "signatureID": signature.signatureID,
                                    "systemID": viewingSystemID,
									"scan_group": scanner.scanGroup,
                                    "type": "wormhole",
                                    "name": signature.name,
                                    "lifeLength": signatureLife.becomingWormhole(signature)
                                },
                                {
                                    "id": otherSignature.id || null,
                                    "signatureID": otherSignature.signatureID || null,
                                    "systemID": otherSignature.systemID || null,
									"scan_group": scanner.scanGroup,
                                    "type": "wormhole",
                                    "name": otherSignature.name,
                                    "lifeLength": otherSignature.id ? signatureLife.becomingWormhole(otherSignature) : signatureLife.wormhole()
                                }
                            ]
                        });

                        if (tripwire.client.wormholes[wormhole.id]) {
							undo.push({"wormhole": tripwire.client.wormholes[wormhole.id], "signatures": [tripwire.client.signatures[signature.id], tripwire.client.signatures[otherSignature.id]]});
						} else {
							// used to be just a regular signature
							undo.push(tripwire.client.signatures[signature.id]);
						}
                    // Make sure we are only updating when we have new info (we never turn wormholes into regular signatures)
                    } else if (signature.type != "wormhole" && ((scanner.type && scanner.type.toLowerCase() != signature.type) || (scanner.name && scanner.name != signature.name))) {
                        payload.signatures.update.push({
                            "id": signature.id,
                            "systemID": viewingSystemID,
							"scan_group": scanner.scanGroup,
                            "type": scanner.type || 'unknown',
                            "name": scanner.name,
                            "lifeLength": signatureLife.other()
                        });
                        undo.push(tripwire.client.signatures[signature.id]);
                    }
                } else {
                    // Add signature
                    if (scanner.type == "Wormhole") {
                        var addition = {
                            "wormhole": {
                                "type": null,
                                "parent": "initial",
                                "life": "stable",
                                "mass": "stable"
                            },
                            "signatures": [
                                {
                                    "signatureID": scanner.id[0] + scanner.id[1],
                                    "systemID": viewingSystemID,
									"scan_group": scanner.scanGroup,
                                    "type": "wormhole",
                                    "lifeLength": signatureLife.wormhole()
                                },
                                {
                                    "signatureID": null,
                                    "systemID": null,
									"scan_group": scanner.scanGroup,
                                    "type": "wormhole",
                                    "lifeLength": signatureLife.wormhole()
                                }
                            ]
                        };
                        payload.signatures.add.push(addition);
                        pendingHoles.push({signatureID: scanner.id[0] + scanner.id[1], add: addition});
                    } else {
                        payload.signatures.add.push({
                            "signatureID": scanner.id[0] + scanner.id[1],
                            "systemID": viewingSystemID,
							"scan_group": scanner.scanGroup,
                            "type": scanner.type || 'unknown',
                            "name": scanner.name,
                            "lifeLength": signatureLife.other()
                        });
                    }
                }
            }
        }

        if (bookmarks.length) { tripwire.pasteSignatures.addBookmarks(bookmarks, payload, undo, convention); }

        // The auto-mapper draws a connection before anyone scans it, leaving a
        // signature with no id on this side. A scan that then arrives with a
        // wormhole in it is usually that hole. Ask which, and merge: the
        // placeholder takes the scanned id, nothing is deleted, the map keeps
        // its shape. Only placeholders are candidates; a scanned hole never
        // offers to overwrite a connection someone already identified.
        var placeholders = pendingHoles.length ? tripwire.pasteSignatures.placeholders() : [];
        if (pendingHoles.length && placeholders.length) {
            tripwire.pasteSignatures.matchDialog(pendingHoles, placeholders, payload, undo);
            return;
        }
        tripwire.pasteSignatures.submit(payload, undo);
    };

    // The bookmark convention in force: the pilot's own, else the server's.
    this.pasteSignatures.convention = function() {
        return tripwire.bookmarks.compile(tripwire.bookmarks.convention(window.TW_BOOKMARK_CONVENTION || {}, options.bookmarks));
    };

    // Bookmarks into the same payload as a scan. Rows about one signature are
    // merged; a three-letter id takes its digits when exactly one known
    // signature has them; "???" (or a row whose signature is not here yet)
    // claims an unscanned connection only when exactly one fits. Life and mass
    // only ever get stricter, and a far side already named is never renamed.
    this.pasteSignatures.addBookmarks = function(list, payload, undo, c) {
        var B = tripwire.bookmarks, sigs = tripwire.client.signatures || {}, holes = tripwire.client.wormholes || {};
        var norm = function(id) { return String(id || "").toUpperCase().replace("-", ""); };
        var local = Object.values(sigs).filter(function(s) { return s.systemID == viewingSystemID && s.signatureID; });
        var known = local.map(function(s) { return norm(s.signatureID); }).concat(list.filter(function(b) { return b.id[1]; }).map(function(b) { return b.id.join(""); }));
        var lifeLength = signatureLife.other(), holeLife = signatureLife.wormhole();

        var merged = {};
        list.forEach(function(b) {
            if (b.id[0] !== "???" && !b.id[1]) {
                var full = known.filter(function(id, i, all) { return id.length === 6 && id.slice(0, 3) === b.id[0] && all.indexOf(id) === i; });
                if (full.length === 1) { b.id[1] = full[0].slice(3); }
            }
            var key = b.id[0] === "???" ? "???:" + b.destination + ":" + (b.hint || "") : b.id.join("");
            var m = merged[key] || (merged[key] = {});
            Object.keys(b).forEach(function(f) {
                if (f === "life") { m.life = B.stricter(B.LIFE_ORDER, m.life, b.life); }
                else if (f === "mass") { m.mass = B.stricter(B.MASS_ORDER, m.mass, b.mass); }
                else if (b[f] !== undefined) { m[f] = b[f]; }
            });
        });

        var connections = Object.values(holes).filter(function(h) { return h.type !== "GATE"; }).map(function(h) {
            var a = sigs[h.initialID], z = sigs[h.secondaryID];
            if (!a || !z) { return null; }
            var mine = a.systemID == viewingSystemID ? a : (z.systemID == viewingSystemID ? z : null);
            return mine ? {hole: h, local: mine, other: mine === a ? z : a} : null;
        }).filter(Boolean);
        var unscanned = function(s) { return !s.signatureID || /^\?+$/.test(s.signatureID); };
        var farFits = function(b, other) {
            var sys = tripwire.systems[other.systemID] && appData.systems[other.systemID];
            if (sys) { return B.fits(b, sys, c, appData.systems, appData.regions); }
            return other.systemID == null || !b.destination || appData.genericSystemTypes[other.systemID] === b.destination;
        };
        var findLocal = function(b) {
            if (b.id[0] === "???") { return null; }
            var exact = local.filter(function(s) { return norm(s.signatureID) === b.id.join(""); });
            if (exact.length) { return exact[0]; }
            var prefix = local.filter(function(s) { return norm(s.signatureID) === b.id[0]; });
            return prefix.length === 1 ? prefix[0] : null;
        };
        var claimed = {};

        Object.keys(merged).forEach(function(key) {
            var b = merged[key], sig = findLocal(b), sigID = b.id[0] === "???" ? null : b.id.join("");

            if (b.type !== "Wormhole") {
                if (sig && sig.type === "wormhole") {
                    // "ABC-123 A31" on a scanned hole: the connection takes the name.
                    var named = b.type === "Unknown" && b.name && b.name !== sig.name ? connections.filter(function(x) { return x.local.id == sig.id; })[0] : null;
                    if (named) {
                        payload.signatures.update.push({
                            "wormhole": {"id": named.hole.id, "type": named.hole.type, "parent": named.hole.parent, "life": named.hole.life, "mass": named.hole.mass},
                            "signatures": [
                                {"id": named.local.id, "signatureID": named.local.signatureID, "systemID": viewingSystemID, "type": "wormhole", "name": b.name},
                                {"id": named.other.id, "signatureID": named.other.signatureID, "systemID": named.other.systemID, "type": "wormhole", "name": named.other.name}
                            ]
                        });
                        undo.push({"wormhole": named.hole, "signatures": [named.local, named.other]});
                    }
                } else if (sig) {
                    var type = b.type === "Unknown" ? (sig.type || "unknown") : b.type.toLowerCase();
                    if (type !== sig.type || (b.name && b.name !== sig.name) || (sigID && norm(sig.signatureID) !== sigID)) {
                        payload.signatures.update.push({"id": sig.id, "signatureID": sigID || sig.signatureID, "systemID": viewingSystemID, "type": type, "name": b.name || sig.name, "lifeLength": type === "wormhole" ? signatureLife.becomingWormhole(sig) : lifeLength});
                        undo.push(sig);
                    }
                } else if (!sig && sigID) {
                    payload.signatures.add.push({"signatureID": sigID, "systemID": viewingSystemID, "type": b.type === "Unknown" ? "unknown" : b.type.toLowerCase(), "name": b.name, "lifeLength": signatureLife.forType(b.type)});
                }
                return;
            }

            var conn = sig ? connections.filter(function(x) { return x.local.id == sig.id; })[0] : null;
            if (!conn && (!sig || unscanned(sig))) {
                var fit = connections.filter(function(x) { return unscanned(x.local) && !claimed[x.hole.id] && farFits(b, x.other); });
                if (fit.length === 1) { conn = fit[0]; }
                else if (b.id[0] === "???" && fit.length > 1) { return; }   // never guess between connections
            }
            var far = B.farSide(b, c, appData.systems, appData.regions, appData.genericSystemTypes);

            if (conn) {
                claimed[conn.hole.id] = true;
                var otherKnown = !!tripwire.systems[conn.other.systemID];
                payload.signatures.update.push({
                    "wormhole": {"id": conn.hole.id, "type": conn.hole.type, "parent": conn.hole.parent,
                        "life": B.stricter(B.LIFE_ORDER, conn.hole.life || "stable", b.life), "mass": B.stricter(B.MASS_ORDER, conn.hole.mass || "stable", b.mass)},
                    "signatures": [
                        {"id": conn.local.id, "signatureID": sigID || conn.local.signatureID, "systemID": viewingSystemID, "type": "wormhole", "name": conn.local.name},
                        {"id": conn.other.id, "signatureID": conn.other.signatureID, "systemID": otherKnown || far == null ? conn.other.systemID : far, "type": "wormhole", "name": conn.other.name, "bookmark": b.hint || conn.other.bookmark}
                    ]
                });
                undo.push({"wormhole": conn.hole, "signatures": [conn.local, conn.other]});
                return;
            }

            var pair = {
                "wormhole": {"type": null, "parent": "initial", "life": b.life || "stable", "mass": b.mass || "stable"},
                "signatures": [
                    {"signatureID": sigID || "???", "systemID": viewingSystemID, "type": "wormhole", "name": sig ? sig.name : undefined, "lifeLength": sig ? signatureLife.becomingWormhole(sig) : holeLife},
                    {"signatureID": null, "systemID": far, "type": "wormhole", "bookmark": b.hint, "lifeLength": holeLife}
                ]
            };
            if (sig) {   // a site signature that turns out to be a hole
                pair.signatures[0].id = sig.id;
                payload.signatures.update.push(pair);
                undo.push(sig);
            } else {
                payload.signatures.add.push(pair);
            }
        });
    };

    // Unidentified wormhole signatures in the viewed system, with their far side.
    this.pasteSignatures.placeholders = function() {
        var out = [];
        $.each(tripwire.client.wormholes || {}, function(_, wh) {
            if (wh.type === "GATE") { return; }
            var a = tripwire.client.signatures[wh.initialID], b = tripwire.client.signatures[wh.secondaryID];
            if (!a || !b) { return; }
            var local = a.systemID == viewingSystemID ? a : (b.systemID == viewingSystemID ? b : null);
            if (!local || (local.signatureID && local.signatureID !== "???")) { return; }
            out.push({wormhole: wh, local: local, other: local === a ? b : a});
        });
        return out;
    };

    this.pasteSignatures.describePlaceholder = function(p) {
        var sys = tripwire.systems[p.other.systemID];
        var where = sys ? sys.name + (appData.systems[p.other.systemID] && appData.systems[p.other.systemID].class ? " (C" + appData.systems[p.other.systemID].class + ")" : "")
                        : (appData.genericSystemTypes[p.other.systemID] || "unknown destination");
        var type = p.wormhole.type && p.wormhole.type !== "????" ? " \u00b7 " + p.wormhole.type : "";
        var life = tripwire.wormholeState ? " \u00b7 " + tripwire.wormholeState.lifeState(p.wormhole, p.local).label : "";
        return "\u2192 " + where + type + life;
    };

    // Turn a chosen match into one update (placeholder takes the scanned id)
    // and drop the scanned hole's add.
    this.pasteSignatures.merge = function(payload, undo, pending, p) {
        var i = payload.signatures.add.indexOf(pending.add);
        if (i !== -1) { payload.signatures.add.splice(i, 1); }
        payload.signatures.update.push({
            "wormhole": {"id": p.wormhole.id, "type": p.wormhole.type, "life": p.wormhole.life, "mass": p.wormhole.mass},
            "signatures": [
                {"id": p.local.id, "signatureID": pending.signatureID, "systemID": viewingSystemID, "type": "wormhole", "name": p.local.name},
                {"id": p.other.id, "signatureID": p.other.signatureID, "systemID": p.other.systemID, "type": "wormhole", "name": p.other.name}
            ]
        });
        undo.push({"wormhole": p.wormhole, "signatures": [p.local, p.other]});
    };

    this.pasteSignatures.matchDialog = function(pending, placeholders, payload, undo) {
        var $d = $("#dialog-match-holes"), $rows = $("#matchHolesRows").empty();
        var systemName = tripwire.systems[viewingSystemID] ? tripwire.systems[viewingSystemID].name : "this system";
        $("#matchHolesLead").text(systemName + " has " + placeholders.length + (placeholders.length === 1 ? " auto-mapped connection with no scanned id" : " auto-mapped connections with no scanned id") + ". Which of these is which?");
        pending.forEach(function(item, idx) {
            $("<span class='match-sig'></span>").text(formatSignatureID(item.signatureID)).appendTo($rows);
            var $sel = $("<select></select>").attr("data-pending", idx).appendTo($rows);
            $("<option value=''></option>").text("New connection").appendTo($sel);
            placeholders.forEach(function(p) { $("<option></option>").val(String(p.wormhole.id)).text(tripwire.pasteSignatures.describePlaceholder(p)).appendTo($sel); });
            // One scanned hole and one placeholder: almost certainly the same hole.
            if (pending.length === 1 && placeholders.length === 1) { $sel.val(String(placeholders[0].wormhole.id)); }
        });
        // A placeholder can be claimed once.
        $rows.off("change").on("change", "select", function() {
            var taken = {};
            $rows.find("select").each(function() { if (this.value) { taken[this.value] = (taken[this.value] || 0) + 1; } });
            $rows.find("select").each(function() {
                var mine = this.value;
                $(this).find("option").each(function() { this.disabled = !!(this.value && this.value !== mine && taken[this.value]); });
            });
        }).find("select").first().trigger("change");

        if (!$d.hasClass("ui-dialog-content")) {
            $d.dialog({
                resizable: false, minHeight: 0, width: 460, modal: true,
                dialogClass: "dialog-noeffect ui-dialog-shadow",
                buttons: {
                    Import: function() {
                        var state = $d.data("match");
                        $rows.find("select").each(function() {
                            var item = state.pending[parseInt($(this).attr("data-pending"), 10)];
                            var p = this.value ? state.placeholders.filter(function(c) { return String(c.wormhole.id) === String(this.value); }.bind(this))[0] : null;
                            if (item && p) { tripwire.pasteSignatures.merge(state.payload, state.undo, item, p); }
                        });
                        $d.dialog("close");
                        tripwire.pasteSignatures.submit(state.payload, state.undo);
                    },
                    Cancel: function() { $d.dialog("close"); processing = false; }
                },
                open: function() { $d.parent().find(".ui-dialog-buttonpane button:contains('Import')").first().focus(); }
            });
        }
        $d.data("match", {pending: pending, placeholders: placeholders, payload: payload, undo: undo});
        $d.dialog("open");
    };

    this.pasteSignatures.submit = function(payload, undo) {
        if (payload.signatures.add.length || payload.signatures.update.length) {
            var success = function(data) {
                if (data.resultSet && data.resultSet[0].result == true) {
                    $("#undo").removeClass("disabled");

                    if (data.results) {
                        if (viewingSystemID in tripwire.signatures.undo) {
                            tripwire.signatures.undo[viewingSystemID].push({action: "add", signatures: data.results});
                        } else {
                            tripwire.signatures.undo[viewingSystemID] = [{action: "add", signatures: data.results}];
                        }
                    }

                    if (undo.length) {
                        if (viewingSystemID in tripwire.signatures.undo) {
                            tripwire.signatures.undo[viewingSystemID].push({action: "update", signatures: undo});
						} else {
                            tripwire.signatures.undo[viewingSystemID] = [{action: "update", signatures: undo}];
						}
                    }

                    sessionStorage.setItem("tripwire_undo", JSON.stringify(tripwire.signatures.undo));
                }
            }

            var always = function(data) {
                processing = false;
            }

            tripwire.refresh('refresh', payload, success, always);
        } else {
            processing = false;
        }
    }

    this.pasteSignatures.init = function() {
        $(document).keydown(function(e)	{
            if ((e.metaKey || e.ctrlKey) && (e.keyCode == 86 || e.keyCode == 91) && !processing) {
                // Do not steal a normal paste from anything the user can edit.
                // Notes are a contenteditable div, not a textarea; moving focus
                // to #clipboard here made the importer eat the note text.
                if (isInTextField(e.target)) return;
				
                $("#clipboard").focus();
            }
        });

        $("body").on("click", "#fullPaste", function(e) {
            e.preventDefault();

            var paste = $(this).data("paste").split("\n");
            var pasteIDs = [];
            var removes = [];
            var undo = [];

            for (var i in paste) {
                if (scan = rowParse(paste[i])) {
                    pasteIDs.push((scan.id[0] + scan.id[1]).toLowerCase());
                }
            }

            for (var i in tripwire.client.signatures) {
                var signature = tripwire.client.signatures[i];

                if (signature.systemID == viewingSystemID && signature.signatureID && $.inArray(signature.signatureID.toLowerCase(), pasteIDs) === -1 && signature.signatureID !== "???") {
                    if (signature.type == "wormhole") {
                        var wormhole = $.map(tripwire.client.wormholes, function(wormhole) { if (wormhole.initialID == signature.id || wormhole.secondaryID == signature.id) return wormhole; })[0] || {};
                        var otherSignature = wormhole.id ? (signature.id == wormhole.initialID ? tripwire.client.signatures[wormhole.secondaryID] : tripwire.client.signatures[wormhole.initialID]) : {};
                        if (wormhole.type !== "GATE") {
                            removes.push(wormhole);
                            undo.push({"wormhole": wormhole, "signatures": [signature, otherSignature]});
                        }
                    } else {
                        removes.push(signature.id);
                        undo.push(signature);
                    }
                }
            }

            if (removes.length > 0) {
                var payload = {"signatures": {"remove": removes}};

                var success = function(data) {
                    if (data.resultSet && data.resultSet[0].result == true) {
                        $("#undo").removeClass("disabled");
                        if (viewingSystemID in tripwire.signatures.undo) {
                            tripwire.signatures.undo[viewingSystemID].push({action: "remove", signatures: undo});
                        } else {
                            tripwire.signatures.undo[viewingSystemID] = [{action: "remove", signatures: undo}];
                        }

                        sessionStorage.setItem("tripwire_undo", JSON.stringify(tripwire.signatures.undo));
                    }
                }

                tripwire.refresh('refresh', payload, success);
            }
        });

        $("#clipboard").on("paste", function(e) {
            e.preventDefault();
            var paste = window.clipboardData ? window.clipboardData.getData("Text") : (e.originalEvent || e).clipboardData.getData('text/plain');

            $("#clipboard").blur();
            tripwire.pasteSignatures.ingest(paste);
        });
    }

    // Rows of a paste that are bookmarks, not scanner results.
    this.pasteSignatures.bookmarkCount = function(text) {
        var convention = tripwire.pasteSignatures.convention();
        return String(text || "").split("\n").filter(function(row) { return !rowParse(row) && tripwire.bookmarks.parse(row, convention); }).length;
    };

    // Every way in (Ctrl-V, the Paste button, a paste into a field) ends
    // here: say what was read, then parse it.
    this.pasteSignatures.ingest = function(text) {
        var marks = tripwire.pasteSignatures.bookmarkCount(text);
        var scans = String(text || "").split("\n").filter(function(row) { return rowParse(row); }).length;
        if (marks) {
            // Bookmarks are not a full scan: never offer to delete what they leave out.
            Notify.trigger(marks === 1 ? "Bookmark read" : marks + " bookmarks read");
        } else if (!scans) {
            // Nothing read: offering to delete "missing" sigs would offer to delete them all.
            Notify.trigger("Nothing here looked like scanner results or bookmarks.");
        } else {
            Notify.trigger("Paste detected<br/>(<a id='fullPaste' href=''>Click to delete missing sigs</a>)");
            $("#fullPaste").data("paste", text);
        }
        tripwire.pasteSignatures.parsePaste(text);
    };

    this.pasteSignatures.init();
}
tripwire.pasteSignatures();
