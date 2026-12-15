$("body").on("click", "a[href^='.?system=']", function(e) {
	e.preventDefault();

	var system = $(this).attr("href").replace(".?system=", "");
	var systemID = Object.index(tripwire.systems, "name", system);

	tripwire.systemChange(systemID);
});

$("body").on("submit", "#systemSearch", function(e) {
	e.preventDefault();

	var system = $(this).find("[name='system']").val();
	var systemID = Object.index(tripwire.systems, "name", system, true) || false;

	if (systemID !== false) {
		tripwire.systemChange(systemID);
		$(this).find("[name='system']").val("");
		$("#search").click();
	}
});

$("body").on("click", "#undo:not(.disabled)", function() {
	tripwire.undo();
});

$("body").on("click", "#redo:not(.disabled)", function() {
	tripwire.redo();
});

// Bind class=copy to copy the text of the previous element
$(".copy").on('click', function(e) {
	e.preventDefault();
	const source = e.target.previousElementSibling;
	if(source) { navigator.clipboard.writeText(source.innerText); }
	else { console.warn('Copy event couldn\'t find a source', e); }
});

// Chain map zooming (Gets funky if you push things too far)
$("#chainParent").on("wheel", function(e) {
	if(!(options.chain.scrollWithoutCtrl || e.ctrlKey)) { return; }
	e.preventDefault();
	var zoom = parseFloat($("#chainParent").css("zoom")) || 1.0;
	var min = 0.6;
	var max = 2.0;

    if (e.originalEvent.wheelDelta / 120 > 0 && zoom < max) {
		$("#chainParent").css("zoom", zoom + 0.1);
    } else if (e.originalEvent.wheelDelta / 120 < 0 && zoom > min) {
		$("#chainParent").css("zoom", zoom - 0.1);
    }

	// Save options
	options.chain.zoom = parseFloat($("#chainParent").css("zoom"));
	options.saveDelay(2000);
	chainZoomButton();
});

// Reset zoom is visible whenever the map is not at 1.0 -- including a zoom
// restored from the account at load. It used to fade in on the wheel and
// fade out three seconds later, so a saved zoom had no way back.
function chainZoomButton() {
	var zoom = parseFloat($("#chainParent").css("zoom")) || 1.0;
	$("#chain-zoom-reset").toggleClass("hidden", Math.abs(zoom - 1) < 0.01).css("display", "");
}
$(function() { setTimeout(chainZoomButton, 500); });

$("#chain-zoom-reset").on("click", function() {
	$("#chainParent").css("zoom", 1);
	options.chain.zoom = 1;
	options.saveDelay(2000);
	chainZoomButton();
});

/** Is a keyboard event on this target in a text field, so we should let the default action proceed?
Check activeElement too because some events are reported on the document body */
function isInTextField(target) {
        var $t = $(target);
        if ($t.closest("input, textarea, select, [contenteditable=true], [role='dialog'], .ui-dialog, .cke").length > 0) { return true; }
        var active = document.activeElement;
        return !!(active && active !== target && (active.isContentEditable || $(active).is("input, textarea, select")));	
}

$(document).keydown(function(e)	{
	//Abort - user is in input or textarea
	if (isInTextField(e.target)) return;

	// Ctrl key hooks
	if (e.metaKey || e.ctrlKey) {

		if (e.keyCode === 89 && !$("#redo").hasClass("disabled")) {
			// Ctrl-y redo hook
			e.preventDefault();
			$("#redo").click();
			Notify.trigger("Redoing last undo");
		} else if (e.keyCode === 90 && !$("#undo").hasClass("disabled")) {
			// Ctrl-z undo hook
			e.preventDefault();
			$("#undo").click();
			Notify.trigger("Undoing last action");
		} else if (e.keyCode === 65) {
			// Ctrl-a select all (signatures) hook
			e.preventDefault();
			$("#sigTable tbody tr").addClass("selected");
			$("#signaturesWidget #delete-signature").trigger("delete:refresh");
		} else if (e.keyCode === 67) {
			// Ctrl-c copy selected signatures hook
			if (window.getSelection().toString() === "") {
				var output = "";
				$("#sigTable tbody tr.selected").each(function(row) {
					var signature = tripwire.client.signatures[$(this).data("id")];
					var row = [];

					if (signature.signatureID) {
						row.push(signature.signatureID.substring(0, 3).toUpperCase() + "-" + (signature.signatureID.substring(3, 6) || "###"));
					} else {
						row.push("null");
					}

					row.push(signature.type);
					if (signature.type === "wormhole") {
						var wormhole = $.map(tripwire.client.wormholes, function(wormhole) { if (wormhole.initialID == signature.id || wormhole.secondaryID == signature.id) return wormhole; })[0];
						var otherSignature = signature.id == wormhole.initialID ? tripwire.client.signatures[wormhole.secondaryID] : tripwire.client.signatures[wormhole.initialID];
						row.push(wormhole.type || "null" );
						row.push(tripwire.systems[signature.systemID] ? tripwire.systems[signature.systemID].name : appData.genericSystemTypes[signature.systemID]);
						row.push(tripwire.systems[otherSignature.systemID] ? tripwire.systems[otherSignature.systemID].name : appData.genericSystemTypes[otherSignature.systemID]);
						row.push(wormhole.life);
						row.push(wormhole.mass);
					} else {
						row.push(signature.name);
					}

					row.push(signature.createdByName);
					row.push(signature.lifeTime);
					row.push(signature.lifeLength);
					row.push(signature.lifeLeft);
					row.push(signature.modifiedByName);
					row.push(signature.modifiedTime);
					output += row.join(options.signatures.copySeparator) + "\r\n";
				});
				$("#clipboard").text(output);
				$("#clipboard").focus();
				$("#clipboard").select();
			}
		}
	} else {
		// delete key keyhooks
		if (e.keyCode == 46 && $("#sigTable tr.selected").length > 0) {
			$("#delete-signature").click();
		}
	}
});

