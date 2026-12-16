// Jammal Hybrid - Shadowrocket on-device script (full)
// Handles: contentpages, MOTD, cloudstorage, MCP (cosmetics/level/vbucks/loadouts)
// Setup: import Jammal-Hybrid.module in Shadowrocket, enable MITM, install & trust cert.
// Build: iPhone/Shadowrocket v5 (safe no-op update marker)

const JH_BUILD = "v26-full";

const DEFAULTS = {
  custom_level: 39,
  custom_vbucks: 8000,
  custom_triumph_count: 100,
  infinite_triumph_enabled: true,
  prioritized_skins_enabled: true
};

function getSetting(key) {
  const v = $persistentStore.read("jh_" + key);
  if (v === null || v === undefined || v === "") return DEFAULTS[key];
  if (v === "true") return true;
  if (v === "false") return false;
  const n = Number(v);
  if (!Number.isNaN(n) && String(n) === v.trim()) return n;
  return v;
}

function setStore(key, value) {
  $persistentStore.write(typeof value === "string" ? value : JSON.stringify(value), "jh_" + key);
}
function getStoreJSON(key, fallback) {
  try {
    const v = $persistentStore.read("jh_" + key);
    if (!v) return fallback;
    return JSON.parse(v);
  } catch (e) { return fallback; }
}

function jsonDone(obj, status) {
  $done({ status: status || 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj) });
}

function nowISO() { return new Date().toISOString(); }

function url() { return $request.url || ""; }
function method() { return ($request.method || "GET").toUpperCase(); }

function isFortniteRequest() {
  const ua = ($request.headers["User-Agent"] || $request.headers["user-agent"] || "");
  return ["Fortnite", "EOS-SDK", "UELauncher", "UnrealEngine"].some(t => ua.indexOf(t) !== -1);
}

// ---------- Cosmetics (ported from utils/cosmetics.py) ----------
const HARDCODED_VARIANTS = {
  "CID_434_Athena_Commando_F_StealthHonor": [
    { channel: "ClothingColor", type: "STYLE", options: [{tag:"Mat0",name:"Default"},{tag:"Mat1",name:"Style 2"},{tag:"Mat2",name:"Style 3"},{tag:"Mat3",name:"Style 4"}] },
    { channel: "Particle", type: "EFFECT", options: [{tag:"None",name:"None"},{tag:"Stage1",name:"Effect 1"},{tag:"Stage2",name:"Effect 2"}] },
    { channel: "Emissive", type: "GLOW", options: [{tag:"None",name:"None"},{tag:"Stage1",name:"Glow 1"}] }
  ],
  "CID_342_Athena_Commando_M_StreetRacerMetallic": [
    { channel: "ClothingColor", type: "STYLE", options: [{tag:"Mat0",name:"Default"},{tag:"Mat1",name:"Style 2"},{tag:"Mat2",name:"Style 3"},{tag:"Mat3",name:"Style 4"}] },
    { channel: "Particle", type: "EFFECT", options: [{tag:"None",name:"None"},{tag:"Stage1",name:"Effect 1"}] }
  ],
  "CID_757_Athena_Commando_F_WildCat": [
    { channel: "ClothingColor", type: "STYLE", options: [{tag:"Mat0",name:"Default"},{tag:"Mat1",name:"Style 2"},{tag:"Mat2",name:"Style 3"},{tag:"Mat3",name:"Style 4"}] },
    { channel: "Particle", type: "EFFECT", options: [{tag:"None",name:"None"},{tag:"Stage1",name:"Effect 1"}] }
  ],
  "CID_030_Athena_Commando_M_Halloween": [
    { channel: "ClothingColor", type: "STYLE", options: [{tag:"Mat0",name:"Default"},{tag:"Mat1",name:"Style 2"}] },
    { channel: "Parts", type: "Eye Trails", options: [{tag:"Stage2",name:"off"},{tag:"Stage1",name:"on"}] }
  ],
  "CID_313_Athena_Commando_M_KpopFashion": [
    { channel: "ClothingColor", type: "STYLE", options: [{tag:"Mat0",name:"Default"},{tag:"Mat1",name:"Style 2"},{tag:"Mat2",name:"Style 3"},{tag:"Mat3",name:"Style 4"}] },
    { channel: "Particle", type: "EFFECT", options: [{tag:"None",name:"None"},{tag:"Stage1",name:"Effect 1"}] }
  ],
  "Character_HumorShale_Teak": [
    { channel: "ClothingColor", type: "STYLE", options: [{tag:"Mat0",name:"Default"},{tag:"Mat1",name:"Style 2"},{tag:"Mat2",name:"Style 3"}] },
    { channel: "Particle", type: "EFFECT", options: [{tag:"None",name:"None"},{tag:"Stage1",name:"Effect 1"}] }
  ],
  "generic_fallback": [
    { channel: "ClothingColor", type: "STYLE", options: [{tag:"Mat0",name:"Default"},{tag:"Mat1",name:"Style 2"},{tag:"Mat2",name:"Style 3"}] },
    { channel: "Particle", type: "EFFECT", options: [{tag:"None",name:"None"},{tag:"Stage1",name:"Effect 1"}] }
  ]
};

