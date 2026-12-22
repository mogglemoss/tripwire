var activity = new function() {
	this.graph;
	this.options;
	this.view;
	this.span = 24;
	this.columns = [
		{id: "time", label: "Time", role: "domain", type: "string", calc: function(d, r) { return d.getValue(r, 0) + "h"; }},
		{id: "jumps", label: "Jumps", role: "data", type: "number", sourceColumn: 1, column: 1, title: "Jumps", short: "Jumps"},
		{id: "podkills", label: "Pod Kills", role: "data", type: "number", sourceColumn: 2, column: 2, title: "Pod Kills", short: "Pods"},
		{id: "shipkills", label: "Ship Kills", role: "data", type: "number", sourceColumn: 3, column: 3, title: "Ship Kills", short: "Ships"},
		{id: "npckills", label: "NPC Kills", role: "data", type: "number", sourceColumn: 4, column: 4, title: "NPC Kills", short: "NPC"},
		//{id: "annotationLabel", label: "Test", role: "annotation", type: "string", sourceColumn: 5, title: "Test"},
		//{id: "annotationText", label: "Test", role: "annotationText", type: "string", sourceColumn: 6, title: "Test"}
	];

	this.getData = function(span, cache) {
		var span = typeof(span) !== "undefined" ? span : this.span;
		var cache = typeof(cache) !== "undefined" ? cache : true;

		// Google's chart code is not in yet; init asks again when it is
		if (!activity.graph) { return false; }

		// ESI's hourly feed has no wormhole systems; the kill stream stands in.
		if (tripwire.killStream && tripwire.killStream.isWormhole(viewingSystemID)) {
			if (activity.graph) { activity.graph.clearChart(); }
			activity.view = null;
			return false;
		}

		return $.ajax({
			url: "activity_graph.php",
			data: {systemID: viewingSystemID, time: span},
			type: "GET",
			dataType: "JSON",
			cache: cache
		}).done(function(json) {
			if (json) {
				json.rows.reverse();
				activity.view = new google.visualization.DataView(new google.visualization.DataTable(json));
				activity.view.setColumns(activity.columns);

				// A window with almost no readings should not hold full height
				// for three gridlines and a dot.
				var withData = json.rows.filter(function(r) {
					return r.c.slice(1).some(function(c) { return c && c.v !== null && c.v > 0; });
				}).length;
				// The height has to be given to the chart, not applied to the
				// container as CSS. Google Charts renders a fixed-height SVG;
				// shrinking the box around it afterwards leaves the SVG
				// overflowing -- measured: an 84px box holding a 170px chart,
				// painting 86px over the range buttons and links below it.
				// Nothing at all to plot reads as a broken chart if it is drawn
				// anyway: axes, gridlines and no line. Say so instead.
				var $g = $("#activityGraph");
				if (!withData) {
					activity.graph.clearChart();
					$g.addClass("is-empty").attr("data-empty", "No activity recorded yet \u2014 the hourly feed fills in from here.");
					return;
				}
				$g.removeClass("is-empty").removeAttr("data-empty");

				var sparse = withData < 3;
				var c = activity.tokens();
				$("#activityGraph").toggleClass("is-sparse", sparse);
				activity.options.height = sparse ? 92 : (window.systemFit ? systemFit.graphHeight() : 170);
				activity.options.chartArea = sparse
					? {left: 48, top: 10, right: 12, bottom: 22}
					: {left: 48, top: 24, right: 12, bottom: 28};
				activity.options.legend = sparse
					? {position: "none"}
					: {position: "none"};
				activity.renderLegend();

				activity.graph.draw(activity.view, activity.options);
			}
		});
	};

	// Google's legend paginates in a panel this narrow ("1/2" with arrows),
	// which is a pager where a legend should be. This is the same four
	// series as chips in the controls row, in the same colours the chart
	// draws them, toggling the same columns the built-in legend did.
	this.toggleSeries = function(c) {
		if (activity.columns[c].sourceColumn) {
			activity.columns[c].label = activity.columns[c].title + " (off)";
			delete activity.columns[c].sourceColumn;
		} else {
			activity.columns[c].sourceColumn = activity.columns[c].column;
			activity.columns[c].label = activity.columns[c].title;
		}
		activity.view.setColumns(activity.columns);
		activity.options.animation.duration = 0;
		activity.graph.draw(activity.view, activity.options);
		activity.options.animation.duration = 500;
		activity.renderLegend();
	};

	this.renderLegend = function() {
		var $bar = $("#activityGraphControls");
		if (!$bar.length) { return; }
		var $legend = $("#activityLegend");
		if (!$legend.length) {
			$legend = $('<span id="activityLegend" role="group" aria-label="Series"></span>').prependTo($bar);
		}
		var c = activity.tokens();
		var colours = {jumps: c.jumps, podkills: c.pod, shipkills: c.ship, npckills: c.npc};
		$legend.empty();
		activity.columns.forEach(function(col, i) {
			if (col.role !== "data") { return; }
			var on = !!col.sourceColumn;
			$('<button type="button" class="legend-chip"></button>')
				.toggleClass("off", !on)
				.attr("aria-pressed", on ? "true" : "false")
				.attr("title", on ? "Hide " + col.title : "Show " + col.title)
				.append($('<i class="swatch"></i>').css("background", colours[col.id]))
				.append(document.createTextNode(col.short || col.title))
				.on("click", function() { activity.toggleSeries(i); })
				.appendTo($legend);
		});
	};

	this.selectHandler = function() {
		var selections = activity.graph.getSelection();

		if (selections[0] && selections[0].row == null) {
			var c = selections[0].column;

			activity.toggleSeries(c);
		}
	}

	// Chart styling reads from the design tokens rather than hard-coding hexes,
	// so the graph follows whichever theme is loaded instead of being a
	// differently-coloured island in the panel.
	this.tokens = function() {
		const cs = getComputedStyle(document.documentElement);
		const t = n => cs.getPropertyValue(n).trim();
		return {
			// The axis wants the opposite of what the panel border wants. A
			// gridline is a reading aid behind the data, so it sits below the
			// border weight; the numbers beside it are content and were being
			// rendered at muted-foreground, which is a weight meant for labels
			// you skim past, not values you read off a chart. Two dedicated
			// tokens rather than borrowing two that pull the wrong way.
			text:   t("--chart-axis-text") || t("--muted-foreground") || "#999",
			line:   t("--chart-gridline")  || t("--border")           || "#454545",
			axisLine: t("--border-strong") || t("--border") || "#454545",
			jumps:  t("--data-info")        || "#47a2fe",
			pod:    t("--data-critical")    || "#ff4747",
			ship:   t("--data-warn")        || "#f5b544",
			npc:    t("--data-good")        || "#50d25a",
			font:   "Montserrat, system-ui, sans-serif"
		};
	};

	this.buildOptions = function() {
		const c = activity.tokens();
		const axis = {color: c.text, fontName: c.font, fontSize: 11};
		return {
			isStacked: false,
			backgroundColor: "transparent",

			// Series in the order the columns are declared: jumps, pod, ship, npc.
			// Semantic rather than decorative -- kills are danger colours, jumps
			// are neutral traffic.
			colors: [c.jumps, c.pod, c.ship, c.npc],
			// Four equal area fills in a muted palette lost distinction from
			// each other. Jumps is the traffic reading and gets the one real
			// fill; the three kill series are thinner strokes with a whisper
			// of area so they still read as bands where they overlap.
			areaOpacity: 0.10,
			lineWidth: 1.25,
			pointSize: 0,
			series: {
				0: {lineWidth: 2, areaOpacity: 0.22},
				1: {lineWidth: 1.25, areaOpacity: 0.08},
				2: {lineWidth: 1.25, areaOpacity: 0.08},
				3: {lineWidth: 1.25, areaOpacity: 0.08}
			},
			// A sparse window (a preview, or a gap in the cron) must read as
			// isolated readings rather than a line drawn through nothing.
			interpolateNulls: false,

			hAxis: {
				textStyle: axis,
				showTextEvery: LABEL_EVERY[activity.span],
				baselineColor: c.axisLine,
				gridlines: {color: "transparent"}
			},
			vAxis: {
				textStyle: axis,
				viewWindowMode: "maximized",
				viewWindow: {min: 0},
				maxValue: 5,
				baselineColor: c.axisLine,
				gridlines: {color: c.line, count: 4},
				minorGridlines: {count: 0}
			},

			height: 170,
			chartArea: {left: 48, top: 24, right: 12, bottom: 28},
			legend: {position: "top", alignment: "start",
			         textStyle: {color: c.text, fontName: c.font, fontSize: 11}},
			animation: {duration: 300, easing: "out"},
			tooltip: {showColorCode: true, textStyle: {fontName: c.font, fontSize: 12}},
			focusTarget: "category",
			crosshair: {trigger: "both", orientation: "vertical",
			            color: c.line, opacity: 0.6}
		};
	};

	// How many hours apart the labels sit, by the span on show
	const LABEL_EVERY = {24: 3, 48: 6, 168: 24};

	this.init = function() {
		$("#activityGraph").removeClass("is-empty is-unavailable").removeAttr("data-empty");
		activity.graph = new google.visualization.AreaChart(document.getElementById("activityGraph"));
		activity.options = activity.buildOptions();

		google.visualization.events.addListener(activity.graph, "select", activity.selectHandler);

		activity.getData(activity.span);
	}

	this.time = function(span) {
		this.span = span;
		if (this.options) { this.options.hAxis.showTextEvery = LABEL_EVERY[span]; }
		this.getData(span);
	}

	this.redraw = function() {
		if (!this.graph || !this.view) { return; }
		this.graph.draw(this.view, this.options);
	}

	// The chart reads its colours from the tokens at build time, so a theme
	// switch rebuilds the options -- keeping the fitted height, chart area
	// and tick spacing -- and redraws in place.
	this.retheme = function() {
		if (!this.graph || !this.options) return;
		var keep = {height: this.options.height, chartArea: this.options.chartArea, every: this.options.hAxis.showTextEvery};
		this.options = this.buildOptions();
		this.options.height = keep.height;
		this.options.chartArea = keep.chartArea;
		this.options.legend = {position: "none"};
		this.options.hAxis.showTextEvery = keep.every;
		this.renderLegend();
		if (this.view) this.redraw();
	}

	this.refresh = function(cache) {
		this.getData(this.span, cache);
	}

	charts.whenReady(this.init);
	charts.whenFailed(function() {
		$("#activityGraph").addClass("is-empty is-unavailable")
			.attr("data-empty", "Activity graph unavailable: Google's chart script did not load. Reload the page to try again.");
	});
}
