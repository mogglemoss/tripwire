var chain = new function() {
	var chain = this;
	this.map, this.view, this.drawing, this.data = {};

	// The most jumps a card draws as squares: six fit inside the narrowest
	// card at its text size, with the bar after the fifth (measured 2026-12-05).
	var CARD_JUMPS = 6;
	
	// Third party suppliers should have:
	//  findLinks(systemId, ids) - Find links from the given system coming from the third party. ids contain a parent and a child ID; the child ID should be incremented for every new connection
	
	// Suppliers register themselves; see app/js/map-data-suppliers/_registry.js

	// Renderer should have:
	//  ready() - Whether the renderer is initialised and can accept draw calls
	//  unavailable() - Optional: whether it cannot work at all for now, so that another should stand in
	// switchTo() - Make this renderer active. The renderer can be in a blank state; draw() will be called after
	// switchFrom() - Switch away from this renderer. All node divs should be removed from the DOM, other items can be removed or made invisible
	// draw(map, lines, collapsedSystems) - Redraw the map, based on the given node set, line overrides and list of collapsed systems 
	// To collapse or open a system a renderer calls toggleCollapsed on the owner (the chain), which remembers it and redraws.
	// One whose map does the collapsing itself (the classic tree) reports the result to updateCollapsed instead.
	
	const renderers = { 
		orgChart: new ChainMapRendererOrgchart(this),
		orgChartTop: new ChainMapRendererOrgchartTop(this),
		orgChartSide: new ChainMapRendererOrgchartSide(this),
		radial: new ChainMapRendererRadial(this)
	};
	
	this.renderer = renderers[options.chain.renderer];
	this.renderer.switchTo();
	
	let standIn = false;	// another map is on show because the chosen one cannot be drawn

	this.useRenderer = function(name) {
		if(!renderers[name]) { throw 'Unknown renderer ' + name; }
		// The nearest thing to it, for a map that cannot be drawn
		const missing = !!renderers[name].unavailable && renderers[name].unavailable();
		const wanted = missing ? renderers.orgChartTop : renderers[name];
		if(missing && !standIn) {
			Notify.trigger("The Classic tree needs Google's chart script, which did not load. Showing the tree with the current system at top instead.", "yellow");
		}
		standIn = missing;
		if(chain.renderer != wanted) {
			chain.renderer.switchFrom();
			chain.renderer = wanted;
			chain.renderer.switchTo();
			chain.redraw();
		}
	}

	// Without Google's chart code there is no classic tree. Redrawing puts the
	// stand-in there, and the pilot's own choice back if the code turns up.
	charts.whenFailed(function() {
		if(options.chain.renderer === 'orgChart') { chain.redraw(); }
	});
	charts.whenReady(function() {
		if(standIn) { chain.redraw(); }
	});

	this.activity = function(data) {
		/*	function for adding recent activity to chain map nodes	*/
		//var data = typeof(data) !== "undefined" ? data : this.data.activity;

		// Hide all activity colored dots instead of checking each one
		var elements = document.querySelectorAll("#chainMap .nodeActivity span");
		for (var i = 0, l = elements.length; i < l; ++i) {
		   elements[i].className = elements[i].className + " invisible";
		}

		// Loop through passed data and show dots by system
		var elements = document.querySelectorAll("#chainMap [data-nodeid]");
		for (var i = 0, l = elements.length; i < l; ++i) {
		   var systemID = elements[i].getAttribute("data-nodeid");
		   if (data && data[systemID]) {	// none yet just after the page loads, or while ESI is down
			   var shipJumps = data[systemID].shipJumps;
			   var podKills = data[systemID].podKills;
			   var shipKills = data[systemID].shipKills;
			   var npcKills = data[systemID].npcKills;
			   var node = elements[i].getElementsByClassName("nodeActivity")[0];

			   if (shipJumps > 0) {
				   var jumps = node.getElementsByClassName("jumps")[0];
				   jumps.className = jumps.className.replace(/invisible/g, "");
				   jumps.setAttribute("data-tooltip", shipJumps + " Jumps");
			   }

			   if (podKills > 0) {
				   var pods = node.getElementsByClassName("pods")[0];
				   pods.className = pods.className.replace(/invisible/g, "");
				   pods.setAttribute("data-tooltip", podKills + " Pod Kills");
			   }

			   if (shipKills > 0) {
				   var ships = node.getElementsByClassName("ships")[0];
				   ships.className = ships.className.replace(/invisible/g, "");
				   ships.setAttribute("data-tooltip", shipKills + " Ship Kills");
			   }

			   if (npcKills > 0) {
				   var npcs = node.getElementsByClassName("npcs")[0];
				   npcs.className = npcs.className.replace(/invisible/g, "");
				   npcs.setAttribute("data-tooltip", npcKills + " NPC Kills");
			   }
		   }
		}

		if (SystemActivityToolTips.attachedElements && SystemActivityToolTips.attachedElements.length > 0) {
			SystemActivityToolTips.detach($("#chainMap .whEffect"));
		}
		SystemActivityToolTips.attach($("#chainMap .nodeActivity > span[data-tooltip]:not(.invisible)"));

		return data;
	}

	this.occupied = function(data) {
		/*	function for showing occupied icon  */

		// Hide all icons instead of checking each one
		$("#chainMap [data-icon='user'], #chainMap [data-icon='user'] + .badge").addClass("invisible");

		// Loop through passed data and show icons
		for (var x in data) {
			$("#chainMap [data-nodeid='"+data[x].systemID+"'] [data-icon='user']").removeClass("invisible");
			const badge = $("#chainMap [data-nodeid='"+data[x].systemID+"'] [data-icon='user'] + .badge");
			badge.removeClass("invisible online offline");
			badge.addClass(data[x].online ? 'online' : 'offline');
			badge.text(data[x].online || data[x].count);
		}

		OccupiedToolTips.attach($("#chainMap [data-icon='user']:not(.invisible)"));

		return data;
	}

	this.flares = function(data) {
		if (data) {
			// Remove all current node coloring instead of checking each one
			$("#chainMap div.node").removeClass("redNode yellowNode greenNode");

			// Remove all coloring from chain grid
			$("#chainGrid tr").removeClass("red yellow green");

			// Loop through passed data and add classes by system
			for (var systemID in data) {
				var flare = data[systemID].flare;

				var row = ($("#chainMap [data-nodeid="+systemID+"]").addClass(flare+"Node").parent().index() - 1) / 3 * 2;

				if (row > 0) {
					$("#chainGrid tr:eq("+row+")").addClass(flare).next().addClass(flare);
				}
			}
		}

		return data;
	}
	
	/** Convert the flare list from the back end into a map for easy lookup */
	this.updateFlares = function(data) {
		if(!data) { return this.data.flares; }
		const r = {};
		for (var x in data.flares) {
			var systemID = data.flares[x].systemID;
			r[systemID] = data.flares[x];
		}
		this.flares(r);
		return r;
	}
	
	/** Update the flare on a single system */
	this.updateFlare = function(systemID, flare) {
		if(!this.data.flares) { return; }
		if(flare && flare.flare) {
			this.data.flares[systemID] = flare;
		} else {
			delete this.data.flares[systemID];
		}		
		this.flares(this.data.flares);
	}

	this.grid = function() {
		/*  function for showing/hiding grid lines  */
		// This is an optional feature
		if (options.chain.gridlines == false) {
			$("#chainGrid tr").addClass("hidden");
			return false;
		}

		$("#chainGrid tr").removeClass("hidden");
		//$("#chainGrid").css("width", "100%");

		// Calculate how many rows have systems, max 0 hack to prevent negative numbers, and rows above this number get hidden
		var rows = Math.max(0, $(".google-visualization-orgchart-table tr:has(.node)").length * 2 - 1);
		$("#chainGrid tr:gt("+rows+")").addClass("hidden");
	}

	this.nodes = function(map) {
		var chain = {cols: [{label: "System", type: "string"}, {label: "Parent", type: "string"}], rows: []};
		var frigTypes = ["Q003", "E004", "L005", "Z006", "M001", "C008", "G008", "A009", "SML" ];
		var connections = [];
		var chainMap = this;

		function formatStatics(statics) {
			if(!statics) { return ''; }
			else if(statics.length > 4) { return '<span class="multi-static">+</span>'; }
			
			const shortCodeMap = { 'High-Sec': 'H', 'Low-Sec': 'L', 'Null-Sec': 'N', 'Triglavian':'▼',
				'Class-1': '1', 'Class-2': '2', 'Class-3': '3', 'Class-4': '4', 'Class-5' : 5, 'Class-6': 6
			};
			const classMap = { H: 'hisec', L: 'lowsec', N: 'nullsec', '▼': 'triglavian' };
			return statics.map(function(s) {
				const text = shortCodeMap[appData.wormholes[s].leadsTo];
				const className = classMap[text] || 'class-' +  text;
				const tip = appData.wormholes[s].leadsTo + ' via ' + s;
				return '<span class="' + className + '" data-tooltip="' + tip + '">' + text + '</span>';
			}).join('');
		}

		function topLevel(systemID, id) {
			if (!systemID || !tripwire.systems[systemID])
				return false;
			const tab = options.chain.tabs[options.chain.active];
			const tabName = tab && tab.systemID != 0 && 0 > tab.systemID.indexOf(',') ? options.chain.tabs[options.chain.active].name : undefined;
			return makeSystemNode(systemID, id, null, null, tabName, '&nbsp;', ['top-level']);
		}

		function makeSystemNode(systemID, id, whId, inSigId, systemName, nodeTypeMarkup, additionalClasses) {
			// System type switch
			const system = systemAnalysis.analyse(systemID);
			var systemType = "<span class='" + system.systemTypeClass + "'>" + system.systemTypeName + system.systemTypeModifiers.join('') + "</span>";
			
			systemName = _.escape(systemName);
			const systemNameText = 
				options.chain.sigNameLocation == 'name' ? (systemName ? systemName : system.name ? system.name : '&nbsp;') :
				options.chain.sigNameLocation == 'name_prefix' ?
					(systemName ? systemName + (system.name ? ' - ' + system.name : '') : (system.name ? system.name : '&nbsp;')) :
				(system.name ? system.name : '&nbsp;');	
			const finalAdditionalClasses = [...(additionalClasses || []), String(system.systemTypeClass || 'unknown').replaceAll(' ', '-') + '-node'];

			var node = {v: id, systemID: systemID };
			var chainNode = "<div id='node"+id+"' data-nodeid='"+systemID+"'"
				+(whId ? " data-sigid='"+whId+"'" : '')
				+(inSigId ? " data-inSigid='"+inSigId+"'" : '')
				+" class='node sec-" + String(system.systemTypeClass || 'unknown').split(' ')[0] + (system.class ? " cls-" + system.class[0] : "") + " " + finalAdditionalClasses.join(' ') + "'>"
							+	"<div class='nodeIcons'>"
							+		"<div style='float: left;'>"
							+ systemRendering.renderEffect(system, 'i')
							+		"</div>"
							+		"<div style='float: right;'>"
							+			"<i data-icon='user' class='invisible'></i>"
							+			"<span class='badge invisible'></span>"
							+		"</div>"
							+	"</div>"
							+	"<h4 class='nodeClass'>"+systemType+"</h4>"
							+	"<h4 class='nodeSystem'>"
							+		(system.name ? "<a href='.?system="+system.name+"'>"+systemNameText+"</a>" : systemNameText)
							+	"</h4>"
							+	"<h4 class='nodeType'>" + nodeTypeMarkup + "</h4>"
							+	"<div class='statics'>"
							+ formatStatics(system.name ? system.statics : [])
							+	"</div>"
							+	"<div class='nodeActivity'>"
							+		"<span class='jumps invisible'>&#9679;</span>&nbsp;<span class='pods invisible'>&#9679;</span>&nbsp;&nbsp;<span class='ships invisible'>&#9679;</span>&nbsp;<span class='npcs invisible'>&#9679;</span>"
							+	"</div>"
							+"</div>";

			node.f = chainNode;

			return node;
		}
		
		function makeCalcChildNode(childID, node, targetSystem) {
			var path = guidance.findShortestPath(tripwire.map.shortest, targetSystem - 30000000, node.child.systemID - 30000000);
			if(!path) { return null; }
			
			var calcNode = { calculated: true};
			calcNode.life = "Gate";
			calcNode.parent = {};
			calcNode.parent.id = node.child.id;
			calcNode.parent.systemID = node.child.systemID;
			calcNode.parent.name = node.child.name;
			calcNode.parent.type = node.child.type;
			calcNode.parent.nth = node.child.nth;

			calcNode.child = {};
			calcNode.child.id = ++childID;
			calcNode.child.systemID = targetSystem;
			calcNode.child.name = tripwire.systems[targetSystem].name;
			calcNode.child.path = path;
			calcNode.child.jumps = path.length - 1;
			calcNode.child.nth = null;			
			
			return { childID, calcNode };
		}

		function findLinks(system) {
			if (system[0] <= 0) return false;

			var parentID = parseInt(system[1]), childID = chainList.length;
			const connectedTo = [];	// Local cache, in addition to usedLinks, for extra link sources

			/** Add the 'current' and 'favourite' calculated nodes if appropriate */
			const addCalcChildNodes = function(node) {
				if ($("#show-viewing").hasClass("active") && tripwire.systems[node.child.systemID] && !tripwire.systems[viewingSystemID].class && !tripwire.systems[node.child.systemID].class && viewingSystemID != node.child.systemID ) {
					var calcNode = makeCalcChildNode(childID, node, viewingSystemID);
					if(calcNode) {
						childID = calcNode.childID;

						chainLinks.push(calcNode.calcNode);
						chainList.push([0, childID]);
					}
				}

				if ($("#show-favorite").hasClass("active") && tripwire.systems[node.child.systemID] && !tripwire.systems[node.child.systemID].class) {
					for (var x in options.favorites) {
						if (tripwire.systems[options.favorites[x]].regionID >= 11000000 || tripwire.systems[node.child.systemID].regionID >= 11000000 || options.favorites[x] == node.child.systemID)
							continue;

						var calcNode = makeCalcChildNode(childID, node, options.favorites[x]);
						if(calcNode) {
							childID = calcNode.childID;

							chainLinks.push(calcNode.calcNode);
							chainList.push([0, childID]);
						}
					}
				}				
			};

			for (var x in chainData) {
				var wormhole = chainData[x];				
				if ($.inArray(wormhole.id, usedLinks) == -1) {
					var sig1, sig2, sig1Type, sig2Type,
						parent, child, parentType, childType;
					if (wormhole.parent == "secondary") {
						sig1 = tripwire.client.signatures[wormhole.secondaryID];
						sig2 = tripwire.client.signatures[wormhole.initialID];
					} else {
						sig1 = tripwire.client.signatures[wormhole.initialID];
						sig2 = tripwire.client.signatures[wormhole.secondaryID];
					}
					sig1Type = wormhole.type; sig2Type = 'K162';
					
					if (sig1 && sig1.systemID == system[0]) {
						parent = sig1; child = sig2;
						parentType = sig2Type; childType = sig1Type;
					} else if(sig2 && sig2.systemID == system[0]) {
						parent = sig2; child = sig1;
						childType = sig2Type; parentType = sig1Type;
					} else { continue; }
					
					var node = {};
					node.id = wormhole.id;
					node.life = wormhole.life;
					node.mass = wormhole.mass;
					node.time = parent.modifiedTime;

					node.parent = {};
					node.parent.id = parentID;
					node.parent.systemID = tripwire.systems[parent.systemID] ? parent.systemID : parent.systemID + "|" + Math.floor(Math.random() * Math.floor(10000));
					node.parent.name = child.name;
					node.parent.type = parentType;
					node.parent.nth = null;
					node.parent.signatureID = child.signatureID;
					node.parent.sigIndex = child.id;

					node.child = {};
					node.child.id = ++childID;
					node.child.systemID = tripwire.systems[child.systemID] ? child.systemID : child.systemID + "|" + Math.floor(Math.random() * Math.floor(10000));
					node.child.name = parent.name;
					node.child.type = childType;
					node.child.nth = null;
					node.child.signatureID = parent.signatureID;
					node.child.sigIndex = parent.id;

					chainLinks.push(node);
					chainList.push([node.child.systemID, node.child.id, system[2]]);
					usedLinks.push(node.id);
					if(tripwire.systems[child.systemID]) { connectedTo.push(1 * child.systemID); }	// cast to number - sigs have the system as a string
					// usedLinks[system[2]].push(node.id);
					
					addCalcChildNodes(node);					
				}
			}
			
			mapDataSuppliers.all().forEach(function(supplier) {				
				const ids = { parentID: parentID, nextChildID: ++childID };
				const supplierNodes = supplier.findLinks(1 * system[0], ids);
				if(!supplierNodes) { return; }
				childID = ids.nextChildID - 1;

				for(var ti = 0; ti < supplierNodes.length; ti++) {
					var supplierNode = supplierNodes[ti];
					if(0 > usedLinks.indexOf(supplierNode.id)) {
						if(0 > connectedTo.indexOf(supplierNode.child.systemID)) { // not in our map already
							supplierNode.thirdParty = supplier.nodeNameSuffix;
								
							chainLinks.push(supplierNode);
							chainList.push([supplierNode.child.systemID, supplierNode.child.id, system[2]]);
							connectedTo.push(supplierNode.child.systemID);		
							
							addCalcChildNodes(supplierNode);		
						}							
						// Always want to do this, even if we didn't add it, because in that case the link is overridden by one on this mask, so it is 'used' even if not made visible
						usedLinks.push(supplierNode.id);	
					}
				}
			});
		}
		
		if ($("#chainTabs .current").length > 0) {
			var systems = $("#chainTabs .current .name").data("tab").toString().split(",");
			var chainList = [];
			var chainData = map;
			var chainLinks = [];
			var usedLinks = [];

			if (systems == 0) {
                                let i = 0;
                                Object.keys(map).slice()/*.reverse()*/.forEach(x => {
				        const parent = tripwire.client.signatures[map[x].initialID];
				        const child = tripwire.client.signatures[map[x].secondaryID];
                                        if (parent && tripwire.systems[parent.systemID] && typeof(tripwire.systems[parent.systemID].class) == "undefined") {
						i++;
						// usedLinks[parent.systemID] = [];
						chain.rows.push({c: [topLevel(parent.systemID, i), {v: null}]});
						chainList.push([parent.systemID, i, parent.systemID]);
                                        } else if (child && tripwire.systems[child.systemID] && typeof(tripwire.systems[child.systemID].class) == "undefined") {
				  	        i++;
				  		// usedLinks[child.systemID] = [];
						chain.rows.push({c: [topLevel(child.systemID, i), {v: null}]});
						chainList.push([child.systemID, i, child.systemID]);
					}
				});
			} else {
				for (var x in systems) {
					// usedLinks[systems[x]] = [];
					chain.rows.push({c: [topLevel(systems[x], parseInt(x) + 1), {v: null}]});
					chainList.push([systems[x], parseInt(x) + 1, systems[x]]);
				}
			}

			for (var i = 0; i < chainList.length; i++) {
				findLinks(chainList[i]);
			}
		} else {
			$("#chainError").hide();

			var row = {c: []};
			var systemID = viewingSystemID;

			row.c.push(topLevel(systemID, 1), {v: null});

			chain.rows.push(row);

			var chainList = [[systemID, 1]];
			var chainData = map;
			var chainLinks = [];
			var usedLinks = [];

			for (var i = 0; i < chainList.length; ++i) {
				findLinks(chainList[i]);
			}
		}

		const systemsInChainMap = {};
		
		for (var x in chainLinks) {
			var node = chainLinks[x];
			var row = {c: []};
			
			// Capitals, as the Signatures panel shows the ID (it is stored in lower case)
			const sigText = options.chain["node-reference"] == "id" ? (node.child.signatureID ? node.child.signatureID.substring(0, 3).toUpperCase() : "???") :
					(node.child.type || "(?)");
			// A card is one size, whatever its route: past CARD_JUMPS the squares
			// would not fit, and the card shows the jump count instead, as it
			// does for any route past the routing limit.
			const nodeTypeMarkup = node.child.path ?
				(node.child.path.length - 1 > CARD_JUMPS ? '' + (node.child.path.length - 1) : systemRendering.renderPath(node.child.path)) :
				(node.child.sigIndex ? "<a href='#' onclick='sigDialog.openSignatureDialog({data: { signature: " + node.child.sigIndex + ", mode: \"update\" }}); return false;'>" : '') + _.escape(
					node.child.name && options.chain.sigNameLocation == 'ref' ? node.child.name :
					node.child.name && options.chain.sigNameLocation == 'ref_prefix' ? node.child.name + ' - ' + sigText :
					sigText
				) + (node.child.sigIndex ? '</a>' : '');
			const additionalClasses = node.calculated ? ['calc'] : systemsInChainMap[node.child.systemID] ? [ 'loop' ] : [];
			if(node.thirdParty) { additionalClasses.push('third-party', 'third-party-' + node.thirdParty); }

			// Connection modifiers
			var modifiers = [];			
			if (node.life == "critical") { modifiers.push('eol'); }
			else if (node.life == "<1h") { modifiers.push('eol-1h'); }
			if (node.mass == "critical") { modifiers.push('critical'); }
			else if (node.mass == "destab") { modifiers.push('destab'); }
			
			const connectionWormhole = wormholeAnalysis.wormholeFromTypePair(node.parent.type, node.child.type) || 
				wormholeAnalysis.likelyWormhole(node.parent.systemID, node.child.systemID);
			if(connectionWormhole.jump) { 
				modifiers.push('jm-' + (connectionWormhole.jump / 1e6) + 'kt'); 
				if(connectionWormhole.jump == 5000000) { modifiers.push('frig'); }
			}
			
			const parentModifiers = (systemsInChainMap[node.parent.systemID] || { chainModifiers:[]}).chainModifiers;
			row.chainModifiers = modifiers.concat(parentModifiers.filter(function(p) { return modifiers.indexOf(p) < 0; }));
			
			row.chainModifiers.forEach(function(cm) { modifiers.push(cm + '-chain')});
			
			// Update result set (rows/connections)
			const child = makeSystemNode(node.child.systemID, node.child.id, node.id, node.child.sigIndex, node.child.name, nodeTypeMarkup, additionalClasses.concat(modifiers));

			var parent = {v: node.parent.id};

			row.c.push(child, parent);
			chain.rows.push(row);
			connections.push(Array(child.v, parent.v, modifiers, node.id));
			
			const parentPathHome = (systemsInChainMap[node.parent.systemID] || { pathHome:[]}).pathHome;
			row.pathHome = parentPathHome.concat(node.child);
			
			if(!node.calculated) { 
				systemsInChainMap[node.child.systemID] = row; // store for loops/chain modifiers
			}	
		}

		// Apply critical/destab line colors
		connections.reverse(); // so we apply to outer systems first

		const exits = Object.keys(systemsInChainMap).filter(function(x) { return x < 31000000; });
		return {map: chain, lines: connections, systemsInChainMap: systemsInChainMap, exits: exits};
	}


	this.setActiveTab = function(newIndex) {
		$("#chainTabs .tab").removeClass("current");
		options.chain.active = newIndex;
		openViewed();
		if(newIndex != null) {
			$("#chainTabs .tab").eq(newIndex).addClass('current');
		}
		
		options.save();
		chain.redraw();
		tripwire.parse(tripwire.client, "refresh");
	}

	this.redraw = function() {
		this.useRenderer(options.chain.renderer);
		
		var data = $.extend(true, {}, this.data);
		data.map = $.extend(true, {}, data.rawMap);
		// What is on the map now; anything still waiting to be drawn is newer.
		if (waiting) { $.extend(data, withWaiting({}, waiting)); }

		this.draw(data);
	}
	
	// A draw that could not happen yet: the charts still loading, or no
	// signatures between systems. There is one at a time, and whichever call
	// comes next stands in for it, so that call takes on what this one carried
	// and the newer does not say. A poll brings who is where and no map: if it
	// merely replaced the first draw, the map would never be drawn at all.
	var drawRetryTimer = null, waiting = null;
	function withWaiting(data, held) {
		Object.keys(held || {}).forEach(function(key) {
			if ((data[key] === undefined || data[key] === null) && held[key] !== undefined && held[key] !== null) { data[key] = held[key]; }
		});
		return data;
	}

	this.draw = function(data) {
		var data = withWaiting($.extend({}, data), waiting);
		clearTimeout(drawRetryTimer);
		waiting = null;

		// We need to make sure Google chart is ready and we have signature data for this system before we begin, otherwise delay
		if (!this.renderer.ready() || (Object.keys(data.map||{}).length && !tripwire.client.signatures)) {
			waiting = data;
			drawRetryTimer = setTimeout(function() { chain.draw(data) }, 100);
			return;
		}

		if (data.map) {
			this.drawing = true;

			this.data.rawMap = $.extend(true, {}, data.map);

			// if (options.chain.active == null || (options.chain.tabs[options.chain.active] && options.chain.tabs[options.chain.active].evescout == false)) {
			// 	if (options.masks.active != "273.0") {
			// 		for (var i in data.map) {
			// 			if (data.map[i].mask == "273.0") {
			// 				delete data.map[i];
			// 			}
			// 		}
			// 	}
			// }

			// Sort so we keep the chain map order the same
			Object.sort(data.map, "id");

			$.extend(this.data, this.nodes(data.map)); // 250ms -> <100ms
			
			this.renderer.draw(this.data.map, this.data.lines, this.collapsed()); // 150ms
			//this.map.draw(this.newView(data.map), this.options); // 150ms

//			this.renderer.lines(data); // 300ms
			this.grid(); // 4ms

			// Apply current system style
			$("#chainMap [data-nodeid='"+viewingSystemID+"']").parent().addClass("currentNode"); // 0.1ms

			// Remove old system effect tooltips and add current ones
			if (WormholeTypeToolTips.attachedElements && WormholeTypeToolTips.attachedElements.length > 0) {
				WormholeTypeToolTips.detach($("#chainMap .whEffect"));
			}
			WormholeTypeToolTips.attach($("#chainMap .whEffect[data-icon]")); // 0.30ms
			WormholeRouteToolTips.attach($("#chainMap .path span[data-tooltip]"));
			SystemActivityToolTips.attach($("#chainMap .nodeClass span[data-tooltip]"));
			
			this.drawing = false;
			
		}

		// Gather latest system activity
		if (!this.data.activity || new Date() > this.data.activity.expires) {
			data.activity = {};
			tripwire.esi.universeJumps()
				.done(function(results, status, request) {
					data.activity.expires = new Date(request.getResponseHeader("expires"));
					$.each(results, function(x) {
						data.activity[results[x].system_id] = {
							systemID: results[x].system_id,
							shipJumps: results[x].ship_jumps
						}
					});
				})
				.then(function() {
					 return tripwire.esi.universeKills()
						.done(function(results) {
							$.each(results, function(x) {
								if (data.activity[results[x].system_id]) {
									data.activity[results[x].system_id].podKills = results[x].pod_kills;
									data.activity[results[x].system_id].shipKills = results[x].ship_kills;
									data.activity[results[x].system_id].npcKills = results[x].npc_kills;
								} else {
									data.activity[results[x].system_id] = {
										systemID: results[x].system_id,
										podKills: results[x].pod_kills,
										shipKills: results[x].ship_kills,
										npcKills: results[x].npc_kills,
									}
								}
							});
						});
				})
				.then(function() {
					chain.data.activity = chain.activity(data.activity);
				});
		} else if (data.map) {
			chain.activity(this.data.activity);
		}

		if (data.occupied) { // 3ms
			this.data.occupied = this.occupied(data.occupied);
		}

		if (data.flares) { // 20ms
			this.data.flares = this.updateFlares(data.flares);
		}
		
		systemPanel.update();
	}

	// What is collapsed is kept with the selected tab. With none selected the
	// map follows the system being viewed, and keeps a list of its own: without
	// one, everything opened again at the next redraw.
	function collapsedOwner() {
		return options.chain.tabs[options.chain.active] || options.chain;
	}

	/** The collapsed systems on the map being shown, as a copy */
	this.collapsed = function() {
		return (collapsedOwner().collapsed || []).slice();
	}

	/** Collapse a system, or open it if it is collapsed. One with nothing under
	it is left alone: whatever is scanned there later would arrive hidden. */
	this.toggleCollapsed = function(systemID) {
		systemID = Number(systemID);
		const collapsed = this.collapsed();
		if (collapsed.indexOf(systemID) >= 0) {
			collapsedOwner().collapsed = collapsed.filter(x => x != systemID);
		} else if (this.hasChildren(systemID)) {
			collapsedOwner().collapsed = collapsed.concat(systemID);
		} else {
			return;
		}

		options.save();
		this.redraw();
	}

	/** Does anything hang under this system on the map? */
	this.hasChildren = function(systemID) {
		const rows = (this.data.map || {}).rows || [];
		return rows.some(row => row.c[0].systemID == systemID && rows.some(child => child.c[1].v === row.c[0].v));
	}

	// With no tab selected the viewed system is the root, so one collapsed
	// earlier would be a map of a single card. Going there opens it.
	function openViewed() {
		if (options.chain.tabs[options.chain.active]) { return false; }
		const collapsed = options.chain.collapsed || [];
		options.chain.collapsed = collapsed.filter(x => x != viewingSystemID);
		return options.chain.collapsed.length != collapsed.length;
	}

	/** Call when the viewed system has changed, before the map is drawn for it */
	this.viewedChanged = function() {
		if (openViewed()) { options.save(); }
	}

	this.updateCollapsed = function(collapsedSystems) {
		collapsedOwner().collapsed = collapsedSystems;
		options.save();	// before the redecorating below, so nothing there can lose it

		// Apply current system style
		$("#chainMap [data-nodeid='"+viewingSystemID+"']").parent().addClass("currentNode");

		if (WormholeTypeToolTips.attachedElements && WormholeTypeToolTips.attachedElements.length > 0) {
			WormholeTypeToolTips.detach($("#chainMap .whEffect"));
		}
		WormholeTypeToolTips.attach($("#chainMap .whEffect[data-icon]"));

		chain.activity(chain.data.activity);

		chain.occupied(chain.data.occupied);

		chain.flares(chain.data.flares);

		chain.grid();
	}

}