// $("#APIclock").knob({angleArc: 359.9, height: 20, width: 20, max: 60, readOnly: true, displayInput: false, fgColor: "#CCC", bgColor: "#666"});

$("#follow").click(function(e) {
	e.preventDefault();

	if ($(this).hasClass("active"))
		$(this).removeClass("active");
	else
		$(this).addClass("active");

	options.buttons.follow = $(this).hasClass("active");
	options.save();
})

$("#show-viewing").click(function() {
	if ($(this).hasClass("active"))
		$(this).removeClass("active");
	else
		$(this).addClass("active");

	chain.redraw();

	options.buttons.chainWidget.viewing = $(this).hasClass("active");
	options.save();
});

$("#show-favorite").click(function() {
	if ($(this).hasClass("active"))
		$(this).removeClass("active");
	else
		$(this).addClass("active");

	chain.redraw();

	options.buttons.chainWidget.favorites = $(this).hasClass("active");
	options.save();
});

$("#system-favorite").click(function() {
	if ($(this).hasClass("active")) {
		$(this).removeClass("active").attr("data-icon", "star-empty");

		options.favorites.splice(options.favorites.indexOf(parseInt(viewingSystemID)), 1);
	} else {
		$(this).attr("data-icon", "star").addClass("active");

		options.favorites.push(parseInt(viewingSystemID));
	}

	if ($("#show-favorite").hasClass("active"))
		chain.redraw();

	options.save();
});

// The favorites list opens under its button. It was placed with right: 17px
// against the whole grid, which suited the old layout (the buttons sat at the
// System panel's top right); with them at its bottom left the list opened at
// the far right of the page, under the Routes panel, heading only (James).
// It lives at the top of the page, fixed by its button: inside the System
// panel it was clipped by it, and its neighbour, the Signatures panel, drew
// over it (each panel is its own stacking layer).
const favoriteList = {
	panel: document.getElementById('favorite-panel'),
	toggle: document.getElementById('favorite-dropdown-toggle'),
	isOpen: function() { return this.panel.style.display !== 'none'; },
	open: function() {
		document.getElementById('favorite-panel-wrapper').innerHTML = options.favorites.length == 0 ? '<p>You have no favorites. Use the star to add a system.</p>'
			: options.favorites.map(function(f) {
				const systemInfo = systemAnalysis.analyse(f);
				return '<p>' + systemRendering.renderSystem(systemInfo) + '</p>';
			}).join('\n');
		if (this.panel.parentNode !== document.body) { document.body.appendChild(this.panel); }
		this.panel.style.display = '';
		this.place();
	},
	close: function() { this.panel.style.display = 'none'; },
	// The UI scale is a zoom on the body: rects are in screen pixels, a
	// position written to the page is zoomed again
	place: function() {
		const s = uiScale(), t = this.toggle.getBoundingClientRect(), p = this.panel.style;
		const below = window.innerHeight - t.bottom - 8, above = t.top - 8;
		p.position = 'fixed'; p.right = 'auto'; p.zIndex = 40;
		p.left = Math.max(4, Math.min(t.left, window.innerWidth - this.panel.offsetWidth * s - 4)) / s + 'px';
		if (below >= Math.min(240, this.panel.offsetHeight * s) || below >= above) {
			p.top = (t.bottom + 4) / s + 'px'; p.bottom = 'auto'; p.maxHeight = below / s + 'px';
		} else {
			p.top = 'auto'; p.bottom = (window.innerHeight - t.top + 4) / s + 'px'; p.maxHeight = above / s + 'px';
		}
	}
};
$('#favorite-dropdown-toggle').click(function() {
	favoriteList.isOpen() ? favoriteList.close() : favoriteList.open();
});
// It stays with its button: a click elsewhere, a resize, or a scroll of the
// page under it closes it
document.addEventListener('click', function(e) {
	if (favoriteList.isOpen() && !favoriteList.panel.contains(e.target) && !favoriteList.toggle.contains(e.target)) { favoriteList.close(); }
}, true);
document.addEventListener('scroll', function(e) {
	if (favoriteList.isOpen() && !favoriteList.panel.contains(e.target)) { favoriteList.close(); }
}, true);
window.addEventListener('resize', function() { if (favoriteList.isOpen()) { favoriteList.close(); } });

$("#search").click(function(e) {
	$("#searchSpan").toggle();

	if ($(this).hasClass("active")) {
		$(this).removeClass("active");
		if (tripwire.client.EVE && tripwire.client.EVE.systemName)
			$("#currentSpan").show();
	} else {
		$(this).addClass("active");
		$("#currentSpan").hide();

		$("#searchSpan input[name=system]").focus().select();
	}
});

// The header system picker is a transient filter, not a form users should
// have to dismiss separately. jQuery UI closes only its suggestion popup on
// Escape, and selecting a suggestion ordinarily just fills the input. Close
// the whole picker on Escape and submit a selected system immediately.
$("body").on("keydown", "#searchSpan input.systemsAutocomplete", function(e) {
	if (e.key === "Escape" && $("#search").hasClass("active")) {
		e.preventDefault();
		$("#search").trigger("click");
	}
});

$("body").on("inlinecompleteselect", "#searchSpan input.systemsAutocomplete", function(e, ui) {
	e.preventDefault();
	$(this).val(ui.item.value).closest("form").trigger("submit");
});

$("#toggle-automapper").click(function(e) {
	e.preventDefault();

	if ($(this).hasClass("active")) {
		$(this).removeClass("active");
	} else {
		$(this).addClass("active");
	}

	options.buttons.signaturesWidget.autoMapper = $(this).hasClass("active");
	options.save();
});

