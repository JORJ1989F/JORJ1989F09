"use strict";
/* The library, the guide and On Demand. The players are in player.js.
   Produced by Jack Orville Rose Jr */

const $ = (id) => document.getElementById(id);
const channels = [];
const knownFiles = new Set();
let view = "guide";
let offset = 0;
let anchor = Math.floor(Date.now() / 1800000) * 1800000;
let activeChannel = null;
let activeVideo = null;
let selectedVideo = null;
let selectedChannel = null;
let selectedProgram = null;
let pickedForYou = false; // true until someone points at a program themselves
let activeProgram = null;
// Resume state belongs to the player that actually started playback, not the hovered selection.
let playbackOwner = null;
let toastTimer;
let draggedVideo = null;
let pendingFolderVideos = [];
let WINDOW_MINUTES = 90;
const GUIDE_SPANS = [{ minutes: 30, label: "30 min" }, { minutes: 90, label: "90 min" }, { minutes: 180, label: "3 hours" }];
const NARROW = 92; // a program box thinner than this can't hold a title, so neighbors share one box
const MONTH_MINUTES = 30 * 24 * 60;
const PAGE_SIZE = 50;
let guidePage = 0;
let demandPage = 0;
let demandChannel = null;
let playerDemandPage = 0;
let libraryVersion = 0;
let sharedSchedule = null;
const fileCollator = new Intl.Collator(undefined, { numeric: true });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({ 38: "&amp;", 60: "&lt;", 62: "&gt;", 34: "&quot;", 39: "&#39;" }[char.charCodeAt(0)]));
const titleOf = (file) => file.name.replace(/\.(mp4|avi|flv|mkv|mp3|iso)$/i, "").replace(/_/g, " ");
const isVideo = (file) => /\.(mp4|avi|flv|mkv|mp3|iso)$/i.test(file.name);
const mediaURLs = new Map();
const fileURL = (file) => file.url || URL.createObjectURL(file); // the Windows app hands over addresses, a browser hands over files
const dropURL = (url) => { if (url.startsWith("blob:")) URL.revokeObjectURL(url); };
function mediaURL(video) {
  if (!video.url) video.url = fileURL(video.file);
  mediaURLs.delete(video);
  mediaURLs.set(video, video.url);
  for (const [old, url] of mediaURLs) {
    if (mediaURLs.size <= 12) break;
    if (old === video || old === activeVideo || old === selectedVideo) continue;
    dropURL(url);
    old.url = null;
    mediaURLs.delete(old);
  }
  return video.url;
}
const timeAt = (minutes) => timeFormat.format(new Date(anchor + minutes * 60000));

function toast(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 5000);
}

function durationLabel(seconds) {
  if (!seconds) return "Reading";
  const minutes = Math.floor(seconds / 60);
  return `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}:` : ""}${Math.floor(minutes / 60) ? String(minutes % 60).padStart(2, "0") : minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function finishLibraryDrag() {
  draggedVideo = null;
  $("new-folder-drop").hidden = true;
  document.querySelectorAll(".drag-target, .is-dragging").forEach((element) => {
    element.classList.remove("drag-target", "is-dragging");
  });
}

function moveToFolder(videos, destination) {
  for (const video of videos) {
    for (const channel of channels) {
      const index = channel.videos.indexOf(video);
      if (index !== -1) channel.videos.splice(index, 1);
    }
    destination.videos.push(video);
    if (activeVideo === video) activeChannel = destination;
    try {
      localStorage.setItem("airwave:folder:" + video.key, JSON.stringify({ path: destination.path, name: destination.name }));
    } catch (error) { /* Keep the folder in memory when local storage is unavailable. */ }
  }
  for (let i = channels.length - 1; i >= 0; i--) {
    if (!channels[i].videos.length) channels.splice(i, 1);
  }
  libraryVersion++;
  relinkFavorites();
  guidePage = Math.min(guidePage, Math.max(0, Math.ceil(channels.length / PAGE_SIZE) - 1));
  render();
  toast(`${videos.length} video${videos.length === 1 ? "" : "s"} moved to ${destination.name}.`);
}

function wireLibraryDrag(element, item, channel) {
  const under = (event) => typeof item === "function" ? item(event) : item;
  const video = typeof item === "function" ? null : item;
  if (item) {
    element.draggable = true;
        element.addEventListener("dragstart", (event) => {
      draggedVideo = under(event);
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/x-airwave-video", draggedVideo.key);
      element.classList.add("is-dragging");
      $("new-folder-drop").hidden = false;
    });
    element.addEventListener("dragend", () => { finishLibraryDrag(); render(); });
  }
  element.addEventListener("dragover", (event) => {
    if (!draggedVideo || draggedVideo === under(event) || (!item && channel && channel.videos.includes(draggedVideo))) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    element.classList.add("drag-target");
  });
  element.addEventListener("dragleave", (event) => {
    if (!element.contains(event.relatedTarget)) element.classList.remove("drag-target");
  });
  element.addEventListener("drop", (event) => {
    const onto = item ? under(event) : null;
    if (!draggedVideo || draggedVideo === onto) return;
    event.preventDefault();
    event.stopPropagation();
    const source = draggedVideo;
    finishLibraryDrag();
    if (!item && channel) {
      if (!channel.videos.includes(source)) moveToFolder([source], channel);
      return;
    }
    pendingFolderVideos = onto ? [onto, source] : [source];
    $("folder-selection").textContent = `Holds ${pendingFolderVideos.map((entry) => entry.title).join(" and ")}. The files themselves don’t move.`;
    $("folder-name").value = "New channel";
    $("folder-dialog").showModal();
    $("folder-name").select();
  });
}

wireLibraryDrag($("new-folder-drop"), null, null);
$("cancel-folder").onclick = () => $("folder-dialog").close();
$("folder-dialog").addEventListener("close", () => { pendingFolderVideos = []; });
$("folder-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("folder-name").value.trim();
  if (!name) { $("folder-name").focus(); return; }
  if (!pendingFolderVideos.length) return;
  const channel = { name, path: "airwave-folder:" + crypto.randomUUID(), videos: [] };
  channels.push(channel);
  moveToFolder(pendingFolderVideos, channel);
  $("folder-dialog").close();
});

function selectProgram(channel, video, program = null) {
  const preview = $("guide-preview");
  if (selectedVideo !== video && playbackOwner?.player === preview) {
    savePlaybackPosition(preview);
    playbackOwner = null;
  }
  if (selectedVideo !== video) document.body.classList.remove("mini-playing");
  // The mini player now holds this video, so its buttons must not act on the one before.
  if (!fullOpen && activeVideo && activeVideo !== video) activeVideo = activeChannel = activeProgram = null;
  if (selectedVideo !== video || selectedProgram?.start !== program?.start) pickedForYou = false;
  selectedVideo = video;
  selectedChannel = channel;
  selectedProgram = program;
  const schedule = scheduleFor(channel);
  $("selected-number").textContent = channelLabel(channels.indexOf(channel) + 1);
  $("selected-channel").textContent = channel.name;
  $("selected-title").textContent = video.title;
  $("selected-title").title = video.title;
  $("selected-favorite-slot").replaceChildren(favoriteButton(video, true));
  const length = video.duration ? durationLabel(video.duration) : video.externalOnly || video.metadataRead ? "length unknown, 30 minutes set aside" : "reading length";
  $("selected-meta").textContent = `${program ? `${timeAt(program.start)} to ${timeAt(program.end)}, ` : ""}${length}${video.position >= 1 ? `. You stopped at ${durationLabel(video.position)}` : ""}`;
  const following = program && schedule.playlist.length > 1 ? programsBetween(channel, program.end + 0.0000001, MONTH_MINUTES, 3) : [];
  $("selected-next").innerHTML = following.map((entry) => `<li><time>${escapeHTML(timeAt(entry.start))}</time><span>${escapeHTML(entry.video.title)}</span></li>`).join("");
  const size = video.file.size / (1024 * 1024);
  $("selected-description").textContent = `${video.file.name}, ${size >= 1024 ? (size / 1024).toFixed(1) + " GB" : size.toFixed(1) + " MB"}`;
  requestMetadata(video);
  if (video.externalOnly) {
    if (preview.hasAttribute("src")) { preview.removeAttribute("src"); preview.load(); }
  } else if (preview.getAttribute("src") !== mediaURL(video)) preview.src = mediaURL(video);
  drawHolding(miniDeck(), channel, video);
  markGuide();
}

