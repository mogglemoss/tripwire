// How long a signature lives before Tripwire removes it, when nobody has said.
//
// Two settings (Settings -> Signatures): a default wormhole lifetime, for a
// hole whose type is not known yet, and a default lifetime for every other
// signature. Wormholes used to take the general 72 hours, so a hole pasted
// from a scan sat on the map for three days, long after it had collapsed.
// Entering a hole's type in the signature dialog still sets that type's real
// lifetime; this is only the starting value.
//
// The server counts a signature's lifetime from when it was first added, so a
// signature that turns out to be a wormhole later (a scan resolves it, a
// bookmark names it) gets its wormhole lifetime from now: never sooner, so it
// does not expire on the spot, and never later than it already had.
window.signatureLife = {
	// Seconds, for a new wormhole of unknown type
	wormhole: function() {
		return (parseFloat(options.signatures.wormholeLife) || 24) * 60 * 60;
	},

	// Seconds, for a new signature of any other kind
	other: function() {
		return (parseFloat(options.signatures.pasteLife) || 72) * 60 * 60;
	},

	// Seconds, by type
	forType: function(type) {
		return String(type).toLowerCase() === "wormhole" ? this.wormhole() : this.other();
	},

	// The lifeLength for a signature already on the map that is now a
	// wormhole, or undefined to leave it as it is (one set never to expire).
	becomingWormhole: function(sig) {
		var length = parseInt(sig && sig.lifeLength, 10);
		if (!sig || isNaN(length) || length === 0) { return undefined; }
		var now = tripwire.serverTime.getTime ? tripwire.serverTime.getTime() : null;
		now = now ? now.getTime() : Date.now();
		var age = Math.max(0, Math.round((now - moment.utc(sig.lifeTime).valueOf()) / 1000));
		return Math.min(length, age + this.wormhole());
	}
};
