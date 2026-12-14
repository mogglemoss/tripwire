const tracking = {
	remove: function(characterID) {
		$("#tracking .tracking-clone[data-characterid='"+ characterID +"']").remove();		
	},
	add: function(character) {
		var $clone = $("#tracking-clone").clone();
		$clone.attr("data-characterid", character.characterID);
		$clone.find(".avatar img").addClass("avatar").attr("src", "https://images.evetech.net/characters/"+ character.characterID +"/portrait?size=64");
		$clone.find(".name").html(character.characterName);
		$clone.removeAttr("id");
		$clone.removeClass("hidden");
		$clone.addClass("tracking-clone");

		$("#tracking").append($clone);
		tracking.arrange();
		Tooltips.attach($clone.find(".avatar [data-tooltip]"));
		
		const charOptions = options.tracking.characterOptions[character.characterID] || tracking.defaultCharacterOptions;
		if(charOptions.show) { $clone.find('.show').addClass('active'); }
		if(charOptions.showShip) { $clone.find('.show-ship').addClass('active'); }
		
		return $clone;
	},
	defaultCharacterOptions: { show: true, showShip: true },

	// The pilots in the order the pilot dragged them into, any not placed yet
	// after those in the order they arrived. That order was otherwise by
	// character ID, which is creation date: the oldest character first.
	arrange: function() {
		const order = (options.tracking.order || []).map(String);
		const rank = el => { const i = order.indexOf(el.dataset.characterid); return i === -1 ? order.length : i; };
		const $box = $("#tracking");
		if (tracking.drag && tracking.drag.active()) { return; }	// mid-drag: leave the new pilot last
		const clones = $box.children(".tracking-clone").get();
		clones.sort((a, b) => rank(a) - rank(b));	// stable: unplaced pilots keep their order
		$box.append(clones);
	}
};

// Drag a pilot to reorder the list; the order is saved with the account. A
// mouse or pen drags once it moves 6px. A finger on the grip drags at once;
// anywhere else on the card it presses and holds, so a swipe still scrolls
// the list and a tap still tracks that pilot. Positions
// are read live on every move and every scroll, so the wheel, a trackpad and
// the list scrolling itself at its edges all keep the card under the pointer.
// (jQuery UI's sortable cached them at the start: a wheel scroll mid-drag
// left the card 65px off the pointer and its gap behind, measured.)
tracking.drag = (function() {
	const MOVE = 6, HOLD = 350, SLOP = 8, EDGE = 32, SPEED = 14;
	const box = document.getElementById("tracking");
	let press = null;	// { card, id, type, x, y, timer }
	let drag = null;	// { card, gap, grab, x, y, before, raf }
	let swallowClick = false;

	function order() { return $(box).children(".tracking-clone").map(function() { return this.dataset.characterid; }).get(); }

	// The UI scale is a zoom on the body: rects and pointer positions are in
	// screen pixels, sizes and offsets written to the page are not.
	function place() {
		const s = uiScale(), b = box.getBoundingClientRect();
		const max = box.scrollHeight - drag.card.offsetHeight;
		const top = Math.max(0, Math.min(max, (drag.y - b.top) / s - box.clientTop - drag.grab + box.scrollTop));
		drag.card.style.top = top + "px";
		const others = $(box).children(".tracking-clone").get().filter(c => c !== drag.card);
		// The gap goes before the first card whose middle is below the
		// dragged card's middle: a card moves as you pass its middle, wherever
		// you took hold of the one you are dragging. At the top of the list
		// the dragged card stops level with the first, middle to middle, and
		// never passed it (Kevin: the top card wouldn't budge); held at either
		// end, it goes to that end.
		const r = drag.card.getBoundingClientRect(), mid = r.top + r.height / 2;
		const next = top <= 0 ? others[0] : top >= max ? null :
			others.find(c => { const cr = c.getBoundingClientRect(); return cr.top + cr.height / 2 > mid; });
		if (next) { if (drag.gap.nextElementSibling !== next) { box.insertBefore(drag.gap, next); } }
		else if (box.lastElementChild !== drag.gap) { box.appendChild(drag.gap); }
	}

	// Held near the top or bottom of the list, it scrolls: on a touch screen
	// there is no wheel.
	function edge() {
		if (!drag) { return; }
		const b = box.getBoundingClientRect();
		const up = b.top + EDGE - drag.y, down = drag.y - (b.bottom - EDGE);
		const step = up > 0 ? -Math.ceil(SPEED * Math.min(1, up / EDGE)) : down > 0 ? Math.ceil(SPEED * Math.min(1, down / EDGE)) : 0;
		if (step) { box.scrollTop += step; place(); }
		drag.raf = requestAnimationFrame(edge);
	}

	function begin() {
		const card = press.card, s = uiScale(), r = card.getBoundingClientRect();
		const gap = document.createElement("div");
		gap.className = "tracking-gap";
		gap.style.height = card.offsetHeight + "px";
		drag = { card: card, gap: gap, id: press.id, x: press.x, y: press.y, grab: (press.y - r.top) / s, before: order().join(), scroll: box.scrollTop };
		// The gap takes the card's place in the same step the card leaves the
		// flow, so the list never shortens and its scroll never moves.
		box.insertBefore(gap, card);
		card.style.width = card.offsetWidth + "px";
		card.classList.add("tracking-dragging");
		box.scrollTop = drag.scroll;
		document.body.classList.add("tracking-reordering");
		// The release reaches us wherever it happens: let go above the window
		// and Firefox never sent it, leaving the card held
		try { box.setPointerCapture(press.id); } catch (e) { /* the pointer is already gone */ }
		place();
		drag.raf = requestAnimationFrame(edge);
	}

	function finish(keep) {
		cancelAnimationFrame(drag.raf);
		const card = drag.card, gap = drag.gap;
		if (keep) { box.insertBefore(card, gap); }
		gap.remove();
		card.classList.remove("tracking-dragging");
		card.style.top = card.style.width = "";
		document.body.classList.remove("tracking-reordering");
		const after = order();
		if (keep && after.join() !== drag.before) {
			options.tracking.order = after;
			options.save();
		}
		drag = null;
		// A drag that ends over the page would also click it; the click that
		// follows this release is the drag's, not a pick.
		swallowClick = true;
		setTimeout(() => { swallowClick = false; }, 0);
	}

	function clearPress() {
		if (press) { clearTimeout(press.timer); }
		press = null;
	}

	box.addEventListener("pointerdown", function(e) {
		if (drag || press || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) { return; }
		const card = e.target.closest(".tracking-clone");
		if (!card || card.parentNode !== box || e.target.closest(".interactable")) { return; }
		press = { card: card, id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY };
		if (e.pointerType === "touch" && e.target.closest(".tracking-grip")) {
			begin();
		} else if (e.pointerType === "touch") {
			card.classList.add("tracking-pressing");
			press.timer = setTimeout(() => { card.classList.remove("tracking-pressing"); if (press) { begin(); } }, HOLD);
		}
	});

	document.addEventListener("pointermove", function(e) {
		if (drag && e.pointerId === press.id) {
			drag.x = e.clientX; drag.y = e.clientY;
			place();
		} else if (press && !drag && e.pointerId === press.id) {
			const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
			if (press.type === "touch") {
				// A finger that moves before the hold is scrolling, not dragging
				if (moved > SLOP) { press.card.classList.remove("tracking-pressing"); clearPress(); }
			} else if (moved >= MOVE) {
				press.x = e.clientX; press.y = e.clientY;
				begin();
			}
		}
	});

	function release(e) {
		if (!press || e.pointerId !== press.id) { return; }
		press.card.classList.remove("tracking-pressing");
		if (drag) { finish(e.type === "pointerup"); }
		clearPress();
	}
	document.addEventListener("pointerup", release);
	document.addEventListener("pointercancel", release);

	// Once a finger has picked a card up, its moves drag the card, not the list
	box.addEventListener("touchmove", function(e) { if (drag) { e.preventDefault(); } }, { passive: false });
	// A long press is also the browser's context menu on Android
	box.addEventListener("contextmenu", function(e) { if (press && press.type === "touch") { e.preventDefault(); } });
	box.addEventListener("scroll", function() { if (drag) { place(); } });
	// Firefox started its own drag of the avatar image, and the card never moved
	box.addEventListener("dragstart", function(e) { e.preventDefault(); });
	document.addEventListener("click", function(e) {
		// The grip only moves a pilot; a click on it does not track one
		const onGrip = e.target.closest && e.target.closest("#tracking .tracking-grip");
		if (swallowClick || onGrip) { e.stopPropagation(); e.preventDefault(); swallowClick = false; }
	}, true);
	document.addEventListener("keydown", function(e) { if (drag && e.key === "Escape") { finish(false); clearPress(); } });

	return { active: () => !!drag };
})();

