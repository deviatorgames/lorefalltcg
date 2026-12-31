/* =========================================================================
   UI RENDER & MODALS (MTG ARENA CARD ART + CLASSIC FALLBACK + SIDE PREVIEW)
   ========================================================================= */

const GITHUB_CARD_ART_BASE = "https://raw.githubusercontent.com/deviatorgames/Lorefall-Card-Art/main/";

// Map of known card names -> filename in deviatorgames/Lorefall-Card-Art
const KNOWN_GITHUB_ART_MAP = {
  "Apprentice's Linen Robe": "Apprentice's Linen Robe.png",
  "Astute Cleric": "Astute Cleric.png",
  "Athran, Prince of Korvas": "Athran, Prince of Korvas.png",
  "Bash": "Bash.png",
  "Bastion Defender": "Bastion Defender.png",
  "Behemoth Leviathan": "Behemoth Leviathan.png",
  "Brother-In-Arms": "Brother-In-Arms.png",
  "Korvas Soldier": "Brother-In-Arms.png",
  "Buried in Flame": "Buried in Flame.png",
  "Comrade's Call": "Comrade's Call.png",
  "Dantalion's Might": "Dantalion's Might.png",
  "Elf Companion": "Gladeweaver.png",
  "Essence Wellspring": "Essence Wellspring.png",
  "Favar Dahv, Scholar": "Favar Dahv, Scholar.png",
  "Favar's Elixir": "Favar's Elixir.png",
  "Favar's Scepter": "Favar's Scepter.png",
  "Fleetfoot Skirmisher": "Fleetfoot Skirmisher.png",
  "Frost": "Frost.png",
  "Gladeweaver": "Gladeweaver.png",
  "Gotterdammerung Serpent": "Gotterdammerung Serpent.png",
  "Greater Intelligence Potion": "Greater Intelligence Potion.png",
  "Greater Potion of Intelligence": "Greater Intelligence Potion.png",
  "Healing Potion": "Healing Potion.png",
  "Iceshard Barrage": "Iceshard Barrage.png",
  "Indignant Water Sprite": "Indignant Water Sprite.png",
  "Inspiring Commander": "Inspiring Commander.png",
  "Keen Visionary": "Keen Visionary.png",
  "Leather Tunic": "Leather Tunic.png",
  "Leaping Strike": "Leaping Strike.png",
  "Legion Captain": "Legion Captain.png",
  "Mana Potion": "Mana Potion.png",
  "Neophyte Seeress": "Neophyte Seeress.png",
  "Piercing Shot": "Piercing Shot.png",
  "Pious": "Pious.png",
  "Pious' Armor": "Pious' Armor.png",
  "Pious' Chestplate": "Pious' Chestplate.png",
  "Pivot Swing": "Pivot Swing.png",
  "Potion of Forsight": "Potion of Forsight.png",
  "Potion of Intelligence": "Potion of Intelligence.png",
  "Potion of Vigor": "Potion of Vigor.png",
  "Pummel": "Pummel.png",
  "Rune-Fortified Vest": "Rune-Fortified Vest.png",
  "Scroll-Bound Peddler": "Scroll-Bound Peddler.png",
  "Sharpened Broadsword": "Sharpened Broadsword.png",
  "Shimmerweave": "Shimmerweave.png",
  "Slash": "Slash.png",
  "Small Healing Potion": "Small Healing Potion.png",
  "Small Mana Potion": "Small Mana Potion.png",
  "Splashing Imp": "Splashing Imp.png",
  "Stonekeep Sentry": "Stonekeep Sentry.png",
  "Sylvan Longbow": "Sylvan Longbow copy.png",
  "Sylvan Longbow copy": "Sylvan Longbow copy.png",
  "Tavern Draught": "Tavern Draught.png",
  "Torrential Surge": "Torrential Surge.png",
  "Tsunami": "Tsunami.png",
  "Tungsten-Forged Dagger": "Tungsten-Forged Dagger.png",
  "Assailing Ghoul": "Assailing Ghoul.png",
  "Blood-Pact Hexer": "Blood-Pact Hexer.png",
  "Deadly Diversion": "Deadly Diversion.png",
  "Deathmark Arrow": "Deathmark Arrow.png",
  "Elf Companion": "Elf Companion.png",
  "Elven Sharpshooter": "Elven Sharpshooter.png",
  "Enshrouded Nuisance": "Enshrouded Nuisance.png",
  "Fester-Spit Ghoul": "Fester-Spit Ghoul.png",
  "Fortuitous Surge": "Fortuitous Surge.png",
  "Hemophage Reaver": "Hemophage Reaver.png",
  "Hollowed Assassin": "Hollowed Assassin.png",
  "Irith Goldenthorn": "Irith Goldenthorn.png",
  "Irith's Harbinger": "Irith's Harbinger.png",
  "Lone Wolf's Shot": "Lone Wolf's Shot.png",
  "Lucky Strike": "Lucky Strike.png",
  "Nimble Retreat": "Nimble Retreat.png",
  "Pox Drudge": "Pox Drudge.png",
  "Sentinel's Focus": "Sentinel's Focus.png",
  "Stone Pulse Meditation": "Stone-Pulse Meditation.png",
  "Stonepulse Meditation": "Stone-Pulse Meditation.png",
  "Stone-Pulse Meditation": "Stone-Pulse Meditation.png",
  "Swift-Footed Sentinel": "Swift-Footed Sentinel.png",
  "Sylvanglade Bowmaster": "Sylvanglade Bowmaster.png",
  "Tithewarden": "Tithewarden.png",
  "True-Strike Kin": "True-Strike Kin.png",
  "Vanguard Momentum": "Vanguard Momentum.png",
  "Volley of Arrows": "Volley of Arrows.png",
  "Water Whip": "Water Whip.png",
  "Windrider Sniper": "Windrider Sniper.png"
};

const missingCardArtSet = new Set();

window.__discoveredBgmUrls = window.__discoveredBgmUrls || [];

