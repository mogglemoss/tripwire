<?php

$startTime = microtime(true);

// Caching
// header('Cache-Control: public, max-age=300');
// header('Expires: '.gmdate('r', time() + 300));
// header('Pragma: cache');
// header('Content-Type: text/html; charset=UTF-8');

require_once('config.php');
require_once('settings.php');
require_once('brand.inc.php');
require_once('masks.inc.php');
require_once('db.php');
require_once('db-update.php');
require('lib.inc.php');

$system = $_REQUEST['system'] ?? '';
?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
	<meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
	<meta name="system" content="<?= htmlspecialchars($system, ENT_QUOTES, 'UTF-8') ?>">
	<meta name="server" content="<?= CDN_DOMAIN ?>">
	<meta name="app_name" content="<?= APP_NAME ?>">
	<meta name="version" content="<?= VERSION ?>">
	<script>/* The room lights, before first paint: a stored choice wins over the OS. */
	try { var t = localStorage.getItem("tripwire.theme"); if (t === "dark" || t === "light") document.documentElement.setAttribute("data-theme", t); } catch (e) {}</script>
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/jquery.duration-picker.css?v=<?= VERSION ?>">
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/jquery.jbox.css?v=<?= VERSION ?>">
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/jquery.jbox-notice.css?v=<?= VERSION ?>">
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/gridster.min.css?v=<?= VERSION ?>">
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/jquery-ui-1.12.1.min.css?v=<?= VERSION ?>">
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/jquery-ui-custom.css?v=<?= VERSION ?>">
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/introjs.min.css?v=<?= VERSION ?>">
	<link rel="stylesheet" type="text/css" href="//<?= CDN_DOMAIN ?>/css/app.min.css?v=<?= VERSION ?>">
<?php brand_head(); ?>

	<title></title>