const BACKEND_VALUE_MAP = {
  AthenaEmoji: "AthenaDance",
  AthenaSpray: "AthenaDance",
  AthenaToy: "AthenaDance",
  AthenaPetCarrier: "AthenaBackpack",
  AthenaPet: "AthenaBackpack",
  SparksDrum: "SparksDrums",
  SparksMic: "SparksMicrophone",
  CosmeticCompanion: "CosmeticMimosa",
  SparksTrack: "SparksSong"
};

const PRIORITIZED_SKINS = [
  "AthenaCharacter:CID_434_Athena_Commando_F_StealthHonor",
  "AthenaCharacter:CID_342_Athena_Commando_M_StreetRacerMetallic",
  "AthenaCharacter:CID_757_Athena_Commando_F_WildCat",
  "AthenaCharacter:CID_030_Athena_Commando_M_Halloween",
  "AthenaCharacter:CID_313_Athena_Commando_M_KpopFashion",
  "AthenaCharacter:Character_HumorShale_Teak"
];

function fetchVariants(apiVariants) {
  const variants = [];
  if (!Array.isArray(apiVariants)) return variants;
  for (const variantDetail of apiVariants) {
    const channel = variantDetail && variantDetail.channel;
    const optionsList = variantDetail && variantDetail.options;
    if (channel && Array.isArray(optionsList) && optionsList.length) {
      const active = optionsList[0] && optionsList[0].tag;
      const owned = optionsList.map(o => o && o.tag).filter(Boolean);
      if (active && owned.length) {
        variants.push({ channel: channel, active: active, owned: owned });
      }
    }
  }
  return variants;
}

function makeItem(templateId, variants, favorite) {
  return {
    templateId: templateId,
    attributes: {
      max_level_bonus: 0,
      archived: false,
      level: 1,
      item_seen: true,
      xp: 0,
      variants: variants || [],
      favorite: !!favorite
    },
    quantity: 1
  };
}

function httpGetJSON(urlStr) {
  return new Promise((resolve) => {
    $httpClient.get({ url: urlStr, timeout: 20 }, (err, resp, data) => {
      if (err || !data) return resolve(null);
      try { resolve(JSON.parse(data)); } catch (e) { resolve(null); }
    });
  });
}

const COSMETICS_BASE = "https://raw.githubusercontent.com/grandma9630-oss/jammal-iphone/refs/heads/main";

async function fetchAthenaCosmetics() {
  const athena = {};
  const commonCore = {};

  // Load compact cosmetics (prebuilt) from GitHub - split into parts for mobile reliability
  const parts = ["cosmetics_athena_part1.json","cosmetics_athena_part2.json","cosmetics_athena_part3.json","cosmetics_athena_part4.json"];
  for (const p of parts) {
    try {
      const compactAthena = await httpGetJSON(COSMETICS_BASE + "/" + p + "?v=14");
      if (compactAthena && typeof compactAthena === "object") {
        for (const id in compactAthena) {
          athena[id] = makeItem(id, compactAthena[id] || [], false);
        }
      }
    } catch (e) {}
  }
  // Fallback: single file
  if (Object.keys(athena).length === 0) {
    try {
      const compactAthena = await httpGetJSON(COSMETICS_BASE + "/cosmetics_athena_compact.json?v=14");
      if (compactAthena && typeof compactAthena === "object") {
        for (const id in compactAthena) athena[id] = makeItem(id, compactAthena[id] || [], false);
      }
    } catch (e) {}
  }

  try {
    const compactCore = await httpGetJSON(COSMETICS_BASE + "/cosmetics_common_core_compact.json?v=14");
    if (compactCore && typeof compactCore === "object") {
      for (const id in compactCore) {
        commonCore[id] = { templateId: id, quantity: 1, attributes: { item_seen: true } };
      }
    }
  } catch (e) {}

  // Fallback: if compact files aren't uploaded yet, try live Fortnite-API (slower)
  if (Object.keys(athena).length === 0) {
    try {
      const data = await httpGetJSON("https://fortnite-api.com/v2/cosmetics");
      if (data && data.status === 200 && data.data) {
        const categories = ["br", "lego", "beans", "tracks", "instruments", "cars", "legoKits"];
        for (const categoryName of categories) {
          const cosmeticsData = data.data[categoryName] || [];
          for (const item of cosmeticsData) {
            const itemId = item && item.id;
            if (!itemId) continue;
            let prefix = null;
            let variants = [];
            if (categoryName === "tracks") prefix = "SparksSong";
            else if (["br","instruments","cars","legoKits"].indexOf(categoryName) !== -1) {
              const originalPrefix = item.type && item.type.backendValue;
              if (originalPrefix) prefix = BACKEND_VALUE_MAP[originalPrefix] || originalPrefix;
            }
            if (categoryName === "br") {
              let apiVariants = item.variants;
              if (!apiVariants && HARDCODED_VARIANTS[itemId]) apiVariants = HARDCODED_VARIANTS[itemId];
              else if (!apiVariants) apiVariants = HARDCODED_VARIANTS["generic_fallback"] || [];
              variants = fetchVariants(apiVariants);
            }
            let templateId = itemId;
            if (prefix) templateId = prefix + ":" + itemId;
            athena[templateId] = makeItem(templateId, variants, false);
          }
        }
      }
    } catch (e) {}
  }

  // Ensure prioritized skins / defaults exist
  for (const skinId of PRIORITIZED_SKINS) {
    if (!athena[skinId]) {
      const cosmeticId = skinId.indexOf(":") !== -1 ? skinId.split(":").pop() : skinId;
      const hardcoded = HARDCODED_VARIANTS[cosmeticId] || HARDCODED_VARIANTS["generic_fallback"] || [];
      athena[skinId] = makeItem(skinId, fetchVariants(hardcoded), true);
    }
  }
  const defaults = ["SparksBass:Sparks_Bass_Generic","SparksGuitar:Sparks_Guitar_Generic","SparksDrums:Sparks_Drum_Generic","SparksMicrophone:Sparks_Mic_Generic","SparksKeyboard:Sparks_Keytar_Generic"];
  for (const t of defaults) if (!athena[t]) athena[t] = makeItem(t, [], false);

  return { athena, commonCore };
}
// ---------- Loadout persistence (replaces local file storage) ----------
function loadoutKey(accountId) { return "jh_loadout_" + (accountId || "unknown"); }

