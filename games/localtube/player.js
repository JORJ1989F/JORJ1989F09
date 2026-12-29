"use strict";
/* The mini player, the full view, and the controls they share.
   Produced by Jack Orville Rose Jr */

const ICONS = {
  play: "M6 4v16l14-8z",
  pause: "M6 4h4.5v16H6zM13.5 4H18v16h-4.5z",
  prev: "M4 4h3v16H4zM20 4v16L8 12z",
  next: "M17 4h3v16h-3zM4 4v16l12-8z",
  sound: "M3 9h4l6-5v16l-6-5H3zM16 7c2 1 3.2 3 3.2 5S18 16 16 17z",
  muted: "M3 9h4l6-5v16l-6-5H3zM15.2 10l1.5-1.5 2 2 2-2 1.5 1.5-2 2 2 2-1.5 1.5-2-2-2 2-1.5-1.5 2-2z",
  fullscreen: "M3 3h7v2.5H5.5V10H3zM14 3h7v7h-2.5V5.5H14zM3 14h2.5v4.5H10V21H3zM18.5 14H21v7h-7v-2.5h4.5z",
  windowed: "M7.5 3H10v7H3V7.5h4.5zM14 3h2.5v4.5H21V10h-7zM3 14h7v7H7.5v-4.5H3zM14 14h7v2.5h-4.5V21H14z",
  full: "M2 4h20v16H2zM4.5 6.5v11h15v-11z",
  mini: "M2 4h20v16H2zM4.5 6.5v11h15v-11zM11.5 11.5h6.5v4.5h-6.5z",
  popout: "M3 5h8v2.5H5.5v11h11V13H19v8H3zM14 3h7v7h-2.5V7.3l-6.6 6.6-1.8-1.8 6.6-6.6H14z",
  star: "M12 2.8l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.7l6.6-.9z",
  stop: "M5 5h14v14H5z"
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[name]}"/></svg>`;

/* The channel number on the picture: 5 by 7 blocks, the way a cable box drew it. */
const BLOCKS = { 0: "01110 10001 10001 10001 10001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110", 2: "01110 10001 00001 01110 10000 10000 11111", 3: "01110 10001 00001 00110 00001 10001 01110", 4: "10010 10010 10010 11111 00010 00010 00010", 5: "11111 10000 10000 11110 00001 00001 11110", 6: "01110 10000 10000 11110 10001 10001 01110", 7: "11111 00001 00001 00001 00001 00001 00001", 8: "01110 10001 10001 01110 10001 10001 01110", 9: "01110 10001 10001 01111 00001 00001 01110", "-": "00000 00000 00000 11111 00000 00000 00000" };
function blockDigits(text) {
  let path = "";
  Array.from(text).forEach((char, place) => (BLOCKS[char] || BLOCKS["-"]).split(" ").forEach((row, y) => {
    for (const run of row.matchAll(/1+/g)) path += `M${1 + place * 6 + run.index} ${1 + y}h${run[0].length}v1h-${run[0].length}z`;
  }));
  return `<svg viewBox="0 0 ${text.length * 6 + 1} 9" shape-rendering="crispEdges" aria-hidden="true"><path d="${path}"/></svg>`;
}
const channelLabel = (number) => String(number).padStart(2, "0");

const decks = [];
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
let fullOpen = false;
let typedChannel = "";
let typedTimer = null;

const miniDeck = () => decks[0];
const fullDeck = () => decks[1];
const deckInUse = () => fullOpen ? fullDeck() : miniDeck();
const isFullscreen = (stage) => (document.fullscreenElement || document.webkitFullscreenElement) === stage;

