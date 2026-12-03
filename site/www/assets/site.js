const RELEASE_API = "https://api.github.com/repos/bigclumsypanda/nosvg-app/releases/latest";
const RELEASE_TIMEOUT_MS = 6000;

// Exact file-name endings, so .sig files and the .app.tar.gz update package never match.
const ASSETS = [
  { key: "windows", suffix: "_x64-setup.exe", label: "Download for Windows" },
  { key: "mac", suffix: "_aarch64.dmg", label: "Download for macOS", note: "For Macs with Apple Silicon. " },
  { key: "appimage", suffix: "_amd64.AppImage", label: "Download for Linux" },
  { key: "deb", suffix: "_amd64.deb", label: "Download .deb" },
  { key: "rpm", suffix: "_x86_64.rpm", label: "Download .rpm" },
];

document.documentElement.classList.remove("no-js");

setUpDownloads();
setUpEditDemo();
setUpControls();
setUpCopyButtons();

function detectSystem()
{
  const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
  const agent = navigator.userAgent || "";
  const text = `${platform} ${agent}`;

  if (/android|iphone|ipad|ipod/i.test(text)) {
    return "mobile";
  }

  if (/win/i.test(platform) || /windows/i.test(agent)) {
    return "windows";
  }

  if (/mac/i.test(text)) {
    return "mac";
  }

  if (/linux|x11|cros/i.test(text)) {
    return "appimage";
  }

  return "unknown";
}

function setUpDownloads()
{
  const system = detectSystem();
  const primary = document.querySelector("[data-dl-primary]");
  const primaryLabel = document.querySelector("[data-dl-label]");
  const meta = document.querySelector("[data-dl-meta]");
  const known = ASSETS.find((asset) => asset.key === system);

  if (known && primaryLabel) {
    primaryLabel.textContent = known.label;
    document.querySelector(`[data-asset="${system}"]`)?.classList.add("is-yours");
  }

  if (system === "mobile" && primary && primaryLabel && meta) {
    primaryLabel.textContent = "See the desktop downloads";
    primary.setAttribute("href", "#download");
    meta.textContent = "NoSVG is a desktop app for Windows, macOS (Apple Silicon) and Linux.";
  }

  loadRelease().then((release) => {
    if (release) {
      applyRelease(release, system);
    }
  });
}

async function loadRelease()
{
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RELEASE_TIMEOUT_MS);

  try {
    const response = await fetch(RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });

    if (!response.ok) {
      return null;
    }

    const release = await response.json();

    return release && Array.isArray(release.assets) ? release : null;
  } catch {
    // Offline, blocked or rate-limited: the static links to the Releases page stay.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function applyRelease(release, system)
{
  const version = typeof release.name === "string" && release.name.trim() !== "" ? release.name.replace(/^NoSVG\s+/i, "").trim() : String(release.tag_name || "").replace(/^v/, "");

  if (version) {
    document.querySelectorAll("[data-version]").forEach((node) => {
      node.textContent = `· ${version}`;
    });
    document.querySelectorAll("[data-version-long]").forEach((node) => {
      node.textContent = `The current release is ${version}.`;
    });
  }

  for (const asset of ASSETS) {
    const file = release.assets.find((candidate) => typeof candidate.name === "string" && candidate.name.endsWith(asset.suffix));
    const row = document.querySelector(`[data-asset="${asset.key}"]`);

    if (!file || !row || !isGitHubDownload(file.browser_download_url)) {
      continue;
    }

    const name = row.querySelector("[data-asset-name]");
    const size = row.querySelector("[data-asset-size]");
    const link = row.querySelector("[data-asset-link]");

    if (name) {
      name.textContent = file.name;
    }

    if (size) {
      size.textContent = formatSize(file.size);
    }

    if (link) {
      link.setAttribute("href", file.browser_download_url);
    }

    if (asset.key === system) {
      document.querySelector("[data-dl-primary]")?.setAttribute("href", file.browser_download_url);
      const meta = document.querySelector("[data-dl-meta]");

      if (meta) {
        meta.textContent = `${version}, ${formatSize(file.size)}. ${asset.note || ""}Other systems are listed under Download. MIT license, no account.`;
      }
    }
  }
}

function isGitHubDownload(url)
{
  return typeof url === "string" && url.startsWith("https://github.com/bigclumsypanda/nosvg-app/releases/download/");
}

function formatSize(bytes)
{
  if (typeof bytes !== "number" || !Number.isFinite(bytes)) {
    return "";
  }

  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

const EDITS = {
  poison: {
    tool: "set_layer_parameter",
    layer: "liquid",
    box: [49, 122, 142, 142],
    state: "is-poison",
    args: { layerId: "liquid", parameter: "liquid-color", value: "#46A758" },
    done: "liquid-color is now #46A758",
  },
  skull: {
    tool: "patch_layer",
    layer: "label",
    box: [84, 196, 72, 46],
    state: "has-skull",
    args: { layerId: "label", edits: [{ oldText: "<path class='heart' d='M120 232 C104…'/>", newText: "<g class='skull'>…</g>" }] },
    done: "1 edit applied to label",
  },
  sparkle: {
    tool: "create_layer",
    layer: "sparkle",
    box: [164, 96, 52, 66],
    state: "has-sparkle",
    args: { name: "sparkle", svg: "<path d='M184 98 Q186 114 202 116…'/>" },
    done: "Created layer sparkle",
  },
};

const BASE_LAYERS = 7;
const FOCUS_MS = 1400;

function setUpEditDemo()
{
  const root = document.querySelector("[data-edit-demo]");
  const art = root?.querySelector("[data-edit-art]");

  if (!root || !art) {
    return;
  }

  const buttons = Array.from(root.querySelectorAll("[data-edit]"));
  const undo = root.querySelector("[data-edit-undo]");
  const card = root.querySelector("[data-tool-card]");
  const toolName = root.querySelector("[data-tool-name]");
  const toolArgs = root.querySelector("[data-tool-args]");
  const toolResult = root.querySelector("[data-tool-result]");
  const status = root.querySelector("[data-edit-status]");
  const history = [];
  let focusTimer = 0;

  const layerCount = () => BASE_LAYERS + (art.classList.contains("has-sparkle") ? 1 : 0);

  const show = (name, args, result) => {
    toolName.textContent = name;
    toolArgs.textContent = typeof args === "string" ? args : JSON.stringify(args, null, 2);
    toolResult.textContent = result;
    card.classList.remove("is-new");
    void card.offsetWidth;
    card.classList.add("is-new");
    status.textContent = `${name}. ${result}`;
  };

  const focusLayer = (layer, box) => {
    clearTimeout(focusTimer);
    art.querySelectorAll(".pl.is-focus").forEach((node) => node.classList.remove("is-focus"));
    art.querySelector(`.pl-${layer}`)?.classList.add("is-focus");
    art.classList.add("is-focusing");
    select(art, box);
    focusTimer = setTimeout(() => art.classList.remove("is-focusing"), FOCUS_MS);
  };

  const refresh = () => {
    undo.disabled = history.length === 0;

    for (const button of buttons) {
      const applied = history.includes(button.dataset.edit);
      button.classList.toggle("is-applied", applied);
      button.setAttribute("aria-disabled", String(applied));
    }
  };

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const key = button.dataset.edit;
      const edit = EDITS[key];

      if (!edit || history.includes(key)) {
        return;
      }

      art.classList.add(edit.state);
      history.push(key);
      const untouched = layerCount() - 1;
      show(edit.tool, edit.args, `${edit.done} · 1 layer changed, ${untouched} untouched · 1 Undo step`);
      focusLayer(edit.layer, edit.box);
      refresh();
    });
  }

  undo.addEventListener("click", () => {
    const key = history.pop();
    const edit = key ? EDITS[key] : null;

    if (!edit) {
      return;
    }

    art.classList.remove(edit.state);
    show("Undo", `Your Undo step takes back the ${edit.tool} change on ${edit.layer}.`, `Reverted ${edit.layer}; the other layers were never touched`);

    if (edit.layer === "sparkle") {
      select(art, null);
      art.classList.remove("is-focusing");
    } else {
      focusLayer(edit.layer, edit.box);
    }

    refresh();
  });

  refresh();
}