function playInPreview(channel, video, program = null, paused = false) {
  savePlaybackPosition();
  $("player").pause();
  const changed = activeChannel !== channel;
  activeChannel = channel;
  activeVideo = video;
  activeProgram = program;
  selectProgram(channel, video, program);
  syncFavoriteButtons();
  if (changed || isFullscreen($("preview-screen"))) showChannel(miniDeck(), channel);
  if (video.externalOnly) { playbackOwner = null; document.body.classList.add("mini-playing"); return; }
  const preview = $("guide-preview");
  playbackOwner = { player: preview, video, url: preview.getAttribute("src") };
  // The preview may already have metadata from hovering or an earlier playback session.
  if (preview.readyState >= 1 && Number.isFinite(preview.duration)) {
    preview.currentTime = Math.min(video.position || 0, Math.max(0, preview.duration - 0.1));
  }
  document.body.classList.add("mini-playing");
  if (paused) { drawPlaying(miniDeck()); return; }
  preview.play().catch((error) => {
    if (error.name !== "NotAllowedError" && error.name !== "AbortError" && activeVideo === video) showPreviewError();
  });
}

function showPreviewError() {
  if (!selectedVideo || selectedVideo.externalOnly) return;
  selectedVideo.unplayable = true;
  drawHolding(miniDeck(), selectedChannel, selectedVideo);
}

$("guide-preview").addEventListener("loadedmetadata", () => {
  const duration = $("guide-preview").duration;
  if (Number.isFinite(duration) && duration > 0) $("guide-preview").currentTime = Math.min(selectedVideo ? selectedVideo.position || 0.1 : 0.1, Math.max(0, duration - 0.1));
});
for (const event of ["timeupdate", "pause", "ended"]) {
  $("guide-preview").addEventListener(event, () => savePlaybackPosition($("guide-preview")));
}
$("guide-preview").addEventListener("ended", () => { if (playbackOwner?.player === $("guide-preview")) playNextProgram(); });
$("guide-preview").addEventListener("error", () => { if ($("guide-preview").hasAttribute("src")) showPreviewError(); });

function scheduleFor(channel) {
  const shared = channel.path.startsWith("airwave-video:");
  let base = shared ? sharedSchedule : channel.scheduleBase;
  if (!base || base.version !== libraryVersion) {
    const pool = shared
      ? channels.filter((item) => item.path.startsWith("airwave-video:")).flatMap((item) => item.videos)
      : channel.videos;
    let seed = 2166136261;
    for (const char of shared ? "airwave-shared" : channel.path) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
    const playlist = pool.slice();
    for (let i = playlist.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [playlist[i], playlist[j]] = [playlist[j], playlist[i]];
    }
    const lengths = playlist.map((video) => Math.max(1 / 60, (video.duration || 1800) / 60));
    const prefix = [0];
    const indices = new Map();
    playlist.forEach((video, index) => { prefix.push(prefix[index] + lengths[index]); indices.set(video, index); });
    base = { version: libraryVersion, pool, playlist, lengths, prefix, indices, total: prefix[prefix.length - 1] };
    if (shared) sharedSchedule = base;
    else channel.scheduleBase = base;
  }
  const first = channel.videos[0];
  const rotation = ((base.indices.get(first) || 0) + 1) % base.playlist.length;
  return { ...base, first, firstLength: Math.max(1 / 60, (first.duration || 1800) / 60), rotation };
}

function programsBetween(channel, start, end, limit = Infinity) {
  start = Math.max(0, start);
  end = Math.min(MONTH_MINUTES, end);
  if (start >= end) return [];
  const schedule = scheduleFor(channel);
  const programs = [];
  if (start < schedule.firstLength) programs.push({ video: schedule.first, start: 0, end: Math.min(schedule.firstLength, MONTH_MINUTES) });
  const time = Math.max(start, schedule.firstLength);
  let within = (schedule.prefix[schedule.rotation] + time - schedule.firstLength) % schedule.total;
  if (schedule.total - within < 0.00000001) within = 0;
  let low = 0;
  let high = schedule.playlist.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (schedule.prefix[mid + 1] <= within + 0.00000001) low = mid + 1;
    else high = mid;
  }
  let index = low;
  let position = time - (within - schedule.prefix[index]);
  while (position < end - 0.00000001 && programs.length < limit) {
    const next = position + schedule.lengths[index];
    programs.push({ video: schedule.playlist[index], start: position, end: Math.min(next, MONTH_MINUTES) });
    position = next;
    index = (index + 1) % schedule.playlist.length;
  }
  return programs;
}

function pageControls(root, page, total, changePage) {
  root.replaceChildren();
  root.hidden = total <= PAGE_SIZE;
  if (root.hidden) return;
  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = "button";
  previous.textContent = "Previous";
  previous.disabled = page === 0;
  previous.onclick = () => changePage(page - 1);
  const label = document.createElement("span");
  label.textContent = `${page * PAGE_SIZE + 1}-${Math.min(total, (page + 1) * PAGE_SIZE)} of ${total.toLocaleString()}`;
  const next = document.createElement("button");
  next.type = "button";
  next.className = "button";
  next.textContent = "Next";
  next.disabled = (page + 1) * PAGE_SIZE >= total;
  next.onclick = () => changePage(page + 1);
  const pageInput = document.createElement("input");
  pageInput.type = "number";
  pageInput.min = 1;
  pageInput.max = Math.ceil(total / PAGE_SIZE);
  pageInput.value = page + 1;
  pageInput.setAttribute("aria-label", "Jump to page");
  pageInput.title = "Jump to page";
  pageInput.onchange = () => {
    const value = Number(pageInput.value);
    if (Number.isInteger(value) && value >= 1 && value <= Number(pageInput.max)) changePage(value - 1);
    else pageInput.value = page + 1;
  };
  root.append(previous, label, pageInput, next);
}

function localDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/* Programs become boxes. A run of videos too short to label shares one box per time column. */
let guideCells = [];
function boxesFor(entries, width) {
  const column = WINDOW_MINUTES / 3;
  const boxes = [];
  let shared = null;
  for (const entry of entries) {
    const start = Math.max(entry.start, offset);
    const end = Math.min(entry.end, offset + WINDOW_MINUTES);
    if ((end - start) / WINDOW_MINUTES * width >= NARROW) { shared = null; boxes.push({ start, end, entries: [entry] }); continue; }
    const place = Math.floor((start - offset + 0.0000001) / column);
    if (shared && shared.place === place) { shared.end = end; shared.entries.push(entry); }
    else { shared = { start, end, place, entries: [entry] }; boxes.push(shared); }
  }
  return boxes;
}

const minutesNow = () => (Date.now() - anchor) / 60000;

