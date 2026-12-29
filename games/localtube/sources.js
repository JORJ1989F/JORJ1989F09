"use strict";
/* Where the videos come from: folders, files, saved setups, and the Windows app's own library.
   Produced by Jack Orville Rose Jr */

/* Everything added to the lineup, so it can be listed and taken out again. */
const librarySources = [];
const newSource = (kind, name) => ({ id: crypto.randomUUID(), kind, name, saved: [], missing: false });
function addSource(source, separate) {
  source.separate = separate;
  if (!librarySources.includes(source)) librarySources.push(source);
  saveDesktopLibrary();
}
function removeSource(source) {
  const going = new Set();
  for (const channel of channels) for (const video of channel.videos) if (video.source === source) going.add(video);
  if (going.has(activeVideo) || going.has(selectedVideo)) { if (fullOpen) $("player-dialog").close(); stopMini(); }
  for (const channel of channels) channel.videos = channel.videos.filter((video) => !going.has(video));
  for (let i = channels.length - 1; i >= 0; i--) if (!channels[i].videos.length) channels.splice(i, 1);
  for (const video of going) { knownFiles.delete(video.key); if (video.url) dropURL(video.url); mediaURLs.delete(video); }
  metadataQueue = metadataQueue.filter((video) => !going.has(video));
  if (going.has(selectedVideo)) selectedVideo = selectedChannel = selectedProgram = null;
  if (demandChannel && !channels.includes(demandChannel)) demandChannel = null;
  for (const id of source.saved) { const at = setupSources.findIndex((item) => item.id === id); if (at !== -1) setupSources.splice(at, 1); }
  librarySources.splice(librarySources.indexOf(source), 1);
  libraryVersion++;
  relinkFavorites();
  render();
  saveDesktopLibrary();
}
function drawLineup() {
  const list = $("lineup-list");
  list.replaceChildren();
  $("lineup-note").textContent = librarySources.length ? "Taking something out only removes it from the guide. The files on your computer aren’t touched." : "Nothing here yet. Add a folder or some videos first.";
  const counts = new Map();
  for (const channel of channels) for (const video of channel.videos) counts.set(video.source, (counts.get(video.source) || 0) + 1);
  for (const source of librarySources) {
    const item = document.createElement("li");
    const count = counts.get(source) || 0;
    item.innerHTML = `<span class="lineup-name">${escapeHTML(source.path || source.name)}<small>${source.missing ? "Can’t find it. Is the drive plugged in?" : `${count.toLocaleString()} video${count === 1 ? "" : "s"}, ${source.separate ? "one channel each" : "one channel per folder"}`}</small></span>`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = "Take out";
    button.setAttribute("aria-label", `Take ${source.name} out of the lineup`);
    button.onclick = () => { removeSource(source); drawLineup(); };
    item.append(button);
    list.append(item);
  }
}
const setupSources = [];
let unrememberedSources = false;
let sourceDB;
function openSourceDB() {
  if (!sourceDB) sourceDB = new Promise((resolve, reject) => {
    const request = indexedDB.open("locatube-locations", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("locations", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Browser storage is unavailable."));
  });
  return sourceDB;
}
async function locationStore(action, value) {
  const db = await openSourceDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("locations", action === "get" ? "readonly" : "readwrite");
    const request = transaction.objectStore("locations")[action](value);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(new Error("Could not remember this location in browser storage."));
  });
}
async function rememberLocation(handle, separateChannels) {
  for (const source of setupSources) {
    const existing = await locationStore("get", source.id);
    if (existing && await handle.isSameEntry(existing.handle)) return source.id;
  }
  const source = { id: crypto.randomUUID(), kind: handle.kind, name: handle.name };
  await locationStore("put", { ...source, handle, separateChannels });
  setupSources.push(source);
  return source.id;
}
async function filesAtLocation(handle) {
  if (handle.kind === "file") return [{ file: await handle.getFile(), path: handle.name }];
  const files = [];
  const pending = [{ handle, path: handle.name + "/" }];
  while (pending.length) {
    const folder = pending.pop();
    for await (const child of folder.handle.values()) {
      if (child.kind === "directory") pending.push({ handle: child, path: folder.path + child.name + "/" });
      else if (isVideo(child)) files.push({ file: await child.getFile(), path: folder.path + child.name });
    }
  }
  return files;
}
async function addLocation(folder) {
  if (window.desktop) { await addDesktopPaths(await window.desktop.pick(folder ? "folder" : "files")); return; }
  const picker = folder ? window.showDirectoryPicker : window.showOpenFilePicker;
  if (!picker) { (folder ? $("folder-input") : $("files-input")).click(); return; }
  try {
    const handles = folder ? [await window.showDirectoryPicker({ mode: "read" })] : await window.showOpenFilePicker({ multiple: true });
    for (const handle of handles) {
      const entries = await filesAtLocation(handle);
      if (!entries.some(entry => isVideo(entry.file))) { toast(NO_MEDIA); continue; }
      const source = newSource(folder ? "directory" : "file", handle.name);
      const mode = folder ? await chooseFolderImport(entries, source) : "individual";
      if (!["folder", "individual"].includes(mode)) continue;
      if (!folder) await importFiles(entries, true, true, source);
      try { source.saved.push(await rememberLocation(handle, mode === "individual")); }
      catch (error) { unrememberedSources = true; toast(error.message); }
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    toast(error.name === "SecurityError" ? "This page isn’t allowed to open folders here. Open locatube in its own tab in Chrome or Edge, or use the Windows app." : error.message || "That couldn’t be opened. Try again.");
  }
}
function saveCurrentSetup() {
  if (window.desktop) { saveDesktopSetup(); return; }
  if (unrememberedSources) { toast("Some of these videos were added in a way the browser can’t reopen. Take them out, add them again with Add folder in Chrome or Edge, then save."); return; }
  if (!setupSources.length) { toast("Add a folder first, then there’s a setup to save."); return; }
  const manifest = { locations: setupSources.map(({ id, kind, name }) => ({ id, kind, name })) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = "locatube-setup.json";
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast("Saved locatube-setup.json. Load it in this same browser to bring these folders back.");
}
async function loadCurrentSetup(file) {
  if (!file) return;
  try {
    if (file.size > 1024 * 1024) throw new Error("That file is too big to be a locatube setup.");
    let data; try { data = JSON.parse(await file.text()); } catch (error) { throw new Error("That isn’t a locatube setup. Look for a file named locatube-setup.json."); }
    if (!data || !Array.isArray(data.locations) || !data.locations.length || data.locations.length > 10000) throw new Error("That isn’t a locatube setup, or it’s from an older version. Save a new one and use that.");
    if (window.desktop) { await loadDesktopSetup(data); return; }
    if (data.app === "windows") throw new Error("That setup was made by the Windows app. Load it there, or add the folders here again.");
    const records = [];
    for (const source of data.locations) {
      if (!source || typeof source.id !== "string" || !["file", "directory"].includes(source.kind) || typeof source.name !== "string") throw new Error("That setup file is damaged. Save a new one and use that.");
      const record = await locationStore("get", source.id);
      if (!record?.handle) throw new Error("That setup was saved in a different browser. Add the folders here once, then save a new setup.");
      records.push(record);
    }
    let loaded = 0, denied = 0, missing = 0;
    for (const record of records) {
      try {
        let permission = await record.handle.queryPermission({ mode: "read" });
        if (permission !== "granted") permission = await record.handle.requestPermission({ mode: "read" });
        if (permission !== "granted") { denied++; continue; }
        const entries = await filesAtLocation(record.handle);
        const source = newSource(record.kind, record.name);
        source.saved.push(record.id);
        await importFiles(entries, record.separateChannels, true, source);
        if (!setupSources.some(source => source.id === record.id)) setupSources.push({ id: record.id, kind: record.kind, name: record.name });
        loaded++;
      } catch (error) { if (["SecurityError", "NotAllowedError"].includes(error.name)) denied++; else missing++; }
    }
    toast((loaded ? `Brought back ${loaded} of ${records.length}.` : "Nothing could be brought back.") + (denied ? ` ${denied} need permission: load the setup again and choose Allow.` : "") + (missing ? ` ${missing} couldn’t be found. They may have been moved or unplugged.` : ""));
  } catch (error) { toast(error.message || "That setup could not be loaded."); }
}


/* ---- The Windows app: real folder paths, remembered between visits. window.desktop comes from preload.js. ---- */
let desktopReady = false;
function saveDesktopLibrary() {
  if (!window.desktop || !desktopReady) return;
  window.desktop.saveLibrary(librarySources.map(({ path, kind, separate }) => ({ path, kind, separate: Boolean(separate) })));
}
async function addDesktopPaths(paths) {
  if (!paths?.length) return;
  $("library-status").textContent = "Looking through your files";
  const found = await window.desktop.scan(paths);
  $("library-status").textContent = "";
  const lone = found.filter((item) => item.kind === "file");
  let added = 0;
  for (const item of found) {
    const source = librarySources.find((known) => known.path === item.path) || Object.assign(newSource(item.kind, item.name), { path: item.path });
    if (item.kind === "directory") await chooseFolderImport(item.entries, source);
    else added += await importFiles(item.entries, true, true, source, true) || 0;
  }
  if (lone.length) toast(added ? `Added ${added.toLocaleString()} video${added === 1 ? "" : "s"}.` : lone.some((item) => item.entries.length) ? "Those videos are already in the lineup." : NO_MEDIA);
}
async function openDesktopLibrary(list, announce) {
  $("library-status").textContent = "Opening your folders";
  let added = 0, missing = 0;
  const found = await window.desktop.scan(list.map((item) => item.path));
  for (let i = 0; i < list.length; i++) {
    const item = found[i];
    const source = librarySources.find((known) => known.path === list[i].path) || Object.assign(newSource(list[i].kind, item.name), { path: list[i].path });
    source.missing = Boolean(item.missing);
    if (item.missing) { missing++; addSource(source, list[i].separate); continue; }
    added += await importFiles(item.entries, list[i].separate, true, source, true) || 0;
  }
  $("library-status").textContent = "";
  if (missing) toast(`${missing === 1 ? "One folder" : `${missing} folders`} couldn’t be found. Plug the drive in, then choose More, What’s in the lineup, Look for new videos.`);
  else if (announce) toast(added ? `Added ${added.toLocaleString()} new video${added === 1 ? "" : "s"}.` : "Nothing new. The lineup is up to date.");
}
function saveDesktopSetup() {
  if (!librarySources.length) { toast("Add a folder first, then there’s a setup to save."); return; }
  const data = { app: "windows", locations: librarySources.map(({ path, kind, name, separate }) => ({ path, kind, name, separate: Boolean(separate) })) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = "locatube-setup.json";
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
async function loadDesktopSetup(data) {
  if (data.app !== "windows" || data.locations.some((item) => !item || typeof item.path !== "string")) throw new Error("That setup was saved in a web browser, which doesn’t tell anyone where the folders are. Add them here once instead.");
  await openDesktopLibrary(data.locations.map((item) => ({ path: item.path, kind: item.kind === "file" ? "file" : "directory", separate: Boolean(item.separate) })), true);
}
async function openWithDesktop(video) {
  const path = video.file.localPath;
  if (!path) { toast("Add this file again first, so its place on the computer is known."); return; }
  await leaveFullscreen();
  const how = await window.desktop.openOutside(path, Math.floor(video.position || 0));
  if (how === "default") toast("VLC isn’t installed, so Windows opened the file with its usual program.");
  else if (how === "failed") toast("Windows has no program for this file. Install VLC, then try again.");
}

function initializeSources() {
  $("open-lineup").onclick = () => { $("more-dialog").close(); drawLineup(); $("lineup-dialog").showModal(); };
  for (const id of ["save-setup", "load-setup"]) $(id).addEventListener("click", () => $("more-dialog").close());
  if (!window.desktop) return;
  document.body.classList.add("desktop");
  $("get-windows").hidden = $("get-page").hidden = true;
  $("save-setup-note").textContent = "Writes your list of folders to a small file, handy as a backup. locatube already remembers them by itself.";
  $("load-setup-note").textContent = "Brings back the folders in that file.";
  $("lineup-rescan").hidden = false;
  $("lineup-rescan").onclick = async () => { await openDesktopLibrary(librarySources.map(({ path, kind, separate }) => ({ path, kind, separate })), true); drawLineup(); };
  window.desktop.loadLibrary().then(async (list) => { if (list.length) await openDesktopLibrary(list, false); }).finally(() => { desktopReady = true; saveDesktopLibrary(); });
}