// Dynamically discover any newly added or replaced PNGs and Audio tracks in the GitHub repositories
async function refreshGitHubArtList() {
  let anyShaChanged = false;
  const changedFileNames = new Set();

  const scanRepoForAssets = async (url) => {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return;
      const files = await res.json();
      if (Array.isArray(files)) {
        files.forEach(f => {
          if (!f || !f.name) return;
          // Track per-file Git blob SHA so replacing a PNG with the same filename auto-busts wsrv.nl & browser cache
          if (f.sha && /\.(png|jpg|jpeg|webp|gif)$/i.test(f.name)) {
            const shortSha = String(f.sha).slice(0, 10);
            const lowerName = f.name.toLowerCase();
            if (githubArtShaMap[f.name] !== shortSha || githubArtShaMap[lowerName] !== shortSha) {
              githubArtShaMap[f.name] = shortSha;
              githubArtShaMap[lowerName] = shortSha;
              anyShaChanged = true;
              changedFileNames.add(lowerName);
            }
          }
          // Card Art discovery
          if (f.name.toLowerCase().endsWith('.png') && f.name !== 'Lorefall Cardback.png') {
            if (/\s-\sboard\.png$/i.test(f.name)) {
              const cardName = f.name.replace(/\s-\sboard\.png$/i, '');
              KNOWN_BOARD_ART_MAP[cardName] = { file: f.name, isFullCard: true };
            } else {
              const baseName = f.name.replace(/\.png$/i, '');
              KNOWN_GITHUB_ART_MAP[baseName] = f.name;
              if (baseName.endsWith(' copy')) {
                const trimmed = baseName.replace(/\s+copy$/i, '');
                if (!KNOWN_GITHUB_ART_MAP[trimmed]) KNOWN_GITHUB_ART_MAP[trimmed] = f.name;
              }
            }
          }
          // BGM discovery: The Weight of the Draw
          if ((f.name.toLowerCase().includes('weight') || f.name.toLowerCase().includes('draw')) && /\.(mp3|wav|ogg|m4a)$/i.test(f.name)) {
            const rawUrl = f.download_url || `https://raw.githubusercontent.com/${f.path}`;
            if (rawUrl && !window.__discoveredBgmUrls.includes(rawUrl)) {
              console.log('Dynamically discovered BGM track from GitHub:', rawUrl);
              window.__discoveredBgmUrls.unshift(rawUrl);
              if (typeof AUDIO_DATA !== 'undefined' && AUDIO_DATA.bgmFallbacks && !AUDIO_DATA.bgmFallbacks.includes(rawUrl)) {
                AUDIO_DATA.bgmFallbacks.unshift(rawUrl);
              }
              if (typeof AudioManager !== 'undefined' && AudioManager.bgmAudio) {
                AudioManager.bgmAudio.src = rawUrl;
                AudioManager.bgmAudio.load();
                if (AudioManager.bgmWanted && !AudioManager.bgmMuted && AudioManager.bgmVolume > 0) {
                  AudioManager.bgmAudio.play().catch(() => {});
                }
              }
            }
          }
        });
      }
    } catch (e) {}
  };

  await Promise.allSettled([
    scanRepoForAssets("https://api.github.com/repos/deviatorgames/Lorefall-Card-Art/contents"),
    scanRepoForAssets("https://api.github.com/repos/deviatorgames/lorefalltcg/contents"),
    scanRepoForAssets("https://api.github.com/repos/deviatorgames/lorefalltcg/contents/Board%20Cards")
  ]);

  if (anyShaChanged) {
    try {
      localStorage.setItem(GITHUB_ART_SHA_STORAGE_KEY, JSON.stringify(githubArtShaMap));
    } catch (e) {}
    if (typeof resolvedBoardArtUrlCache !== 'undefined' && resolvedBoardArtUrlCache && typeof resolvedBoardArtUrlCache.clear === 'function') {
      resolvedBoardArtUrlCache.clear();
    }
    if (changedFileNames.size > 0) {
      const urlMatchesChanged = (u) => {
        if (!u || typeof u !== 'string') return false;
        const inner = extractRawUrlFromProxy(u) || u;
        const clean = inner.split('#')[0].split('?')[0];
        const seg = clean.slice(clean.lastIndexOf('/') + 1);
        let dec = seg;
        try { dec = decodeURIComponent(seg); } catch (e) {}
        return changedFileNames.has(dec.toLowerCase());
      };
      if (typeof preloadedImageCache !== 'undefined' && preloadedImageCache) {
        for (const k of Array.from(preloadedImageCache.keys())) {
          if (urlMatchesChanged(k)) preloadedImageCache.delete(k);
        }
      }
      if (typeof preloadQueuedUrls !== 'undefined' && preloadQueuedUrls) {
        for (const k of Array.from(preloadQueuedUrls)) {
          if (urlMatchesChanged(k)) preloadQueuedUrls.delete(k);
        }
      }
    }
  }

  if (typeof gameState !== 'undefined' && gameState.players && gameState.players.length > 0 && typeof renderAll === 'function') {
    renderAll();
  } else if (anyShaChanged && typeof renderDeckSelectionUI === 'function') {
    renderDeckSelectionUI();
  }
}

function hasCardArt(card) {
  if (!card || !card.name) return false;
  if (missingCardArtSet.has(card.name)) return false;
  if (formatArenaImageUrl(card.image_url)) return true;
  if (KNOWN_GITHUB_ART_MAP[card.name]) return true;
  return card.type !== "Token";
}

// 10:7 Aspect Ratio Board Card Art System (pixels 60 to 760 crop from 1000x1400 cards)
const KNOWN_BOARD_ART_MAP = {
  "Apprentice's Linen Robe": { file: "Apprentice's Linen Robe - Board.png", isFullCard: true },
  "Assailing Ghoul": { file: "Assailing Ghoul - Board.png", isFullCard: true },
  "Astute Cleric": { file: "Astute Cleric - Board.png", isFullCard: true },
  "Athran, Prince of Korvas": { file: "Athran, Prince of Korvas - Board.png", isFullCard: true },
  "Bash": { file: "Bash - Board.png", isFullCard: true },
  "Bastion Defender": { file: "Bastion Defender - Board.png", isFullCard: true },
  "Behemoth Leviathan": { file: "Behemoth Leviathan - Board.png", isFullCard: true },
  "Blood-Pact Hexer": { file: "Blood-Pact Hexer - Board.png", isFullCard: true },
  "Brother-In-Arms": { file: "Brother-In-Arms - Board.png", isFullCard: true },
  "Comrade's Call": { file: "Comrade's Call - Board.png", isFullCard: true },
  "Korvas Soldier": { file: "Korvas Soldier - Board.png", isFullCard: true },
  "Dantalion's Might": { file: "Dantalion's Might - Board.png", isFullCard: true },
  "Deadly Diversion": { file: "Deadly Diversion - Board.png", isFullCard: true },
  "Deathmark Arrow": { file: "Deathmark Arrow - Board.png", isFullCard: true },
  "Elf Companion": { file: "Elf Companion - Board.png", isFullCard: true },
  "Elven Sharpshooter": { file: "Elven Sharpshooter - Board.png", isFullCard: true },
  "Enshrouded Nuisance": { file: "Enshrouded Nuisance - Board.png", isFullCard: true },
  "Essence Wellspring": { file: "Essence Wellspring - Board.png", isFullCard: true },
  "Favar Dahv, Scholar": { file: "Favar Dahv, Scholar - Board.png", isFullCard: true },
  "Favar's Scepter": { file: "Favar's Scepter - Board.png", isFullCard: true },
  "Fester-Spit Ghoul": { file: "Fester-Spit Ghoul - Board.png", isFullCard: true },
  "Fleetfoot Skirmisher": { file: "Fleetfoot Skirmisher - Board.png", isFullCard: true },
  "Fortuitous Surge": { file: "Fortuitous Surge - Board.png", isFullCard: true },
  "Frost": { file: "Frost - Board.png", isFullCard: true },
  "Gladeweaver": { file: "Gladeweaver - Board.png", isFullCard: true },
  "Gotterdammerung Serpent": { file: "Gotterdammerung Serpent - Board.png", isFullCard: true },
  "Hemophage Reaver": { file: "Hemophage Reaver - Board.png", isFullCard: true },
  "Hollowed Assassin": { file: "Hollowed Assassin - Board.png", isFullCard: true },
  "Iceshard Barrage": { file: "Iceshard Barrage - Board.png", isFullCard: true },
  "Indignant Water Sprite": { file: "Indignant Water Sprite - Board.png", isFullCard: true },
  "Inspiring Commander": { file: "Inspiring Commander - Board.png", isFullCard: true },
  "Irith Goldenthorn": { file: "Irith Goldenthorn - Board.png", isFullCard: true },
  "Irith's Harbinger": { file: "Irith's Harbinger - Board.png", isFullCard: true },
  "Keen Visionary": { file: "Keen Visionary - Board.png", isFullCard: true },
  "Leaping Strike": { file: "Leaping Strike - Board.png", isFullCard: true },
  "Leather Tunic": { file: "Leather Tunic - Board.png", isFullCard: true },
  "Legion Captain": { file: "Legion Captain - Board.png", isFullCard: true },
  "Lone Wolf's Shot": { file: "Lone Wolf's Shot - Board.png", isFullCard: true },
  "Lucky Strike": { file: "Lucky Strike - Board.png", isFullCard: true },
  "Neophyte Seeress": { file: "Neophyte Seeress - Board.png", isFullCard: true },
  "Nimble Retreat": { file: "Nimble Retreat - Board.png", isFullCard: true },
  "Piercing Shot": { file: "Piercing Shot - Board.png", isFullCard: true },
  "Pivot Swing": { file: "Pivot Swing - Board.png", isFullCard: true },
  "Pox Drudge": { file: "Pox Drudge - Board.png", isFullCard: true },
  "Pummel": { file: "Pummel - Board.png", isFullCard: true },
  "Rune-Fortified Vest": { file: "Rune-Fortified Vest - Board.png", isFullCard: true },
  "Scroll-Bound Peddler": { file: "Scroll-Bound Peddler - Board.png", isFullCard: true },
  "Sentinel's Focus": { file: "Sentinel's Focus - Board.png", isFullCard: true },
  "Sharpened Broadsword": { file: "Sharpened Broadsword - Board.png", isFullCard: true },
  "Slash": { file: "Slash - Board.png", isFullCard: true },
  "Splashing Imp": { file: "Splashing Imp - Board.png", isFullCard: true },
  "Stonekeep Sentry": { file: "Stonekeep Sentry - Board.png", isFullCard: true },
  "Stone Pulse Meditation": { file: "Stone-Pulse Meditation - Board.png", isFullCard: true },
  "Stonepulse Meditation": { file: "Stone-Pulse Meditation - Board.png", isFullCard: true },
  "Stone-Pulse Meditation": { file: "Stone-Pulse Meditation - Board.png", isFullCard: true },
  "Swift-Footed Sentinel": { file: "Swift-Footed Sentinel - Board.png", isFullCard: true },
  "Sylvan Longbow": { file: "Sylvan Longbow - Board.png", isFullCard: true },
  "Sylvanglade Bowmaster": { file: "Sylvanglade Bowmaster - Board.png", isFullCard: true },
  "Sylvangalde Bowmaster": { file: "Sylvangalde Bowmaster - Board.png", isFullCard: true },
  "Tithewarden": { file: "Tithewarden - Board.png", isFullCard: true },
  "Torrential Surge": { file: "Torrential Surge - Board.png", isFullCard: true },
  "True-Strike Kin": { file: "True-Strike Kin - Board.png", isFullCard: true },
  "Tsunami": { file: "Tsunami - Board.png", isFullCard: true },
  "Vanguard Momentum": { file: "Vanguard Momentum - Board.png", isFullCard: true },
  "Volley of Arrows": { file: "Volley of Arrows - Board.png", isFullCard: true },
  "Water Whip": { file: "Water Whip - Board.png", isFullCard: true },
  "Windrider Sniper": { file: "Windrider Sniper - Board.png", isFullCard: true }
};
const missingBoardArtSet = new Set();