$("#user").click(function(e) {
	e.preventDefault();

	if ($(this).hasClass("active")) {
		$(this).removeClass("active");

		$("#login > #panel").css({display: "none"});

		//$("#wrapper").unbind("click");
	} else {
		$(this).addClass("active");

		$("#login > #panel").css({display: "inline"});
		$("#loginForm input[name=username]").focus().select();
	}
});
$("#wrapper").click(function(e) { // Click outside closes
	if(!(e.originalEvent && e.originalEvent.isInPanel)) {
		$("#login > #panel").css({display: "none"});
		$("#user").removeClass("active");
	}
});
$("#login").click(function(e) { // click inside doesn't
	if(e.originalEvent) { e.originalEvent.isInPanel = true; }
})


$("#logout").click(function() {
	window.location = "logout.php";
});

var Notify = new function() {
	this.trigger = function(content, color, stick, id) {
		var color = typeof(color) !== "undefined" ? color : "blue";
		var stick = typeof(stick) !== "undefined" ? stick : 10000;
		var id = typeof(id) !== "undefined" ? id : null;

		new jBox("Notice", {
			id: id,
			content: content,
			offset: {y: 35},
			animation: "flip",
			color: color,
			autoClose: stick
		});
	}
}

// Interface scale zooms <body> (applyUiScale). jBox measures the target and
// the window on screen, but writes the box's left and top inside <body>, in
// the body's own pixels, so at any scale but 100% every box landed off by the
// zoom: at 90% the voice button's tooltip opened on the button itself, took
// the pointer, closed, and opened again, a few times a second. While a box
// that lives in <body> is placed, it measures in the body's pixels too. Boxes
// inside the chain map place themselves (positionRelativeTo) and are left be.
;(function() {	// the leading ; because Notify above ends without one
	var place = jBox.prototype.position;
	jBox.prototype.position = function() {
		var z = uiScale();
		var host = this.wrapper ? this.wrapper.parent()[0] : $(this.options.appendTo)[0];
		if (z === 1 || host !== document.body) { return place.apply(this, arguments); }
		var fn = $.fn, saved = {offset: fn.offset, outerWidth: fn.outerWidth, outerHeight: fn.outerHeight, scrollTop: fn.scrollTop, scrollLeft: fn.scrollLeft};
		// Getters only: a call that sets a value passes through untouched.
		var forWindow = function(get) { return function() { var v = get.apply(this, arguments); return !arguments.length && this[0] === window ? v / z : v; }; };
		fn.offset = function() { var o = saved.offset.apply(this, arguments); return arguments.length || !o ? o : {top: o.top / z, left: o.left / z}; };
		fn.outerWidth = forWindow(saved.outerWidth);
		fn.outerHeight = forWindow(saved.outerHeight);
		fn.scrollTop = forWindow(saved.scrollTop);
		fn.scrollLeft = forWindow(saved.scrollLeft);
		try { return place.apply(this, arguments); }
		finally { $.extend(fn, saved); }
	};
})();

// Init valdiation tooltips
var ValidationTooltips = new jBox("Tooltip", {
	trigger: null,
	addClass: "validation-tooltip",
	animation: "flip",
	fade: 0
});

// The page's own shortcut badges and tooltips, with the pilot's own key. Here,
// not beside shortcutLabel() in helpers.js: the unit tests load that file
// with no page.
document.querySelectorAll("kbd").forEach(function(el) { el.textContent = shortcutLabel(el.textContent); });
document.querySelectorAll("[data-tooltip*='Ctrl+']").forEach(function(el) { el.setAttribute("data-tooltip", shortcutLabel(el.getAttribute("data-tooltip"))); });

var Tooltips = new jBox("Tooltip", {
	attach: $("[data-tooltip]"),
	getContent: "data-tooltip",
	addClass: "hint-tooltip",	// plain text, nothing to click: see jbox.css
	position: {x: "right", y: "center"},
	outside: "x"
});

var SystemActivityToolTips = new jBox("Tooltip", {
	addClass: "hint-tooltip",	// closes as the pointer leaves its target: nothing to reach
	getContent: "data-tooltip",
	position: {y: "bottom"},
	appendTo: $("#chainMap"),
	reposition: true,
	repositionOnOpen: true,
	createOnInit: true,
	onOpen: function() {
		var targetPos = positionRelativeTo(this.target[0], document.getElementById('chainParent'));
		var nodePos = this.source.closest("[data-nodeid]").position();
		var parentPos = this.source.closest(".nodeActivity").position();
		var nodeHeight = this.source.closest("[data-nodeid]").height();
		// var nodeWidth = this.source.closest("[data-nodeid]").width();
		var tooltipWidth = this.container.parent().width();
		// var tooltipHeight = this.container.parent().height();

		this.options.position = {x: targetPos.left + 3 - tooltipWidth /2 , y: targetPos.top + this.target[0].offsetHeight};
	}
});

var WormholeRouteToolTips = new jBox("Tooltip", {
	addClass: "hint-tooltip",	// closes as the pointer leaves its target: nothing to reach
	getContent: "data-tooltip",
	position: {y: "bottom"},
	appendTo: $("#chainMap"),
	reposition: true,
	repositionOnOpen: true,
	createOnInit: true,
	onOpen: function() {
		var targetPos = positionRelativeTo(this.target[0], document.getElementById('chainParent'));
		var nodeHeight = this.source.closest("[data-nodeid]").height();
		// var nodeWidth = this.source.closest("[data-nodeid]").width();
		var tooltipWidth = this.container.parent().width();
		// var tooltipHeight = this.container.parent().height();
		
		this.options.position = {x: targetPos.left + 3 - tooltipWidth /2 , y: targetPos.top + this.target[0].offsetHeight};
	}
});

