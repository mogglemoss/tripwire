Object.sort = function(obj, prop) {
	var swapped, prev;
	do {
		swapped = false, prev = null;
		for (var i in obj) {
			if (prev && Number(obj[i][prop]) < Number(obj[prev][prop])) {
				var tmp = obj[i];
				obj[i] = obj[prev];
				obj[prev] = tmp;
				swapped = true;
			}
			prev = i;
		}
	} while (swapped);
}

Object.index = function(obj, prop, val, cs) {
	for (var key in obj) {
		if (!cs && obj[key][prop] == val) {
			return key;
		} else if (obj[key][prop] && obj[key][prop].toLowerCase() == val.toLowerCase()) {
			return key;
		}
	}
}

Object.find = function(obj, prop, val, cs) {
	for (var key in obj) {
		if (!cs && obj[key][prop] == val) {
			return obj[key];
		} else if (obj[key][prop] && obj[key][prop].toLowerCase && obj[key][prop].toLowerCase() == val.toLowerCase()) {
			return obj[key];
		}
	}

	return false;
};

(function($){
    $.fn.serializeObject = function(){

        var self = this,
            json = {},
            push_counters = {},
            patterns = {
                "validate": /^[a-zA-Z][a-zA-Z0-9_]*(?:\[(?:\d*|[a-zA-Z0-9_]+)\])*$/,
                "key":      /[a-zA-Z0-9_]+|(?=\[\])/g,
                "push":     /^$/,
                "fixed":    /^\d+$/,
                "named":    /^[a-zA-Z0-9_]+$/
            };


        this.build = function(base, key, value){
            base[key] = value;
            return base;
        };

        this.push_counter = function(key){
            if(push_counters[key] === undefined){
                push_counters[key] = 0;
            }
            return push_counters[key]++;
        };

        $.each($(this).serializeArray(), function(){

            // skip invalid keys
            if(!patterns.validate.test(this.name)){
                return;
            }

            var k,
                keys = this.name.match(patterns.key),
                merge = this.value,
                reverse_key = this.name;

            while((k = keys.pop()) !== undefined){

                // adjust reverse_key
                reverse_key = reverse_key.replace(new RegExp("\\[" + k + "\\]$"), '');

                // push
                if(k.match(patterns.push)){
                    merge = self.build([], self.push_counter(reverse_key), merge);
                }

                // fixed
                else if(k.match(patterns.fixed)){
                    merge = self.build([], k, merge);
                }

                // named
                else if(k.match(patterns.named)){
                    merge = self.build({}, k, merge);
                }
            }

            json = $.extend(true, json, merge);
        });

        return json;
    };
})(jQuery);

var letterToNumbers = function(string) {
    string = string.toUpperCase();
    var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', sum = 0, i;
    for (i = 0; i < string.length; i++) {
        sum += Math.pow(letters.length, i) * (letters.indexOf(string.substr(((i + 1) * -1), 1)) + 1);
    }
    return sum;
};

/** How much an element is magnified on screen: its own CSS zoom times every
ancestor's. Each element reports only its own zoom, so the chain map's zoom
(on #chainParent) misses the Interface scale's (on <body>), and anything that
turns screen pixels into the map's own pixels must divide by both. */
function effectiveZoom(elem) {
	var zoom = 1;
	for (var node = elem; node && node.nodeType === 1; node = node.parentNode) {
		zoom *= 1 * (window.getComputedStyle(node).getPropertyValue('zoom') || '1') || 1;
	}
	return zoom;
}

/** Find the relative position of one element within the hierarchy tree of another.
The client position should be in the coordinate space of the ancestor, i.e. top/left values for a position:absolute overlay */
function positionRelativeTo(elem, ancestor) {
	const elemPos = elem.getBoundingClientRect(),
		ancestorPos = ancestor.getBoundingClientRect(),
		ancestorZoom = effectiveZoom(ancestor);
	return { 
		left: ((elemPos.left - ancestorPos.left) / ancestorZoom) + ancestor.scrollLeft,
		top: ((elemPos.top - ancestorPos.top) / ancestorZoom) + ancestor.scrollTop
	};
}