function programBox(channel, box, width) {
  const element = document.createElement("button");
  const only = box.entries.length === 1 ? box.entries[0] : null;
  element.type = "button";
  element.className = only ? "program" : "program shared";
  element.dataset.channelPath = channel.path;
  const share = (minutes) => (minutes - offset) / WINDOW_MINUTES * 100;
  element.style.left = `${share(box.start)}%`;
  element.style.width = `${share(box.end) - share(box.start)}%`;
  const usual = () => box.entries.find((entry) => entry.start <= minutesNow() && entry.end > minutesNow()) || box.entries[0];
  const under = (event) => {
    if (only) return only;
    if (!event || event.type === "focus" || (event.type === "click" && event.detail === 0)) return usual();
    const area = element.getBoundingClientRect();
    const minute = box.start + (event.clientX - area.left) / area.width * (box.end - box.start);
    return box.entries.find((entry) => entry.end > minute) || box.entries[box.entries.length - 1];
  };
  const first = box.entries[0];
  if (only) {
    element.dataset.videoKey = only.video.key;
    const length = only.video.duration ? durationLabel(only.video.duration) : "30 min set aside";
    element.innerHTML = `<span class="program-title">${escapeHTML(only.video.title)}</span><span class="program-time">${escapeHTML(timeAt(only.start))}<i>${escapeHTML(length)}</i></span>`;
    element.title = `${only.video.title}, ${timeAt(only.start)} to ${timeAt(only.end)}`;
    const wide = (box.end - box.start) / WINDOW_MINUTES * width;
    if (wide < NARROW) element.classList.add("thin");
    if (wide < 34) element.classList.add("sliver");
  } else {
    const titles = Array.from(new Set(box.entries.map((entry) => entry.video.title)));
    const marks = box.entries.map((entry, index) => `<b data-mark="${index}" style="left:${(Math.max(entry.start, offset) - box.start) / (box.end - box.start) * 100}%;width:${(Math.min(entry.end, offset + WINDOW_MINUTES) - Math.max(entry.start, offset)) / (box.end - box.start) * 100}%"></b>`).join("");
    element.innerHTML = `<span class="program-title">${escapeHTML(titles.join(", "))}</span><span class="program-time">${escapeHTML(timeAt(first.start))}<i>${box.entries.length} short videos</i></span><span class="marks" aria-hidden="true">${marks}</span>`;
    element.setAttribute("aria-label", `${timeAt(first.start)}, ${box.entries.length} short videos: ${titles.join(", ")}`);
    element.addEventListener("mousemove", (event) => {
      const entry = under(event);
      const tip = `${entry.video.title}, ${timeAt(entry.start)}`;
      if (element.title !== tip) element.title = tip;
      if (!draggedVideo && $("guide-preview").paused && selectedProgram?.start !== entry.start) selectProgram(channel, entry.video, entry);
    });
  }
  element.addEventListener("mouseenter", (event) => { if (!draggedVideo && $("guide-preview").paused) { const entry = under(event); selectProgram(channel, entry.video, entry); } });
  element.addEventListener("focus", (event) => { if ($("guide-preview").paused && element.matches(":focus-visible")) { const entry = under(event); selectProgram(channel, entry.video, entry); } });
  element.addEventListener("click", (event) => {
    const entry = under(event);
    if (!$("guide-preview").paused && !entry.video.externalOnly) playInPreview(channel, entry.video, entry);
    else playVideo(channel, entry.video, entry);
  });
  wireLibraryDrag(element, only ? only.video : (event) => under(event).video, channel);
  guideCells.push({ element, channel, box });
  return element;
}

/* Marks the chosen program, the one playing, and what is on right now, without drawing the guide again. */
function markGuide() {
  const minute = minutesNow();
  const watching = playbackOwner && !playbackOwner.player.paused ? activeVideo : null;
  const matches = (box, channel, video, program, wanted) => channel === wanted && (program ? box.entries.some((entry) => entry.start === program.start && entry.video === video) : box.entries.some((entry) => entry.video === video));
  for (const { element, channel, box } of guideCells) {
    const chosen = Boolean(selectedVideo) && matches(box, channel, selectedVideo, selectedProgram, selectedChannel);
    const playing = Boolean(watching) && matches(box, channel, watching, activeProgram, activeChannel);
    element.classList.toggle("selected", chosen);
    element.classList.toggle("playing", playing);
    element.classList.toggle("on-now", box.start <= minute && box.end > minute);
    if (box.entries.length > 1) {
      const program = playing ? activeProgram : chosen ? selectedProgram : null;
      element.querySelector("b.lit")?.classList.remove("lit");
      const index = program ? box.entries.findIndex((entry) => entry.start === program.start) : -1;
      if (index >= 0) element.querySelectorAll("b")[index].classList.add("lit");
    }
  }
  document.querySelectorAll(".channel-row").forEach((row) => row.classList.toggle("selected", row.dataset.channelPath === selectedChannel?.path));
}

function drawNow() {
  $("clock").textContent = timeFormat.format(new Date());
  const minute = minutesNow() - offset;
  const inside = channels.length > 0 && minute >= 0 && minute < WINDOW_MINUTES;
  $("now-line").hidden = !inside;
  if (inside) $("now-line").style.setProperty("--at", minute / WINDOW_MINUTES);
}

function renderGuide() {
  const date = new Date(anchor + offset * 60000);
  const focused = guideCells.find((cell) => cell.element === document.activeElement);
  $("guide-date").textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(date);
  $("guide-day").min = localDate(new Date(anchor));
  $("guide-day").max = localDate(new Date(anchor + (MONTH_MINUTES - WINDOW_MINUTES) * 60000));
  $("guide-day").value = localDate(date);
  $("earlier").disabled = offset <= 0;
  $("later").disabled = offset >= MONTH_MINUTES - WINDOW_MINUTES;
  $("times").innerHTML = Array.from({ length: 3 }, (_, i) => `<div class="time-slot">${escapeHTML(timeAt(offset + i * WINDOW_MINUTES / 3))}</div>`).join("");
  $("empty-state").hidden = channels.length > 0;
  document.body.classList.toggle("no-channels", !channels.length);
  $("channel-rows").replaceChildren();
  guideCells = [];
  guidePage = Math.min(guidePage, Math.max(0, Math.ceil(channels.length / PAGE_SIZE) - 1));
  pageControls($("guide-pages"), guidePage, channels.length, (page) => { guidePage = page; $("guide-scroll").scrollTop = 0; renderGuide(); });
  const width = $("times").clientWidth || 900;
  channels.slice(guidePage * PAGE_SIZE, (guidePage + 1) * PAGE_SIZE).forEach((channel, pageIndex) => {
    const channelIndex = guidePage * PAGE_SIZE + pageIndex;
    const row = document.createElement("div");
    row.className = "channel-row";
    row.dataset.channelPath = channel.path;
    row.innerHTML = `<button type="button" class="channel-cell" title="${escapeHTML(channel.name)}"><span class="channel-number">${channelLabel(channelIndex + 1)}</span><span class="channel-name">${escapeHTML(channel.name)}<small>${channel.videos.length} video${channel.videos.length === 1 ? "" : "s"}</small></span></button><div class="program-track"></div>`;
    const channelCell = row.firstElementChild;
    channelCell.setAttribute("aria-label", `Channel ${channelIndex + 1}, ${channel.name}. See all its videos`);
    channelCell.onclick = () => openChannelBucket(channel);
    wireLibraryDrag(channelCell, null, channel);
    const track = row.lastElementChild;
    const entries = programsBetween(channel, offset, offset + WINDOW_MINUTES, 400);
    for (const video of new Set(entries.map((entry) => entry.video))) requestMetadata(video);
    for (const box of boxesFor(entries, width)) track.append(programBox(channel, box, width));
    if (entries.length && entries[entries.length - 1].end < offset + WINDOW_MINUTES) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "program rest";
      const start = entries[entries.length - 1].end;
      more.style.left = `${(start - offset) / WINDOW_MINUTES * 100}%`;
      more.style.width = `${(offset + WINDOW_MINUTES - start) / WINDOW_MINUTES * 100}%`;
      more.textContent = "More short videos, see them all";
      more.onclick = () => openChannelBucket(channel);
      track.append(more);
    }
    $("channel-rows").append(row);
  });
  drawNow();
  if (focused) guideCells.find((cell) => cell.channel === focused.channel && cell.box.start === focused.box.start)?.element.focus({ preventScroll: true });
  if (activeProgram && channels.includes(activeChannel)) activeProgram = settleProgram(activeChannel, activeVideo, activeProgram);
  if (channels.includes(selectedChannel) && scheduleFor(selectedChannel).pool.includes(selectedVideo)) {
    if (pickedForYou && !activeVideo) selectWhatsOn(selectedChannel);
    else selectProgram(selectedChannel, selectedVideo, settleProgram(selectedChannel, selectedVideo, selectedProgram));
  }
  else if (channels.length) selectWhatsOn(channels[0]);
  else showNothing();
}