var WormholeTypeToolTips = new jBox("Tooltip", {
	addClass: "hint-tooltip",	// closes as the pointer leaves its target: nothing to reach
	attach: $("#chainMap .whEffect[data-icon]"),
	getContent: "data-tooltip",
	position: {x: "left", y: "center"},
	appendTo: $("#chainMap"),
	outside: "x",
	adjustDistance: 100,
	responsiveWidth: false,
	reposition: true,
	repositionOnOpen: true,
	createOnInit: true,
	onOpen: function() {
		var targetPos = positionRelativeTo(this.target[0], document.getElementById('chainParent'));
		var tooltipWidth = this.container.parent().width();

		this.options.position = {x: targetPos.left - tooltipWidth - 10, y: targetPos.top - 3};
	}
});

// The pilots box is drawn inside the scrolling chain map, so near the map's
// right or bottom edge it used to open past the visible area and get cut off:
// the names had loaded but nobody could see them. Open it to the right of the
// pilot count as before, but move it to the left, or up, when it would not
// fit. The pointer is hidden whenever the box has moved, since it would no
// longer point at the count.
var OCCUPIED_TIP_MARGIN = 6;		// px kept clear of the map's visible edge
var OCCUPIED_TIP_SIDE_WIDTH = 240;	// width assumed when choosing a side, so "Loading
									// pilots…" and the names open on the same side

// jBox lands a box a few pixels from the position asked for (its own offsets,
// the map's offset inside the scroll area). Measured once, then applied up front.
var occupiedTipOffset = {x: 0, y: 0};

function placeOccupiedTip(tooltip) {
	var parent = document.getElementById('chainParent');
	var target = tooltip.target[0];
	var targetPos = positionRelativeTo(target, parent);
	var wrapper = tooltip.wrapper;
	var width = wrapper.outerWidth(), height = wrapper.outerHeight();
	var visible = {
		left: parent.scrollLeft + OCCUPIED_TIP_MARGIN,
		top: parent.scrollTop + OCCUPIED_TIP_MARGIN,
		right: parent.scrollLeft + parent.clientWidth - OCCUPIED_TIP_MARGIN,
		bottom: parent.scrollTop + parent.clientHeight - OCCUPIED_TIP_MARGIN
	};
	var x = targetPos.left + target.offsetWidth, y = targetPos.top - 3;
	var sideWidth = Math.max(width, OCCUPIED_TIP_SIDE_WIDTH);
	var moved = false;

	if (x + sideWidth > visible.right && targetPos.left - 10 - sideWidth >= visible.left) {
		x = targetPos.left - 10 - width;
		moved = true;
	}
	if (y + height > visible.bottom) {
		y = Math.max(visible.top, visible.bottom - height);
		moved = true;
	}
	if (moved) {
		x -= occupiedTipOffset.x;
		y -= occupiedTipOffset.y;
	}

	tooltip.options.position = {x: x, y: y};
	if (tooltip.pointer && tooltip.pointer.element) {
		tooltip.pointer.element.css('visibility', moved ? 'hidden' : '');
	}
	return {x: x, y: y, moved: moved};
}

// Put new content in the box and show it once, already in its final place.
// Drawing it first where it did not fit and then moving it made the box jump
// near the edges of the map.
function showOccupiedTip(tooltip, html) {
	var wrapper = tooltip.wrapper;
	wrapper.css('visibility', 'hidden');
	tooltip.setContent(html);
	var wanted = placeOccupiedTip(tooltip);
	tooltip.position();

	// Before jBox has shown the box (still inside onOpen) it can't be measured.
	if (wanted.moved && wrapper.is(':visible')) {
		var landed = positionRelativeTo(wrapper[0], document.getElementById('chainParent'));
		var dx = landed.left - wanted.x, dy = landed.top - wanted.y;
		if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1) {
			occupiedTipOffset = {x: occupiedTipOffset.x + dx, y: occupiedTipOffset.y + dy};
			tooltip.options.position = {x: wanted.x - dx, y: wanted.y - dy};
			tooltip.position();
		}
	}
	wrapper.css('visibility', '');
}

var OccupiedToolTips = new jBox("Tooltip", {
	addClass: "hint-tooltip",	// closes as the pointer leaves its target: nothing to reach
	pointer: "top:-3",
	position: {x: "right", y: "center"},
	appendTo: $("#chainMap"),
	outside: "x",
	minWidth: 100,
	animation: "move",
	adjustDistance: 100,
	responsiveWidth: false,
	reposition: true,
	repositionOnOpen: true,
	repositionOnContent: false,	// showOccupiedTip places the box itself
	createOnInit: true,
	onOpen: function() {
		var tooltip = this;
		const nodeElemJ = this.source.closest("[data-nodeid]");
		var systemID = nodeElemJ.data("nodeid");

		// Never a blank box: say what is happening until the names arrive, and
		// say so if they do not.
		showOccupiedTip(tooltip, "<span class='tip-muted'>Loading pilots\u2026</span>");

		$.ajax({
			url: "occupants.php",
			dataType: "JSON",
			data: "systemID="+systemID,
			cache: false
		}).fail(function() {
			showOccupiedTip(tooltip, "<span class='tip-muted'>Pilots unavailable</span>");
		}).done(function(data) {
			if (data && data.occupants && data.occupants.length) {
				var chars = "<table>";

				for (var x in data.occupants) {
					const occupant = data.occupants[x];
					chars += "<tr class='" + (occupant.online ? 'online' : 'offline') + "'><td>"+occupant.characterName+"</td><td style='padding-left: 10px;'>"+(occupant.shipTypeName?occupant.shipTypeName:"")+"</td></tr>";
				}

				chars += "</table>";
				showOccupiedTip(tooltip, chars);
			} else {
				showOccupiedTip(tooltip, "<span class='tip-muted'>No pilots here</span>");
			}
		});
	}
});