function buildDeck(stage, video) {
  const picture = stage.querySelector(".picture");
  picture.insertAdjacentHTML("beforeend", `<div class="slate" hidden><p class="slate-title"></p><p class="slate-note"></p><button class="button main" type="button" data-act="vlc">Open in VLC</button></div><div class="osd" hidden></div><p class="picture-title"></p>`);
  const deck = document.createElement("div");
  deck.className = "deck";
  const key = (act, name, label, extra = "") => `<button type="button" class="key" data-act="${act}" title="${label}" aria-label="${label}"${extra}>${icon(name)}</button>`;
  const go = (act, name, label) => `<button type="button" class="key go" data-act="${act}">${icon(name)}<span>${label}</span></button>`;
  deck.innerHTML = `<div class="scrub"><span data-out="at">0:00</span><input type="range" data-act="seek" min="0" max="1" step="any" value="0" disabled aria-label="Place in the video"><span data-out="length">0:00</span></div>
<div class="keys">
  <div class="group">${key("play", "play", "Play")}${key("prev", "prev", "Previous video")}${key("next", "next", "Next video")}</div>
  <div class="group sound">${key("mute", "sound", "Mute")}<input type="range" data-act="volume" min="0" max="1" step="0.05" value="1" aria-label="Volume"></div>
  <div class="group rocker" role="group" aria-label="Channel"><button type="button" class="key" data-act="channel-down" title="Previous channel" aria-label="Previous channel">CH &minus;</button><input type="text" data-act="channel" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Channel number, type one to tune in"><button type="button" class="key" data-act="channel-up" title="Next channel" aria-label="Next channel">CH +</button></div>
  <div class="group extras"><select data-act="speed" aria-label="Speed" title="Speed">${RATES.map((rate) => `<option value="${rate}"${rate === 1 ? " selected" : ""}>${rate}×</option>`).join("")}</select>${key("popout", "popout", "Pop the picture out of the window")}</div>
  <div class="group more"><button type="button" class="key words favorite-toggle" data-favorite-label="true" data-favorite-key="" aria-pressed="false"></button><button type="button" class="key words" data-act="vlc">Open in VLC</button><button type="button" class="key words" data-act="export">Export playlist</button><button type="button" class="key words" data-act="demand" aria-expanded="false" aria-controls="player-demand">On Demand</button></div>
  <div class="group end">${go("view", stage.dataset.kind === "mini" ? "full" : "mini", stage.dataset.kind === "mini" ? "Full view" : "Mini player")}${go("fullscreen", "fullscreen", "Full screen")}<button type="button" class="key stop" data-act="stop" title="Stop and close" aria-label="Stop and close">${icon("stop")}</button></div>
</div>`;
  stage.append(deck);
  const find = (selector) => stage.querySelector(selector);
  const me = { stage, video, picture, deck, find, osdTimer: null, idleTimer: null, kind: stage.dataset.kind };
  decks.push(me);

  if (!document.pictureInPictureEnabled || !video.requestPictureInPicture) find('[data-act="popout"]').hidden = true;
  deck.addEventListener("click", (event) => { const button = event.target.closest("button[data-act]"); if (button) deckAction(me, button.dataset.act); });
  find(".slate").addEventListener("click", (event) => { if (event.target.closest("button")) showVLC(); });
  find(".favorite-toggle").onclick = () => toggleFavorite(activeVideo || selectedVideo);
  find('[data-act="seek"]').oninput = (event) => { if (Number.isFinite(video.duration)) { video.currentTime = Number(event.target.value) * video.duration; drawProgress(me); } };
  find('[data-act="volume"]').oninput = (event) => { video.muted = false; video.volume = Number(event.target.value); };
  find('[data-act="speed"]').onchange = (event) => setSpeed(Number(event.target.value));
  const channel = find('[data-act="channel"]');
  channel.onfocus = () => channel.select();
  channel.onchange = () => { tuneToNumber(channel.value); channel.blur(); };
  channel.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); channel.blur(); } };

  let lastPointer = "mouse";
  picture.addEventListener("pointerdown", (event) => { lastPointer = event.pointerType; });
  picture.addEventListener("click", (event) => {
    if (event.target.closest(".slate button")) return;
    if (lastPointer === "touch" && isFullscreen(stage) && !video.paused) { if (stage.classList.contains("idle")) wake(me); else stage.classList.add("idle"); return; }
    togglePlay(me);
  });
  picture.addEventListener("dblclick", (event) => { if (!event.target.closest("button")) toggleFullscreen(me); });
  stage.addEventListener("pointermove", (event) => { if (event.pointerType !== "touch") wake(me); });
  stage.addEventListener("focusin", () => wake(me));

  for (const name of ["timeupdate", "durationchange", "loadedmetadata", "emptied", "seeked"]) video.addEventListener(name, () => drawProgress(me));
  for (const name of ["play", "pause", "emptied", "ended"]) video.addEventListener(name, () => { drawPlaying(me); wake(me); });
  video.addEventListener("volumechange", () => {
    for (const other of decks) {
      if (other.video.volume !== video.volume) other.video.volume = video.volume;
      if (other.video.muted !== video.muted) other.video.muted = video.muted;
      drawVolume(other);
    }
    try { localStorage.setItem("airwave:volume", String(video.volume)); } catch (error) { /* The volume still holds for this visit. */ }
  });
  return me;
}

