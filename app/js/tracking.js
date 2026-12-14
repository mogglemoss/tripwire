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
		if ($box.children(".ui-sortable-helper").length) { return; }	// mid-drag: leave the new pilot last
		const clones = $box.children(".tracking-clone").get();
		clones.sort((a, b) => rank(a) - rank(b));	// stable: unplaced pilots keep their order
		$box.append(clones);
	}
};

$("#tracking").on("mousedown", function() { tracking.scrollAtPress = this.scrollTop; });

// Drag a pilot to reorder the list; the order is saved with the account. A
// click without a drag still makes that pilot the tracked one.
$("#tracking").sortable({
	items: "> .tracking-clone",
	axis: "y",
	distance: 6,
	tolerance: "pointer",
	// The cards are tables, and the gap jQuery UI leaves for one is an empty
	// table 2px high (forcePlaceholderSize skips anything not 0): the scrolled
	// list shortened under the pointer and a card skipped two places a third
	// of the way across its neighbour (measured). Leave a gap the card's size.
	placeholder: {
		element: function(item) { return $("<div class='tracking-gap'></div>").css("height", item.outerHeight()); },
		update: function() {}
	},
	cursor: "grabbing",
	// As the drag began, the browser scrolled the list up 74px under the
	// pointer (measured; no script set it, likely a clamp while the card
	// leaves the flow before its gap goes in). Put the scroll back.
	start: function() { this.scrollTop = tracking.scrollAtPress; },
	update: function() {
		options.tracking.order = $("#tracking > .tracking-clone").map(function() { return this.dataset.characterid; }).get();
		options.save();
	}
});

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