// The chain map's tooltips live inside #chainMap so they scroll with the map,
// but drawing the map replaces everything in #chainMap, their boxes included,
// and jBox appends a box only once. Without this every chain tooltip opens
// detached from the page after the first draw and shows nothing. Put the box
// back before it opens.
[SystemActivityToolTips, WormholeRouteToolTips, WormholeTypeToolTips, OccupiedToolTips].forEach(function(tip) {
	var open = tip.open;
	tip.open = function() {
		if (this.wrapper && !document.documentElement.contains(this.wrapper[0])) {
			this.wrapper.appendTo("#chainMap");
		}
		return open.apply(this, arguments);
	};
});

$("#chainTabs").sortable({
	items: "> .tab",
	axis: "x",
	delay: 150,
	tolerance: "pointer",
	containment: "parent",
	update: function(e, ui) {
		var result = $("#chainTabs").sortable("toArray");
		var newTabs = [];

		for (var x in result) {
			newTabs.push(options.chain.tabs[result[x]]);
			$("#chainTabs .tab:eq("+x+")").attr("id", x);
		}

		options.chain.active = $(".tab.current").index();
		options.chain.tabs = newTabs;
		options.save();
	}
});

$("#chainTabs").on("click", ".tab", function(e) {
	e.preventDefault();
	// Clicking the selected tab again deselects it: the map then roots at
	// whichever system you are viewing ("Following you" in the strip).
	chain.setActiveTab($(this).hasClass("current") ? null : $(this).index())
});
$("#chainTabs").attr("title", "Click a tab to root the map there. Click the selected tab again to follow the system you are viewing.");

$("#chainTabs").on("click", ".closeTab", function(e) {
	e.stopPropagation();
	var $tab = $(this).closest(".tab");

	$("#dialog-confirm #msg").text("This tab will be removed, are you sure?");
	$("#dialog-confirm").dialog("option", {
		buttons: {
			"Remove Tab": function() {
				var i = $tab.index();

				options.chain.active = $(".tab.current").index();
				options.chain.tabs.splice(i, 1);
				options.save();

				$tab.remove();
				if ($("#chainTabs .tab.current").length == 0) {
					$("#chainTabs .tab:last").click();
				}

				for (var x = 0, l = $("#chainTabs .tab").length; x < l; x++) {
					$("#chainTabs .tab:eq("+x+")").attr("id", x);
				}

				$(this).dialog("close");
			},
			Cancel: function() {
				$(this).dialog("close");
			}
		}
	}).dialog("open");
});

$("#newTab").on("click", function() {
	// check if dialog is open
	if (!$("#dialog-newTab").hasClass("ui-dialog-content")) {
		$("#dialog-newTab").dialog({
			resizable: false,
			minHeight: 0,
			width: 350,
			dialogClass: "dialog-noeffect ui-dialog-shadow",
			buttons: {
				OK: function() {
					$("#newTab_form").submit();
				},
				Cancel: function() {
					$(this).dialog("close");
				}
			},
			open: function() {
				$("#dialog-newTab .name").val(viewingSystem).focus();
				$("#dialog-newTab .sigSystemsAutocomplete").val(viewingSystem);
			},
			close: function() {
				ValidationTooltips.close();
			},
			create: function() {
				$("#dialog-newTab .sigSystemsAutocomplete").inlinecomplete({source: tripwire.aSigSystems, maxSize: 10, delay: 0, renderer: 'system'});

				$("#newTab_form").submit(function(e) {
					e.preventDefault();
					var $tab = $("#chainTab .tab").clone();
					var name = $("#dialog-newTab .name").val();
					var systemID = tripwire.getSystemIDsByNames($("#dialog-newTab .sigSystemsAutocomplete").val());
					var thera = $("#tabThera")[0].checked ? true : false;

					if (!name) {
						ValidationTooltips.open({target: $("#dialog-newTab .name")}).setContent("Must have a name!");
						return false;
					} else if (!systemID && $("#tabType1")[0].checked) {
						ValidationTooltips.open({target: $("#dialog-newTab .sigSystemsAutocomplete")}).setContent("Must have valid systems (comma separated if multiple)!");
						return false;
					} else if ($("#tabType2")[0].checked) {
						systemID = 0;
					}

					$tab.attr("id", $("#chainTabs .tab").length).find(".name").data("tab", systemID).text(name);
					options.chain.tabs.push({systemID: systemID, name: name, evescout: thera});
					options.save();

					$("#chainTabs").append($tab);

					$("#dialog-newTab").dialog("close");
				});

				$("#dialog-newTab .sigSystemsAutocomplete").click(function(e) {
					$("#dialog-newTab #tabType1").click();
				});
			}
		});
	} else if (!$("#dialog-newTab").dialog("isOpen")) {
		$("#dialog-newTab").dialog("open");
	}
});

// Fill the Edit Tab dialog from the tab it was opened for
function fillEditTab() {
	var tab = options.chain.tabs[$("#dialog-editTab").data("tab")];
	$("#dialog-editTab .name").val(tab.name).focus();
	$("#dialog-editTab .sigSystemsAutocomplete").val(tab.systemID != 0 ? lookupMultiple(tripwire.systems, 'name', tab.systemID) : "");
	tab.systemID != 0 ? $("#dialog-editTab #editTabType1")[0].checked = true : $("#dialog-editTab #editTabType2")[0].checked = true;
	$("#dialog-editTab #editTabThera")[0].checked = tab.evescout;
}