function selectWhatsOn(channel) {
  const minute = Math.max(offset, Math.min(minutesNow(), offset + WINDOW_MINUTES - 1));
  const program = programsBetween(channel, minute, offset + WINDOW_MINUTES, 1)[0];
  pickedForYou = true;
  selectProgram(channel, program.video, program);
  pickedForYou = true;
}

/* Learning how long the videos really are moves the schedule, so a chosen program is looked up again. */
function settleProgram(channel, video, program) {
  if (!program) return null;
  const same = programsBetween(channel, program.start + 0.0000001, program.start + 0.001, 1)[0];
  if (same && same.video === video) return same;
  const around = programsBetween(channel, program.start - WINDOW_MINUTES, program.start + WINDOW_MINUTES, 2000).filter((entry) => entry.video === video);
  return around.sort((a, b) => Math.abs(a.start - program.start) - Math.abs(b.start - program.start))[0] || null;
}

/* Nothing added yet, or everything taken out again. */
function showNothing() {
  selectedChannel = selectedVideo = selectedProgram = null;
  $("selected-number").textContent = "";
  $("selected-channel").textContent = "No channels yet";
  $("selected-title").textContent = "Add a folder of videos";
  $("selected-title").removeAttribute("title");
  $("selected-meta").textContent = "Your files stay where they are. Nothing is uploaded.";
  $("selected-next").replaceChildren();
  $("selected-description").textContent = "";
  $("selected-favorite-slot").replaceChildren();
  drawHolding(miniDeck(), null, null);
}

function openChannelBucket(channel) {
  demandChannel = channel;
  demandPage = 0;
  $("search").value = "";
  setView("demand");
  $("demand-view").scrollTop = 0;
}

function renderDemand(root = $("demand-view")) {
  const inPlayer = root === $("player-demand-list");
  root.replaceChildren();
  if (!channels.length) {
    const empty = document.createElement("div");
    empty.className = "nothing";
    empty.innerHTML = `<h2>No videos yet</h2><p>Add a folder and everything in it is listed here, channel by channel.</p><button class="button main" type="button">Add folder</button>`;
    empty.querySelector("button").onclick = () => addLocation(true);
    root.append(empty);
    return;
  }
  if (!inPlayer && demandChannel) {
    const bucket = document.createElement("div");
    bucket.className = "bucket-heading";
    const back = document.createElement("button");
    back.className = "button";
    back.type = "button";
    back.textContent = "All channels";
    back.onclick = () => { demandChannel = null; demandPage = 0; renderDemand(); };
    const title = document.createElement("strong");
    title.textContent = demandChannel.name;
    bucket.append(back, title);
    root.append(bucket);
  }
  const query = (inPlayer ? $("player-search") : $("search")).value.trim().toLocaleLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  const matches = [];
  for (const channel of !inPlayer && demandChannel ? [demandChannel] : channels) {
    const channelText = channel.name.toLocaleLowerCase();
    for (const video of channel.videos) {
      const text = `${video.title} ${video.file.name} ${video.path} ${video.format}`.toLocaleLowerCase();
      if (terms.every((term) => channelText.includes(term) || text.includes(term))) matches.push({ channel, video });
    }
  }
  if (inPlayer) $("player-search-results").textContent = `${matches.length.toLocaleString()} found`;
  let page = inPlayer ? playerDemandPage : demandPage;
  page = Math.min(page, Math.max(0, Math.ceil(matches.length / PAGE_SIZE) - 1));
  if (inPlayer) playerDemandPage = page;
  else demandPage = page;
  let previousChannel = null;
  let list;
  for (const { channel, video } of matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)) {
    if (channel !== previousChannel) {
      const section = document.createElement("section");
      section.className = "demand-section";
      section.innerHTML = `<h2 class="demand-heading"><b>${channelLabel(channels.indexOf(channel) + 1)}</b> ${escapeHTML(channel.name)} <span>${channel.videos.length} video${channel.videos.length === 1 ? "" : "s"}</span></h2><ul class="video-list"></ul>`;
      if (!inPlayer) wireLibraryDrag(section.firstElementChild, null, channel);
      list = section.lastElementChild;
      root.append(section);
      previousChannel = channel;
    }
    requestMetadata(video);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "video-row";
    button.title = video.title;
    button.innerHTML = videoRow(video, video.title, video.format + (video.position >= 1 ? `, stopped at ${durationLabel(video.position)}` : ""), video.duration, video.externalOnly ? "VLC" : video.metadataRead ? "Unknown" : "Reading");
    if (!inPlayer) watchStill(button, video);
    button.onclick = () => playVideo(channel, video);
    if (video === activeVideo) button.setAttribute("aria-current", "true");
    if (!inPlayer) wireLibraryDrag(button, video, channel);
    const item = document.createElement("li");
    item.className = "media-list-item";
    item.append(button, favoriteButton(video));
    list.append(item);
  }
  if (!matches.length) { const empty = document.createElement("div"); empty.className = "nothing"; empty.textContent = `Nothing called “${query}”. Try part of the file name or the channel name.`; root.append(empty); }
  const controls = document.createElement("div");
  controls.className = "page-controls";
  pageControls(controls, page, matches.length, (next) => {
    if (inPlayer) playerDemandPage = next;
    else demandPage = next;
    root.scrollTop = 0;
    renderDemand(root);
  });
  root.append(controls);
}

const videoRow = (video, title, note, duration, unknown) => {
  const done = video?.position >= 1 && duration ? Math.min(100, video.position / duration * 100) : 0;
  const length = duration ? durationLabel(duration) : unknown;
  return `<span class="still" aria-hidden="true"></span><span class="video-title">${escapeHTML(title)}<small>${escapeHTML(note)}</small></span><span class="video-duration" aria-label="Length: ${escapeHTML(length)}">${escapeHTML(length)}</span>${done ? `<span class="watched" style="width:${done}%"></span>` : ""}`;
};

/* The picture layouts show a frame from each video. Frames are read only for tiles on screen, two at a time. */
const STILL_LAYOUTS = ["cards", "posters", "shelves"];
const stillJobs = [];
let stillsRunning = 0;
const stillWatcher = new IntersectionObserver((items) => {
  for (const item of items) {
    if (!item.isIntersecting) continue;
    stillWatcher.unobserve(item.target);
    stillJobs.push(item.target);
  }
  while (stillsRunning < 2 && stillJobs.length) runStill();
}, { rootMargin: "120px" });
function watchStill(element, video) {
  const box = element.querySelector(".still");
  if (!STILL_LAYOUTS.includes(document.body.dataset.layout)) return;
  if (video.externalOnly || video.format === "MP3") { box.textContent = video.format === "MP3" ? "Sound only" : "Opens in VLC"; return; }
  if (video.still) { box.style.backgroundImage = `url(${video.still})`; return; }
  element.stillFor = video;
  stillWatcher.observe(element);
}
async function runStill() {
  const element = stillJobs.shift();
  const video = element.stillFor;
  if (!element.isConnected) return;
  stillsRunning++;
  if (!video.still) video.still = await readStill(video).catch(() => null);
  stillsRunning--;
  if (video.still) element.querySelector(".still").style.backgroundImage = `url(${video.still})`;
  if (stillJobs.length) runStill();
}
function readStill(video) {
  return new Promise((resolve, reject) => {
    const probe = document.createElement("video");
    const url = fileURL(video.file);
    const finish = (result) => { clearTimeout(timer); probe.removeAttribute("src"); probe.load(); dropURL(url); if (result) resolve(result); else reject(new Error("No frame")); };
    const timer = setTimeout(() => finish(null), 8000);
    probe.muted = true;
    probe.preload = "auto";
    probe.onerror = () => finish(null);
    probe.onloadedmetadata = () => { probe.currentTime = Number.isFinite(probe.duration) ? Math.min(probe.duration * 0.15, 60) : 1; };
    probe.onseeked = () => {
      if (!probe.videoWidth) { finish(null); return; }
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = Math.round(400 * probe.videoHeight / probe.videoWidth);
      canvas.getContext("2d").drawImage(probe, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => finish(blob && URL.createObjectURL(blob)), "image/jpeg", 0.8);
    };
    probe.src = url;
  });
}