</head>
<?php flush(); ?>
<body class="transition">
	<div id="wrapper">
	<div id="inner-wrapper">
	<div id="topbar">
		<span class="align-left hdr-left">
			<div class="hdr-sys">
				<a id="hdr-system" href="#" title="Viewing"><?= htmlspecialchars($system, ENT_QUOTES, 'UTF-8') ?></a>
				<i id="search" data-icon="search" data-tooltip="Search for a system"></i>
			</div>
			<h3 id="systemSearch">
				<span id="currentSpan" class="hidden"><span class="pointer bar-label" data-tooltip="Where your tracked character is right now. The panels show the system you are viewing, which may differ.">You</span><span id="EVEsystem">?</span><i id="follow" data-icon="follow" data-tooltip="Follow my in-game system"></i></span>
				<span id="searchSpan"><form id="systemSearch" method="GET" action=".?"><input type="text" size="18" class="systemsAutocomplete" name="system" placeholder="Go to system" /></form></span>
				<span id="APItimer" class="hidden"></span>
			</h3>
		</span>
		<span class="align-center hdr-brand">
			<a id="logo" href="." title="<?= APP_NAME ?>">
				<?= brand_logo_html() ?>
			</a>
		</span>
		<span class="align-right hdr-right">
			<span class="hdr-tools">
				<button id="voice-toggle" class="themebtn voicebtn" type="button" aria-pressed="false" aria-label="Squelched: voice off" data-tooltip="Squelched: voice off"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path class="voice-speaker" d="M2 6h2.5L8 3v10L4.5 10H2z" fill="currentColor"/><path class="voice-waves" d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.5 6.5 0 0 1 0 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path class="voice-mute" d="M10.5 6l4 4m0-4l-4 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button><input type="range" id="voice-volume" class="voice-volume" min="0" max="1" step="0.05" value="0.8" aria-label="Voice volume" data-tooltip="Voice volume" hidden />
				<!-- Cog: Lucide "settings" icon (ISC licence, lucide.dev) -->
				<button id="settings" class="themebtn settingsbtn options" type="button" aria-label="Settings" data-tooltip="Settings"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg></button>
			</span>
			<span id="login">
				<h3><a href="#" id="mask-menu-link" class="hdr-mask" data-tooltip="Current mask"><span id="mask">(???)</span></a><a id="user" href=""><span class="hdr-pilot"><span id="user-no-track"><?= htmlspecialchars($_SESSION['characterName'], ENT_QUOTES, 'UTF-8') ?></span><span id="user-track" style="display:none"><i data-icon="follow" data-tooltip="Tracking"></i><span id="user-track-name">...</span></span><span class="hdr-line2"><span id="hdr-ship" class="hdr-ship hidden" data-tooltip="What your tracked character is flying"></span></span></span><img id="user-avatar" class="avatar" alt="" src="https://images.evetech.net/characters/<?= htmlspecialchars($_SESSION['characterID'], ENT_QUOTES, 'UTF-8') ?>/portrait?size=128" /></a></h3>
				<div id="panel">
					<div id="content" class="dialog-like">
						<div class="triangle"></div>

						<table id="logoutTable">
							<tr>
								<td>
									<table id="track">
										<tr><th colspan="2">Tracking</th></tr>
										<tr>
											<td id="tracking">
												<table id="tracking-clone" class="hidden">
													<tr>
														<td rowspan="5" class="avatar"><img src="" />
															<hr class="bar online critical" style="margin-bottom: 2px" data-tooltip="Online status" />
															<span class="control-group">
																<i data-icon="eye" class="show interactable" data-property="show" data-tooltip="Visible on chain"></i>
																<i data-icon="prop-mod" class="show-ship interactable" data-property="showShip" data-tooltip="Ship shown on chain"></i>
															</span>
															<span class="tracking-grip" data-tooltip="Drag to reorder"><svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><g fill="currentColor"><circle cx="2" cy="3" r="1.5"/><circle cx="2" cy="8" r="1.5"/><circle cx="2" cy="13" r="1.5"/><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></g></svg></span>
														</td>
														<td class="name text">&nbsp;</td>
														<i data-icon="alert" class="alert hidden" data-tooltip="Re-add character to fix missing permissions"></i>
													</tr>
													<tr>
														<td class="system text">&nbsp;</td>
													</tr>
													<tr>
														<td class="station text" data-tooltip="">&nbsp;</td>
													</tr>
													<tr>
														<td class="ship text">&nbsp;</td>
													</tr>
													<tr>
														<td class="shipname text">&nbsp;</td>
													</tr>
												</table>
											</td>
										</tr>
									</table>
								</td>
								<td>
									<table id="account">
										<tr><th colspan="2">Characters</th></tr>
										<tr>
											<td id="avatar" rowspan="4"><img class="avatar avatar-lg" alt="" src="https://images.evetech.net/characters/<?= htmlspecialchars($_SESSION['characterID'], ENT_QUOTES, 'UTF-8') ?>/portrait?size=128" /></td>
											<td id="characterName" class="text"><?= htmlspecialchars($_SESSION['characterName'], ENT_QUOTES, 'UTF-8') ?></td>
										</tr>
										<tr>
											<td class="text"><?= htmlspecialchars($_SESSION['corporationName'], ENT_QUOTES, 'UTF-8') ?></td>
										</tr>
										<tr><td rowspan="2"></td></tr>
									</table>
								</td>
							</tr>
							<tr>
								<td>
									<input type="button" value="Add" OnClick="javascript: window.location.href = 'login.php?mode=sso&login=esi'" />
									<input type="button" value="Remove" id="removeESI" disabled="disabled" />
								</td>
								<td colspan="1"><input id="logout" type="button" value="Logout" /></td>
							</tr>
						</table>
					</div>
				</div>
			</span>
			<div id="mask-menu" class="toggle-panel" style="right: 68px; top:34px; display:none">
				<div class="triangle"></div>
				<div id="mask-menu-mask-list"></div>
				<hr class="bar" />
				<a href="#" id="mask-link">Manage masks</a>
				<a href="#" id="admin"<?= checkAdmin($_SESSION['mask']) || checkOwner($_SESSION['mask']) ? '' : 'style="display: none"' ?>>Mask Admin</a>
			</div>

		</span>
	</div>

	<div class="gridster">
		<ul>
			<li id="infoWidget" class="gridWidget" data-row="1" data-col="1" data-sizex="7" data-sizey="6" data-min-sizex="5" data-min-sizey="4" style="width: 410px; height: 350px;">
				<div class="controls">
					<div class="bar-right">
						<span id="favorite-control-wrapper"><!-- for tutorial -->
							<i id="system-favorite" data-icon="star-empty" class="bar-btn bar-toggle" data-tooltip="Add or remove favorite"><span class="bar-label">Favorite</span></i>
							<span id="favorite-dropdown-toggle" class="control bar-btn bar-icon" data-tooltip="Show all favorites">&hellip;</span>
						</span>
						<div id="favorite-panel" class="toggle-panel" style="right: 17px; display: none">
							<h4>Favorites</h4>
							<div id='favorite-panel-wrapper'>
								<p>Favorites loading ...</p>
							</div>
						</div>
						<i class="tutorial bar-btn bar-icon" data-tooltip="Show tutorial for this section">?</i>
					</div>
				</div>
				<div class="content sys-panel">
					<div id="infoGeneral" class="sys-head">
						<h1 class="pointer sys-name"><span id="infoSystem"><?= htmlspecialchars($system, ENT_QUOTES, 'UTF-8') ?></span><a class="copy" href="#" title="Copy system name"></a></h1>
						<div class="sys-meta">
							<h4 id="infoSecurity" class="pointer chip"></h4>
							<h4 id="infoRegion" class="pointer chip"></h4>
							<h4 id="infoFaction" class="pointer chip"></h4>
						</div>
					</div>
					<div id="infoStatics" class="pointer sys-statics"></div>
					<div id="infoExtra" class="sys-extra"></div>
					<div id="activityGraph"></div>
					<div id="killStream" class="sys-killstream hidden">
						<div class="sys-killstream-head">
							<span class="sys-killstream-title">Recent kills</span>
							<span class="sys-killstream-window" id="killStreamWindow">past 8 hours &middot; zKillboard</span>
						</div>
						<div class="sys-killstream-strip" id="killStreamStrip" role="list"></div>
						<p class="sys-killstream-quiet hidden">No kills in the past 8 hours.</p>
						<p class="sys-killstream-fallback hidden">zKillboard did not answer. <a id="killStreamLink" href="" target="_blank" rel="noopener noreferrer">Open the system on zKillboard</a>.</p>
					</div>
					<div id="activityGraphControls" class="sys-range"><a href="javascript: activity.time(168);">Week</a><a href="javascript: activity.time(48);">48h</a><a href="javascript: activity.time(24);">24h</a></div>
					<div id="infoLinks" class="sys-links">
						<a class="infoLink" data-href="http://anoik.is/systems/$systemName" href="" target="_blank">Anoik</a>
						<a class="infoLink" data-href="https://evemaps.dotlan.net/search?q=$systemName" href="" target="_blank">Dotlan</a>
						<a class="infoLink" data-href='https://zkillboard.com/system/$systemID/' href="" target="_blank">zKill</a>
					</div>
				</div>
			</li>
			<li id="signaturesWidget" class="gridWidget" data-row="1" data-col="8" data-sizex="7" data-sizey="6" data-min-sizex="5" data-min-sizey="2" style="width: 410px; height: 350px;">
				<div class="controls">
					<i id="signature-count" class="bar-count" data-tooltip="Signatures in this system">0</i>
					<script>
						const scanGroupText = {
							wormhole: "<span data-icon='radio-off' data-tooltip='Wormhole'></span>",
							anomaly: "<span data-icon='pin' data-tooltip='Anomaly'></span>",
							signature: "<span data-icon data-tooltip='Signature'>&#xe004;</span>"
						};
					</script>
					<i id="add-signature" data-icon="plus" class="bar-btn bar-primary" data-tooltip="Add a signature by hand"><span class="bar-label">Add</span></i>
					<i id="paste-signatures" class="bar-btn" data-tooltip="Paste probe scanner results. Ctrl+V anywhere on the page does the same."><span class="bar-label">Paste scan</span><kbd>Ctrl+V</kbd></i>
					<span class="bar-sep"></span>
					<i id="edit-signature" data-icon="edit" class="bar-btn disabled" data-tooltip="Edit the selected signature"><span class="bar-label">Edit</span></i>
					<i id="delete-signature" data-icon="trash" class="bar-btn disabled" data-tooltip="Delete the selected signatures"><span class="bar-label">Delete</span></i>
					<div class="bar-right">
						<i id="undo" data-icon="undo" class="bar-btn bar-icon disabled" data-tooltip="Undo (Ctrl+Z)"></i>
						<i id="redo" data-icon="redo" class="bar-btn bar-icon disabled" data-tooltip="Redo (Ctrl+Y)"></i>
						<span class="bar-sep"></span>
						<i id="toggle-automapper" class="bar-btn bar-icon bar-toggle disabled" data-icon="auto" data-tooltip="Auto-mapper"></i>
						<i class="tutorial bar-btn bar-icon" data-tooltip="Show tutorial for this section">?</i>
					</div>
				</div>
				<div class="content">
					<div id="sigTableWrapper">
						<table id="sigTable" width="100%">
							<thead>
								<tr>
									<th class="sortable">ID<i data-icon=""></i></th>
									<th class="sortable">Type<i data-icon=""></i></th>
									<th class="sortable" data-sorter="data-age">Age<i data-icon=""></i></th>
									<th class="sortable">Leads To<i data-icon=""></i></th>
									<th class="sortable">Life<i data-icon=""></i></th>
									<th class="sortable">Mass<i data-icon=""></i></th>
								</tr>
							</thead>
							<tbody></tbody>
						</table>
					</div>
				</div>
			</li>
			<li id="notesWidget" class="gridWidget" data-row="1" data-col="15" data-sizex="7" data-sizey="6" data-min-sizex="5" data-min-sizey="2" style="width: 410px; height: 350px;">
				<div class="controls">
					<i id="add-comment" data-icon="plus" class="bar-btn bar-primary" data-tooltip="Add a note about this system"><span class="bar-label">Add note</span></i>
					<div class="bar-right">
						<i id="comment-sort" data-icon="sort" class="bar-btn bar-icon" data-tooltip="Sort by date"></i>
						<i class="tutorial bar-btn bar-icon" data-tooltip="Show tutorial for this section">?</i>
					</div>
				</div>
				<div class="content" id="comment-outer-container">
					<div id="comment-container" style="display: flex"> <!-- https://stackoverflow.com/questions/36130760/use-justify-content-flex-end-and-to-have-vertical-scrollbar -->
						<div class="comment hidden">
							<div class="commentToolbar">
								<div class="commentTitle">
									<span class="commentModified"></span>
									<span class="commentCreated"></span>
									<i class="commentSticky" data-icon="pin" data-tooltip="Sticky"></i>
								</div>
								<div class="commentControls">
									<a class="commentEdit" href="">Edit</a>
									<a class="commentDelete" href="">Delete</a>
								</div>
								<div style="clear: both;"></div>
							</div>
							<div id="" class="commentBody"></div>
							<div class="commentFooter hidden">
								<div class="commentStatus"></div>
								<div class="commentControls">
									<a href="" class="commentSave">Save</a>
									<a href="" class="commentCancel">Cancel</a>
								</div>
								<div style="clear: both;"></div>
							</div>
						</div>
					</div>
				</div>
			</li>
			<li id="routesWidget" class="gridWidget" data-row="1" data-col="22" data-sizex="7" data-sizey="6" data-min-sizex="5" data-min-sizey="2">
				<div class="controls">
					<div class="bar-right">
						<button type="button" id="routes-prefs-toggle" class="bar-btn bar-icon routes-cog" aria-expanded="false" aria-controls="routes-prefs" aria-label="Route preferences" data-tooltip="Route preferences"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg></button>
					</div>
				</div>
				<div class="content" id="routes-content">
					<div id="routes-prefs" hidden>
						<div class="routes-row">
							<span class="routes-label" id="routes-from-label">From</span>
							<span class="segmented" role="radiogroup" aria-labelledby="routes-from-label">
								<input type="radio" name="routes-from" id="routes-from-pilot" value="pilot" /><label for="routes-from-pilot">My pilot</label>
								<input type="radio" name="routes-from" id="routes-from-system" value="system" /><label for="routes-from-system">This system</label>
								<input type="radio" name="routes-from" id="routes-from-manual" value="manual" /><label for="routes-from-manual">Other</label>
							</span>
							<input type="text" id="routes-from-pick" class="systemsAutocomplete" placeholder="Start system" autocomplete="off" spellcheck="false" aria-label="The system routes start from" hidden />
						</div>
						<div class="routes-row routes-selects">
							<label class="routes-field"><span class="routes-label">Safety</span>
								<select id="routes-mode">
									<option value="shortest">Shortest</option>
									<option value="safer">Safer</option>
									<option value="less_safe">Less safe</option>
								</select>
							</label>
							<label class="routes-field" data-tip="Leave out holes too small for this ship"><span class="routes-label">Ship</span>
								<select id="routes-ship">
									<option value="">Any</option>
									<option value="s">Frigate (S)</option>
									<option value="m">Medium (M)</option>
									<option value="l">Large (L)</option>
									<option value="xl">X-Large (XL)</option>
								</select>
							</label>
						</div>
						<div class="routes-row routes-chips" role="group" aria-labelledby="routes-skip-label">
							<span class="routes-label" id="routes-skip-label">Skip</span>
							<button type="button" class="route-chip" data-pref="skipEol" aria-pressed="false">EOL</button>
							<button type="button" class="route-chip" data-pref="skipCrit" aria-pressed="false">Crit</button>
							<button type="button" class="route-chip" data-pref="skipReduced" aria-pressed="false" data-tip="Reduced or critical mass">Reduced</button>
							<button type="button" class="route-chip" data-pref="skipNoSig" aria-pressed="false" data-tip="Holes with no signature recorded">No sig</button>
						</div>
						<div class="routes-row routes-chips" role="group" aria-labelledby="routes-use-label">
							<span class="routes-label" id="routes-use-label">Use</span>
							<button type="button" class="route-chip" data-pref="scout" aria-pressed="false" data-tip="EVE-Scout's Thera and Turnur holes">EVE-Scout</button>
						</div>
						<div class="routes-avoid">
							<span class="routes-label">Avoid</span>
							<span id="routes-avoid-list"></span>
							<input type="text" id="routes-avoid-add" class="systemsAutocomplete" placeholder="Add system" autocomplete="off" spellcheck="false" aria-label="Add a system to avoid" />
						</div>
					</div>
					<p id="routes-origin" class="routes-origin" role="status"></p>
					<div id="routes-list"></div>
					<div id="routes-follow" class="routes-follow" role="status" hidden></div>
					<div class="routes-add">
						<input type="text" id="routes-add" class="systemsAutocomplete" placeholder="Add system…" autocomplete="off" spellcheck="false" aria-label="Add a destination system" />
						<select id="routes-nearest" aria-label="Add the nearest of a kind of place"><option value="">Nearest…</option></select>
						<button type="button" id="routes-add-here" class="route-chip"></button>
					</div>
				</div>
			</li>
			<li id="chainWidget" class="gridWidget" data-row="7" data-col="1" data-sizex="21" data-sizey="8" data-min-sizex="5" data-min-sizey="4" style="width: 1250px; height: 470px;">
				<div class="controls">
					<span id="chainTabs"></span>
					<i id="newTab" data-icon="plus" class="bar-btn bar-icon" data-tooltip="New tab"></i>
					<span class="bar-sep"></span>
					<i id="show-viewing" data-icon="eye" class="bar-btn bar-icon bar-toggle" data-tooltip="Add the system you are viewing to the chain"></i>
					<i id="show-favorite" data-icon="star" class="bar-btn bar-icon bar-toggle" data-tooltip="Add favorite systems to the chain"></i>
					<i id="show-chainLegend" class="bar-btn bar-icon" data-tooltip="<table id='guide'>
						<tr><td><div class='guide stable'></td><td>Stable</td><th>Auras</th></tr>
						<tr><td><div class='guide eol'></div></td><td>Life EOL (&lt;4h)</td><td><div class='guide aura jm-5kt frig'></div></td><td>Small</td></tr>
						<tr><td><div class='guide eol-1h'></div></td><td>Life &lt;1h</td><td><div class='guide aura jm-62kt'></div></td><td>Medium</td></tr>
						<tr><td><div class='guide destab'></div></td><td>Mass &lt;50%</td><td><div class='guide aura jm-375kt'></div></td><td>Large</td></tr>
						<tr><td><div class='guide critical'></div></td><td>Mass &lt;10%</td><td><div class='guide aura jm-2000kt'></div></td><td>X-Large</td></tr>
						<tr><td><div class='guide frig'></div></td><td>Frigate</td><td></td></tr>
					</table>">&equiv;</i>
					<span class="bar-sep"></span>
					<i id="hot-jump" data-icon="prop-mod" class="bar-btn bar-icon bar-toggle" data-tooltip="Jumping hot (prop mod on)"></i>
					<i id="higgs-jump" data-icon="anchor" class="bar-btn bar-icon bar-toggle" data-tooltip="Higgs anchor fitted"></i>
					<div class="bar-right">
						<button id="chain-zoom-reset" class="hidden bar-btn">Reset zoom</button>
						<!-- <i class="tutorial" data-tooltip="Show tutorial for this section">?</i> -->
					</div>
				</div>
				<div id="chainParent" class="content dragscroll">
					<div style="position: relative; display: table; width: 100%;">
						<table id="chainGrid">
							<tr class="top"><td></td></tr>
							<tr class="space hidden"><td></td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>1</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>2</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>3</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>4</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>5</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>6</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>7</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>8</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>9</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>10</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>11</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>12</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>13</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>14</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>15</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>16</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>17</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>18</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>19</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>20</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>21</td></tr>
							<tr class="line hidden"><td></td></tr>
							<tr class="space hidden"><td>22</td></tr>
						</table>
						<div id="chainMap"></div>
					</div>
				</div>
				<div id="menuContainer" style="position:absolute">
					<ul id="chainMenu" class="hidden">
						<!-- <li data-command="showInfo"><a>Show Info</a> -->
						<li><a>Navigation</a>
							<ul style="width: 10em;">
								<li data-command="setDest"><a>Set Destination</a></li>
								<li data-command="addWay"><a>Add Waypoint</a></li>
								<li>-</li>
								<li data-command="setDestAll"><a>Set Destination (All Tracked)</a></li>
								<li data-command="addWayAll"><a>Add Waypoint (All Tracked)</a></li>		
							</ul>
						</li>
						<li>
							<li data-command="flare"><a>Flares ...</a></li>
							<li data-command="mass"><a>Mass</a></li>
							<li data-command="collapse"><a>Collapse</a></li>
							<li data-command="ping"><a>Ping ...</a></li>
							<li data-command="route"><a id="routeMenuItem">[Add to routes]</a></li>
							<li data-command="copySystemName"><a id="copySystemNameMenuItem">[Copy system name]</a></li>
							<li data-command="makeTab"><a id="makeTabMenuItem">[makeTab]</a></li>
						</li>
					</ul>				
				</div>
			</li>
		</ul>
	</div>

	<div id="statusbar">
		<span id="serverStatus" class="pointer" data-tooltip="EVE server status and player count"><span class="bar-label">Tranquility</span><span class="bar-value">??,???</span></span>
		<span id="version" class="pointer" data-tooltip="<?= htmlspecialchars(VERSION_DETAIL) ?>"><span class="bar-label"><?= APP_NAME ?></span><span class="bar-value"><?= htmlspecialchars(VERSION_LABEL) ?></span></span>
		<span class="bar-end"><button id="theme-toggle" class="themebtn" type="button" aria-label="Switch to light" title="Switch to light">&#9788;</button><span id="eveTime" class="pointer" data-tooltip="EVE time (UTC)"><span class="bar-label">EVE Time</span><span id="serverTime" class="bar-value">??:??</span></span></span>
	</div>

	<div id="footer">
		<?php if (defined('ENABLE_DONATIONS') && ENABLE_DONATIONS) include 'donation_panel.inc'; ?>
		<?php printf("<span id='pageTime'>Page generated in %.3f seconds.</span>", microtime(true) - $startTime); ?>
		<p>All EVE related materials are the property of <a href="https://fenris.com" target="_blank" rel="noopener">Fenris Creations</a>, formerly CCP Games</p>
		<p id="legal" class="pointer">All EVE related materials are the property of Fenris Creations, formerly CCP Games. EVE Online&reg; and Fenris Creations&trade; and all related logos and other elements are trademarks of Fenris Creations. &copy; 2026 Fenris Creations. All rights reserved. All other trademarks are the property of their respective owners. All artwork, screenshots, characters, vehicles, storylines, world facts or other recognizable features of the intellectual property relating to these trademarks are likewise the intellectual property of Fenris Creations. Fenris Creations is in no way responsible for the content on or functioning of this website, nor can it be liable for any damage arising from the use of this website.</p>
	</div>
	</div>
	</div>

	<div id="dialog-deleteComment" title="Delete note" class="hidden confirm">
		<p class="confirm-lead">This note will be removed.</p>
		<p class="confirm-note">Everyone on the mask loses it; there is no undo for notes.</p>
	</div>

	<div id="dialog-match-holes" title="Match scanned holes" class="hidden confirm match-holes">
		<p class="confirm-lead" id="matchHolesLead"></p>
		<div class="match-rows" id="matchHolesRows"></div>
		<p class="confirm-note">A match gives the auto-mapped connection the scanned id, so nothing is deleted and the map keeps its shape. Unmatched holes are imported as new connections.</p>
	</div>

	<div id="dialog-deleteSig" title="Delete signature" class="hidden confirm">
		<p class="confirm-lead" id="deleteSigLead"></p>
		<ul class="confirm-list" id="deleteSigList"></ul>
		<p class="confirm-note" id="deleteSigNote"></p>
	</div>

	<div id="dialog-signature" title="Add Signature" class="hidden">
		<form id="form-signature" autocomplete="off">
			<input autocomplete="false" name="hidden" type="text" class="hidden" />
			<div class="row">
				<span class="label">ID:</span>
				<input name="signatureID_Alpha" type="text" maxlength="7" size="2" class="signatureID" autocomplete="off" placeholder="ABC" />
				<span class="label">-</span>
				<input name="signatureID_Numeric" type="text" maxlength="3" size="2" placeholder="###" class="signatureID" autocomplete="off" />
				<span id="signatureType" class="select">
					<select name="signatureType">
						<option value="unknown">Unknown</option>
						<option value="combat">Combat</option>
						<option value="wormhole">Wormhole</option>
						<option value="ore">Ore</option>
						<option value="data">Data</option>
						<option value="gas">Gas</option>
						<option value="relic">Relic</option>
					</select>
				</span>
			</div>
			<div class="row">
				<span class="label">Length:</span>
				<input type="text" value="" name="signatureLength" id="durationPicker" />
			</div>
			<div id="site">
				<div id="signatureName" class="row">
					<span class="label">Name:</span>
					<span><input name="signatureName" type="text" maxlength="100" autocomplete="off" /></span>
				</div>
			</div>
			<div id="wormhole" class="hidden">
				<div class="side">
					<div class="sideLabel"></div>
					<div class="row">
						<span class="label">Type:</span>
						<span data-autocomplete="sigTypeFrom">
							<input name="wormholeType" type="text" class="wormholeType" maxlength="4" size="4" autocomplete="off" />
						</span>
						<span id="wormholeTypeQuickSelectFrom" class="wormholeTypeQuickSelect quickSelectBar"></span>
						<!-- <span class="bookmark">
							<span class="label">BM:</span>
							<input name="" type="text" maxlength="10" size="8" />
						</span> -->
					</div>
					<div class="row">
						<span class="label">Leads:</span>
						<span data-autocomplete="sigSystems">
							<input name="leadsTo" type="text" maxlength="20" size="20" class="leadsTo" autocomplete="off" />
							<select>
								<!-- Values filled in by signature dialog JS -->
							</select>
						</span>
						<!-- no whitespace between the buttons, for alignment. Each family of chips is a group that wraps as one: a narrow dialog moves HS/LS/NS down together, never NS alone -->
						<div id="leadsToQuickBar" class="quickSelectBar"><span class="quick-group"><button type="button" class="quick-select" value="Class-1" tabindex="-1"><span class="class-1">C1<span></button><button type="button" class="quick-select" value="Class-2" tabindex="-1"><span class="class-2">C2<span></button><button type="button" class="quick-select" value="Class-3" tabindex="-1"><span class="class-3">C3<span></button><button type="button" class="quick-select" value="Class-4" tabindex="-1"><span class="class-4">C4<span></button><button type="button" class="quick-select" value="Class-5" tabindex="-1"><span class="class-5">C5<span></button><button type="button" class="quick-select" value="Class-6" tabindex="-1"><span class="class-6">C6<span></button></span><span class="quick-group"><button type="button" class="quick-select" value="High-Sec" tabindex="-1"><span class="hisec">HS<span></button><button type="button" class="quick-select" value="Low-Sec" tabindex="-1"><span class="lowsec">LS<span></button><button type="button" class="quick-select" value="Null-Sec" tabindex="-1"><span class="nullsec">NS<span></button></span><span class="quick-break"></span><span class="quick-group"><button type="button" class="quick-select" value="Triglavian" tabindex="-1"><span class="triglavian">Trig<span></button><button type="button" class="quick-select" value="Drifter" tabindex="-1"><span class="drifter">Drifter<span></button></span>
						</div>
					</div>
					<div class="row">
						<span class="label">Name:</span>
						<input name="wormholeName" type="text" maxlength="100" size="20" autocomplete="off" />
					</div>
					<div class="row">
						<span class="label">Life:</span>
						<input type="radio" class="mini-selector" name="wormholeLife" id="wormholeLifeStable"  value="stable"/>
						<label for="wormholeLifeStable" class="stable" title="More than 4 hours remaining">Stable</label>
						<input type="radio" class="mini-selector" name="wormholeLife" id="wormholeLifeEOL"  value="critical"/>
						<label for="wormholeLifeEOL" class="critical" title="End of life: less than 4 hours remaining">EOL</label>	
						<input type="radio" class="mini-selector" name="wormholeLife" id="wormholeLife1h"  value="<1h"/>
						<label for="wormholeLife1h" class="supercritical" title="Less than 1 hour remaining">&lt;1h</label>
					</div>
					<div class="row">
						<span class="label">Mass:</span>
						<input type="radio" class="mini-selector" name="wormholeMass" id="wormholeMassStable"  value="stable"/>
						<label for="wormholeMassStable" class="stable" title="More than 50% remaining">Stable</label>
						<input type="radio" class="mini-selector" name="wormholeMass" id="wormholeMassDestab" value="destab"/>
						<label for="wormholeMassDestab" class="destab" title="Less than 50% remaining">&lt;50%</label>
						<input type="radio" class="mini-selector" name="wormholeMass" id="wormholeMassCritical" value="critical" />
						<label for="wormholeMassCritical" class="critical" title="Less than 10% remaining">&lt;10%</label>
					</div>
				</div>
				<hr/>
				<div class="side">
					<div class="sideLabel"></div>
					<div class="row">
						<span class="label">ID:</span>
						<input name="signatureID2_Alpha" type="text" maxlength="3" size="2" class="signatureID" autocomplete="off" />
						<span class="label">-</span>
						<input name="signatureID2_Numeric" type="text" maxlength="3" size="2" placeholder="###" class="signatureID" autocomplete="off" />
					</div>
					<div class="row">
						<span class="label">Type:</span>
						<span data-autocomplete="sigTypeTo">
							<input name="wormholeType2" type="text" class="wormholeType" data-autocomplete="sigType" maxlength="4" size="4" autocomplete="off" />
						</span>
						<span id="wormholeTypeQuickSelectTo" class="wormholeTypeQuickSelect quickSelectBar"></span>
						<!-- <span class="bookmark">
							<span class="label">BM:</span>
							<input name="" type="text" maxlength="10" size="8" />
						</span> -->
					</div>
					<div class="row">
						<span class="label">Name:</span>
						<input name="wormholeName2" type="text" maxlength="100" size="20" autocomplete="off" />
					</div>
				</div>
			</div>
			<input type="submit" style="position: absolute; left: -99999px;" tabindex="-1" />
		</form>
	</div>

	<div id="dialog-admin" title="Mask Admin" class="hidden">
		<div style="height: 100%;">
			<div class="menu">
				<!-- menu -->
				<ul>
					<li data-window="default" class="active"><a href="#">Home</a></li>
					<li data-window="active-users" data-refresh="3000"><a href="#">Active Users</a></li>
					<li data-window="user-stats"><a href="#">User Stats</a></li>
					<li data-window="access-list"><a href="#">Access List</a></li>
				</ul>
			</div>
			<div class="window">
				<!-- window -->
				<div data-window="default">
					<h1>Welcome to the new Mask Admin feature!</h1>
					<br/>
					<p>This has been a long overdue feature, but thanks to the continued requests over the months I was finally able to make enough progress to have a first release.</p>
					<br/>
					<p>There may be a few minor bugs with the interface yet, I spent most of the time making sure the back-end security was solid so nobody saw users they shouldn't be. Also I was the only one testing this feature for opsec sake</p>
					<br/>
					<p>Please feel free to suggest additions, I plan to add many more menu items over the next few weeks but telling me what you all want will help me prioritize and make sure I don't overlook something useful</p>
					<br/>
					<ul>
						<li>Mask creators/owners get access to mask admin</li>
						<li>Custom corp masks the creating corp admins get access</li>
						<li>Works for the default private and corporate masks</li>
					</ul>
					<br/>
					<p>Thanks for using Tripwire, enjoy! :)</p>
				</div>
				<div data-window="active-users" class="hidden">
					<table data-sortable="true" width="100%" cellpadding="0" cellspacing="0">
						<thead>
							<tr>
								<th class="sortable">Account<i data-icon=""></i></th>
								<th class="sortable">Character<i data-icon=""></i></th>
								<th class="sortable">System<i data-icon=""></i></th>
								<th class="sortable">Ship Name<i data-icon=""></i></th>
								<th class="sortable">Ship Type<i data-icon=""></i></th>
								<th class="sortable">Station<i data-icon=""></i></th>
							</tr>
						</thead>
						<tbody>
							<tr class="hidden">
								<td data-col="accountCharacterName"></td>
								<td data-col="characterName"></td>
								<td data-col="systemName"></td>
								<td data-col="shipName"></td>
								<td data-col="shipTypeName"></td>
								<td data-col="stationName"></td>
							</tr>
						</tbody>
					</table>
				</div>
				<div data-window="user-stats" class="hidden">
					<table data-sortable="true" width="100%" cellpadding="0" cellspacing="0">
						<thead>
							<tr>
								<th colspan="2"></th>
								<th colspan="3">Signatures</th>
								<th colspan="3">Wormholes</th>
								<th colspan="3">Comments</th>
								<th colspan="3"></th>
							</tr>
							<tr>
								<th class="sortable">Character<i data-icon=""></i></th>
								<th class="sortable">Corporation<i data-icon=""></i></th>
								<th class="sortable">Added<i data-icon=""></i></th>
								<th class="sortable">Updated<i data-icon=""></i></th>
								<th class="sortable">Deleted<i data-icon=""></i></th>
								<th class="sortable">Added<i data-icon=""></i></th>
								<th class="sortable">Updated<i data-icon=""></i></th>
								<th class="sortable">Deleted<i data-icon=""></i></th>
								<th class="sortable">Added<i data-icon=""></i></th>
								<th class="sortable">Updated<i data-icon=""></i></th>
								<th class="sortable">Deleted<i data-icon=""></i></th>
								<th class="sortable"># of Logins<i data-icon=""></i></th>
								<th class="sortable">Last Login<i data-icon=""></i></th>
							</tr>
						</thead>
						<tbody>
							<tr class="hidden">
								<td data-col="characterName"></td>
								<td data-col="corporationName"></td>
								<td data-col="signatures_added" data-format="number" class="text-center"></td>
								<td data-col="signatures_updated" data-format="number" class="text-center"></td>
								<td data-col="signatures_deleted" data-format="number" class="text-center"></td>
								<td data-col="wormholes_added" data-format="number" class="text-center"></td>
								<td data-col="wormholes_updated" data-format="number" class="text-center"></td>
								<td data-col="wormholes_deleted" data-format="number" class="text-center"></td>
								<td data-col="comments_added" data-format="number" class="text-center"></td>
								<td data-col="comments_updated" data-format="number" class="text-center"></td>
								<td data-col="comments_deleted" data-format="number" class="text-center"></td>
								<td data-col="logins" data-format="number" class="text-center"></td>
								<td data-col="lastLogin" class="text-center"></td>
							</tr>
						</tbody>
					</table>
				</div>
				<div data-window="access-list" class="hidden">
					<table data-sortable="true" width="100%" cellpadding="0" cellspacing="0">
						<thead>
							<tr>
								<th class="sortable">Character<i data-icon=""></i></th>
								<th class="sortable">Corporation<i data-icon=""></i></th>
								<th class="sortable">Date added<i data-icon=""></i></th>
							</tr>
						</thead>
						<tbody>
							<tr class="hidden">
								<td data-col="characterName"></td>
								<td data-col="corporationName"></td>
								<td data-col="added" class="text-center"></td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</div>
	</div>
	
	<div id="dialog-masks" title="Masks" class="hidden">
		<div id="masks">
			<div class="maskCategory">
				<div class="maskCategoryLabel">Default</div>
				<div id="default"></div>
			</div>
			<div class="maskCategory">
				<div class="maskCategoryLabel">I Own</div>
				<div id="owned"></div>
			</div>
			<div class="maskCategory">
				<div class="maskCategoryLabel">I'm Invited</div>
				<div id="invited"></div>
			</div>
		</div>
		<div id="maskControls">
				<input type="button" id="edit" value="Edit" />
				<input type="button" id="delete" value="Delete" />
		</div>		
		<div id="mask-explanation"><p>The mask source icons <span class="mask"><i data-icon="eye" class="global" data-tooltip="Global mask, visible to everyone"></i>, <i data-icon="user" class="character" data-tooltip="Personal mask, managed by the owner"></i>, <i data-icon="star" class="corporate" data-tooltip="Corporate mask, managed by corp admins"></i>, <i data-icon="star" class="alliance"data-tooltip="Alliance mask"></i></span> show where the mask comes from.</p>
		<p>The color of the bar on the mask preview shows how you are invited to it: grey, green or blue for being invited personally, through your corp or through your alliance. Only corp admins can add/remove corp-joined masks from the quick switch.</p>
		</div>
	</div>

	<div id="dialog-options" title="Settings" class="hidden">
		<div id="optionsAccordion" class="settings">
			<nav class="settings-tabs" role="tablist" aria-label="Settings sections">
				<button type="button" role="tab" data-tab="account" aria-selected="true">Account</button>
				<button type="button" role="tab" data-tab="map" aria-selected="false">Map</button>
				<button type="button" role="tab" data-tab="signatures" aria-selected="false">Signatures</button>
				<button type="button" role="tab" data-tab="display" aria-selected="false">Display</button>
				<button type="button" role="tab" data-tab="voice" aria-selected="false">Voice</button>
				<button type="button" role="tab" data-tab="bookmarks" aria-selected="false">Bookmarks</button>
				<button type="button" role="tab" data-tab="stats" aria-selected="false">Statistics</button>
			</nav>

			<section class="settings-pane" data-pane="account" role="tabpanel">
				<div class="field"><span class="field-label">Username</span><span class="field-value" id="username"></span></div>
				<div class="field field-block">
					<span class="field-label">Characters <small>tracked by this account; the active one drives the map</small></span>
					<div class="field-value" id="characters"></div>
				</div>
				<div class="field-actions">
					<input type="button" id="addESI" class="is-primary" value="Add character" />
					<input type="button" id="usernameChange" value="Change username" />
					<input type="button" id="pwChange" value="Change password" />
				</div>
			</section>

			<section class="settings-pane" data-pane="map" role="tabpanel" hidden>
				<div class="field"><label class="field-label" for="renderer">Layout</label>
					<select id="renderer">
						<option value="orgChartTop">Tree, current system at top</option>
						<option value="orgChartSide">Tree, current system at left</option>
						<option value="radial">Radial, current system in the middle</option>
						<option value="orgChart">Classic tree</option>
					</select>
				</div>
				<div class="field"><label class="field-label" for="gridlines">Gridlines</label>
					<label class="switch"><input type="checkbox" id="gridlines" name="gridlines" /><span class="switch-track"></span></label>
				</div>
				<div class="field"><label class="field-label" for="aura">Line aura <small>not in Classic</small></label>
					<label class="switch"><input type="checkbox" id="aura" name="aura" /><span class="switch-track"></span></label>
				</div>
				<div class="field"><span class="field-label">Line weight <small>not in Classic</small></span>
					<span class="slider-wrap"><div id="node-spacing-line-weight-slider" class="spacing-slider"></div><label for="node-spacing-line-weight-slider" class="slider-value"></label></span>
				</div>
				<div class="field"><label class="field-label" for="scrollWithoutCtrl">Zoom with plain scroll <small>instead of Ctrl + scroll</small></label>
					<label class="switch"><input type="checkbox" id="scrollWithoutCtrl" name="scrollWithoutCtrl" /><span class="switch-track"></span></label>
				</div>
				<div class="field"><span class="field-label">Label wormholes by</span>
					<span class="segmented" role="radiogroup">
						<input type="radio" name="node-reference" id="node-reference-type" value="type" /><label for="node-reference-type">Type</label>
						<input type="radio" name="node-reference" id="node-reference-id" value="id" /><label for="node-reference-id">Signature</label>
					</span>
				</div>
				<div class="field"><label class="field-label" for="chainSigNameLocation">Signature name on map</label>
					<select id="chainSigNameLocation">
						<option value="name">Instead of the system name</option>
						<option value="name_prefix">Before the system name</option>
						<option value="ref">Instead of the reference</option>
						<option value="ref_prefix">Before the reference</option>
						<option value="none">Not shown</option>
					</select>
				</div>
				<div class="field"><span class="field-label">Node spacing <small>not in Classic</small></span>
					<span class="slider-wrap slider-pair">
						<span>X <div id="node-spacing-x-slider" class="spacing-slider"></div><label for="node-spacing-x-slider" class="slider-value"></label></span>
						<span>Y <div id="node-spacing-y-slider" class="spacing-slider"></div><label for="node-spacing-y-slider" class="slider-value"></label></span>
					</span>
				</div>
				<h4 class="field-group">Routes</h4>
				<div class="field"><label class="field-label" for="chainRoutingLimit">Show route squares up to</label>
					<select id="chainRoutingLimit">
						<option value="0">Off</option>
						<option value="5">5 jumps</option>
						<option value="10">10 jumps</option>
						<option value="15">15 jumps</option>
						<option value="20">20 jumps</option>
						<option value="1000">Any distance</option>
					</select>
				</div>
				<p class="field-note">Safety, ship size and systems to avoid are set in the Routes panel.</p>
			</section>

			<section class="settings-pane" data-pane="signatures" role="tabpanel" hidden>
				<div class="field"><label class="field-label" for="editType">Default type when adding</label>
					<select id="editType">
						<option value="unknown">Unknown</option>
						<option value="combat">Combat</option>
						<option value="wormhole">Wormhole</option>
						<option value="ore">Ore</option>
						<option value="data">Data</option>
						<option value="gas">Gas</option>
						<option value="relic">Relic</option>
					</select>
				</div>
				<div class="field"><label class="field-label" for="wormholeLife">Default wormhole lifetime <small>Entering the wormhole's type sets its real lifetime</small></label>
					<select id="wormholeLife">
						<option value="16">16 hours</option>
						<option value="24">24 hours</option>
						<option value="48">48 hours</option>
						<option value="72">72 hours</option>
					</select>
				</div>
				<div class="field"><label class="field-label" for="pasteLife">Default signature lifetime</label>
					<select id="pasteLife">
						<option value="24">24 hours</option>
						<option value="48">48 hours</option>
						<option value="72">72 hours</option>
						<option value="168">7 days</option>
						<option value="672">28 days</option>
					</select>
				</div>
				<div class="field"><label class="field-label" for="copySeparator">Separator when copying</label>
					<input type="text" id="copySeparator" maxlength="20" />
				</div>
				<div class="field"><label class="field-label" for="sigDensity">Row spacing <small>Auto goes compact when the list would scroll</small></label>
					<select id="sigDensity">
						<option value="auto">Auto</option>
						<option value="comfortable">Comfortable</option>
						<option value="compact">Compact</option>
					</select>
				</div>
			</section>

			<section class="settings-pane" data-pane="display" role="tabpanel" hidden>
				<h4 class="field-group">Panels</h4>
				<div class="field field-block">
					<span class="field-label">Show and order <small>the chain stays full width and can sit above or below the row of three</small></span>
					<div class="field-value" id="panel-settings"></div>
				</div>
				<h4 class="field-group">Appearance</h4>
				<div class="field"><span class="field-label">Theme <small>also beside EVE time, at the bottom</small></span>
					<span class="segmented" role="radiogroup" aria-label="Theme">
						<input type="radio" name="room" id="room-auto" value="auto" /><label for="room-auto">Follow device</label>
						<input type="radio" name="room" id="room-light" value="light" /><label for="room-light">Light</label>
						<input type="radio" name="room" id="room-dark" value="dark" /><label for="room-dark">Dark</label>
					</span>
				</div>
				<div class="field"><label class="field-label" for="background-image">Background image <small>URL</small></label>
					<input type="text" id="background-image" maxlength="200" />
				</div>
				<div class="field"><span class="field-label">Interface scale</span>
					<span class="slider-wrap"><div id="uiscale-slider"></div><label for="uiscale-slider" class="slider-value"></label></span>
				</div>
			</section>

			<section class="settings-pane" data-pane="voice" role="tabpanel" hidden>
				<div class="field"><label class="field-label" for="voice-enabled">Announce jumps <small>when your tracked pilot jumps into wormhole space</small></label>
					<label class="switch"><input type="checkbox" id="voice-enabled" /><span class="switch-track"></span></label>
				</div>
				<div class="field"><span class="field-label">Systems</span>
					<span class="segmented" role="radiogroup" aria-label="Which systems">
						<input type="radio" name="voice-trigger" id="voice-trigger-new" value="new" /><label for="voice-trigger-new">New to the map</label>
						<input type="radio" name="voice-trigger" id="voice-trigger-all" value="all" /><label for="voice-trigger-all">Every one</label>
					</span>
				</div>
				<div class="field"><span class="field-label">Detail <small id="voice-detail-example"></small></span>
					<span class="segmented" role="radiogroup" aria-label="Detail">
						<input type="radio" name="voice-detail" id="voice-detail-brief" value="brief" /><label for="voice-detail-brief">Brief</label>
						<input type="radio" name="voice-detail" id="voice-detail-full" value="full" /><label for="voice-detail-full">Full</label>
					</span>
				</div>
				<div class="field field-block"><span class="field-label">Say</span>
					<div class="voice-parts">
						<label><input type="checkbox" data-voice-part="arrival" /> Class and effect</label>
						<label><input type="checkbox" data-voice-part="kills" /> Recent kills</label>
						<label><input type="checkbox" data-voice-part="digits" /> Last three digits</label>
						<label><input type="checkbox" data-voice-part="who" /> Who is killing</label>
						<label><input type="checkbox" data-voice-part="statics" /> Statics</label>
						<label><input type="checkbox" data-voice-part="live" /> Kills as they happen</label>
						<label><input type="checkbox" data-voice-part="hubs" /> Thera and Turnur</label>
					</div>
				</div>

				<h4 class="field-group">Voice</h4>
				<div class="field"><span class="field-label">Engine</span>
					<span class="segmented" role="radiogroup" aria-label="Engine">
						<input type="radio" name="voice-engine" id="voice-engine-browser" value="browser" /><label for="voice-engine-browser">This browser</label>
						<input type="radio" name="voice-engine" id="voice-engine-eleven" value="elevenlabs" /><label for="voice-engine-eleven">ElevenLabs</label>
					</span>
				</div>
				<div class="field voice-browser-only"><label class="field-label" for="voice-choice">Voice</label>
					<select id="voice-choice"></select>
				</div>
				<div class="field voice-eleven-only"><label class="field-label" for="voice-eleven-key">Your key <small id="voice-eleven-key-note">kept in this browser, sent only to ElevenLabs</small></label>
					<span class="field-inline"><input type="password" id="voice-eleven-key" autocomplete="off" spellcheck="false" /><button type="button" id="voice-eleven-forget" class="link-btn" hidden>Forget</button></span>
				</div>
				<div class="field voice-eleven-only"><label class="field-label" for="voice-eleven-voice">Voice</label>
					<select id="voice-eleven-voice"></select>
				</div>
				<div class="field voice-eleven-only"><label class="field-label" for="voice-eleven-model">Model</label>
					<select id="voice-eleven-model">
						<option value="eleven_flash_v2_5">Flash, fast</option>
						<option value="eleven_multilingual_v2">Multilingual</option>
					</select>
				</div>
				<div class="field"><span class="field-label">Speed</span>
					<span class="slider-wrap"><div id="voice-rate-slider" class="spacing-slider"></div><label for="voice-rate-slider" class="slider-value"></label></span>
				</div>
				<div class="field"><span class="field-label">Volume</span>
					<span class="slider-wrap"><div id="voice-volume-slider" class="spacing-slider"></div><label for="voice-volume-slider" class="slider-value"></label></span>
				</div>
				<div class="field voice-try"><p class="voice-status" id="voice-status" role="status"></p>
					<input type="button" id="voice-preview" value="Preview" />
				</div>
			</section>

			<section class="settings-pane" data-pane="bookmarks" role="tabpanel" hidden>
				<p class="bm-lead">Paste bookmarks copied from EVE like a scan. Tripwire reads what EVE names (signature ids, wormhole types like B274, system and site names) and the words below.</p>
				<div class="field field-block">
					<label class="field-label" for="bm-try">Try a title</label>
					<input type="text" id="bm-try" spellcheck="false" autocomplete="off" placeholder="ABC-123 B274 EOL" />
					<p class="bm-result" id="bm-result" role="status"></p>
				</div>
				<h4 class="field-group">Words</h4>
				<div class="field"><label class="field-label" for="bm-own">Use my own words <small id="bm-source"></small></label>
					<label class="switch"><input type="checkbox" id="bm-own" /><span class="switch-track"></span></label>
				</div>
				<div class="bm-dups" id="bm-dups" role="status" hidden></div>
				<div class="bm-aliases" id="bm-aliases" hidden></div>
				<div class="bm-words" id="bm-words"></div>
				<button type="button" class="link-btn bm-add" id="bm-add" hidden>Add a word</button>
			</section>

			<section class="settings-pane" data-pane="stats" role="tabpanel" hidden>
				<dl class="stats">
					<dt>Signatures added</dt><dd id="signatures_added"></dd>
					<dt>Signatures updated</dt><dd id="signatures_updated"></dd>
					<dt>Signatures deleted</dt><dd id="signatures_deleted"></dd>
					<dt>Wormholes added</dt><dd id="wormholes_added"></dd>
					<dt>Wormholes updated</dt><dd id="wormholes_updated"></dd>
					<dt>Wormholes deleted</dt><dd id="wormholes_deleted"></dd>
					<dt>Notes added</dt><dd id="comments_added"></dd>
					<dt>Notes updated</dt><dd id="comments_updated"></dd>
					<dt>Notes deleted</dt><dd id="comments_deleted"></dd>
					<dt>Systems visited</dt><dd id="systems_visited"></dd>
					<dt>Logins</dt><dd id="logins"></dd>
					<dt>Last login</dt><dd id="lastLogin"></dd>
				</dl>
			</section>
		</div>
	</div>

	<div id="dialog-usernameChange" title="Change Username" class="hidden">
		<form id="usernameForm">
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>Current Username:</th>
					<td id="username"></td>
				</tr>
				<tr>
					<th>New Username:</th>
					<td><input type="text" name="username" size="16" maxlength="25" /></td>
				</tr>
			</table>
			<p id="usernameError" class="critical hidden"></p>
		</form>
	</div>

	<div id="dialog-pwChange" title="Change Password" class="hidden">
		<form id="pwForm">
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>New Password:</th>
					<td><input type="password" name="password" maxlength="35" /></td>
				</tr>
				<tr>
					<th>Confirm:</th>
					<td><input type="password" name="confirm" maxlength="35" /></td>
				</tr>
			</table>
			<p id="pwError" class="critical hidden"></p>
		</form>
	</div>

	<div id="dialog-createMask" title="Create Mask" class="hidden">
		<form>
			<input type="hidden" name="mode" value="create" />
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>Mask Name:</th>
					<td><input type="text" name="name" maxlength="100" /></td>
				</tr>
				<tr>
					<th>Mask Type:</th>
					<td>
						<select name="type">
							<option value="char">Character</option>
							<option value="corp">Corporate</option>
						</select>
					</td>
				</tr>
				<tr>
					<th colspan="2">Who has access:</th>
				</tr>
				<tr>
					<th colspan="2" id="accessList">
						<input type="checkbox" onclick="return false" id="create_add" value="" class="selector static">
						<label for="create_add" style="width: 100%; margin-left: -5px;" class="static">
							<i data-icon="plus" style="font-size: 3em; margin: 16px 0 0 16px; display: block;" class="static"></i>
						</label>
					</th>
				</tr>
			</table>
		</form>
	</div>

	<div id="dialog-editMask" title="Edit Mask" class="hidden">
		<form>
			<input type="hidden" name="mode" value="save" />
			<input type="hidden" name="mask" value="" />
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>Mask Name:</th>
					<td id="name"></td>
				</tr>
				<tr>
					<th colspan="2">Who has access:</th>
				</tr>
				<tr>
					<th colspan="2">
						<div id="loading" style="text-align: center; padding-top: 10px; margin-left: -50px;">
							Getting API data...
							<span style="position: absolute; margin-top: -10px; padding-left: 25px;" class="" id="searchSpinner">
								<!-- Loading animation container -->
								<div class="loading">
								    <!-- We make this div spin -->
								    <div class="spinner">
								        <!-- Mask of the quarter of circle -->
								        <div class="mask">
								            <!-- Inner masked circle -->
								            <div class="maskedCircle"></div>
								        </div>
								    </div>
								</div>
							</span>
						</div>
						<div id="accessList">
							<input type="checkbox" onclick="return false" id="edit_add" value="" class="selector static">
							<label for="edit_add" class="static">
								<i data-icon="plus" style="font-size: 3em; margin: 16px 0 0 16px; display: block;" class="static"></i>
							</label>
						</div>
					</th>
				</tr>
			</table>
		</form>
	</div>

	<div id="dialog-joinMask" title="Find Mask" class="hidden">
		<form>
			<input type="hidden" name="mode" value="find" />
			<input type="hidden" name="find" value="" />
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>Mask Name:</th>
					<td><input type="text" name="name" /></td>
				</tr>
				<tr>
					<td colspan="2">
						<span style="position: absolute; left: 15px;" class="hidden" id="loading">
							<!-- Loading animation container -->
							<div class="loading">
							    <!-- We make this div spin -->
							    <div class="spinner">
							        <!-- Mask of the quarter of circle -->
							        <div class="mask">
							            <!-- Inner masked circle -->
							            <div class="maskedCircle"></div>
							        </div>
							    </div>
							</div>
						</span>
						<input type="submit" value="Search" />
					</td>
				</tr>
				<tr>
					<th colspan="2">
						<div id="results"></div>
					</th>
				</tr>
			</table>
		</form>
	</div>

	<div id="dialog-EVEsearch" title="Search" class="hidden">
		<form id="EVEsearch">
			<input type="hidden" name="mode" value="search" />
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>Search:</th>
					<td><input type="text" name="name" maxlength="50" /></td>
				</tr>
				<tr>
					<td colspan="2">
						<input type="checkbox" value="character" name="category" id="characterSearch" checked="checked"/>
						<label for="characterSearch">Character</label>
						<input type="checkbox" value="corporation" name="category" id="corporationSearch" checked="checked" />
						<label for="corporationSearch">Corporation</label>
						<input type="checkbox" value="alliance" name="category" id="allianceSearch" checked="checked" />
						<label for="allianceSearch">Alliance</label>
						<br/>
						<input type="checkbox" value="exact" name="exact" id="exactSearch" />
						<label for="exactSearch">Exact Match</label>
					</td>
				</tr>
				<tr>
					<td colspan="2">
						<span style="position: absolute; left: 15px;" class="hidden" id="searchSpinner">
							<!-- Loading animation container -->
							<div class="loading">
							    <!-- We make this div spin -->
							    <div class="spinner">
							        <!-- Mask of the quarter of circle -->
							        <div class="mask">
							            <!-- Inner masked circle -->
							            <div class="maskedCircle"></div>
							        </div>
							    </div>
							</div>
						</span>
						<span style="position: absolute; left: 15px; text-align: left;" id="searchCount"></span>
						<input type="submit" value="Search" />
					</td>
				</tr>
				<tr>
					<th colspan="2">
						<div id="EVESearchResults"></div>
					</th>
				</tr>
			</table>
		</form>
	</div>

	<div id="dialog-api" title="Access via API" class="hidden">
		<form id="reset_form">
			<span data-icon="alert"></span> You must use an API Key from the character you registered with.<br/><br/>
			<div style="font-style: italic; clear: both;">* Do not use multi-character APIs</div>
			<br/>
			<a href="https://support.eveonline.com/api" target="_blank" tabindex="-1">View your EVE API keys</a>
			<br/><br/>
			<table class="stdTable">
				<tr><th>Key ID:</th><td><input type=text id="keyID" size="8" maxlength="12" /></td></tr>
				<tr><th>vCode:</th><td><input type=text id="vCode" maxlength="100" style="box-sizing: border-box; width: 100%;" /></td></tr>
			</table>
		</form>
	</div>

	<div id="dialog-mass" title="" class="hidden">
		<p><span id="mass-systems">-</span><span id="mass-placeholder-desc" data-tooltip="Based on system types.<br>Enter the actual hole type in the Edit Signature panel for accurate mass values."> (Inferred hole type)</span></p>
		<p>Total recorded: <b id="mass-jumped">?</b> of ~<span id="mass-capacity">?</span> [<span data-tooltip="Wormhole mass can be ±10%, and there might be unrecorded jumps.">?</span>]</p>
		<p>Show jumps down to: 
			<label><input type="radio" name="show-mass" value="capital"> Capital only</label>
			<label><input type="radio" name="show-mass" value="battleship"> Battleships</label>
			<label><input type="radio" name="show-mass" value="cruiser"> Cruisers</label>
			<label><input type="radio" name="show-mass" value="all" checked> All jumps</label>
		</p>
		<div id="massTableContainer"><table id="massTable">
			<thead>
				<tr>
					<th>Character</th>
					<th>Direction</th>
					<th>Ship Type</th>
					<th>Mass [<span data-tooltip="Hot jumps <i data-icon=prop-mod></i> add prop mod (50kt except for caps) to mass<br>Higgs <i data-icon=anchor></i> doubles jump mass">?</span>]</th>
					<th>Time</th>
				</tr>
			</thead>
			<tbody></tbody>
		</table></div>
	</div>

	<div id="dialog-ping" title="" class="hidden" style="width:300px">
		<form id="ping_form">
			<p>Enter information about why you're pinging the system. You don't need to include the system name, Tripwire will add system information to the message.</p>
			<textarea id="ping-text" style="width:100%; margin-left: 0; margin-top: 8px; height: 150px"></textarea>
		</form>
	</div>

	<div id="dialog-flare" title="" class="hidden" style="width:300px">
		<div id="flare-node" class="ui-widget-reset" style="float:right; padding-right: 20px; padding-top: 20px">
			<!-- filled in dynamically -->
		</div>
		<form id="flare_form">
			<p>Select or remove a flare:</p>
			<p style="margin-left: 1em">
			<label><input type="radio" name="flare-type" value="none"> None</label><br>
			<label><input type="radio" name="flare-type" value="red" class="red"> Red (battle, hostile, dangerous)</label><br>
			<label><input type="radio" name="flare-type" value="yellow" class="yellow"> Yellow (hold, warning)</label><br>
			<label><input type="radio" name="flare-type" value="green" class="green"> Green (op, rally, friendly)</label>
			</p>
			
			<p>Flare for:
			<label><input type="radio" name="flare-expiry" value="86400"> 1 day</label>
			<label><input type="radio" name="flare-expiry" value="none"> Forever</label>
			</p>
			
			<p>Optionally, enter a reason:
			<textarea id="flare-text" style="width:100%; margin-left: 0; margin-top: 8px; height: 70px"></textarea>
		</form>
	</div>
	
	<div id="dialog-newTab" title="New Tab" class="hidden">
		<form id="newTab_form">
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>Name:</th><td><input type="text" class="name" maxlength="20" size="20" /></td>
				</tr>
				<tr>
					<th>System:</th><td><input type="radio" name="tabType" id="tabType1" checked="checked" style="vertical-align: text-top;" /><input type="text" class="sigSystemsAutocomplete" size="20" /></td>
				</tr>
				<tr>
					<th></th><td><input type="radio" name="tabType" id="tabType2" style="vertical-align: middle;" /><label for="tabType2" style="width: 164px; display: inline-block; padding-left: 2px; text-align: left;">&nbsp;K-Space</label></td>
				</tr>
				<tr>
					<th></th><td><input type="checkbox" id="tabThera" /><label for="tabThera">Include EVE-Scout's Thera chain</label></td>
				</tr>
			</table>
			<input type="submit" style="position: absolute; left: -9999px; top: 0"/>
		</form>
	</div>

	<div id="dialog-editTab" title="Edit Tab" class="hidden">
		<form id="editTab_form">
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
				<tr>
					<th>Name:</th>
					<td><input type="text" class="name" maxlength="20" size="20" /></td>
				</tr>
				<tr>
					<th>System:</th>
					<td><input type="radio" name="tabType" id="editTabType1" checked="checked" style="vertical-align: text-top;" /><input type="text" class="sigSystemsAutocomplete" size="20" /></td>
				</tr>
				<tr>
					<th></th>
					<td><input type="radio" name="tabType" id="editTabType2" style="vertical-align: middle;" /><label for="editTabType2" style="width: 164px; display: inline-block; padding-left: 2px; text-align: left;">&nbsp;K-Space</label></td>
				</tr>
				<tr>
					<th></th>
					<td><input type="checkbox" id="editTabThera" /><label for="editTabThera">Include EVE-Scout's Thera chain</label></td>
				</tr>
			</table>
			<input type="submit" style="position: absolute; left: -9999px; top: 0"/>
		</form>
	</div>

	<div id="dialog-select-signature" title="&nbsp;" class="hidden return-invisible">
			Jumping from <span id="select-sig-from">[from]</span> to <span id="select-sig-to">[to].</span>
			<br>Which signature would you like to update?<br/><br/>
			<table class="optionsTable" width="100%" cellpadding="1" cellspacing="0">
					<thead>
							<tr>
									<th></th>
									<th class="centerAlign">ID</th>
									<th class="centerAlign">Type</th>
									<th class="centerAlign">Leads To</th>
									<th class="centerAlign">Life</th>
									<th class="centerAlign">Mass</th>
							</tr>
					</thead>
					<tbody></tbody>
			</table>
	</div>

	<div id="dialog-error" title="Error" class="hidden">
		<span data-icon="alert" class="critical"></span>
		<span id="msg"></span>
	</div>

	<div id="dialog-msg" title="&nbsp;" class="hidden">
		<span data-icon="info"></span>
		<span id="msg"></span>
	</div>

	<div id="dialog-confirm" title="&nbsp;" class="hidden">
		<span data-icon="info"></span>
		<span id="msg"></span>
	</div>

	<ul id="signatureColumnMenu" class="hidden">
		<li data-command="leftAlign"><a>Left align</a></li>
		<li data-command="centerAlign"><a>Center align</a></li>
		<li data-command="rightAlign"><a>Right align</a></li>
	</ul>

	<div id="chainTab" class="hidden">
		<span class="tab">
			<span class="name" data-tab=""></span>
			<i class="closeTab" data-icon="times"></i>
			<i class="editTab" data-icon="edit"></i>
		</span>
	</div>

	<div id="chainNode" class="hidden">
		<div class="nodeIcons">
			<div style="float: left;">
				<i class="whEffect invisible"></i>
			</div>
			<div style="float: right;">
				<i data-icon="user" class="invisible confused"></i>
				<span class="badge invisible"></span>
			</div>
		</div>
		<h4 class="nodeClass">??</h4>
		<h4 class="nodeSystem"><a href="" class="invisible">system</a></h4>
		<h4 class="nodeType">&nbsp;</h4>
		<div class="nodeActivity">
			<span class="jumps invisible">&#9679;</span>&nbsp;<span class="pods invisible">&#9679;</span>&nbsp;&nbsp;<span class="ships invisible">&#9679;</span>&nbsp;<span class="npcs invisible">&#9679;</span>
		</div>
	</div>

	<textarea id="clipboard"></textarea>

	<?php
		$analytics_enabled = defined('ENABLE_ANALYTICS') && ENABLE_ANALYTICS;
		$analytics_file = dirname( __FILE__ ) . "/analytics.inc.php";
		if ( $analytics_enabled && file_exists( $analytics_file ) ) include_once( $analytics_file );
		$init_fields = [
			'characterID' => $_SESSION['characterID'],
			'characterName' => $_SESSION['characterName'],
			'options' => $_SESSION['options']
		];
	?>

	<script type="text/javascript">
		const init = <?= json_encode($init_fields, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
		init.masks = <?= json_encode(getMasks($_SESSION['characterID'], $_SESSION['corporationID'], $_SESSION['admin'], $_SESSION['mask']), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;

		<?php if ($analytics_enabled): ?>
		var passiveHitTimer;
		function passiveHit() {
			ga('send', 'pageview');
			clearTimeout(passiveHitTimer);
			passiveHitTimer = setTimeout("passiveHit()", 240000);
		}

		setTimeout("passiveHit()", 240000);
		<?php endif; ?>

		// Monitor event listeners
		var listenerCount = 0;
		(function() {
		    var ael = Node.prototype.addEventListener;
		    Node.prototype.addEventListener = function() {
		         listenerCount++;
		         ael.apply(this, arguments);
		    }
		    var rel = Node.prototype.removeEventListener;
		    Node.prototype.removeEventListener = function() {
		         listenerCount--;
		         rel.apply(this, arguments);
		    }
		})();

	</script>

	<!-- JS Includes -->
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery-3.3.1.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery-ui-1.12.1.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.tablesorter.combined.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.ui-contextmenu.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.plugin.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.countdown.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.gridster.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.knob.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.jbox-0.4.9.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.jbox-notice-0.4.9.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/jquery.duration-picker.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/dragscroll.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/lodash.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="https://www.gstatic.com/charts/loader.js"></script>
	<!-- Google Charts -->
	<script type="text/javascript">google.charts.load('current', {packages: ['corechart', 'orgchart']});</script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/moment.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/intro.min.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/combine.js?v=<?= VERSION ?>"></script>
	<script type="text/javascript" src="//<?= CDN_DOMAIN ?>/js/app.min.js?v=<?= VERSION ?>"></script>
	<!-- JS Includes -->
</body>
</html>