function loadLoadout(accountId) {
  return getStoreJSON(loadoutKey(accountId), { loadouts: {}, shuffleType: "DISABLED" });
}
function saveLoadout(accountId, data) {
  setStore(loadoutKey(accountId), data);
}

function cleanLoadoutItems(loadouts) {
  const prefix_mapping = {
    "AthenaCharacter": "CID_",
    "AthenaDance": "EID_",
    "AthenaPickaxe": "Pickaxe_ID_",
    "AthenaGlider": "Glider_ID_",
    "AthenaBackpack": "BID_",
    "AthenaItemWrap": "Wrap_"
  };
  for (const loadoutSchemaId in (loadouts || {})) {
    const loadout = loadouts[loadoutSchemaId];
    try {
      for (const slot of (loadout.loadoutSlots || [])) {
        const itemId = slot.equippedItemId;
        if (itemId && typeof itemId === "string") {
          const idParts = itemId.split(":");
          if (idParts.length > 2) {
            slot.equippedItemId = idParts[0] + ":" + idParts[1];
          } else if (idParts.length === 2) {
            const idPart = idParts[1];
            const prefix = idParts[0];
            if (prefix_mapping[prefix]) {
              const newPrefix = prefix_mapping[prefix];
              const oldPrefixes = ["cid_", "eid_", "pickaxe_id_", "glider_id_", "bid_", "wrap_"];
              for (const oldP of oldPrefixes) {
                if (idPart.indexOf(oldP) === 0) {
                  slot.equippedItemId = prefix + ":" + (newPrefix + idPart.slice(oldP.length));
                  break;
                }
              }
            }
          }
        }
      }
    } catch (e) {}
  }
  return loadouts;
}

function injectTriumphIntoLoadouts(loadouts) {
  if (!getSetting("infinite_triumph_enabled")) return loadouts;
  const triumph = "AthenaDance:EID_VelvetMoth";
  const emotes = (loadouts || {})["CosmeticLoadout:LoadoutSchema_Emotes"];
  if (emotes && Array.isArray(emotes.loadoutSlots)) {
    for (const slot of emotes.loadoutSlots) {
      if ((slot.slotTemplate || "").indexOf("LoadoutSlot_Emote_0") !== -1) {
        slot.equippedItemId = triumph;
      }
    }
  }
  return loadouts;
}

// ---------- Profile building ----------
function getSeasonNum() {
  const ua = ($request.headers["User-Agent"] || $request.headers["user-agent"] || "");
  try {
    const m = ua.match(/\+Release-([0-9]+)\./);
    if (m) return parseInt(m[1], 10);
    const m2 = ua.match(/Release-([0-9]+)\./);
    if (m2) return parseInt(m2[1], 10);
  } catch (e) {}
  return 0;
}

function buildAthenaStats(seasonNum) {
  const level = getSetting("custom_level");
  const pastSeasons = [];
  for (let i = 1; i <= 100; i++) {
    pastSeasons.push({ seasonNumber: i, numWins: 10000, seasonXp: 1000000, seasonLevel: 500, bookXp: 1000000, bookLevel: 500, purchasedVIP: true });
  }
  return { attributes: { level: level, xp: 0, season_num: seasonNum, past_seasons: pastSeasons } };
}