function deckAction(me, act) {
  if (act === "play") togglePlay(me);
  else if (act === "prev") changeProgram(-1);
  else if (act === "next") changeProgram(1);
  else if (act === "mute") me.video.muted = !me.video.muted;
  else if (act === "channel-down") changeChannel(-1);
  else if (act === "channel-up") changeChannel(1);
  else if (act === "popout") popOut(me);
  else if (act === "vlc") showVLC();
  else if (act === "export") leaveFullscreen().then(() => showPlaylistExport());
  else if (act === "demand") { if (me.kind === "mini") openFullView().then(() => toggleDrawer(true)); else toggleDrawer(); }
  else if (act === "view") { if (me.kind === "mini") openFullView(); else shrinkToMini(); }
  else if (act === "fullscreen") toggleFullscreen(me);
  else if (act === "stop") stopMini();
}

/* What the controls show */
function drawProgress(me) {
  const { video } = me;
  const known = Number.isFinite(video.duration) && video.duration > 0;
  const seek = me.find('[data-act="seek"]');
  seek.disabled = !known;
  const part = known ? video.currentTime / video.duration : 0;
  seek.value = part;
  seek.style.setProperty("--done", part * 100 + "%");
  const at = clockLength(video.currentTime || 0), length = known ? clockLength(video.duration) : "0:00";
  if (me.find('[data-out="at"]').textContent !== at) { me.find('[data-out="at"]').textContent = at; seek.setAttribute("aria-valuetext", `${at} of ${length}`); }
  me.find('[data-out="length"]').textContent = length;
}
const clockLength = (seconds) => seconds >= 1 ? durationLabel(seconds) : "0:00";

function drawPlaying(me) {
  const playing = !me.video.paused && !me.video.ended;
  const button = me.find('[data-act="play"]');
  button.innerHTML = icon(playing ? "pause" : "play");
  button.title = playing ? "Pause" : "Play";
  button.setAttribute("aria-label", button.title);
  if (me.kind === "mini") document.body.classList.toggle("mini-playing", playbackOwner?.player === me.video);
  markGuide();
}

function drawVolume(me) {
  const silent = me.video.muted || me.video.volume === 0;
  const button = me.find('[data-act="mute"]');
  button.innerHTML = icon(silent ? "muted" : "sound");
  button.title = me.video.muted ? "Turn sound on" : "Mute";
  button.setAttribute("aria-label", button.title);
  const level = me.find('[data-act="volume"]');
  level.value = me.video.muted ? 0 : me.video.volume;
  level.style.setProperty("--done", level.value * 100 + "%");
}

function setSlate(me, title, note, offerVLC) {
  const slate = me.find(".slate");
  slate.hidden = !title;
  me.stage.classList.toggle("has-slate", Boolean(title));
  if (!title) return;
  me.find(".slate-title").textContent = title;
  me.find(".slate-note").textContent = note;
  slate.querySelector("button").hidden = !offerVLC;
}

/* Which video a player is holding: its slate, its star, its channel number and its buttons. */
function drawHolding(me, channel, video) {
  if (!video) setSlate(me, "No picture yet", "Add a folder and this becomes channel 1.", false);
  else if (video.externalOnly) setSlate(me, video.title, `${video.format} files don’t play here. VLC can open them.`, true);
  else if (video.unplayable) setSlate(me, video.title, "This file is damaged or in a format that can’t play here. VLC may still open it.", true);
  else if (video.format === "MP3") setSlate(me, video.title, "Sound only", false);
  else setSlate(me, "");
  me.find(".picture-title").textContent = video ? video.title : "";
  me.find(".favorite-toggle").dataset.favoriteKey = video ? video.key : "";
  const position = channel ? channels.indexOf(channel) + 1 : 0;
  const box = me.find('[data-act="channel"]');
  if (document.activeElement !== box) box.value = position ? channelLabel(position) : "";
  for (const act of ["play", "prev", "next", "view", "fullscreen", "popout"]) me.find(`[data-act="${act}"]`).disabled = !video;
  me.find('[data-act="play"]').disabled = !video || video.externalOnly;
  me.find('[data-act="popout"]').disabled = !video || video.externalOnly || video.format === "MP3";
  for (const act of ["channel-up", "channel-down"]) me.find(`[data-act="${act}"]`).disabled = channels.length < 2;
}

function showNumber(me, text, stay = false) {
  const osd = me.find(".osd");
  osd.innerHTML = blockDigits(text);
  osd.hidden = false;
  clearTimeout(me.osdTimer);
  if (!stay) me.osdTimer = setTimeout(() => { osd.hidden = true; }, 3200);
}
function showChannel(me, channel) { if (channels.includes(channel)) showNumber(me, channelLabel(channels.indexOf(channel) + 1)); }