function render() {
  if (draggedVideo) return;
  renderGuide();
  if (view === "demand") renderDemand();
  if (view === "favorites") renderFavorites();
  if (!$("player-demand").hidden) renderDemand($("player-demand-list"));
  const count = channels.reduce((sum, channel) => sum + channel.videos.length, 0);
  $("export-playlist").disabled = count === 0 && favItems.size === 0;
  $("library-count").textContent = count ? `${channels.length.toLocaleString()} channel${channels.length === 1 ? "" : "s"}, ${count.toLocaleString()} video${count === 1 ? "" : "s"}` : "";
}

function setView(next) {
  view = next;
  document.body.dataset.view = view;
  $("guide-view").hidden = view !== "guide";
  $("demand-view").hidden = view !== "demand";
  $("favorites-view").hidden = view !== "favorites";
  $("timeline-controls").hidden = view !== "guide";
  for (const name of ["guide", "demand", "favorites"]) {
    $(`${name}-tab`).setAttribute("aria-selected", String(name === view));
    $(`${name}-tab`).tabIndex = name === view ? 0 : -1;
  }
  $("search").placeholder = view === "favorites" ? "Find a favorite" : "Find a video";
  if (view === "guide") renderGuide();
  if (view === "demand") renderDemand();
  if (view === "favorites") renderFavorites();
}

function initializeSpans() {
  try { const saved = Number(localStorage.getItem("airwave:guide-span")); if (GUIDE_SPANS.some((span) => span.minutes === saved)) WINDOW_MINUTES = saved; } catch (error) { /* 90 minutes without storage. */ }
  $("guide-span").innerHTML = GUIDE_SPANS.map((span) => `<label><input type="radio" name="guide-span" value="${span.minutes}"${span.minutes === WINDOW_MINUTES ? " checked" : ""}><span>${span.label}</span></label>`).join("");
  $("guide-span").onchange = (event) => {
    WINDOW_MINUTES = Number(event.target.value);
    offset = Math.min(offset, MONTH_MINUTES - WINDOW_MINUTES);
    try { localStorage.setItem("airwave:guide-span", String(WINDOW_MINUTES)); } catch (error) { /* Holds for this visit. */ }
    renderGuide();
  };
}

let metadataQueue = [];
let readingMetadata = false;
let metadataStartTimer = null;
let renderTimer = null;

function requestMetadata(video) {
  if (video.metadataRead || video.metadataQueued || video.externalOnly) return;
  video.metadataQueued = true;
  if (metadataQueue.length >= 150) metadataQueue.shift().metadataQueued = false;
  metadataQueue.push(video);
  if (!readingMetadata && !metadataStartTimer) metadataStartTimer = setTimeout(() => { metadataStartTimer = null; scanMetadata(); }, 0);
}

function readDuration(video) {
  return new Promise((resolve) => {
    try {
      const cached = Number(localStorage.getItem("airwave:duration:" + video.key));
      if (Number.isFinite(cached) && cached > 0) { video.duration = cached; video.metadataRead = true; video.metadataQueued = false; resolve(); return; }
    } catch (error) { /* Metadata can be read without local storage. */ }
    const probe = document.createElement(video.format === "MP3" ? "audio" : "video");
    const url = fileURL(video.file);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      video.metadataRead = true;
      video.metadataQueued = false;
      clearTimeout(timer);
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        video.duration = probe.duration;
        try { localStorage.setItem("airwave:duration:" + video.key, String(video.duration)); } catch (error) { /* The session still retains the duration. */ }
      }
      probe.removeAttribute("src");
      probe.load();
      dropURL(url);
      resolve();
    };
    const timer = setTimeout(finish, 5000);
    probe.preload = "metadata";
    probe.onloadedmetadata = finish;
    probe.onerror = finish;
    probe.src = url;
  });
}

async function scanMetadata() {
  if (readingMetadata) return;
  readingMetadata = true;
  while (metadataQueue.length) {
    $("library-status").textContent = `Reading video lengths, ${metadataQueue.length} to go`;
    await Promise.all(metadataQueue.splice(0, 2).map(readDuration));
    libraryVersion++;
    if (!renderTimer) renderTimer = setTimeout(() => { renderTimer = null; render(); }, 250);
  }
  readingMetadata = false;
  $("library-status").textContent = "";
}

let folderImportQueue = Promise.resolve();
function chooseFolderImport(entries, source) {
  const result = folderImportQueue.then(() => new Promise((resolve, reject) => {
    const count = entries.filter((entry) => isVideo(entry.file || entry)).length;
    if (!count) { toast(NO_MEDIA); resolve(); return; }
    $("import-count").textContent = `${source ? source.name + " has" : "Found"} ${count.toLocaleString()} video${count === 1 ? "" : "s"}. How should they show up in the guide?`;
    const dialog = $("import-dialog");
    dialog.returnValue = "cancel";
    dialog.onclose = async () => {
      dialog.onclose = null;
      try {
        if (["folder", "individual"].includes(dialog.returnValue)) await importFiles(entries, dialog.returnValue === "individual", false, source);
        resolve(dialog.returnValue);
      } catch (error) { reject(error); }
    };
    dialog.showModal();
  }));
  folderImportQueue = result.catch(() => {});
  return result;
}

let importQueue = Promise.resolve();
function importFiles(entries, separateChannels = false, restoreFolders = true, source = null, quiet = false) {
  const result = importQueue.then(() => importBatch(entries, separateChannels, restoreFolders, source, quiet));
  importQueue = result.catch(() => {});
  return result;
}