$("#track").on("click", ".tracking-clone", function() {
	var characterID =$(this).attr("data-characterid");
	$("#tracking .tracking-clone").removeClass("active");

	if (options.tracking.active == characterID) {
		options.tracking.active = null;
		tripwire.EVE(false, true);
		$("#removeESI").attr("disabled", "disabled");
	} else {
		options.tracking.active = characterID;

		if (tripwire.esi.characters[options.tracking.active]) {
			$("#tracking .tracking-clone[data-characterid='"+ options.tracking.active +"']").addClass("active");
			tripwire.EVE(tripwire.esi.characters[options.tracking.active], true);
		}

		$("#removeESI").removeAttr("disabled");
	}
	set_tracking_text();
	options.save();
});

$("#track").on("click", ".tracking-clone i.interactable", function(e) {
	const elem = e.target;
	const container = $(elem).closest('.tracking-clone')[0];
	const characterID = container.dataset.characterid;
	const wasActive = $(elem).hasClass('active');
	if(wasActive) {
		$(elem).removeClass('active');
	} else {
		$(elem).addClass('active');
	}
	e.stopPropagation();
	
	if(!options.tracking.characterOptions[characterID]) { options.tracking.characterOptions[characterID] = tracking.defaultCharacterOptions; }
	
	options.tracking.characterOptions[characterID][elem.dataset.property] = !wasActive;
	tripwire.esi.updateTracking(tripwire.esi.characters[characterID]);
});

$("#login").on("click", "#removeESI", function() {
	var characterID = options.tracking.active;

	options.tracking.active = null;
	tripwire.EVE(false, true);
	options.save();

	$("#tracking .tracking-clone[data-characterid='"+ characterID +"']").remove();

	$("#removeESI").attr("disabled", "disabled");

	if ($.isArray(tripwire.data.esi.delete)) {
		tripwire.data.esiDelete.push(characterID);
	} else {
		tripwire.data.esiDelete = [characterID];
	}
});


/** Set UI text based on the current tracked character */
function set_tracking_text() {
	var character = tripwire.esi.characters[options.tracking.active];
	var characterID = character ? character.characterID : options.character.id;
	document.getElementById('user-avatar').src = 'https://images.evetech.net/characters/' + characterID + '/portrait?size=128';

	if(character) {
		document.getElementById('user-track-name').textContent = character.characterName;
		document.getElementById('user-track').style.display = '';
		document.getElementById('user-no-track').style.display = 'none';
	} else {
		document.getElementById('user-track').style.display = 'none';
		document.getElementById('user-no-track').style.display = '';	
	}
}