function getBoardCardInfo(card) {
  if (!card || !card.name) return null;
  const info = KNOWN_BOARD_ART_MAP[card.name];
  if (!info) return null;
  if (typeof info === 'string') return { file: info, isFullCard: true };
  return info;
}

function hasBoardCardArt(card) {
  if (!card || !card.name) return false;
  if (missingBoardArtSet.has(card.name)) return false;
  if (card.board_image_url) return true;
  if (KNOWN_BOARD_ART_MAP[card.name]) return true;
  return card.type !== "Token";
}

const resolvedBoardArtUrlCache = new Map();

function getBoardCardFallbackUrl(card, width = CANONICAL_CARD_IMG_WIDTH) {
  if (!card || !card.name) return null;
  const info = getBoardCardInfo(card);
  const fileName = info ? info.file : `${card.name} - Board.png`;
  const encodedName = encodeURIComponent(fileName).replace(/'/g, '%27');
  return getOptimizedArenaImageUrl(`${GITHUB_CARD_ART_BASE}${encodedName}`, width);
}

function getBoardCardArtUrl(card, width = CANONICAL_CARD_IMG_WIDTH) {
  if (!card || !card.name) return null;
  if (width === CANONICAL_CARD_IMG_WIDTH && resolvedBoardArtUrlCache.has(card.name)) {
    return resolvedBoardArtUrlCache.get(card.name);
  }
  if (card.board_image_url) {
    const formatted = formatArenaImageUrl(card.board_image_url);
    if (formatted) return getOptimizedArenaImageUrl(formatted, width);
  }
  const info = getBoardCardInfo(card);
  const fileName = info ? info.file : `${card.name} - Board.png`;
  const encodedName = encodeURIComponent(fileName).replace(/'/g, '%27');
  const localUrl = `Board Cards/${encodedName}`;
  if (IS_LOCAL_ARENA_HOST) return localUrl;
  try {
    const absUrl = new URL(localUrl, window.location.href).href;
    return getOptimizedArenaImageUrl(absUrl, width);
  } catch (e) {
    return localUrl;
  }
}

function handleBoardCardArtError(cardName, imgEl) {
  if (!imgEl) return;
  if (cardName) imgEl.dataset.boardCardName = cardName;
  const info = getBoardCardInfo({ name: cardName });
  const fileName = info ? info.file : `${cardName} - Board.png`;
  const encodedName = encodeURIComponent(fileName).replace(/'/g, '%27');
  const localUrl = `Board Cards/${encodedName}`;
  const rawGithubUrl = `${GITHUB_CARD_ART_BASE}${encodedName}`;
  const curSrc = imgEl.getAttribute('src') || imgEl.src || '';

  // Stage 1: If a custom/proxy URL failed on wsrv.nl, try its raw URL first
  const unwrapped = extractRawUrlFromProxy(curSrc);
  if (unwrapped && !imgEl.dataset.triedProxyUnwrap && curSrc !== rawGithubUrl) {
    imgEl.dataset.triedProxyUnwrap = "1";
    imgEl.src = unwrapped;
    return;
  }
  // Stage 2: Try proxied GitHub repo Board Art
  if (cardName && !imgEl.dataset.triedRepoProxy) {
    imgEl.dataset.triedRepoProxy = "1";
    imgEl.src = getOptimizedArenaImageUrl(rawGithubUrl, CANONICAL_CARD_IMG_WIDTH);
    return;
  }
  // Stage 3: Fallback to raw local file path on hosted origins
  if (!IS_LOCAL_ARENA_HOST && !imgEl.dataset.triedLocalRaw) {
    imgEl.dataset.triedLocalRaw = "1";
    imgEl.src = localUrl;
    return;
  }
  // Stage 4: Fallback to raw unproxied GitHub repo URL
  if (cardName && !imgEl.dataset.triedRepoRaw) {
    imgEl.dataset.triedRepoRaw = "1";
    imgEl.src = rawGithubUrl;
    return;
  }
  if (cardName) missingBoardArtSet.add(cardName);
  if (gameState.players && gameState.players.length > 0) {
    renderAll();
  }
}

const loadedImageUrls = new Set();

function markCardImgLoaded(imgEl) {
  if (!imgEl) return;
  const s = imgEl.getAttribute('src') || imgEl.currentSrc || imgEl.src;
  if (s) {
    loadedImageUrls.add(s);
    if (imgEl.dataset && imgEl.dataset.boardCardName) {
      resolvedBoardArtUrlCache.set(imgEl.dataset.boardCardName, s);
    }
  }
  imgEl.classList.add('img-loaded');
}

function getCardImgFadeClass(url) {
  return (url && loadedImageUrls.has(url)) ? 'img-loaded' : 'card-img-fade';
}

const preloadedImageCache = new Map();
const preloadHighQueue = [];
const preloadLowQueue = [];
const preloadQueuedUrls = new Set();
let preloadActiveCount = 0;
const MAX_CONCURRENT_PRELOADS = 6;

function pumpPreloadQueue() {
  while (preloadActiveCount < MAX_CONCURRENT_PRELOADS && (preloadHighQueue.length > 0 || preloadLowQueue.length > 0)) {
    const job = preloadHighQueue.length > 0 ? preloadHighQueue.shift() : preloadLowQueue.shift();
    if (!job || !job.url || preloadedImageCache.has(job.url)) continue;
    const { url, meta } = job;
    preloadActiveCount++;
    const img = new Image();
    img.decoding = 'async';
    preloadedImageCache.set(url, img);
    const finish = () => {
      preloadActiveCount = Math.max(0, preloadActiveCount - 1);
      pumpPreloadQueue();
    };
    img.onload = () => {
      loadedImageUrls.add(url);
      if (meta && meta.boardCardName) {
        resolvedBoardArtUrlCache.set(meta.boardCardName, url);
      }
      finish();
    };
    img.onerror = () => {
      if (meta && meta.fallbackUrl && meta.fallbackUrl !== url) {
        preloadImageUrl(meta.fallbackUrl, Boolean(meta.highPriority), { boardCardName: meta.boardCardName });
      }
      finish();
    };
    img.src = url;
  }
}

function preloadImageUrl(url, highPriority = false, meta = null) {
  if (!url || preloadedImageCache.has(url) || preloadQueuedUrls.has(url)) return;
  preloadQueuedUrls.add(url);
  const job = { url, meta: meta ? { ...meta, highPriority } : null };
  if (highPriority) preloadHighQueue.push(job);
  else preloadLowQueue.push(job);
  pumpPreloadQueue();
}

function preloadAllDeckImages() {
  try {
    // 1. High priority: small UI icons & Cardback WebP
    [
      'Icon_Charge.png',
      'Icon_Dexterity.png',
      'Icon_Gold.png',
      'Icon_Health.png',
      'Icon_Mana.png',
      'Icon_Melee.png',
      'Icon_Power.png',
      'Icon_Ranged.png',
      getOptimizedArenaImageUrl(GITHUB_CARD_ART_BASE + 'Lorefall%20Cardback.png', 240)
    ].forEach(icon => preloadImageUrl(icon, true));

    if (!gameState.players || gameState.players.length === 0) return;

    const isBoardPlayable = (c) => c && (c.type === "Hero" || c.type === "Ally" || c.type === "Skill" || c.type === "Synergy" || c.type === "Equipment" || c.type === "Token");
    const preloadCardBoard = (c, highPriority) => {
      if (!isBoardPlayable(c) || !hasBoardCardArt(c)) return;
      const bUrl = getBoardCardArtUrl(c);
      const fbUrl = getBoardCardFallbackUrl(c);
      if (bUrl) preloadImageUrl(bUrl, highPriority, { boardCardName: c.name, fallbackUrl: fbUrl !== bUrl ? fbUrl : null });
    };

    // 2. High priority: Visible Heroes, active board cards, AND starting hands (both hand art & board art!)
    const seenDeckCards = new Set();
    const deferredJobs = [];

    gameState.players.forEach(p => {
      if (!p) return;
      if (p.hero) {
        preloadCardBoard(p.hero, true);
        if (hasCardArt(p.hero)) preloadImageUrl(getCardArtUrl(p.hero), true);
      }
      [...(p.battleZone || []), ...(p.bench || []), ...(p.skills || []), ...(p.synergies || [])].forEach(c => {
        if (!c) return;
        preloadCardBoard(c, true);
        if (hasCardArt(c)) preloadImageUrl(getCardArtUrl(c), true);
      });
      (p.hand || []).forEach(c => {
        if (!c) return;
        if (hasCardArt(c)) preloadImageUrl(getCardArtUrl(c), true);
        preloadCardBoard(c, true);
      });
      [...(p.deck || []), ...(p.tokens || [])].forEach(c => {
        if (!c || !c.name || seenDeckCards.has(c.name)) return;
        seenDeckCards.add(c.name);
        if (hasCardArt(c)) deferredJobs.push({ url: getCardArtUrl(c), meta: null });
        if (isBoardPlayable(c) && hasBoardCardArt(c)) {
          const bUrl = getBoardCardArtUrl(c);
          const fbUrl = getBoardCardFallbackUrl(c);
          if (bUrl) deferredJobs.push({ url: bUrl, meta: { boardCardName: c.name, fallbackUrl: fbUrl !== bUrl ? fbUrl : null } });
        }
      });
    });

    // 3. Low priority (short delay & throttled): remaining unique cards in the current match's decks
    if (window.__preloadDeckTimer) clearTimeout(window.__preloadDeckTimer);
    if (deferredJobs.length > 0) {
      window.__preloadDeckTimer = setTimeout(() => {
        deferredJobs.forEach(j => preloadImageUrl(j.url, false, j.meta));
      }, 150);
    }
  } catch (e) {}
}

function getCardArtUrl(card, width = CANONICAL_CARD_IMG_WIDTH) {
  if (!card || !card.name) return null;
  const formattedUrl = formatArenaImageUrl(card.image_url);
  if (formattedUrl) return getOptimizedArenaImageUrl(formattedUrl, width);
  const fileName = KNOWN_GITHUB_ART_MAP[card.name] || `${card.name}.png`;
  const rawUrl = GITHUB_CARD_ART_BASE + encodeURIComponent(fileName).replace(/'/g, '%27');
  return getOptimizedArenaImageUrl(rawUrl, width);
}

function handleCardArtError(cardName, imgEl) {
  if (imgEl) {
    const curSrc = imgEl.getAttribute('src') || imgEl.src || '';
    const unwrapped = extractRawUrlFromProxy(curSrc);
    if (unwrapped && !imgEl.dataset.triedRawFallback) {
      imgEl.dataset.triedRawFallback = "1";
      imgEl.src = unwrapped;
      return;
    }
    if (cardName && KNOWN_GITHUB_ART_MAP[cardName] && !imgEl.dataset.triedRepoFallback) {
      imgEl.dataset.triedRepoFallback = "1";
      const repoRawUrl = GITHUB_CARD_ART_BASE + encodeURIComponent(KNOWN_GITHUB_ART_MAP[cardName]).replace(/'/g, '%27');
      const repoSha = getGitHubArtShaForUrl(repoRawUrl);
      imgEl.src = repoSha ? `${repoRawUrl}?v=${repoSha}` : repoRawUrl;
      return;
    }
  }
  if (cardName) missingCardArtSet.add(cardName);
  if (gameState.players && gameState.players.length > 0) {
    renderAll();
  }
}

// Kick off initial deck/card sync and GitHub art discovery
loadSavedDecksFromLocalAndCloud();
refreshGitHubArtList();

function showArenaPreview(event, pIdx, zone, slot, directCard = null) {
  const isMobileBoard = window.matchMedia && (window.matchMedia('(max-height: 560px)').matches || window.matchMedia('(max-width: 950px)').matches);
  if (isMobileBoard && zone !== 'hand' && zone !== 'scout') return;
  const previewEl = document.getElementById('arena-hover-preview');
  if (!previewEl) return;

  const p = (pIdx !== null && pIdx !== undefined && gameState.players[pIdx]) ? gameState.players[pIdx] : gameState.players[0];
  let card = directCard;
  if (!card && p) {
    if (zone === 'hand' || zone === 'scout') card = p.hand[slot];
    else if (zone === 'hero') card = p.hero;
    else if (zone === 'bz') card = p.battleZone[slot];
    else if (zone === 'bench') card = p.bench[slot];
    else if (zone === 'skill') card = p.skills[slot];
    else if (zone === 'synergy') card = p.synergies[slot];
    else if (zone === 'equip') card = p.hero?.equipment?.[slot];
    else if (typeof zone === 'string' && zone.startsWith('bzEquip_')) {
      const uSlot = parseInt(zone.split('_')[1], 10);
      card = p.battleZone[uSlot]?.equipment?.[slot];
    } else if (typeof zone === 'string' && zone.startsWith('benchEquip_')) {
      const uSlot = parseInt(zone.split('_')[1], 10);
      card = p.bench[uSlot]?.equipment?.[slot];
    }
  }
  if (!card) return;

  // Position preview off to the side opposite the hovered card so it never blocks the board
  if (event && event.currentTarget) {
    const rect = event.currentTarget.getBoundingClientRect();
    const putOnRight = rect.left < 380;
    previewEl.classList.toggle('preview-right', putOnRight);
  }

  const isInPlay = (zone === 'hero' || zone === 'bz' || zone === 'ally' || zone === 'bench' || zone === 'skill' || zone === 'synergy' || zone === 'equip' || (typeof zone === 'string' && (zone.startsWith('bzEquip_') || zone.startsWith('benchEquip_'))));
  const phase = PHASES[gameState.currentPhaseIndex];
  const isMyTurn = Boolean(p && isPlayerActiveTurn(p.index) && !p.isAI);

  const badgeText = isInPlay ? "LIVE IN-PLAY STATS" : "CARD PREVIEW";
  const badgeColor = isInPlay ? "#38bdf8" : "#94a3b8";

  previewEl.innerHTML = `
    <div style="background:rgba(9,13,22,0.92); border:1px solid ${badgeColor}; color:${badgeColor}; font-size:0.62rem; font-weight:900; letter-spacing:1px; padding:2px 8px; border-radius:999px; margin-bottom:4px; text-align:center; text-transform:uppercase; box-shadow:0 4px 12px rgba(0,0,0,0.6); display:flex; align-items:center; justify-content:center; gap:6px;">
      <span>${badgeText}</span>
      <span style="color:#fbbf24; font-size:0.55rem; font-weight:700; opacity:0.9;">🔍 Hold to Zoom</span>
    </div>
    ${generateFullCardView(card, p, zone, slot, isMyTurn, phase, true)}
  `;
  previewEl.classList.add('active');
}

function hideArenaPreview() {
  const previewEl = document.getElementById('arena-hover-preview');
  if (previewEl) previewEl.classList.remove('active');
}

/* =========================================================================
   ACTION SHOWCASE SYSTEM (MTG Arena Style)
   ========================================================================= */
let actionShowcaseResolve = null;
let actionShowcaseTimer = null;
let actionShowcaseIsActor = false;

function hasRemoteHumanOpponent(forPlayerIndex = null) {
  if (!onlineSession.active) return false;
  const myIdx = forPlayerIndex !== null ? Number(forPlayerIndex) : Number(getLocalPlayerIndex());
  if (gameState && Array.isArray(gameState.players) && gameState.players.length > 0) {
    return gameState.players.some(p => {
      if (!p || p.isAI || p.isEliminated) return false;
      const pIdx = Number(p.index);
      if (pIdx === myIdx) return false;
      if (isTeamsMode() && isSameTeam(pIdx, myIdx)) return false;
      return true;
    });
  }
  if (Array.isArray(onlineSession.lobbyPlayers)) {
    return onlineSession.lobbyPlayers.some((lp, idx) => {
      if (!lp || lp.isAI) return false;
      const pIdx = Number(idx);
      if (pIdx === myIdx) return false;
      if (isTeamsMode() && isSameTeam(pIdx, myIdx)) return false;
      return true;
    });
  }
  return false;
}

let actionShowcaseHidClashModal = false;
let activeShowcaseTargetSlotId = null;
let activeShowcaseCard = null;
let activeShowcasePlayerIndex = null;

function openReadOnlyCardPreview(card, playerIndex = null) {
  if (!card) return;
  if (typeof AudioManager !== 'undefined' && AudioManager.playCardDetail) {
    AudioManager.playCardDetail();
  }
  const modal = document.getElementById('card-detail-modal');
  if (!modal) return;
  const pIdx = (playerIndex !== null && playerIndex !== undefined && gameState?.players?.[playerIndex])
    ? playerIndex
    : 0;
  const p = (gameState && gameState.players && gameState.players[pIdx]) ? gameState.players[pIdx] : { index: pIdx, hero: {}, name: 'Player' };
  const phase = (typeof PHASES !== 'undefined' && gameState) ? PHASES[gameState.currentPhaseIndex] : 'COMMAND';
  currentEquipContext = null;
  modal.onclick = (e) => { if (e.target === modal) closeCardDetail(); };
  modal.innerHTML = `
    <div class="fc-modal-layout" onclick="event.stopPropagation()">
      <div class="fc-card-col">
        <div class="fc-container">
          <div class="fc-close" onclick="closeCardDetail()">✕</div>
          ${generateFullCardView(card, p, 'hand', 0, false, phase, true)}
        </div>
      </div>
      ${buildCardSidePanelHTML(card, p, 'hand', 0, false, phase)}
    </div>
  `;
  modal.style.display = 'flex';
}

function openActionShowcaseCardDetail() {
  openReadOnlyCardPreview(activeShowcaseCard, activeShowcasePlayerIndex);
}

function clearActionShowcaseTargetArrow() {
  activeShowcaseTargetSlotId = null;
  const overlay = document.getElementById('action-showcase-overlay');
  if (overlay) {
    overlay.classList.remove('has-board-target', 'align-left', 'align-right', 'align-top', 'align-bottom');
  }
  const svg = document.getElementById('action-showcase-arrow-svg');
  if (svg) svg.style.display = 'none';
  const ring = document.getElementById('action-showcase-target-ring');
  if (ring) ring.style.display = 'none';
  document.querySelectorAll('.opponent-action-target').forEach(el => el.classList.remove('opponent-action-target'));
}

function positionActionShowcaseTargetArrow(targetSlotId) {
  const overlay = document.getElementById('action-showcase-overlay');
  const svg = document.getElementById('action-showcase-arrow-svg');
  const glowPath = document.getElementById('action-showcase-arrow-glow');
  const mainPath = document.getElementById('action-showcase-arrow-path');
  const originDot = document.getElementById('action-showcase-arrow-origin');
  const ring = document.getElementById('action-showcase-target-ring');
  if (!overlay || !targetSlotId) {
    clearActionShowcaseTargetArrow();
    return;
  }
  const targetEl = document.getElementById(targetSlotId);
  if (!targetEl) {
    clearActionShowcaseTargetArrow();
    return;
  }
  const tRect = targetEl.getBoundingClientRect();
  if (!tRect || tRect.width <= 0 || tRect.height <= 0) {
    clearActionShowcaseTargetArrow();
    return;
  }

  activeShowcaseTargetSlotId = targetSlotId;
  targetEl.classList.add('opponent-action-target');

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const tCx = tRect.left + tRect.width / 2;
  const tCy = tRect.top + tRect.height / 2;

  overlay.classList.add('has-board-target');
  overlay.classList.remove('align-left', 'align-right', 'align-top', 'align-bottom');
  const isPortraitNarrow = (vh > vw && vw < 760);
  if (isPortraitNarrow) {
    overlay.classList.add(tCy < vh * 0.5 ? 'align-bottom' : 'align-top');
  } else {
    overlay.classList.add(tCx < vw * 0.5 ? 'align-right' : 'align-left');
  }

  if (ring) {
    const pad = 4;
    ring.style.left = `${Math.max(2, tRect.left - pad)}px`;
    ring.style.top = `${Math.max(2, tRect.top - pad)}px`;
    ring.style.width = `${tRect.width + pad * 2}px`;
    ring.style.height = `${tRect.height + pad * 2}px`;
    ring.style.display = 'block';
  }

  const drawCurve = () => {
    if (!svg || !glowPath || !mainPath || !originDot) return;
    if (overlay.style.display !== 'flex' || activeShowcaseTargetSlotId !== targetSlotId) return;
    const liveTRect = targetEl.getBoundingClientRect();
    if (!liveTRect || liveTRect.width <= 0 || liveTRect.height <= 0) return;

    const cardSlot = document.getElementById('action-showcase-card-slot');
    const cardContainer = overlay.querySelector('.action-showcase-card-container');
    const srcEl = (cardSlot && cardSlot.getBoundingClientRect().width > 0) ? cardSlot : cardContainer;
    if (!srcEl) return;
    const sRect = srcEl.getBoundingClientRect();

    const liveTCx = liveTRect.left + liveTRect.width / 2;
    const liveTCy = liveTRect.top + liveTRect.height / 2;
    const sCx = sRect.left + sRect.width / 2;
    const sCy = sRect.top + sRect.height / 2;

    let sx = sCx;
    let sy = sCy;
    let ex = liveTCx;
    let ey = liveTCy;

    const dx = liveTCx - sCx;
    const dy = liveTCy - sCy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      sx = dx >= 0 ? (sRect.right + 4) : (sRect.left - 4);
      sy = sCy;
      ex = dx >= 0 ? (liveTRect.left - 8) : (liveTRect.right + 8);
      ey = liveTCy;
    } else {
      sx = sCx;
      sy = dy >= 0 ? (sRect.bottom + 4) : (sRect.top - 4);
      ex = liveTCx;
      ey = dy >= 0 ? (liveTRect.top - 8) : (liveTRect.bottom + 8);
    }

    const dist = Math.hypot(ex - sx, ey - sy);
    if (dist < 16) {
      svg.style.display = 'none';
      return;
    }

    const mx = (sx + ex) / 2;
    const my = (sy + ey) / 2;
    const bend = Math.min(95, Math.max(28, dist * 0.22));
    const nx = -(ey - sy) / dist;
    const ny = (ex - sx) / dist;
    const curveSign = (ny < 0) ? 1 : -1;
    const cx = mx + nx * bend * curveSign;
    const cy = my + ny * bend * curveSign;

    const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    glowPath.setAttribute('d', d);
    mainPath.setAttribute('d', d);
    originDot.setAttribute('cx', sx.toFixed(1));
    originDot.setAttribute('cy', sy.toFixed(1));
    svg.style.display = 'block';
  };

  requestAnimationFrame(() => {
    drawCurve();
    setTimeout(drawCurve, 120);
  });
}

window.addEventListener('resize', () => {
  if (activeShowcaseTargetSlotId) {
    const overlay = document.getElementById('action-showcase-overlay');
    if (overlay && overlay.style.display === 'flex') {
      positionActionShowcaseTargetArrow(activeShowcaseTargetSlotId);
    }
  }
});

function showActionShowcase({ card, actionTag, title, description, targetSlotId, duration = 0, playerIndex = null }) {
  if (typeof gameState !== 'undefined' && gameState?.gameOver) return Promise.resolve();
  return new Promise((resolve) => {
    actionShowcaseResolve = resolve;
    activeShowcaseCard = card || null;
    activeShowcasePlayerIndex = playerIndex;
    const overlay = document.getElementById('action-showcase-overlay');
    if (!overlay) { resolve(); return; }

    // If a Clash Arena modal is currently covering the board, temporarily hide it so BOTH players see the board & target arrow
    const clashModal = document.getElementById('clash-modal');
    if (clashModal && clashModal.style.display === 'flex') {
      actionShowcaseHidClashModal = true;
      clashModal.style.display = 'none';
    }

    const myIdx = getLocalPlayerIndex();
    const isActor = (playerIndex !== null && playerIndex !== undefined)
      ? (Number(playerIndex) === Number(myIdx))
      : false;
    actionShowcaseIsActor = isActor;

    const tagEl = document.getElementById('action-showcase-tag');
    const titleEl = document.getElementById('action-showcase-title');
    const descEl = document.getElementById('action-showcase-desc');
    const slotEl = document.getElementById('action-showcase-card-slot');
    const ackBtn = overlay.querySelector('.action-showcase-ack-btn');

    if (tagEl) tagEl.innerText = actionTag || (isActor ? 'YOU PLAYED' : 'OPPONENT ACTION');
    if (titleEl) titleEl.innerText = title || (card ? card.name : 'Action');
    if (descEl) descEl.innerText = description || '';

    if (ackBtn) {
      const needsRemoteAck = onlineSession.active && isActor && hasRemoteHumanOpponent();
      if (needsRemoteAck) {
        ackBtn.innerText = "⏳ Waiting for opponent to confirm...";
        ackBtn.disabled = true;
        ackBtn.style.opacity = "0.65";
        ackBtn.style.cursor = "not-allowed";
        ackBtn.style.pointerEvents = "none";
        ackBtn.onclick = null;
      } else {
        ackBtn.innerText = "OK / Confirm (Click, Space, or Enter)";
        ackBtn.disabled = false;
        ackBtn.style.opacity = "1";
        ackBtn.style.cursor = "pointer";
        ackBtn.style.pointerEvents = "auto";
        ackBtn.onclick = () => dismissActionShowcase();
      }
    }

    if (slotEl && card) {
      try {
        if (hasCardArt(card)) {
          const artUrl = getCardArtUrl(card);
          const safeName = (card.name || "").replace(/'/g, "\\'");
          slotEl.innerHTML = `<img class="${getCardImgFadeClass(artUrl)}" src="${artUrl}" alt="${card.name}" decoding="async" fetchpriority="high" onload="markCardImgLoaded(this)" onerror="handleCardArtError('${safeName}', this)">`;
        } else {
          const activeP = (gameState && gameState.players) ? (gameState.players[gameState.activePlayerIndex] || gameState.players[0] || { hero: {}, index: 0 }) : { hero: {}, index: 0 };
          slotEl.innerHTML = generateClassicFullCardView(card, activeP, 'hand', 0, false, "COMMAND", true);
        }
      } catch (err) {
        console.warn("Card render fallback in showActionShowcase:", err);
        slotEl.innerHTML = `<div class="full-card-view"><div class="fc-title" style="padding:20px; font-size:1.2rem; text-align:center;">${card.name || 'Card'}</div></div>`;
      }
    } else if (slotEl) {
      slotEl.innerHTML = '';
    }

    clearActionShowcaseTargetArrow();
    overlay.style.display = 'flex';
    if (targetSlotId) {
      positionActionShowcaseTargetArrow(targetSlotId);
    }

    if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) {
      AudioManager.playCardPlay();
    }

    if (actionShowcaseTimer) {
      clearTimeout(actionShowcaseTimer);
      actionShowcaseTimer = null;
    }

    const hasLocalHuman = (gameState && Array.isArray(gameState.players))
      ? gameState.players.some((p, idx) => p && !p.isAI && isLocalPlayer(idx))
      : true;
    if (duration > 0 && !hasLocalHuman) {
      actionShowcaseTimer = setTimeout(() => {
        dismissActionShowcase(true);
      }, duration);
    }
  });
}

function handleShowcaseOverlayClick() {
  if (onlineSession.active && actionShowcaseIsActor && hasRemoteHumanOpponent()) {
    return; // Actor cannot bypass opponent's confirmation by clicking overlay background!
  }
  dismissActionShowcase();
}

function dismissActionShowcase(fromNetwork = false) {
  if (onlineSession.active && actionShowcaseIsActor && hasRemoteHumanOpponent() && !fromNetwork) {
    return; // Actor cannot dismiss or bypass opponent's confirmation!
  }
  if (actionShowcaseTimer) {
    clearTimeout(actionShowcaseTimer);
    actionShowcaseTimer = null;
  }
  const overlay = document.getElementById('action-showcase-overlay');
  if (overlay) overlay.style.display = 'none';
  clearActionShowcaseTargetArrow();
  if (actionShowcaseHidClashModal) {
    actionShowcaseHidClashModal = false;
    const clashModal = document.getElementById('clash-modal');
    if (clashModal && typeof currentClash !== 'undefined' && currentClash && !currentClash._closing) {
      clashModal.style.display = 'flex';
      if (typeof renderClashScreen === 'function') renderClashScreen();
    }
  }
  if (onlineSession.active && !fromNetwork) {
    sendOnlineBroadcast({
      type: 'UI_ACTION_SHOWCASE_ACK'
    });
  }
  actionShowcaseIsActor = false;
  activeShowcaseCard = null;
  activeShowcasePlayerIndex = null;
  if (actionShowcaseResolve) {
    const res = actionShowcaseResolve;
    actionShowcaseResolve = null;
    res();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') {
    const detailModal = document.getElementById('card-detail-modal');
    if (e.code === 'Escape' && detailModal && detailModal.style.display === 'flex') {
      e.preventDefault();
      closeCardDetail();
      return;
    }
    const overlay = document.getElementById('action-showcase-overlay');
    if (overlay && overlay.style.display === 'flex') {
      if (detailModal && detailModal.style.display === 'flex') return;
      if (onlineSession.active && actionShowcaseIsActor && hasRemoteHumanOpponent()) {
        return; // Actor cannot bypass opponent's confirmation via keyboard!
      }
      e.preventDefault();
      dismissActionShowcase();
    }
  }
});

async function triggerCardPlayShowcase(player, card, actionTag, description, targetSlotId = null, targetInfo = null) {
  if (window.LOREFALL_SIM_FAST) return;
  if (!player || !card) return;
  const pIdx = player.index !== undefined ? Number(player.index) : 0;
  const myIdx = Number(getLocalPlayerIndex());
  const isActor = (pIdx === myIdx);

  // In singleplayer (or when no remote human opponent is present), skip play-card prompts for your own cards
  if ((!onlineSession.active || !hasRemoteHumanOpponent()) && !player.isAI && isActor) {
    return;
  }

  let localTargetSlotId = targetSlotId;
  if (!localTargetSlotId && targetInfo) {
    const slotEl = getSlotElementForCardInfo(targetInfo);
    if (slotEl && slotEl.id) localTargetSlotId = slotEl.id;
  }

  if (onlineSession.active) {
    const cleanCard = {
      name: card.name,
      type: card.type || 'Action',
      subtype: card.subtype || '',
      race: card.race || '',
      unitClass: card.unitClass || '',
      skillLevel: card.skillLevel || 0,
      manaCost: card.manaCost,
      goldCost: card.goldCost,
      attack: card.attack,
      attackType: card.attackType,
      strikeType: card.strikeType,
      health: card.health,
      currentHealth: card.currentHealth !== undefined ? card.currentHealth : card.health,
      charge: card.charge || 0,
      chargeReq: card.chargeReq,
      dexterity: card.dexterity,
      power: card.power,
      powerModifier: card.powerModifier,
      rangedAttack: card.rangedAttack,
      rarity: card.rarity,
      faction: card.faction,
      abilities: typeof card.abilities === 'string' ? card.abilities : '',
      image_url: card.image_url || ''
    };

    sendOnlineBroadcast({
      type: 'UI_ACTION_SHOWCASE',
      playerIndex: pIdx,
      card: cleanCard,
      actionTag: actionTag,
      title: card.name,
      description: description,
      targetSlotId: targetSlotId,
      targetInfo: targetInfo || null
    });
  }

  await showActionShowcase({
    card,
    actionTag: isActor ? `YOU PLAYED` : actionTag,
    title: card.name,
    description,
    targetSlotId: localTargetSlotId,
    playerIndex: pIdx
  });
}

function updateTurnIndicator() {
  const ind = document.getElementById('turn-indicator');
  if (!ind || !gameState.players || !gameState.players[gameState.activePlayerIndex]) return;
  const activeP = gameState.players[gameState.activePlayerIndex];
  const myIdx = getLocalPlayerIndex();
  let text = "Turn " + gameState.turnNumber + " • ";
  if (isTeamsMode()) {
    const activeTeamNum = getTeamIndex(gameState.activePlayerIndex) + 1;
    text += `Team ${activeTeamNum}`;
    if (isPlayerActiveTurn(myIdx)) {
      text += " (YOUR TEAM'S TURN)";
      ind.style.color = "#10b981";
    } else {
      text += " (ENEMY TEAM'S TURN)";
      ind.style.color = "#f43f5e";
    }
  } else {
    text += activeP.name;
    if (onlineSession.active) {
      if (gameState.activePlayerIndex === myIdx) {
        text += " (YOUR TURN)";
        ind.style.color = "#10b981";
      } else {
        text += " (OPPONENT'S TURN)";
        ind.style.color = "#f43f5e";
      }
    } else if (gameState.gameMode === "TEST") {
      text += (gameState.activePlayerIndex === 0) ? " (Player 1's Turn)" : " (Player 2's Turn)";
      ind.style.color = (gameState.activePlayerIndex === 0) ? "#38bdf8" : "#f59e0b";
    } else {
      ind.style.color = "var(--mana)";
    }
  }
  ind.innerText = text;
}

function updateBottomPiles() {
  const bottomIdx = (onlineSession.active) 
    ? getLocalPlayerIndex() 
    : getBottomPrimaryIndex();
  const p = gameState.players[bottomIdx];
  if (!p) return;
  const lootEl = document.getElementById("p1-loot-count");
  if (lootEl) lootEl.innerText = p.deck.length;
  const handEl = document.getElementById("p1-hand-count");
  if (handEl) handEl.innerText = p.hand.length;
  const discEl = document.getElementById("p1-discard-count");
  if (discEl) discEl.innerText = (p.discard || []).length;

  const sbTargetEl = document.getElementById('sandbox-target-indicator');
  if (sbTargetEl && gameState.gameMode === "TEST") {
    sbTargetEl.innerText = p.name;
    sbTargetEl.style.color = (gameState.activePlayerIndex === 0) ? '#38bdf8' : '#f59e0b';
    sbTargetEl.style.borderColor = (gameState.activePlayerIndex === 0) ? '#38bdf8' : '#f59e0b';
  }
}

function renderFFAOppBar() {
  const bar = document.getElementById('ffa-opponent-bar');
  if (!bar) return;
  if (!isFFAMode()) {
    bar.innerHTML = '';
    return;
  }
  const myIdx = getLocalPlayerIndex();
  const viewedIdx = getViewedOpponentIndex();
  const opponents = gameState.players.filter(p => p && p.index !== myIdx);

  bar.innerHTML = `
    <span style="font-size:0.68rem; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px;">👑 FFA Opponents (Click to Inspect / Target):</span>
    ${opponents.map(opp => {
      const isViewed = (opp.index === viewedIdx);
      const isTurn = (opp.index === gameState.activePlayerIndex && !opp.isEliminated);
      const isElim = Boolean(opp.isEliminated);
      const bzCount = (opp.battleZone || []).filter(Boolean).length;
      const shortName = (opp.name || '').split(' (')[0];
      return `
        <div class="ffa-opp-tab ${isViewed ? 'viewed' : ''} ${isTurn ? 'active-turn' : ''} ${isElim ? 'eliminated' : ''}" onclick="switchViewedOpponent(${opp.index})">
          <span style="font-weight:800; color:${isViewed ? '#38bdf8' : '#fff'};">${shortName}</span>
          <span style="color:var(--health); font-weight:700;">❤️${opp.hero.currentHealth}/${opp.hero.maxHealth}</span>
          <span style="color:var(--mana);">💧${opp.manaPool}</span>
          <span style="color:var(--gold);">🪙${opp.gold}</span>
          <span style="color:#94a3b8;">⚔️${bzCount}</span>
          ${isElim ? '<span style="color:#ef4444; font-weight:800;">💀 OUT</span>' : (isTurn ? '<span style="color:var(--gold); font-weight:800;">⚡ TURN</span>' : '')}
        </div>
      `;
    }).join('')}
  `;
}

let cinematicBannerQueue = [];
let cinematicBannerRunning = false;
let lastCinematicBannerState = { matchKey: null, turnNumber: null, activePlayerIndex: null, phaseName: null, strikesUsed: 0 };

function enqueueCinematicBanner(mainText, subText = '', theme = 'theme-turn') {
  if (!mainText) return;
  const gScreen = document.getElementById('game-screen');
  if (!gScreen || !gScreen.classList.contains('active')) return;
  // Avoid duplicate consecutive identical banners
  const last = cinematicBannerQueue[cinematicBannerQueue.length - 1];
  if (last && last.mainText === mainText && last.subText === subText) return;
  cinematicBannerQueue.push({ mainText, subText, theme });
  if (!cinematicBannerRunning) pumpCinematicBannerQueue();
}

function pumpCinematicBannerQueue() {
  if (cinematicBannerQueue.length === 0) {
    cinematicBannerRunning = false;
    return;
  }
  const el = document.getElementById('cinematic-turn-banner');
  const mainEl = document.getElementById('cinematic-banner-main');
  const subEl = document.getElementById('cinematic-banner-sub');
  if (!el || !mainEl || !subEl) {
    cinematicBannerQueue = [];
    cinematicBannerRunning = false;
    return;
  }
  cinematicBannerRunning = true;
  const item = cinematicBannerQueue.shift();
  el.classList.remove('is-playing', 'theme-turn', 'theme-strike', 'theme-exhausted');
  el.classList.add(item.theme || 'theme-turn');
  mainEl.textContent = item.mainText;
  subEl.textContent = item.subText || '';
  void el.offsetWidth; // Restart CSS animation cleanly
  el.classList.add('is-playing');
  setTimeout(() => {
    el.classList.remove('is-playing');
    setTimeout(() => pumpCinematicBannerQueue(), window.LOREFALL_FAST_TEST ? 20 : 90);
  }, window.LOREFALL_FAST_TEST ? 140 : 2660);
}

function hasAnyAvailableStrikes(activeIdx) {
  if (!gameState || !Array.isArray(gameState.players)) return false;
  if ((gameState.strikesUsed || 0) >= (gameState.maxStrikes || 3)) return false;
  const activeP = gameState.players[activeIdx];
  if (!activeP) return false;
  const activeMembers = isTeamsMode()
    ? gameState.players.filter(p => p && isSameTeam(p.index, activeIdx) && !p.isEliminated)
    : [activeP];

  for (const p of activeMembers) {
    if (!p || p.isEliminated) continue;
    if (p.hero && !p.hero.isExhausted && Array.isArray(p.skills)) {
      if (p.skills.some(s => s && (s.charge || 0) >= 1)) return true;
    }
    if (Array.isArray(p.battleZone)) {
      if (p.battleZone.some(u => u && !u.isExhausted && (u.charge || 0) >= 1)) return true;
    }
    if (Array.isArray(p.bench)) {
      if (p.bench.some(u => u && checkKeyword(u, p, "canStrikeFromBench") && !u.isExhausted && (u.charge || 0) >= 1)) return true;
    }
  }
  return false;
}

function scheduleCombatAutoEndCheck() {
  if (window._combatAutoEndTimer) {
    clearTimeout(window._combatAutoEndTimer);
    window._combatAutoEndTimer = null;
  }
  if (!gameState || gameState.gameOver) return;
  if (gameState.gameMode === "TUTORIAL" || gameState.gameMode === "INDEPTH_TUTORIAL") return;
  if (PHASES[gameState.currentPhaseIndex] !== "COMBAT") return;
  if (onlineSession.active && onlineSession.role !== 'HOST') return;
  const activeP = gameState.players?.[gameState.activePlayerIndex];
  if (!activeP || activeP.isAI || activeP.isEliminated) return;
  if (currentClash || gameState.pendingIrithFollowUp || gameState.irithMandatoryStrike) return;
  if (gameState.targetingState || gameState.flashSelectionState || gameState.handDiscardSelectionState || actionShowcaseResolve) return;
  if (document.getElementById('game-modal')?.classList.contains('active')) return;
  if (document.getElementById('clash-modal')?.style.display === 'flex') return;
  if (document.getElementById('action-showcase-overlay')?.style.display === 'flex') return;

  if (!hasAnyAvailableStrikes(gameState.activePlayerIndex)) {
    const slashHold = Math.max(0, (window._boardSlashHoldUntil || 0) - Date.now());
    window._combatAutoEndTimer = setTimeout(async () => {
      window._combatAutoEndTimer = null;
      if (!gameState || gameState.gameOver) return;
      if (PHASES[gameState.currentPhaseIndex] !== "COMBAT") return;
      if (onlineSession.active && onlineSession.role !== 'HOST') return;
      const curP = gameState.players?.[gameState.activePlayerIndex];
      if (!curP || curP.isAI || curP.isEliminated) return;
      if (currentClash || gameState.pendingIrithFollowUp || gameState.irithMandatoryStrike) return;
      if (gameState.targetingState || gameState.flashSelectionState || gameState.handDiscardSelectionState || actionShowcaseResolve) return;
      if (document.getElementById('game-modal')?.classList.contains('active')) return;
      if (document.getElementById('clash-modal')?.style.display === 'flex') return;
      if (document.getElementById('action-showcase-overlay')?.style.display === 'flex') return;
      if (hasAnyAvailableStrikes(gameState.activePlayerIndex)) return;

      showToast("No strikes remaining — advancing to End Phase.");
      await setPhase("END");
      if (onlineSession.active && onlineSession.role === 'HOST') {
        broadcastOnlineState();
      }
    }, 1650 + slashHold);
  }
}

function checkCinematicTurnAndStrikeBanners() {
  if (!gameState || !Array.isArray(gameState.players) || gameState.players.length === 0) return;
  if (gameState.isPreMatchSetup) return;
  const gScreen = document.getElementById('game-screen');
  if (!gScreen || !gScreen.classList.contains('active')) return;
  // Wait until pre-match roll-off & scout hand modals are closed so the player sees the board first
  if (document.getElementById('game-modal')?.classList.contains('active')) return;
  if (document.getElementById('dice-roll-overlay')?.classList.contains('active')) return;

  const matchKey = gameState.players.map(pl => pl?.hero?.instanceId || pl?.name || '').join('|');
  const turnNum = gameState.turnNumber || 1;
  const activeIdx = gameState.activePlayerIndex ?? 0;
  const phaseName = PHASES[gameState.currentPhaseIndex] || "MANA";
  const strikesUsed = gameState.strikesUsed || 0;
  const maxStrikes = gameState.maxStrikes || 3;

  if (lastCinematicBannerState.matchKey !== matchKey) {
    lastCinematicBannerState = { matchKey, turnNumber: turnNum, activePlayerIndex: activeIdx, phaseName, strikesUsed };
    const activeP = gameState.players[activeIdx];
    if (activeP) {
      const isMine = isLocalPlayer(activeIdx) && !activeP.isAI;
      enqueueCinematicBanner(isMine ? 'YOUR TURN' : `${activeP.name.toUpperCase()}'S TURN`, `TURN ${turnNum}`, 'theme-turn');
    }
    return;
  }

  // 1. Turn transition
  if (turnNum !== lastCinematicBannerState.turnNumber || activeIdx !== lastCinematicBannerState.activePlayerIndex) {
    lastCinematicBannerState.turnNumber = turnNum;
    lastCinematicBannerState.activePlayerIndex = activeIdx;
    lastCinematicBannerState.phaseName = phaseName;
    lastCinematicBannerState.strikesUsed = strikesUsed;
    const activeP = gameState.players[activeIdx];
    if (activeP) {
      const isMine = isLocalPlayer(activeIdx) && !activeP.isAI;
      enqueueCinematicBanner(isMine ? 'YOUR TURN' : `${activeP.name.toUpperCase()}'S TURN`, `TURN ${turnNum}`, 'theme-turn');
    }
    if (phaseName === "COMBAT" && hasAnyAvailableStrikes(activeIdx)) {
      enqueueCinematicBanner('STRIKE 1', 'COMBAT PHASE', 'theme-strike');
    }
    return;
  }

  // 2. Entering Combat Phase -> Strike 1
  if (phaseName === "COMBAT" && lastCinematicBannerState.phaseName !== "COMBAT") {
    lastCinematicBannerState.phaseName = phaseName;
    lastCinematicBannerState.strikesUsed = strikesUsed;
    if (hasAnyAvailableStrikes(activeIdx)) {
      enqueueCinematicBanner('STRIKE 1', 'COMBAT PHASE', 'theme-strike');
    }
    return;
  }
  lastCinematicBannerState.phaseName = phaseName;

  // 3. Strike progression inside Combat Phase (wait until clash & defender response & breakthrough slash finish!)
  const clashModal = document.getElementById('clash-modal');
  const isClashActive = Boolean(currentClash || window._defenderResponseOpen || (clashModal && clashModal.style.display === 'flex'));
  if (phaseName === "COMBAT" && !isClashActive && strikesUsed > lastCinematicBannerState.strikesUsed) {
    const slashHoldRemaining = Math.max(0, (window._boardSlashHoldUntil || 0) - Date.now());
    if (slashHoldRemaining > 0) {
      if (!window._cinematicSlashWaitTimer) {
        window._cinematicSlashWaitTimer = setTimeout(() => {
          window._cinematicSlashWaitTimer = null;
          checkCinematicTurnAndStrikeBanners();
          if (typeof scheduleCombatAutoEndCheck === 'function') scheduleCombatAutoEndCheck();
        }, slashHoldRemaining + 60);
      }
      return;
    }
    lastCinematicBannerState.strikesUsed = strikesUsed;
    if (strikesUsed >= maxStrikes) {
      enqueueCinematicBanner('ALL STRIKES USED', 'COMBAT PHASE COMPLETE', 'theme-exhausted');
    } else {
      enqueueCinematicBanner(`STRIKE ${strikesUsed + 1}`, 'COMBAT PHASE', 'theme-strike');
    }
  } else if (phaseName !== "COMBAT") {
    lastCinematicBannerState.strikesUsed = strikesUsed;
  }
}

function renderAll() {
  ensureTeamSharedZones();
  if (typeof syncFriendlyHealthAuras === 'function') syncFriendlyHealthAuras();
  const gScreen = document.getElementById('game-screen');
  if (gScreen) {
    gScreen.classList.toggle('teams-mode', isTeamsMode());
    gScreen.classList.toggle('ffa-mode', isFFAMode());
  }

  const bPrim = getBottomPrimaryIndex();
  const tPrim = getTopPrimaryIndex();
  renderPlayer(bPrim, 'p1');
  renderPlayer(tPrim, 'p2');

  if (isTeamsMode()) {
    const bPart = getBottomPartnerIndex();
    const tPart = getTopPartnerIndex();
    if (bPart !== null && gameState.players[bPart]) renderPlayer(bPart, 'p1b');
    if (tPart !== null && gameState.players[tPart]) renderPlayer(tPart, 'p2b');
  }

  renderFFAOppBar();
  renderHand(); 
  updatePhaseTracker(); 
  updateStrikePips(); 
  updateClashHPBars(); 
  updateTurnIndicator();
  updateBottomPiles();
  if (typeof applyAbilityBoardHighlights === 'function') applyAbilityBoardHighlights();
  if (typeof updateTutorialUI === 'function' && typeof tutorialState !== 'undefined' && tutorialState && tutorialState.active) {
    updateTutorialUI();
  }
  if (typeof checkCinematicTurnAndStrikeBanners === 'function') {
    checkCinematicTurnAndStrikeBanners();
  }
  if (typeof scheduleCombatAutoEndCheck === 'function') {
    scheduleCombatAutoEndCheck();
  }
  if (typeof renderSlotArrangeModal === 'function' && window.slotArrangeState && window.slotArrangeState.open) {
    renderSlotArrangeModal();
  }
}