$("#chainTabs").on("click", ".editTab", function(e) {
	e.stopPropagation();

	// The pencil edits the tab it sits on, which need not be the selected one:
	// it shows on any tab under the pointer.
	$("#dialog-editTab").data("tab", $(this).closest(".tab").index());

	// check if dialog is open
	if (!$("#dialog-editTab").hasClass("ui-dialog-content")) {
		$("#dialog-editTab").dialog({
			resizable: false,
			minHeight: 0,
			width: 350,
			dialogClass: "dialog-noeffect ui-dialog-shadow",
			buttons: {
				OK: function() {
					$("#editTab_form").submit();
				},
				Cancel: function() {
					$(this).dialog("close");
				}
			},
			open: fillEditTab,
			close: function() {
				ValidationTooltips.close();
			},
			create: function() {
				$("#dialog-editTab .sigSystemsAutocomplete").inlinecomplete({source: tripwire.aSigSystems, renderer: 'system', maxSize: 10, delay: 0});

				$("#editTab_form").submit(function(e) {
					e.preventDefault();
					var i = $("#dialog-editTab").data("tab");
					var $tab = $("#chainTabs .tab").eq(i);
					var name = $("#dialog-editTab .name").val();
					var systemID = tripwire.getSystemIDsByNames($("#dialog-editTab .sigSystemsAutocomplete").val());
					var thera = $("#editTabThera")[0].checked ? true : false;

					if (!name) {
						ValidationTooltips.open({target: $("#dialog-editTab .name")}).setContent("Must have a name!");
						return false;
					} else if (!systemID && $("#editTabType1")[0].checked) {
						ValidationTooltips.open({target: $("#dialog-editTab .sigSystemsAutocomplete")}).setContent("Must have valid systems (comma separated if multiple)!");
						return false;
					} else if ($("#editTabType2")[0].checked) {
						systemID = 0;
					}

					$tab.attr("id", $("#chainTabs .tab").length).find(".name").data("tab", systemID).text(name);
					options.chain.tabs[i] = {systemID: systemID, name: name, evescout: thera};
					options.save();
					chain.redraw();

					tripwire.parse(tripwire.client, "refresh");

					//$("#chainTabs").append($tab);

					$("#dialog-editTab").dialog("close");
				});

				$("#dialog-editTab .sigSystemsAutocomplete").click(function(e) {
					$("#dialog-editTab #editTabType1").click();
				});
			}
		});
	} else if (!$("#dialog-editTab").dialog("isOpen")) {
		$("#dialog-editTab").dialog("open");
	} else {
		fillEditTab();	// already open, for another tab: show this one
	}
});

// Signature column context menu
$("#signaturesWidget #sigTable thead").contextmenu({
	delegate: "th.sortable",
	menu: "#signatureColumnMenu",
	position: function(event, ui) {
        return {my: "left top", at: "center", of: ui.target};
    },
	select: function(e, ui) {
		var col = $(ui.target).parent().parent().children().index($(ui.target).parent()) + 1;

		switch(col) {
			case 1:
				colName = "sigID";
				break;
			case 2:
				colName = "sigType";
				break;
			case 3:
				colName = "sigAge";
				break;
			case 4:
				colName = "leadsTo";
				break;
			case 5:
				colName = "sigLife";
				break;
			case 6:
				colName = "sigMass";
				break;
		}

		switch(ui.cmd) {
			case "leftAlign":
				$("#signaturesWidget #sigTable tbody td:nth-child("+ col +")").removeClass("centerAlign rightAlign").addClass("leftAlign");
				options.signatures.alignment[colName] = "leftAlign";
				break;
			case "centerAlign":
				$("#signaturesWidget #sigTable tbody td:nth-child("+ col +")").removeClass("leftAlign rightAlign").addClass("centerAlign");
				options.signatures.alignment[colName] = "centerAlign";
				break;
			case "rightAlign":
				$("#signaturesWidget #sigTable tbody td:nth-child("+ col +")").removeClass("centerAlign leftAlign").addClass("rightAlign");
				options.signatures.alignment[colName] = "rightAlign";
				break;
		}

		options.save();
	},
	beforeOpen: function(e, ui) {
		var col = $(ui.target).parent().parent().children().index($(ui.target).parent()) + 1;

		switch(col) {
			case 1:
				colName = "sigID";
				break;
			case 2:
				colName = "sigType";
				break;
			case 3:
				colName = "sigAge";
				break;
			case 4:
				colName = "leadsTo";
				break;
			case 5:
				colName = "sigLife";
				break;
			case 6:
				colName = "sigMass";
				break;
		}

		$(this).contextmenu("enableEntry", "leftAlign", true);
		$(this).contextmenu("enableEntry", "centerAlign", true);
		$(this).contextmenu("enableEntry", "rightAlign", true);

		$(this).contextmenu("enableEntry", options.signatures.alignment[colName], false);
	}
});