const NO_MEDIA = "No videos found there. locatube reads MP4, MKV, MP3, AVI, FLV and ISO files.";
async function importBatch(entries, separateChannels, restoreFolders, source, quiet) {
  const channelLookup = new Map(channels.map((channel) => [channel.path, channel]));
  let processed = 0;
  let added = 0;
  let supported = 0;
  for (const entry of entries) {
    if (++processed % 200 === 0) {
      $("library-status").textContent = `Adding ${processed.toLocaleString()} of ${entries.length.toLocaleString()} files`;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const file = entry.file || entry;
    if (!isVideo(file)) continue;
    supported++;
    const path = entry.path || file.webkitRelativePath || file.name;
    const folder = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "My videos";
    const key = `${path}|${file.size}|${file.lastModified}`;
    if (knownFiles.has(key)) continue;
    knownFiles.add(key);
    let savedFolder = null;
    try {
      const saved = JSON.parse(localStorage.getItem("airwave:folder:" + key));
      if (saved && typeof saved.path === "string" && typeof saved.name === "string") savedFolder = saved;
    } catch (error) { /* Folder organization still works without local storage. */ }
    const destination = (restoreFolders && savedFolder) || (separateChannels
      ? { path: "airwave-video:" + key, name: titleOf(file) }
      : { path: folder, name: folder.split("/").pop() });
    if (!restoreFolders) {
      try { localStorage.setItem("airwave:folder:" + key, JSON.stringify(destination)); }
      catch (error) { /* The chosen import layout still works for this session. */ }
    }
    let channel = channelLookup.get(destination.path);
    if (!channel) {
      channel = { name: destination.name, path: destination.path, videos: [] };
      channelLookup.set(destination.path, channel);
      channels.push(channel);
    }
    let position = 0;
    try {
      const saved = Number(localStorage.getItem("airwave:position:" + key));
      if (Number.isFinite(saved) && saved > 0) position = saved;
    } catch (error) { /* Resume still works in memory when storage is unavailable. */ }
    const format = file.name.split(".").pop().toUpperCase();
    const video = { file, key, position, path, format, source, localPath: file.localPath || "", externalOnly: ["AVI", "FLV", "ISO"].includes(format), title: titleOf(file), url: null, duration: null };
    channel.videos.push(video);
    added++;
  }
  $("library-status").textContent = "";
  if (source && (added || quiet)) addSource(source, separateChannels);
  if (!added) {
    if (!quiet) toast(supported ? "Those videos are already in the lineup." : NO_MEDIA);
    return 0;
  }
  channels.forEach((channel) => channel.videos.sort((a, b) => fileCollator.compare(a.file.name, b.file.name)));
  channels.sort((a, b) => fileCollator.compare(a.path, b.path));
  libraryVersion++;
  relinkFavorites();
  render();
  if (!quiet) toast(`Added ${added.toLocaleString()} video${added === 1 ? "" : "s"}.`);
  return added;
}

function savePlaybackPosition(source) {
  if (!playbackOwner) return;
  const { player, video, url } = playbackOwner;
  if (source instanceof HTMLMediaElement && source !== player) return;
  // Ignore delayed events from a player whose source has been replaced.
  if (player.getAttribute("src") !== url || player.currentSrc !== url || player.readyState < 1 || !Number.isFinite(player.currentTime)) return;
  video.position = player.ended ? 0 : player.currentTime;
  try {
    localStorage.setItem("airwave:position:" + video.key, String(video.position));
  } catch (error) { /* Keep the in-memory position if local storage is unavailable. */ }
}

function playVideo(channel, selection, program = null) {
  savePlaybackPosition();
  playbackOwner = null;
  $("guide-preview").pause();
  $("player").pause();
  document.body.classList.remove("mini-playing");
  const changed = activeChannel !== channel || !fullOpen;
  activeChannel = channel;
  const video = typeof selection === "number" ? channel.videos[selection] : selection;
  activeVideo = video;
  activeProgram = program;
  selectProgram(channel, video, program);
  $("player-channel").textContent = `Channel ${channelLabel(channels.indexOf(channel) + 1)}, ${channel.name}`;
  $("player-title").textContent = video.title;
  $("player").removeAttribute("src");
  $("player").load();
  if (!video.externalOnly) {
    $("player").src = mediaURL(video);
    playbackOwner = { player: $("player"), video, url: $("player").getAttribute("src") };
  }
  const opening = !fullOpen;
  if (opening) {
    fullOpen = true;
    playerDemandPage = 0;
    $("player-search").value = "";
    drawHolding(fullDeck(), channel, video);
    $("player-dialog").showModal();
    fullDeck().find(video.externalOnly ? ".slate button" : '[data-act="play"]').focus({ focusVisible: false });
  } else drawHolding(fullDeck(), channel, video);
  syncFavoriteButtons();
  if (changed) showChannel(fullDeck(), channel);
  if (!$("player-demand").hidden) renderDemand($("player-demand-list"));
  if (video.externalOnly) {
    if (opening) showVLC();
    return;
  }
  $("player").play().catch((error) => {
    if (error.name !== "NotAllowedError" && error.name !== "AbortError" && activeVideo === video) showPlaybackError();
  });
}

function showPlaybackError() {
  if (!activeVideo) return;
  activeVideo.unplayable = true;
  drawHolding(fullDeck(), activeChannel, activeVideo);
}

/* Whatever comes next plays where you are already watching. */
function playHere(channel, video, program) {
  if (fullOpen) playVideo(channel, video, program);
  else playInPreview(channel, video, program);
}

function tune(channel) {
  const inside = programsBetween(channel, Math.max(offset, Math.min(minutesNow(), offset + WINDOW_MINUTES - 0.01)), offset + WINDOW_MINUTES, 1)[0] || programsBetween(channel, offset, offset + WINDOW_MINUTES, 1)[0];
  playHere(channel, inside.video, inside);
  showChannel(deckInUse(), channel);
}

function changeChannel(direction) {
  const from = activeChannel || selectedChannel;
  if (!from || !channels.length) return;
  tune(channels[(channels.indexOf(from) + direction + channels.length) % channels.length]);
}

function neighbor(channel, video, program, direction) {
  if (program) {
    let point = direction > 0 ? program.end + 0.0000001 : program.start - 0.0000001;
    if (point >= MONTH_MINUTES) point = 0;
    if (point < 0) point = MONTH_MINUTES - 0.0000001;
    const next = programsBetween(channel, point, point + WINDOW_MINUTES, 1)[0];
    return next ? { video: next.video, program: next } : null;
  }
  const schedule = scheduleFor(channel);
  const index = schedule.indices.get(video) ?? 0;
  return { video: schedule.playlist[(index + direction + schedule.playlist.length) % schedule.playlist.length], program: null };
}

function changeProgram(direction, unattended = false) {
  const channel = activeChannel || selectedChannel;
  let at = { video: activeVideo || selectedVideo, program: activeVideo ? activeProgram : selectedProgram };
  if (!channel || !at.video) return;
  // Left to run by itself, the channel passes over files only VLC can open.
  for (let tries = scheduleFor(channel).playlist.length + 1; tries > 0; tries--) {
    at = neighbor(channel, at.video, at.program, direction);
    if (!at) return;
    if (!unattended || !at.video.externalOnly) { playHere(channel, at.video, at.program); return; }
  }
}

function playNextProgram() { changeProgram(1, true); }

$("add-folder").onclick = $("empty-add").onclick = () => addLocation(true);
$("add-files").onclick = $("empty-files").onclick = () => addLocation(false);
$("empty-setup").onclick = () => $("load-setup").click();
for (const input of [$("folder-input"), $("files-input")]) {
  input.onchange = async () => {
    const files = Array.from(input.files);
    input.value = "";
    try {
      if (files.some(isVideo)) unrememberedSources = true;
      if (!files.length) return;
      if (input === $("folder-input")) await chooseFolderImport(files, newSource("directory", files[0].webkitRelativePath.split("/")[0]));
      else await importFiles(files, true, true, newSource("file", files.length === 1 ? files[0].name : `${files.length} files`));
    }
    catch (error) { toast("Those files could not be added. Try adding them again."); }
  };
}
$("guide-tab").onclick = () => setView("guide");
$("demand-tab").onclick = () => { demandChannel = null; setView("demand"); };
$("favorites-tab").onclick = () => { if (view !== "favorites") $("search").value = ""; setView("favorites"); };
for (const name of ["guide", "demand", "favorites"]) {
  $(`${name}-tab`).onkeydown = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = ["guide", "demand", "favorites"];
    const next = event.key === "Home" ? "guide" : event.key === "End" ? "favorites" : tabs[(tabs.indexOf(name) + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) % tabs.length];
    setView(next);
    $(`${next}-tab`).focus();
  };
}
let searchTimer;
$("search").oninput = () => { demandPage = 0; favPage = 0; favFolderPage = 0; clearTimeout(searchTimer); searchTimer = setTimeout(() => { if (view === "favorites") renderFavorites(); else if (view === "guide") { if (!$("search").value.trim()) return; demandChannel = null; setView("demand"); } else renderDemand(); }, 150); };
let playerSearchTimer;
$("player-search").oninput = () => { playerDemandPage = 0; clearTimeout(playerSearchTimer); playerSearchTimer = setTimeout(() => renderDemand($("player-demand-list")), 150); };
$("earlier").onclick = () => { offset = Math.max(0, offset - WINDOW_MINUTES); renderGuide(); };
$("later").onclick = () => { offset = Math.min(MONTH_MINUTES - WINDOW_MINUTES, offset + WINDOW_MINUTES); renderGuide(); };
$("now").onclick = () => { offset = Math.min(MONTH_MINUTES - WINDOW_MINUTES, Math.max(0, Math.floor(minutesNow() / (WINDOW_MINUTES / 3)) * (WINDOW_MINUTES / 3))); renderGuide(); };
$("guide-day").onchange = () => {
  const date = new Date($("guide-day").value + "T00:00:00");
  if (!Number.isFinite(date.getTime())) return;
  offset = Math.max(0, Math.min(MONTH_MINUTES - WINDOW_MINUTES, (date.getTime() - anchor) / 60000));
  renderGuide();
};
$("player").addEventListener("loadedmetadata", () => {
  if (!activeVideo) return;
  const duration = $("player").duration;
  if (Number.isFinite(duration) && duration > 0 && activeVideo.duration !== duration) {
    activeVideo.duration = duration;
    activeVideo.metadataRead = true;
    libraryVersion++;
  }
  const position = activeVideo.position;
  $("player").currentTime = position < $("player").duration ? position : 0;
});
for (const event of ["timeupdate", "pause"]) {
  $("player").addEventListener(event, () => savePlaybackPosition($("player")));
}
window.addEventListener("pagehide", savePlaybackPosition);
$("player").addEventListener("ended", playNextProgram);
$("player").addEventListener("error", () => { if ($("player").hasAttribute("src")) showPlaybackError(); });