function buildAthenaItemsMap(athenaItems, commonCoreItems, seasonNum) {
  const level = getSetting("custom_level");
  const triumphCount = getSetting("custom_triumph_count");
  const items = {};

  // All cosmetics
  for (const k in (athenaItems || {})) items[k] = athenaItems[k];
  for (const k in (commonCoreItems || {})) items[k] = commonCoreItems[k];

  // Season item
  if (seasonNum > 0) {
    const sid = "AthenaSeason:athenaseason" + seasonNum;
    items[sid] = {
      templateId: sid,
      attributes: { level: level, currency_season_total: level, purchase_date: "min", purchase_context: "None" },
      quantity: 1
    };
  }

  // Victory Crown
  items["VictoryCrown_defaultvictorycrown"] = {
    templateId: "VictoryCrown:defaultvictorycrown",
    attributes: {
      victory_crown_account_data: { has_victory_crown: true, data_is_valid_for_mcp: true, total_victory_crowns_bestowed_count: 500, total_royal_royales_achieved_count: 69420 },
      max_level_bonus: 0, archived: false, level: 1, item_seen: true, xp: 0, favorite: false
    },
    quantity: 1
  };

  // Infinite Triumph
  if (getSetting("infinite_triumph_enabled")) {
    items["AthenaDance_EID_VelvetMoth"] = {
      templateId: "AthenaDance:EID_VelvetMoth",
      attributes: {
        item_seen: true, max_level_bonus: 0, archived: false, level: 1, xp: 0, favorite: false,
        triumph_account_data: { data_is_valid_for_mcp: true, total_triumph_count: triumphCount }
      },
      quantity: 1
    };
  }

  return items;
}