// Chain Map Context Menu
$("#chainParent").contextmenu({
	delegate: ".nodeSystem a",
	position: function(event, ui) {
        return {my: "left top-1", at: "right top", of: ui.target};
    },
	menu: "#chainMenu",
	show: {effect: "slideDown", duration: 150},
	select: function(e, ui) {
		const nodeElem = $(ui.target[0]).closest("[data-nodeid]");
		var id = nodeElem.data("nodeid");
		var row = nodeElem.attr("id").replace("node", "") -1;

		switch(ui.cmd) {
			case "showInfo":
				tripwire.esi.showInfo(id, options.tracking.active);
				break;
			case "setDest":
				tripwire.routesPanel.stopFollowing("you set another destination");
				tripwire.esi.setDestination(id, options.tracking.active, true);
				break;
			case "addWay":
				tripwire.routesPanel.stopFollowing("you set another destination");
				tripwire.esi.setDestination(id, options.tracking.active, false);
				break;
			case "setDestAll":
			case "addWayAll":
				tripwire.routesPanel.stopFollowing("you set another destination");
				for(const characterId in tripwire.esi.characters) {
					tripwire.esi.setDestination(id, characterId, ui.cmd == "setDestAll");
				}
				break;
			case "showMap":
				// CCPEVE.showMap(id);
				break;
			case "red":
				nodeElem.hasClass("redNode") ? $(this).contextmenu("removeFlare", id, ui) : $(this).contextmenu("setFlare", id, ui.cmd, ui);
				break;
			case "yellow":
				nodeElem.hasClass("yellowNode") ? $(this).contextmenu("removeFlare", id, ui) : $(this).contextmenu("setFlare", id, ui.cmd, ui);
				break;
			case "green":
				nodeElem.hasClass("greenNode") ? $(this).contextmenu("removeFlare", id, ui) : $(this).contextmenu("setFlare", id, ui.cmd, ui);
				break;
			case "flare": 
				$("#dialog-flare").data("systemID", id).data('copyNode', nodeElem[0].cloneNode(true)).dialog("open");
				break;			
			case "mass":
				$("#dialog-mass").data("id", nodeElem.data("sigid")).data("systemID", id).dialog("open");
				break;
			case "ping":
				$("#dialog-ping").data("id", nodeElem.data("sigid") || null).data("systemID", id).dialog("open");
				break;
			case "collapse":
				var toggle = options.chain.tabs[options.chain.active] ? ($.inArray(id, options.chain.tabs[options.chain.active].collapsed) == -1 ? true : false) : true;
				chain.renderer.collapse(id, toggle);
				break;
			case "route":
				if (tripwire.routesPanel) { tripwire.routesPanel.toggleDestination(id); }
				break;
			case "copySystemName": 
				const systemName = tripwire.systems[id].name;
				navigator.clipboard.writeText(systemName); 
				break;
			case "makeTab":
				const existingTabIndex = Object.index(options.chain.tabs, 'systemID', '' + id, false);
				if(undefined !== existingTabIndex) {
					chain.setActiveTab(existingTabIndex);
				} else {
					const systemName = tripwire.systems[id].name;
					options.chain.tabs.push({systemID: '' + id, name: systemName});
					var newTab = $("#chainTab .tab").clone();
					newTab.attr('id', options.chain.tabs.length - 1).find(".name").data("tab", id).text(systemName);
					$("#chainTabs").append(newTab);
					chain.setActiveTab(options.chain.tabs.length - 1);
				}
				break;
		}
	},
	beforeOpen: function(e, ui) {
		var wormholeID = $(ui.target[0]).closest("[data-nodeid]").data("sigid") || null;
		var systemID = $(ui.target[0]).closest("[data-nodeid]").data("nodeid");
		const systemName = tripwire.systems[systemID].name;

		// Add check for k-space
		if (tripwire.systems[systemID].class || !tripwire.esi.characters[options.tracking.active]) {
			$(this).contextmenu("enableEntry", "setDest", false);
			$(this).contextmenu("enableEntry", "addWay", false);
			$(this).contextmenu("enableEntry", "setDestAll", false);
			$(this).contextmenu("enableEntry", "addWayAll", false);
			$(this).contextmenu("enableEntry", "showMap", false);
		} else {
			$(this).contextmenu("enableEntry", "setDest", true);
			$(this).contextmenu("enableEntry", "addWay", true);
			$(this).contextmenu("enableEntry", "setDestAll", true);
			$(this).contextmenu("enableEntry", "addWayAll", true);
			$(this).contextmenu("enableEntry", "showMap", false);
		}
		
		// Add check for in-sig
		if (wormholeID) {
			$(this).contextmenu("enableEntry", "mass", true);
		} else {
			$(this).contextmenu("enableEntry", "mass", false);
		}
		
		// Add check for tab validity
		const existingTab = Object.find(options.chain.tabs, 'systemID', '' + systemID, false);
		$('#makeTabMenuItem').text((existingTab ? 'View Tab' : 'Make Tab') + ' for ' + systemName );
		$('#copySystemNameMenuItem').text('Copy "' + systemName + '"');
		$('#routeMenuItem').text(tripwire.routesPanel && tripwire.routesPanel.has(systemID) ? 'Remove from routes' : 'Add to routes');
	},
	create: function(e, ui) {
		// Fix some bad CSS from jQuery Position
		const menuElem = document.getElementById('chainMenu');
		$(menuElem).css("width", "auto");
		$(menuElem).find(".ui-front").css("width", "auto");
		$(menuElem).find(".ui-front").css("position", "");
	}
});

/** Format a signature ID like abc123 as ABC-123 for user display */
function formatSignatureID(signatureID) {
	return (!signatureID) ? '???-###' :
		(signatureID.length >= 3 ? signatureID.substring(0, 3).toUpperCase() : '') + "-" + (signatureID.length == 6 ? signatureID.substring(3, 6) : "###");
}