function select(art, box)
{
  const group = art.querySelector("[data-select]");

  if (!group) {
    return;
  }

  if (!box) {
    group.classList.remove("is-on");
    return;
  }

  const pad = 6;
  const [x, y, width, height] = [box[0] - pad, box[1] - pad, box[2] + pad * 2, box[3] + pad * 2];
  const frame = group.querySelector(".pt-select-box");
  frame.setAttribute("x", x);
  frame.setAttribute("y", y);
  frame.setAttribute("width", width);
  frame.setAttribute("height", height);

  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]];
  group.querySelectorAll(".pt-handle").forEach((handle, index) => {
    handle.setAttribute("x", corners[index][0] - 3.5);
    handle.setAttribute("y", corners[index][1] - 3.5);
  });
  group.classList.add("is-on");
}

function setUpControls()
{
  const form = document.querySelector("[data-controls]");
  const art = document.querySelector("[data-controls-art]");

  if (!form || !art) {
    return;
  }

  const level = form.querySelector("[data-level]");
  const levelOut = form.querySelector("[data-level-out]");
  const cork = form.querySelector("[data-cork]");

  form.addEventListener("submit", (event) => event.preventDefault());

  form.querySelectorAll("input[name='liquid-color']").forEach((input) => {
    input.addEventListener("change", () => art.style.setProperty("--liquid", input.value));
  });

  const applyLevel = () => {
    const value = Number(level.value);
    // 90 % is the drawn level; the liquid moves 1.4 px per percent from there.
    art.style.setProperty("--drain", String((90 - value) * 1.4));
    art.classList.toggle("no-bubbles", value < 28);
    levelOut.textContent = `${value}%`;
  };

  level.addEventListener("input", applyLevel);
  cork.addEventListener("change", () => art.classList.toggle("no-cork", !cork.checked));
  applyLevel();
}

function setUpCopyButtons()
{
  const status = document.querySelector("[data-copy-status]");

  document.querySelectorAll("[data-copy]").forEach((button) => {
    const source = document.querySelector(`[data-copy-source="${button.dataset.copy}"]`);

    button.addEventListener("click", async () => {
      // The "$ " prompt is decoration: copy only the command.
      const text = (source?.textContent || "").replace(/\s+/g, " ").trim().replace(/^\$\s*/, "");

      try {
        await navigator.clipboard.writeText(text);
        button.classList.add("is-copied");
        button.firstChild.textContent = "Copied";

        if (status) {
          status.textContent = "Command copied to the clipboard.";
        }

        setTimeout(() => {
          button.classList.remove("is-copied");
          button.firstChild.textContent = "Copy";
        }, 1800);
      } catch {
        if (status) {
          status.textContent = "Copying is blocked here. Select the command and copy it by hand.";
        }
      }
    });
  });
}