const vlcRoots = new Map();

let vlcVideo = null;
async function showVLC() {
  vlcVideo = activeVideo || selectedVideo;
  if (!vlcVideo) return;
  $("player").pause();
  $("guide-preview").pause();
  if (window.desktop) { await openWithDesktop(vlcVideo); return; }
  await leaveFullscreen();
  $("vlc-file").textContent = vlcVideo.file.name;
  const parent = vlcVideo.path.includes("/") ? vlcVideo.path.slice(0, vlcVideo.path.lastIndexOf("/")) : "";
  $("vlc-path").value = vlcVideo.localPath || (parent && vlcRoots.has(parent) ? vlcRoots.get(parent) + encodeURIComponent(vlcVideo.file.name) : "");
  $("vlc-path").setCustomValidity("");
  if (!$("vlc-dialog").open) $("vlc-dialog").showModal();
}

function vlcFileURL(value) {
  const path = value.trim().split(String.fromCharCode(92)).join("/");
  if (!path || Array.from(path).some((char) => char.charCodeAt(0) < 32)) throw new Error("Paste the full path of the file.");
  let url;
  if (path.startsWith("file://")) url = new URL(path);
  else if (/^[a-z]:/i.test(path) && path[2] === "/") url = new URL("file:///" + path.split("/").map((part, index) => index === 0 ? part : encodeURIComponent(part)).join("/"));
  else if (path.startsWith("//")) url = new URL("file:" + path.split("/").map((part, index) => index < 3 ? part : encodeURIComponent(part)).join("/"));
  else if (path.startsWith("/")) url = new URL("file://" + path.split("/").map(encodeURIComponent).join("/"));
  else throw new Error("Start from the drive, like C:\\Videos\\movie.iso.");
  if (url.protocol !== "file:") throw new Error("This has to be a file on your computer, not a web address.");
  return url.href;
}

function vlcTarget() {
  const input = $("vlc-path");
  try {
    const url = vlcFileURL(input.value);
    input.setCustomValidity("");
    vlcVideo.localPath = url;
    const parent = vlcVideo.path.includes("/") ? vlcVideo.path.slice(0, vlcVideo.path.lastIndexOf("/")) : "";
    if (parent) vlcRoots.set(parent, url.slice(0, url.lastIndexOf("/") + 1));
    return url;
  } catch (error) { input.setCustomValidity(error.message); input.reportValidity(); return null; }
}