// Used to generate eve-survival guide link
function linkSig(sigName) {
	var wormholeSignatures = [
		// Ore sites
		"Average Frontier Deposit",
		"Unexceptional Frontier Deposit",
		"Common Perimeter Deposit",
		"Exceptional Core Deposit",
		"Infrequent Core Deposit",
		"Unusual Core Deposit",
		"Rarified Core Deposit",
		"Isolated Core Deposit",
		"Ordinary Permiter Deposit",
		"Uncommon Core Deposit",

		// Gas Sites
		"Barren Perimeter Reservoir",
		"Minor Perimeter Reservoir",
		"Ordinary Perimeter Reservoir",
		"Sizeable Perimeter Reservoir",
		"Token Perimeter Reservoir",
		"Bountiful Frontier Reservoir",
		"Vast Frontier Reservoir",
		"Instrumental Core Reservoir",
		"Vital Core Reservoir",

		// Class 1
		"Perimeter Ambush Point",
		"Perimeter Camp",
		"Phase Catalyst Node",
		"The Line",
		"Forgotten Perimeter Coronation Platform",
		"Forgotten Perimeter Power Array",
		"Unsecured Perimeter Amplifier",
		"Unsecured Perimeter Information Center",

		// Class 2
		"Perimeter Checkpoint",
		"Perimeter Hangar",
		"The Ruins of Enclave Cohort 27",
		"Sleeper Data Sanctuary",
		"Forgotten Perimeter Gateway",
		"Forgotten Perimeter Habitation Coils",
		"Unsecured Perimeter Comms Relay",
		"Unsecured Perimeter Transponder Farm",

		// Class 3
		"Fortification Frontier Stronghold",
		"Outpost Frontier Stronghold",
		"Solar Cell",
		"The Oruze Construct",
		"Forgotten Frontier Quarantine Outpost",
		"Forgotten Frontier Recursive Depot",
		"Unsecured Frontier Database",
		"Unsecured Frontier Receiver",

		// Class 4
		"Frontier Barracks",
		"Frontier Command Post",
		"Integrated Terminus",
		"Sleeper Information Sanctum",
		"Forgotten Frontier Conversion Module",
		"Forgotten Frontier Evacuation Center",
		"Unsecured Frontier Digital Nexus",
		"Unsecured Frontier Trinary Hub",

		// Class 5
		"Core Garrison",
		"Core Stronghold",
		"Oruze Osobnyk",
		"Quarantine Area",
		"Forgotten Core Data Field",
		"Forgotten Core Information Pen",
		"Unsecured Frontier Enclave Relay",
		"Unsecured Frontier Server Bank",

		// Class 6
		"Core Citadel",
		"Core Bastion",
		"Strange Energy Readings",
		"The Mirror",
		"Forgotten Core Assembly Hall",
		"Forgotten Core Circuitry Disassembler",
		"Unsecured Core Backup Array",
		"Unsecured Core Emergence"
	];

	if (wormholeSignatures.indexOf(sigName) > -1) {
		return '<a href="https://eve-survival.org/wikka.php?wakka='+sigName.replace(/ /g, '')+'" target="_blank" class="siteLink">'+sigName+'</a>';
	}

	return sigName;
}

// Initialize tablesorter plugin on signaturesWidget table
// Do this with a custom parser (https://mottie.github.io/tablesorter/docs/example-parsers.html) because duplicateSpan doesn't work if we override textExtraction, so the life/mass columns don't sort as expected
$.tablesorter.addParser({
	id: 'data-age',
	format: function(s, table, cell) { return new Date($(cell).find("span").data("age")).getTime(); },
	type: 'numeric'
});
$("#sigTable").tablesorter({
	sortReset: true,
	duplicateSpan: false,
	widgets: ['saveSort'],
});

// Highlight signaturesWidget tr on click
$("#sigTable tbody").on("click", "tr", function(e) {
	if (e.metaKey || e.ctrlKey) {
		// ctrl or cmd key
		$(this).toggleClass("selected");
	} else if (e.shiftKey) {
		// shift key
		$(this).addClass("selected");
		$("#sigTable tbody tr.selected:first").nextUntil("#sigTable tbody tr.selected:last").addBack().add("#sigTable tbody tr.selected:last").addClass("selected");
	} else {
		$("#sigTable tbody tr.selected").removeClass("selected");
		$(this).addClass("selected");
	}
});

// Un-Highlight signaturesWidget tr on clicking outside
$(document).click(function(e) {
    if(!$(e.target).closest('#sigTable tbody').length && !$(e.target).closest('#edit-signature').length && !$(e.target).closest('#delete-signature').length) {
		$("#sigTable tbody tr.selected").removeClass("selected");
    }
});

// Monitor custom 'classchange' event
$("#sigTable tbody").on("classchange", "tr", function(e, className) {
	// Trigger signaturesWidget selected row change custom event
	if (className === "selected") {
		$("#signaturesWidget").trigger("selected:change");
	}
});

// Update signaturesWidget based on .selected rows change
$("#signaturesWidget").on("selected:change", function() {
	// Enable/Disable delete icon
	if ($("#sigTable tr.selected").length === 0) {
		$("#signaturesWidget #delete-signature").addClass("disabled");
	} else {
		$("#signaturesWidget #delete-signature").removeClass("disabled");
	}

	// Enable/Disable edit icon
	if ($("#sigTable tr.selected").length === 1) {
		$("#signaturesWidget #edit-signature").removeClass("disabled");
	} else {
		$("#signaturesWidget #edit-signature").addClass("disabled");
	}
})

$("#dialog-error").dialog({
	autoOpen: false,
	resizable: false,
	minHeight: 0,
	dialogClass: "ui-dialog-shadow dialog-noeffect dialog-modal",
	buttons: {
		Ok: function() {
			$(this).dialog("close");
		}
	},
	create: function() {
		$(this).dialog("option", "show", {effect: "shake", duration: 150, easing: "easeOutElastic"});
	}
});

$("#dialog-msg").dialog({
	autoOpen: false,
	resizable: false,
	minHeight: 0,
	dialogClass: "ui-dialog-shadow dialog-noeffect dialog-modal",
	buttons: {
		Ok: function() {
			$(this).dialog("close");
		}
	}
});

$("#dialog-confirm").dialog({
	autoOpen: false,
	resizable: false,
	minHeight: 0,
	dialogClass: "ui-dialog-shadow dialog-noeffect dialog-modal",
	buttons: {
		Cancel: function() {
			$(this).dialog("close");
		}
	}
});

if (window.location.href.indexOf("galileo") != -1) {
	Notify.trigger("This is the test version of Tripwire.<br/>Please use <a href='https://tripwire.cloud-things.com'>Tripwire</a>")
}