/* In full screen the controls step aside until the mouse, a key or a tap calls them back. */
function wake(me) {
  me.stage.classList.remove("idle");
  clearTimeout(me.idleTimer);
  me.idleTimer = setTimeout(() => { if (isFullscreen(me.stage) && !me.video.paused && !me.deck.contains(document.activeElement?.closest("select, input[type=text]"))) me.stage.classList.add("idle"); }, 2800);
}

/* Playing */
function togglePlay(me) {
  const { video } = me;
  if (me.kind === "full") {
    if (!activeVideo || activeVideo.externalOnly) return;
    if (video.paused) video.play().catch(() => {}); else video.pause();
    return;
  }
  if (!selectedChannel || !selectedVideo) return;
  if (selectedVideo.externalOnly) { showVLC(); return; }
  if (!video.paused) { video.pause(); return; }
  if (playbackOwner?.player === video && playbackOwner.video === selectedVideo && !video.ended) video.play().catch(() => {});
  else playInPreview(selectedChannel, selectedVideo, selectedProgram);
}

function setSpeed(rate) {
  for (const deck of decks) {
    deck.video.defaultPlaybackRate = rate;
    deck.video.playbackRate = rate;
    deck.find('[data-act="speed"]').value = String(rate);
  }
}

async function popOut(me) {
  try {
    if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return; }
    if (me.kind === "mini" && playbackOwner?.player !== me.video) playInPreview(selectedChannel, selectedVideo, selectedProgram);
    await leaveFullscreen();
    await me.video.requestPictureInPicture();
  } catch (error) { toast("The picture can’t pop out yet. Start the video first, then try again."); }
}

async function toggleFullscreen(me) {
  const { stage, video } = me;
  if (isFullscreen(stage)) { await leaveFullscreen(); return; }
  if (me.kind === "mini" && !selectedVideo) return;
  if (me.kind === "mini" && !selectedVideo.externalOnly && playbackOwner?.player !== video) playInPreview(selectedChannel, selectedVideo, selectedProgram);
  try {
    if (stage.requestFullscreen) await stage.requestFullscreen({ navigationUI: "hide" });
    else if (stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else throw new Error("unavailable");
  } catch (error) {
    if (me.kind === "mini") { openFullView(); toast("Full screen is blocked here, so this is the full view."); }
    else toast("Full screen is blocked here. This view already fills the window.");
  }
}

async function leaveFullscreen() {
  if (!document.fullscreenElement && !document.webkitFullscreenElement) return;
  try { await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); } catch (error) { /* Already out. */ }
}

function onFullscreenChange() {
  for (const me of decks) {
    const on = isFullscreen(me.stage);
    me.stage.classList.toggle("is-fullscreen", on);
    me.stage.classList.remove("idle");
    const button = me.find('[data-act="fullscreen"]');
    button.innerHTML = `${icon(on ? "windowed" : "fullscreen")}<span>${on ? "Exit full screen" : "Full screen"}</span>`;
    if (on) { wake(me); showChannel(me, activeChannel || selectedChannel); }
  }
  // The credit line follows the full screen element; a movie should not have it on top.
  const line = document.getElementById("jorj-made-by");
  if (line && line.parentNode !== document.body) document.body.append(line);
}

/* Mini player to full view and back, from the same second. */
async function openFullView() {
  const channel = activeChannel || selectedChannel, video = activeVideo || selectedVideo;
  if (!channel || !video) return;
  const program = activeProgram || selectedProgram;
  await leaveFullscreen();
  if (document.pictureInPictureElement) await document.exitPictureInPicture().catch(() => {});
  playVideo(channel, video, program);
}

async function shrinkToMini() {
  if (!fullOpen) return;
  const channel = activeChannel, video = activeVideo, program = activeProgram, paused = $("player").paused;
  await leaveFullscreen();
  endFullView();
  $("player-dialog").close();
  if (!video) return;
  playInPreview(channel, video, program, paused);
}

function endFullView() {
  savePlaybackPosition($("player"));
  if (playbackOwner?.player === $("player")) playbackOwner = null;
  fullOpen = false;
  activeVideo = null;
  activeChannel = null;
  activeProgram = null;
  toggleDrawer(false);
  $("player").pause();
  $("player").removeAttribute("src");
  $("player").load();
  if (selectedChannel && selectedVideo && channels.includes(selectedChannel)) selectProgram(selectedChannel, selectedVideo, selectedProgram);
  if (view === "demand") renderDemand();
}