$("close-vlc").onclick = () => $("vlc-dialog").close();
$("vlc-path").oninput = () => $("vlc-path").setCustomValidity("");
$("vlc-form").onsubmit = (event) => {
  event.preventDefault();
  const url = vlcTarget();
  if (url) window.location.href = "vlc://" + url;
};
$("vlc-playlist").onclick = () => {
  const target = vlcTarget();
  if (!target) return;
  const newline = String.fromCharCode(10);
  const title = Array.from(vlcVideo.title).filter((char) => char.charCodeAt(0) >= 32).join("");
  const contents = ["#EXTM3U", "#EXTINF:-1," + title, "#EXTVLCOPT:start-time=" + Math.floor(vlcVideo.position || 0), target, ""].join(newline);
  downloadPlaylist(contents, vlcVideo.title.replace(/[<>:"|?*]/g, "_") + ".m3u8");
};

function downloadPlaylist(contents, name) {
  const url = URL.createObjectURL(new Blob([contents], { type: "audio/x-mpegurl;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

let playlistChannel = null;
let playlistRoot = "";

function playlistVideos() {
  if ($("playlist-scope").value === "favorites") return favoritePlaylistVideos();
  if ($("playlist-scope").value === "all") return channels.flatMap((channel) => channel.videos);
  if (!playlistChannel) return [];
  const schedule = scheduleFor(playlistChannel);
  const videos = [schedule.first];
  for (let i = 0; i < schedule.playlist.length - 1; i++) videos.push(schedule.playlist[(schedule.rotation + i) % schedule.playlist.length]);
  return videos;
}

function updatePlaylistSummary() {
  const videos = playlistVideos();
  $("playlist-count").textContent = `${videos.length.toLocaleString()} video${videos.length === 1 ? "" : "s"}, each listed once.`;
  const sample = videos.find((video) => !video.localPath);
  $("playlist-where").hidden = !sample;
  $("playlist-path-example").textContent = sample ? `VLC will look for: that folder\\${sample.path.split("/").join("\\")}` : "";
  $("playlist-root").setCustomValidity("");
}

function showPlaylistExport(scope = "channel") {
  if (!channels.length && !favItems.size) { toast("Add some videos first, then there’s something to export."); return; }
  playlistChannel = activeChannel || selectedChannel || channels[0] || null;
  $("playlist-scope").value = playlistChannel && scope !== "favorites" ? "channel" : "favorites";
  $("playlist-root").value = playlistRoot;
  updatePlaylistSummary();
  $("playlist-dialog").showModal();
}

function buildVLCPlaylist(videos, basePath) {
  const lines = ["#EXTM3U"];
  let root = null;
  for (const video of videos) {
    const parent = video.path.includes("/") ? video.path.slice(0, video.path.lastIndexOf("/")) : "";
    let target;
    if (video.localPath) target = vlcFileURL(video.localPath);
    else if (parent && vlcRoots.has(parent)) target = vlcRoots.get(parent) + encodeURIComponent(video.file.name);
    else {
      if (!root) {
        if (!basePath.trim()) throw new Error("VLC needs this to find your files. Give the full folder path, like C:\\Media.");
        root = vlcFileURL(basePath);
        if (!root.endsWith("/")) root += "/";
      }
      target = new URL(video.path.split("/").map(encodeURIComponent).join("/"), root).href;
    }
    const title = Array.from(video.title).filter((char) => char.charCodeAt(0) >= 32).join("");
    lines.push(`#EXTINF:${Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : -1},${title}`, target);
  }
  return lines.join(String.fromCharCode(10)) + String.fromCharCode(10);
}

$("export-playlist").onclick = () => showPlaylistExport();
$("cancel-playlist").onclick = () => $("playlist-dialog").close();
$("playlist-scope").onchange = updatePlaylistSummary;
$("playlist-root").oninput = () => $("playlist-root").setCustomValidity("");
$("playlist-form").onsubmit = (event) => {
  event.preventDefault();
  try {
    const videos = playlistVideos();
    if (!videos.length) throw new Error("There are no videos in that choice. Pick another one above.");
    const contents = buildVLCPlaylist(videos, $("playlist-root").value);
    downloadPlaylist(contents, "locatube.m3u8");
    playlistRoot = $("playlist-root").value;
    $("playlist-dialog").close();
    toast(`Saved locatube.m3u8 with ${videos.length.toLocaleString()} video${videos.length === 1 ? "" : "s"}. Open it with VLC.`);
  } catch (error) {
    $("playlist-root").setCustomValidity(error.message);
    $("playlist-root").reportValidity();
  }
};

async function readDroppedEntries(roots) {
  const pending = roots.map((entry) => ({ entry, parent: "" }));
  const files = [];
  while (pending.length) {
    const batch = pending.splice(Math.max(0, pending.length - 16), 16);
    await Promise.all(batch.map(async ({ entry, parent }) => {
      if (entry.isFile) {
        const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
        files.push({ file, path: parent + file.name });
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        while (true) {
          const children = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
          if (!children.length) break;
          for (const child of children) pending.push({ entry: child, parent: parent + entry.name + "/" });
        }
      }
    }));
  }
  return files;
}

let dragDepth = 0;
window.addEventListener("dragenter", (event) => {
  if (!Array.from(event.dataTransfer.types).includes("Files")) return;
  event.preventDefault();
  dragDepth++;
  $("drop-overlay").hidden = false;
});
window.addEventListener("dragover", (event) => { if (Array.from(event.dataTransfer.types).includes("Files")) { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; } });
window.addEventListener("dragleave", () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $("drop-overlay").hidden = true; });
window.addEventListener("drop", async (event) => {
  if (!Array.from(event.dataTransfer.types).includes("Files")) return;
  event.preventDefault();
  dragDepth = 0;
  $("drop-overlay").hidden = true;
  const items = Array.from(event.dataTransfer.items || []);
  const fallback = Array.from(event.dataTransfer.files);
  if (window.desktop) { addDesktopPaths(fallback.map((file) => window.desktop.pathFor(file)).filter(Boolean)); return; }
  // Request reusable handles during the drop gesture, before traversing entries.
  const handlePromises = items.filter(item => item.kind === "file").map(item => item.getAsFileSystemHandle ? item.getAsFileSystemHandle().catch(() => null) : Promise.resolve(null));
  const roots = items.map((item) => item.webkitGetAsEntry ? item.webkitGetAsEntry() : null).filter(Boolean);
  try {
    const entries = roots.length ? await readDroppedEntries(roots) : fallback;
    const hasFolders = roots.some((entry) => entry.isDirectory) || entries.some((entry) => (entry.path || entry.webkitRelativePath || "").includes("/"));
    const name = roots.length === 1 ? roots[0].name : `${roots.length || entries.length} dropped items`;
    const source = newSource(hasFolders ? "directory" : "file", name);
    const mode = hasFolders ? await chooseFolderImport(entries, source) : "individual";
    if (!hasFolders) await importFiles(entries, true, true, source);
    if (["folder", "individual"].includes(mode)) {
      const handles = await Promise.all(handlePromises);
      if (!handles.length || handles.some(handle => !handle)) unrememberedSources = true;
      for (const handle of handles.filter(Boolean)) {
        try { source.saved.push(await rememberLocation(handle, mode === "individual")); }
        catch (error) { unrememberedSources = true; toast(error.message); }
      }
    }
  } catch (error) {
    toast("That folder could not be read. Use the Add folder button instead.");
  }
});


$("save-setup").onclick = saveCurrentSetup;
$("load-setup").onclick = () => $("setup-input").click();
$("setup-input").onchange = () => { const file = $("setup-input").files[0]; $("setup-input").value = ""; loadCurrentSetup(file); };

$("save-app").onclick = async () => {
  const button = $("save-app");
  button.disabled = true;
  try {
    const get = async (path) => { const response = await fetch(path); if (!response.ok) throw new Error("Download failed"); return response; };
    const fetchText = async (path) => (await get(path)).text();
    const inline = async (path) => { const blob = await (await get(path)).blob(); return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); }); };
    const [html, sheet, ...scripts] = await Promise.all(["index.html", "style.css", "favorites.js", "views.js", "sources.js", "player.js", "app.js"].map(fetchText));
    let css = sheet;
    for (const [whole, path] of sheet.matchAll(/url\((fonts\/[^)]+)\)/g)) css = css.replace(whole, `url(${await inline(path)})`);
    const js = scripts.join(String.fromCharCode(10) + ";" + String.fromCharCode(10));
    const page = new DOMParser().parseFromString(html, "text/html");
    const style = page.createElement("style");
    style.textContent = css;
    page.querySelector("link[rel=stylesheet]").replaceWith(style);
    page.querySelectorAll("link[rel=preload]").forEach((node) => node.remove());
    page.querySelector("link[rel=icon]").href = await inline("icon.png");
    page.querySelectorAll("script, iframe").forEach((node) => node.remove());
    const script = page.createElement("script");
    script.id = "offline-code";
    script.textContent = js.split("</script").join("<" + String.fromCharCode(92) + "/script");
    page.body.append(script);
    const standalone = "<!DOCTYPE html>" + page.documentElement.outerHTML;
    const url = URL.createObjectURL(new Blob([standalone], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "locatube.html";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast("Saved locatube.html. Open it in Chrome or Edge, with or without internet, and add your folders there once.");
  } catch (error) {
    toast("The page could not be saved. Check your internet connection and try again.");
  } finally { button.disabled = false; }
};

// Home icon at the top of every menu (dialog): takes the user to the home page below.
const HOME_URL = new URL("../../index.html", document.baseURI).href;
function goHome() {
  document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  if (window.parent !== window) window.parent.postMessage({ type: "library:exit" }, location.origin);
  else window.location.href = HOME_URL;
}
const hasHome = () => !window.desktop && !document.getElementById("offline-code");
function addHomeButtons() {
  if (!hasHome()) return;
  document.querySelectorAll("dialog").forEach((dialog) => {
    if (dialog.querySelector(".home-link")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "home-link";
    button.title = "Back to DOS";
    button.setAttribute("aria-label", "Back to DOS");
    button.innerHTML = '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.5 1.8 11.4l1.6 1.8L5 11.8V21h5.5v-6h3v6H19v-9.2l1.6 1.4 1.6-1.8z"/></svg>';
    button.onclick = goHome;
    dialog.querySelector(".player-top, .dialog-top").prepend(button);
  });
}

document.querySelectorAll("[data-close]").forEach((button) => { button.onclick = () => button.closest("dialog").close(); });
$("open-more").onclick = () => $("more-dialog").showModal();
document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog && dialog.id !== "player-dialog") { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close("cancel"); } }));

let resizeTimer;
window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (view === "guide" && !draggedVideo) renderGuide(); }, 150); });

function initialize() {
  $("brand-mark").innerHTML = blockDigits("3");
  addHomeButtons();
  initializePlayers();
  initializeFavorites();
  initializeSpans();
  initializeSources();
  initializeViews();
  if (document.getElementById("offline-code")) $("get-page").hidden = true;
  render();
  setInterval(() => { drawNow(); markGuide(); }, 10000);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize);
else initialize();