/** Look up one or more values in a comma separated string as keys in a data map, and return a property from the results in a new comma separated string.
Convenience function for UI mapping.
Will throw a failure message, unless suppress=true in which case it will return undefined, if 
any of the lookups fail to resolve. */
function lookupMultiple(map, propertyName, lookupString, suppress) {
	const values = lookupString.split(',');
	const results = [];
	for(var i = 0; i < values.length; i++) {
		const v = values[i];
		const r = map[v];
		if(!r) { 
			if(suppress) { return undefined;}
			else { throw 'Value ' + v + ' did not match anything in ' + map; }
		}
		results.push(r[propertyName]);
	}
	return results.join(',');
}

// Global CSS class change event
(function($) {
    var originalAddClassMethod = $.fn.addClass;
	var originalRemoveClassMethod = $.fn.removeClass;

    $.fn.addClass = function(className) {
        // Execute the original method.
        var result = originalAddClassMethod.apply(this, arguments);

        // trigger a custom event
        this.trigger('classchange', className);

        // return the original result
        return result;
    }

	$.fn.removeClass = function(className) {
        // Execute the original method.
        var result = originalRemoveClassMethod.apply(this, arguments);

        // trigger a custom event
        this.trigger('classchange', className);

        // return the original result
        return result;
    }
})(jQuery);



// The UI scale (Settings > UI scale) is a CSS zoom on the body, and a zoom
// scales viewport units too: a body 100vh tall, zoomed 1.15, is 15% taller
// than the window, and the desktop layout, which does not scroll, lost its
// bottom. --ui-scale lets the stylesheet divide it back out (--vh, --vw).
// Sizes read from the page (getBoundingClientRect, innerHeight) are in
// screen pixels; a size written back into the page is multiplied by the
// zoom, so divide by uiScale() first.
function applyUiScale(scale) {
	scale = Number(scale) || 1;
	var changed = scale !== uiScale();
	$("body").css("zoom", scale);
	document.documentElement.style.setProperty("--ui-scale", String(scale));
	// The page is now a different size in its own pixels, as if the window
	// had been resized: what lays itself out on a resize (the panel columns'
	// minimums, the System panel's row, the chain map) does so again.
	if (changed) { window.dispatchEvent(new Event("resize")); }
}
function uiScale() {
	return Number(getComputedStyle(document.documentElement).getPropertyValue("--ui-scale")) || 1;
}

// jQuery UI's position option for a selectmenu whose list is on the page rather
// than in its dialog: under the button, lined up with its left or right side,
// or above it when only there is room. jQuery UI's own sums measure on screen
// and write in the body's pixels, so at any scale but 100% the list was adrift.
function menuPosition(side) {
	return {my: side + " top", at: side + " bottom", collision: "none", using: function(position, info) {
		var s = uiScale(), menu = this.getBoundingClientRect(), button = info.target.element[0].getBoundingClientRect();
		var below = button.bottom + menu.height <= window.innerHeight || button.top < menu.height;
		var left = side === "right" ? button.right - menu.width : button.left;
		$(this).css({
			left: (Math.max(0, Math.min(left, window.innerWidth - menu.width)) + window.pageXOffset) / s,
			top: ((below ? button.bottom : button.top - menu.height) + window.pageYOffset) / s
		});
	}};
}

// Keyboard shortcuts are written "Ctrl+V" everywhere, and shown to each pilot
// with the key on their own keyboard: a Mac (or an iPad with a keyboard) gets
// the command key. The handlers take either key on any system, so this is
// only ever a label. "Ctrl + scroll", with spaces, is left alone: zooming
// takes the Ctrl key itself, on a Mac too.
function isMacKeyboard() {
	var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
	return /mac|iphone|ipad|ipod/i.test(platform);
}
function shortcutLabel(text) {
	return isMacKeyboard() ? text.replace(/Ctrl\+(?=\w)/g, "\u2318") : text;
}
