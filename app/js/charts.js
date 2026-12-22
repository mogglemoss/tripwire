// Google's chart code, fetched in the background.
//
// Only the activity graph and the classic tree use it, but it used to be a
// script tag ahead of ours: when gstatic.com did not answer, the page hung on
// it and then nothing in Tripwire started at all. (Google's terms do not allow
// hosting a copy.) Now whatever needs it waits here, and everything else runs.
//
// It counts as failed after GIVE_UP_MS, so that what depends on it can say so
// or stand something in. If it turns up later after all, it is used.
const charts = new function() {
	const LOADER = "https://www.gstatic.com/charts/loader.js", GIVE_UP_MS = 10000;
	let state = "loading";
	const onReady = [], onFailed = [];

	/** Call back once the chart code is in: at once if it already is */
	this.whenReady = function(callback) {
		if (state === "ready") { callback(); } else { onReady.push(callback); }
	};

	/** Call back if the chart code does not come */
	this.whenFailed = function(callback) {
		if (state === "failed") { callback(); } else { onFailed.push(callback); }
	};

	this.failed = function() { return state === "failed"; };

	// One callback's error must not keep the news from the others
	function tell(callbacks) {
		callbacks.splice(0).forEach(callback => {
			try { callback(); } catch (e) { setTimeout(() => { throw e; }, 0); }
		});
	}

	function fail() {
		if (state !== "loading") { return; }
		state = "failed";
		tell(onFailed);
	}

	const script = document.createElement("script");
	script.async = true;
	script.src = LOADER;
	script.onerror = fail;
	script.onload = function() {
		google.charts.load("current", { packages: ["corechart", "orgchart"] });
		google.charts.setOnLoadCallback(function() {
			state = "ready";
			tell(onReady);
		});
	};
	document.head.appendChild(script);
	setTimeout(fail, GIVE_UP_MS);
}