function stopMini() {
  leaveFullscreen();
  const preview = $("guide-preview");
  savePlaybackPosition(preview);
  preview.pause();
  playbackOwner = null;
  activeVideo = null;
  activeChannel = null;
  activeProgram = null;
  document.body.classList.remove("mini-playing");
  markGuide();
}

function toggleDrawer(open = $("player-demand").hidden) {
  $("player-demand").hidden = !open;
  fullDeck().find('[data-act="demand"]').setAttribute("aria-expanded", String(open));
  if (open) { leaveFullscreen(); renderDemand($("player-demand-list")); $("player-search").focus(); }
}

/* Channel numbers */
function tuneToNumber(value) {
  const number = Number(String(value).trim());
  const me = deckInUse();
  if (!channels.length) { toast("There are no channels yet. Add a folder first."); return; }
  const channel = Number.isInteger(number) ? channels[number - 1] : null;
  if (!channel) {
    me.find(".osd").hidden = true;
    toast(`There’s no channel ${String(value).trim() || "with that number"}. Yours go from 1 to ${channels.length}.`);
    drawHolding(me, activeChannel || selectedChannel, activeVideo || selectedVideo);
    return;
  }
  tune(channel);
}

function typeChannel(digit) {
  typedChannel = (typedChannel + digit).slice(-4);
  showNumber(deckInUse(), typedChannel.padEnd(2, "-"), true);
  clearTimeout(typedTimer);
  typedTimer = setTimeout(finishTyping, typedChannel.length >= String(channels.length).length && typedChannel.length > 1 ? 500 : 1300);
}
function finishTyping() {
  clearTimeout(typedTimer);
  const value = typedChannel;
  typedChannel = "";
  if (value) tuneToNumber(value);
}

/* After a mouse click the button lets go of the keyboard, so Space pauses instead of pressing it again. */
document.addEventListener("click", (event) => { if (event.detail > 0 && event.target instanceof Element) event.target.closest(".program, button.key, .video-row")?.blur(); });

/* Keys */
document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
  const target = event.target instanceof Element ? event.target : document.body;
  if (target.closest('input:not([type="range"]):not([type="checkbox"]), select, textarea')) return;
  if (document.querySelector("dialog[open]:not(#player-dialog)")) return;
  const me = deckInUse();
  const big = fullOpen || isFullscreen(me.stage);
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const has = activeVideo || selectedVideo;
  let used = true;
  if (/^[0-9]$/.test(key)) typeChannel(key);
  else if (key === "Enter" && typedChannel) finishTyping();
  else if (!has) used = false;
  else if (key === " " && !target.closest("button, a, summary, input")) togglePlay(me);
  else if (key === "k") togglePlay(me);
  else if (key === "f") toggleFullscreen(me);
  else if (key === "v") { if (fullOpen) shrinkToMini(); else openFullView(); }
  else if (key === "m") me.video.muted = !me.video.muted;
  else if (key === "n") changeProgram(1);
  else if (key === "p") changeProgram(-1);
  else if (big && key === "PageUp") changeChannel(1);
  else if (big && key === "PageDown") changeChannel(-1);
  else if (big && (key === "ArrowLeft" || key === "ArrowRight") && target.type !== "range") me.video.currentTime = Math.max(0, me.video.currentTime + (key === "ArrowLeft" ? -5 : 5));
  else if (big && (key === "ArrowUp" || key === "ArrowDown") && target.type !== "range") { me.video.muted = false; me.video.volume = Math.min(1, Math.max(0, me.video.volume + (key === "ArrowUp" ? 0.05 : -0.05))); }
  else used = false;
  if (used) { event.preventDefault(); wake(me); }
});

function initializePlayers() {
  buildDeck($("preview-screen"), $("guide-preview"));
  buildDeck($("player-stage"), $("player"));
  let volume = 1;
  try { const saved = localStorage.getItem("airwave:volume"); if (saved !== null && Number(saved) >= 0 && Number(saved) <= 1) volume = Number(saved); } catch (error) { /* Full volume without storage. */ }
  for (const me of decks) { me.video.volume = volume; drawVolume(me); drawPlaying(me); drawHolding(me, null, null); }
  document.addEventListener("fullscreenchange", onFullscreenChange);
  document.addEventListener("webkitfullscreenchange", onFullscreenChange);
  $("close-player").onclick = () => $("player-dialog").close();
  $("player-dialog").addEventListener("close", () => { if (fullOpen) endFullView(); });
}