function extractUrlParts(u) {
  const parts = u.split("/");
  try {
    if (parts.length > 8 && parts[7] === "locker") return { accountId: parts[6], deploymentId: parts[8] };
    if (parts.length > 6) return { accountId: parts[6], deploymentId: parts[8] || null };
  } catch (e) {}
  return { accountId: null, deploymentId: null };
}
// ---------- Main ----------
function settingsPage() {
  const level = getSetting("custom_level");
  const vbucks = getSetting("custom_vbucks");
  const triumph = getSetting("custom_triumph_count");
  const triumphOn = getSetting("infinite_triumph_enabled");
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Jammal Hybrid (iPhone)</title>
  <style>body{font-family:-apple-system,system-ui;background:#0b1020;color:#eee;padding:20px;max-width:720px;margin:0 auto}
  h1{color:#7dd3fc} .card{background:#141a2e;padding:16px;border-radius:12px;margin:12px 0}
  label{display:block;margin:10px 0 4px;color:#bcd} input{width:100%;padding:10px;border-radius:8px;border:1px solid #334;background:#0f1528;color:#fff;box-sizing:border-box}
  button{margin-top:14px;padding:12px 16px;border:0;border-radius:10px;background:#22c55e;color:#06210f;font-weight:700;width:100%;font-size:16px}
  .muted{color:#9ab;font-size:14px} a{color:#7dd3fc}</style></head>
  <body><h1>Jammal Hybrid</h1><p class="muted">iPhone / Shadowrocket version. Change settings here, then restart Fortnite.</p>
  <div class="card">
    <label>Level</label><input id="level" type="number" value="${level}">
    <label>V-Bucks</label><input id="vbucks" type="number" value="${vbucks}">
    <label>Triumph Emote Count</label><input id="triumph" type="number" value="${triumph}">
    <label>Infinite Triumph Enabled (true/false)</label><input id="triumphOn" type="text" value="${triumphOn}">
    <button onclick="save()">Save Settings</button>
    <p id="msg" class="muted"></p>
  </div>
  <div class="card muted">Proxy is active when this page loads through Shadowrocket. If cosmetics don't refresh, reopen your locker in-game.</div>
  <script>
    function save(){
      const l=document.getElementById('level').value;
      const v=document.getElementById('vbucks').value;
      const t=document.getElementById('triumph').value;
      const o=document.getElementById('triumphOn').value;
      location.href='/__jammal_save?custom_level='+encodeURIComponent(l)+'&custom_vbucks='+encodeURIComponent(v)+'&custom_triumph_count='+encodeURIComponent(t)+'&infinite_triumph_enabled='+encodeURIComponent(o);
    }
  </script></body></html>`;
  const resp = { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" }, body: html };
  // Works in both http-request and http-response contexts
  if (typeof $response === "undefined") {
    $done({ response: resp });
  } else {
    $done(resp);
  }
}

async function main() {
  const u = url();
  const m = method();

  // Settings UI (open http://jammal.panel/ in Safari while Shadowrocket is active)
  if (u.indexOf("jammal.panel/__jammal_save") !== -1) {
    const q = u.split("?")[1] || "";
    for (const part of q.split("&")) {
      if (!part) continue;
      const kv = part.split("=");
      const k = decodeURIComponent(kv[0] || "");
      const val = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
      if (["custom_level","custom_vbucks","custom_triumph_count","infinite_triumph_enabled"].indexOf(k) !== -1) {
        $persistentStore.write(String(val), "jh_" + k);
      }
    }
    return settingsPage();
  }
  if (u.indexOf("jammal.panel") !== -1) {
    return settingsPage();
  }

  // Content pages
  if (u.indexOf("/content/api/pages/fortnite-game/") !== -1 && m === "GET") {
    let data = {};
    try { data = JSON.parse($response.body); } catch (e) { return $done({}); }
    data["emergencynoticev2"] = {
      "_title": "emergencynoticev2",
      "_noIndex": false,
      "emergencynotices": {
        "_type": "Emergency Notices",
        "emergencynotices": [
          { "gamemodes": [], "hidden": true, "_type": "CommonUI Emergency Notice Base", "title": "Jammal", "body": "Made by @Jammal.py\nhttps://github.com/Just-Jammal" }
        ]
      },
      "_activeDate": "2023-09-26T03:00:00.000Z",
      "lastModified": nowISO(),
      "_locale": "en",
      "_templateName": "FortniteGameMOTD"
    };
    return jsonDone(data);
  }

  // MOTD
  if (u.indexOf("/api/v1/fortnite-br/channel/motd/target") !== -1 && m === "POST") {
    let requestData = {};
    try { requestData = JSON.parse($request.body || "{}"); } catch (e) {}
    const tags = requestData.tags || [];
    const placements = tags.map(tag => ({ trackingId: "Jammal", tag: tag, locations: [], position: 0 }));
    return jsonDone({
      contentItems: [
        {
          contentHash: "Jammal",
          contentSchemaName: "DynamicMotd",
          contentFields: {
            fullScreenTitle: "Jammal",
            body: "Made by @Jammal.py\nhttps://github.com/Just-Jammal",
            teaserTitle: "Jammal",
            fullScreenBackground: { image: [{ width: 1920, height: 1080 }, { width: 960, height: 540 }], type: "FullScreenBackground" },
            teaserBackground: { image: [{ width: 720, height: 400 }], type: "TeaserBackground" },
            verticalTextLayout: false
          },
          placements: placements
        }
      ],
      tcId: "Jammal"
    });
  }

  // Cloudstorage config
  if (u.indexOf("/fortnite/api/cloudstorage/system/config") !== -1 && m === "GET") {
    return jsonDone({
      lastUpdated: nowISO(),
      disableV2: false,
      isAuthenticated: false,
      enumerateFilesPath: "/fortnite/api/cloudstorage/system",
      enableMigration: false,
      enableWrites: false,
      epicAppName: "Live",
      transports: {
        mcpProxyTransport: { name: "McpProxyTransport", type: "ProxyStreamingFile", appName: "fortnite", isEnabled: true, isRequired: true, isPrimary: true, timeoutSeconds: 30, priority: 10 },
        mcpSignatoryTransport: { name: "McpSignatoryTransport", type: "ProxySignatory", appName: "fortnite", isEnabled: false, isRequired: false, isPrimary: false, timeoutSeconds: 30, priority: 20 },
        dssDirectTransport: { name: "DssDirectTransport", type: "DirectDss", appName: "fortnite", isEnabled: true, isRequired: false, isPrimary: false, timeoutSeconds: 30, priority: 30 }
      }
    });
  }

  // Cloudstorage system list (no local hotfix files on iPhone; return empty list)
  if (u.match(/\/fortnite\/api\/cloudstorage\/system\/?(\?.*)?$/) && m === "GET") {
    return jsonDone([]);
  }

  // Locker: PUT active-loadout-group
  if (u.indexOf("/api/locker/v4/") !== -1 && u.indexOf("/active-loadout-group") !== -1 && m === "PUT") {
    const parts = extractUrlParts(u);
    const accountId = parts.accountId;
    const deploymentId = parts.deploymentId;
    let data = {};
    try { data = JSON.parse($request.body || "{}"); } catch (e) {}
    let loadouts = cleanLoadoutItems(data.loadouts || {});
    loadouts = injectTriumphIntoLoadouts(loadouts);

    const existing = loadLoadout(accountId);
    const currentTime = nowISO();
    const newConfig = {
      deploymentId: deploymentId,
      accountId: accountId,
      athenaItemId: "Jammal",
      creationTime: existing.creationTime || currentTime,
      updatedTime: currentTime,
      loadouts: loadouts,
      shuffleType: data.shuffleType || "DISABLED"
    };
    saveLoadout(accountId, newConfig);
    return jsonDone(newConfig);
  }

  // Locker: GET items
  if (u.indexOf("/api/locker/v4/") !== -1 && u.indexOf("/items") !== -1 && m === "GET") {
    const parts = extractUrlParts(u);
    const accountId = parts.accountId;
    const cfg = loadLoadout(accountId);
    const loadouts = injectTriumphIntoLoadouts(cfg.loadouts || {});
    const responseData = {
      activeLoadoutGroup: {
        deploymentId: parts.deploymentId,
        accountId: accountId,
        athenaItemId: "Jammal",
        creationTime: cfg.creationTime || nowISO(),
        updatedTime: nowISO(),
        loadouts: loadouts,
        shuffleType: cfg.shuffleType || "DISABLED"
      },
      loadoutGroupPresets: []
    };
    return jsonDone(responseData);
  }

  // Locker: GET cosmetic-data (modify response)
  if (u.indexOf("/api/locker/v4/") !== -1 && u.indexOf("/cosmetic-data") !== -1 && m === "GET") {
    let data = {};
    try { data = JSON.parse($response.body || "{}"); } catch (e) { return $done({}); }
    if (getSetting("infinite_triumph_enabled")) {
      const triumph_template = "AthenaDance:EID_VelvetMoth";
      const cosmetic_items = data.cosmeticItems || [];
      const has = cosmetic_items.some(it => it.templateId === triumph_template);
      if (!has) {
        cosmetic_items.push({
          templateId: triumph_template,
          cosmeticItemId: triumph_template,
          athenaItemId: "11111111-1111-1111-1111-111111111111",
          updatedTime: nowISO(),
          activeVariants: {},
          ownedVariants: {},
          lockedIn: false
        });
      }
      data.cosmeticItems = cosmetic_items;
    }
    return jsonDone(data);
  }

  // MCP / Profile endpoints
  const isAthenaQueryProfile = (u.indexOf("/QueryProfile") !== -1 && m === "POST" && (u.indexOf("profileId=athena") !== -1 || u.indexOf("profileId%3Dathena") !== -1));
  const isClientQuestLogin = (u.indexOf("/ClientQuestLogin") !== -1 && m === "POST" && u.indexOf("profileId=athena") !== -1);
  const isCommonCore = (u.indexOf("/QueryProfile") !== -1 && m === "POST" && u.indexOf("profileId=common_core") !== -1);
  const isLockerCommand = (u.indexOf("/SetCosmeticLockerSlot") !== -1 || u.indexOf("/SetCosmeticLockerSlots") !== -1 || u.indexOf("/CopyCosmeticLoadout") !== -1) && m === "POST";

  if (isLockerCommand) {
    const rvn = (parseInt($persistentStore.read("jh_rvn") || "1", 10) || 1) + 1;
    $persistentStore.write(String(rvn), "jh_rvn");
    let reqBody = {};
    try { reqBody = JSON.parse($request.body || "{}"); } catch (e) { reqBody = {}; }

    // Save selected slot/variants locally (for lobby persistence)
    try {
      const saved = getStoreJSON("locker_slots", {});
      const savedVariants = getStoreJSON("item_variants", {});
      if (u.indexOf("/SetCosmeticLockerSlot") !== -1) {
        const cat = String(reqBody.category || "").toLowerCase();
        const item = reqBody.itemToSlot || reqBody.item || "";
        const slotIndex = (reqBody.slotIndex === undefined || reqBody.slotIndex === null) ? 0 : reqBody.slotIndex;
        const variants = Array.isArray(reqBody.variantUpdates) ? reqBody.variantUpdates : [];
        if (cat) saved[cat] = { itemToSlot: item, slotIndex: slotIndex, variantUpdates: variants };
        if (item && variants.length) {
          const key = String(item).toLowerCase();
          savedVariants[key] = variants;
        }
      } else if (u.indexOf("/SetCosmeticLockerSlots") !== -1) {
        const slots = reqBody.loadoutData?.slots || reqBody.slots || [];
        if (Array.isArray(slots)) {
          for (const s of slots) {
            const cat = String(s.category || "").toLowerCase();
            const item = s.itemToSlot || "";
            const slotIndex = (s.slotIndex === undefined || s.slotIndex === null) ? 0 : s.slotIndex;
            const variants = Array.isArray(s.variantUpdates) ? s.variantUpdates : [];
            if (cat) saved[cat] = { itemToSlot: item, slotIndex: slotIndex, variantUpdates: variants };
            if (item && variants.length) savedVariants[String(item).toLowerCase()] = variants;
          }
        }
      } else if (u.indexOf("/CopyCosmeticLoadout") !== -1) {
        // keep simple: accept
      }
      setStore("locker_slots", saved);
      setStore("item_variants", savedVariants);
    } catch (e) {}

    // Build a basic statModified response so client applies the change immediately
    const profileChanges = [];
    try {
      const favMap = {
        "character":"favorite_character","backpack":"favorite_backpack","pickaxe":"favorite_pickaxe","glider":"favorite_glider",
        "skydivecontrail":"favorite_skydivecontrail","musicpack":"favorite_musicpack","loadingscreen":"favorite_loadingscreen",
        "dance":"favorite_dance","itemwrap":"favorite_itemwraps"
      };
      if (u.indexOf("/SetCosmeticLockerSlot") !== -1) {
        const cat = String(reqBody.category || "").toLowerCase();
        const item = reqBody.itemToSlot || "";
        const slotIndex = (reqBody.slotIndex === undefined || reqBody.slotIndex === null) ? -1 : reqBody.slotIndex;
        if (cat === "dance" || cat === "itemwrap") {
          const attrName = favMap[cat] || ("favorite_" + cat);
          // keep as array placeholder; QueryProfile reapply will enforce
          profileChanges.push({ changeType: "statModified", name: attrName, value: [item] });
        } else {
          const attrName = favMap[cat];
          if (attrName) profileChanges.push({ changeType: "statModified", name: attrName, value: item });
        }
      }
    } catch (e) {}

    const bodyObj = {
      profileRevision: rvn,
      profileId: "athena",
      profileChangesBaseRevision: Math.max(0, rvn - 1),
      profileChanges: profileChanges,
      profileCommandRevision: rvn,
      serverTime: nowISO(),
      multiUpdate: [],
      responseVersion: 1
    };
    const body = JSON.stringify(bodyObj);
    return $done({ response: { status: 200, headers: { "Content-Type": "application/json" }, body: body } });
  }

  if (isAthenaQueryProfile || isClientQuestLogin || isCommonCore) {
    const parts = extractUrlParts(u);
    const accountId = parts.accountId || "unknown";
    const deploymentId = parts.deploymentId;
    const seasonNum = getSeasonNum();
    const currentTime = nowISO();

    if (isCommonCore) {
      // Common core: vbucks + common_core cosmetics only (keep response small/fast)
      let commonCoreItems = {};
      try {
        const compactCore = await httpGetJSON(COSMETICS_BASE + "/cosmetics_common_core_compact.json?v=25");
        if (compactCore && typeof compactCore === "object") {
          for (const id in compactCore) commonCoreItems[id] = makeItem(id, compactCore[id] || [], true);
        }
      } catch (e) {}
      let data = {};
      try { data = JSON.parse($response.body || "{}"); } catch (e) { return $done({}); }
      if (!data.profileChanges || !data.profileChanges[0]) return $done({});
      const profile = data.profileChanges[0].profile;
      const vbucks = getSetting("custom_vbucks");
      if (!profile.items) profile.items = {};
      if (profile.items["Currency:MtxPurchased"]) {
        profile.items["Currency:MtxPurchased"].quantity = vbucks;
      } else {
        profile.items["Currency:MtxPurchased"] = { templateId: "Currency:MtxPurchased", attributes: { platform: "EpicPC" }, quantity: vbucks };
      }
      for (const k in commonCoreItems) profile.items[k] = commonCoreItems[k];
      return jsonDone(data);
    }

    // Athena: full cosmetics mode
    const cos = await fetchAthenaCosmetics();
    const athenaItems = cos.athena || {};
    const commonCoreItems = cos.commonCore || {};

    // Full cosmetics mode: add cosmetics + essentials
    const items = {};
    for (const k in athenaItems) items[k] = athenaItems[k];

    const level = getSetting("custom_level");
    const triumphCount = getSetting("custom_triumph_count");
    if (seasonNum > 0) {
      const sid = "AthenaSeason:athenaseason" + seasonNum;
      items[sid] = { templateId: sid, attributes: { level: level, currency_season_total: level, purchase_date: "min", purchase_context: "None" }, quantity: 1 };
    }
    items["VictoryCrown_defaultvictorycrown"] = {
      templateId: "VictoryCrown:defaultvictorycrown",
      attributes: { victory_crown_account_data: { has_victory_crown: true, data_is_valid_for_mcp: true, total_victory_crowns_bestowed_count: 500, total_royal_royales_achieved_count: 69420 }, max_level_bonus: 0, archived: false, level: 1, item_seen: true, xp: 0, favorite: false },
      quantity: 1
    };
    if (getSetting("infinite_triumph_enabled")) {
      items["AthenaDance_EID_VelvetMoth"] = { templateId: "AthenaDance:EID_VelvetMoth", attributes: { item_seen: true, max_level_bonus: 0, archived: false, level: 1, xp: 0, favorite: false, triumph_account_data: { data_is_valid_for_mcp: true, total_triumph_count: triumphCount } }, quantity: 1 };
    }

    if (isClientQuestLogin) {
      return $done({});
    }

    // Athena QueryProfile: merge cosmetics + essentials
    let data = {};
    try { data = JSON.parse($response.body || "{}"); } catch (e) { return $done({}); }
    if (!data.profileChanges || !data.profileChanges[0]) return $done({});
    const profile = data.profileChanges[0].profile;
    if ((profile.profileId || "") !== "athena") return $done({});
    if (!profile.items) profile.items = {};

    // Apply level/stats (full mode) but preserve existing loadout attributes
    try {
      const modStats = buildAthenaStats(seasonNum);
      if (!profile.stats) profile.stats = { attributes: {} };
      if (!profile.stats.attributes) profile.stats.attributes = {};
      for (const k in (modStats.attributes || {})) profile.stats.attributes[k] = modStats.attributes[k];
      profile.stats.attributes.season_num = seasonNum;
    } catch (e) {}

    for (const k in items) {
      if (profile.items[k]) {
        const existing = profile.items[k];
        if (!existing.attributes) existing.attributes = {};
        if (!Array.isArray(existing.attributes.variants)) existing.attributes.variants = [];
        const want = (items[k].attributes && items[k].attributes.variants) || [];
        for (const w of want) {
          const idx = existing.attributes.variants.findIndex(v => v && v.channel === w.channel);
          if (idx === -1) {
            existing.attributes.variants.push({ channel: w.channel, active: w.active || (w.owned && w.owned[0]) || "", owned: (w.owned || []).slice() });
          } else {
            const ex = existing.attributes.variants[idx] || {};
            const owned = Array.isArray(ex.owned) ? ex.owned.slice() : [];
            for (const o of (w.owned || [])) { if (owned.indexOf(o) === -1) owned.push(o); }
            ex.owned = owned;
            if (!ex.active) ex.active = w.active || owned[0] || "";
            ex.channel = w.channel;
            existing.attributes.variants[idx] = ex;
          }
        }
        profile.items[k] = existing;
      } else {
        profile.items[k] = items[k];
      }
    }

    // Re-apply saved locker selections locally (helps lobby persistence for injected items)
    try {
      const saved = getStoreJSON("locker_slots", {});
      const savedVariants = getStoreJSON("item_variants", {});
      const attrs = (((profile.stats || {}).attributes) || {});

      // apply saved variants to items
      for (const itemKeyLower in savedVariants) {
        const updates = savedVariants[itemKeyLower];
        if (!Array.isArray(updates) || !updates.length) continue;
        for (const k in (profile.items || {})) {
          const it = profile.items[k];
          const tpl = String((it && it.templateId) || k || "").toLowerCase();
          if (tpl === itemKeyLower || String(k).toLowerCase() === itemKeyLower) {
            if (!it.attributes) it.attributes = {};
            if (!Array.isArray(it.attributes.variants)) it.attributes.variants = [];
            for (const u of updates) {
              const channel = u.channel || u.variantChannel;
              const active = u.active || u.variant;
              if (!channel) continue;
              const idx = it.attributes.variants.findIndex(v => v && String(v.channel).toLowerCase() === String(channel).toLowerCase());
              if (idx === -1) {
                it.attributes.variants.push({ channel: channel, active: active, owned: active ? [active] : [] });
              } else {
                it.attributes.variants[idx].channel = channel;
                if (active) {
                  it.attributes.variants[idx].active = active;
                  const owned = Array.isArray(it.attributes.variants[idx].owned) ? it.attributes.variants[idx].owned : [];
                  if (owned.indexOf(active) === -1) owned.push(active);
                  it.attributes.variants[idx].owned = owned;
                }
              }
            }
            profile.items[k] = it;
          }
        }
      }

      const loadout = attrs.loadouts && attrs.active_loadout_index != null ? attrs.loadouts[attrs.active_loadout_index] : null;
      const slotsObj = loadout && loadout.slots ? loadout.slots : null;
      const apply = (cat, favoriteName) => {
        const s = saved[cat];
        if (!s || !s.itemToSlot) return;
        if (favoriteName) attrs[favoriteName] = s.itemToSlot;
        if (slotsObj) {
          const slot = slotsObj[cat] || slotsObj[cat.toLowerCase()] || slotsObj[cat.toUpperCase()];
          if (slot) {
            slot.items = [s.itemToSlot];
            if (Array.isArray(s.variantUpdates) && s.variantUpdates.length) {
              slot.activeVariants = s.variantUpdates;
            }
          }
        }
      };
      apply("character", "favorite_character");
      apply("pickaxe", "favorite_pickaxe");
      apply("backpack", "favorite_backpack");
      apply("glider", "favorite_glider");
      apply("skydivecontrail", "favorite_skydivecontrail");
      apply("dance", "favorite_dance");
      apply("itemwrap", "favorite_itemwraps");
      apply("musicpack", "favorite_musicpack");
      apply("loadingscreen", "favorite_loadingscreen");

      // also apply to sandbox_loadout / loadout_data shapes
      if (attrs.loadout && typeof attrs.loadout === "object") {
        const l = attrs.loadout;
        if (saved.character?.itemToSlot) l.characterId = saved.character.itemToSlot;
        if (saved.pickaxe?.itemToSlot) l.pickaxeId = saved.pickaxe.itemToSlot;
      }
      if (profile.stats && profile.stats.attributes) profile.stats.attributes = attrs;
    } catch (e) {}

    return jsonDone(data);
  }

  // Default: pass through
  $done({});
}

main().catch((e) => {
  // On error, do not break the game response
  $done({});
});


























































