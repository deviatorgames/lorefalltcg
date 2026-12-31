/* =========================================================================
   SAVED DECKS & CLOUD CARDS SYNC (FROM MAIN APP / LOCALSTORAGE / SUPABASE)
   ========================================================================= */

const SUPABASE_URL_ARENA = 'https://lbqhvrkyfewpevaorepa.supabase.co';
const SUPABASE_KEY_ARENA = 'sb_publishable_avINSyJpnCibxy2zhjQNig_A2uaTYvh';

function isDefaultOfficialDeck(name) {
  return ['Crusaders Starter (Beta)', 'Dominion Starter (Beta)'].includes((name || '').trim());
}

function getDeckOfficialStatus(deckKey, recipeOrDeckObj) {
  if (recipeOrDeckObj) {
    if (recipeOrDeckObj.isOfficial !== undefined && recipeOrDeckObj.isOfficial !== null) {
      return Boolean(recipeOrDeckObj.isOfficial);
    }
    if (recipeOrDeckObj.cards && recipeOrDeckObj.cards._meta && recipeOrDeckObj.cards._meta.isOfficial !== undefined) {
      return Boolean(recipeOrDeckObj.cards._meta.isOfficial);
    }
  }
  try {
    const raw = localStorage.getItem('lorefall_deck_official_overrides');
    if (raw) {
      const overrides = JSON.parse(raw);
      if (overrides && overrides[deckKey] !== undefined) {
        return Boolean(overrides[deckKey]);
      }
    }
  } catch(e) {}
  
  if (recipeOrDeckObj) {
    if (recipeOrDeckObj.isBuiltIn || recipeOrDeckObj.creator === 'Built-In Starter') return true;
    if (recipeOrDeckObj.creator !== 'Gavin') return false;
    return isDefaultOfficialDeck(deckKey);
  }
  return false;
}

function syncDecksAndCards(cardsList, savedDecksMap) {
  if (Array.isArray(cardsList)) {
    cardsList.forEach(c => {
      if (!c) return;
      if (c.id && c.data) {
        registerCardInEngine(c.id, c.type, c.data, c.image_url || null);
      } else if (c._id || c["Card Name"] || c["Hero Name"]) {
        const cid = c._id || c.id || `${c._type || 'Ally'}_${c["Card Name"] || c["Hero Name"]}`;
        registerCardInEngine(cid, c._type || c.type, c, c["Image URL"] || c.image_url || null);
      }
    });
  }

  if (savedDecksMap && typeof savedDecksMap === 'object') {
    const deckKeys = Object.keys(savedDecksMap);
    if (deckKeys.length > 0) {
      Object.keys(DECK_RECIPES).forEach(k => delete DECK_RECIPES[k]);
      deckKeys.forEach(deckName => {
        const d = savedDecksMap[deckName];
        if (!d) return;
        const heroId = d.heroId || d.hero_id || "Hero_Favar Dahv, Scholar";
        const cardsArr = [];
        if (d.cards && typeof d.cards === 'object') {
          Object.entries(d.cards).forEach(([cId, entry]) => {
            if (!entry || cId === '_meta' || cId.startsWith('_')) return;
            const count = entry.count || 1;
            let resolvedId = cId;
            let resolvedName = null;
            if (entry.card) {
              const ec = entry.card;
              resolvedId = ec.id || ec._id || cId;
              const rawCardObj = ec.data ? ec.data : ec;
              resolvedName = rawCardObj["Card Name"] || rawCardObj["Hero Name"] || null;
              const ecImg = ec.image_url || ec["Image URL"] || rawCardObj["Image URL"] || null;
              // Never let stale card snapshots embedded in saved_decks overwrite live card definitions from the cards database
              if (!CARDS_DATA[resolvedId] && !(resolvedName && CARDS_BY_NAME[resolvedName])) {
                registerCardInEngine(resolvedId, ec.type || ec._type, rawCardObj, ecImg);
              }
            }
            cardsArr.push({
              id: resolvedId,
              name: resolvedName,
              count: count
            });
          });
        }
        const totalCards = cardsArr.reduce((sum, c) => sum + (c.count || 0), 0);
        if (totalCards < 40) return; // Incomplete WIP decks are saved in Deck Builder only until they reach 40 cards

        const isOfficial = (d.isOfficial !== undefined && d.isOfficial !== null)
          ? Boolean(d.isOfficial)
          : getDeckOfficialStatus(deckName, d);

        DECK_RECIPES[deckName] = {
          name: deckName,
          hero: heroId,
          creator: d.creator || "Saved Deck",
          date: d.date || "",
          cards: cardsArr,
          tokens: d.tokens || (d.cards && d.cards._tokens) || (d.cards && d.cards._meta && d.cards._meta.tokens) || [],
          isOfficial: isOfficial
        };
      });
    }
  }

  // Ensure valid selected deck keys respecting official / community filter
  const allAvailableKeys = Object.keys(DECK_RECIPES);
  if (allAvailableKeys.length > 0) {
    const validFiltered = allAvailableKeys.filter(k => {
      if (arenaIncludeCommunityDecks) return true;
      return getDeckOfficialStatus(k, DECK_RECIPES[k]);
    });
    const pool = validFiltered.length > 0 ? validFiltered : allAvailableKeys;
    if (!pool.includes(gameState.player1DeckKey)) {
      gameState.player1DeckKey = pool[0];
    }
    if (!pool.includes(gameState.player2DeckKey) || (pool.length > 1 && gameState.player2DeckKey === gameState.player1DeckKey)) {
      gameState.player2DeckKey = pool.find(k => k !== gameState.player1DeckKey) || pool[0];
    }
  }

  renderDeckSelectionUI();
}

let arenaIncludeCommunityDecks = false;

function toggleArenaCommunityDecks() {
  arenaIncludeCommunityDecks = !arenaIncludeCommunityDecks;
  updateArenaCommunityToggleUI();
  renderDeckSelectionUI();
}

function updateArenaCommunityToggleUI() {
  const pairs = [
    ['arena-btn-official', 'arena-btn-community'],
    ['arena-opp-btn-official', 'arena-opp-btn-community']
  ];
  pairs.forEach(([offId, commId]) => {
    const offPill = document.getElementById(offId);
    const commPill = document.getElementById(commId);
    if (offPill && commPill) {
      offPill.innerHTML = '&#128737;&#65039; Official';
      commPill.innerHTML = '&#129514; Community';
      if (arenaIncludeCommunityDecks) {
        offPill.className = 'toggle-pill';
        commPill.className = 'toggle-pill community-active';
      } else {
        offPill.className = 'toggle-pill active';
        commPill.className = 'toggle-pill';
      }
    }
  });
}

function buildDeckOptionCardHTML(deckKey, isSelected, clickExpr = '', compact = false) {
  const recipe = DECK_RECIPES[deckKey];
  if (!recipe) return '';
  const heroCard = CARDS_DATA[recipe.hero] || CARDS_BY_NAME[(recipe.hero || "").replace(/^Hero_/, '')];
  const heroName = heroCard ? heroCard.name : (recipe.hero || "Unknown Hero").replace(/^Hero_/, '');
  const faction = heroCard ? (heroCard.faction || "Factionless") : "";
  const heroClass = heroCard ? (heroCard.heroClass || heroCard.unitClass || "") : "";
  const totalCards = (recipe.cards || []).reduce((sum, item) => sum + (item.count || 0), 0);
  const isOfficialDeck = getDeckOfficialStatus(deckKey, recipe);

  let factionColor = "#94a3b8";
  if (/Crusader/i.test(faction) || /Crusader/i.test(deckKey)) factionColor = "#38bdf8";
  else if (/Dominion/i.test(faction) || /Dominion/i.test(deckKey)) factionColor = "#f43f5e";
  else if (/Rootbound/i.test(faction) || /Rootbound/i.test(deckKey)) factionColor = "#10b981";
  else if (/Hollowed/i.test(faction) || /Hollowed/i.test(deckKey)) factionColor = "#a855f7";

  const heroArtUrl = (heroCard && hasCardArt(heroCard)) ? getCardArtUrl(heroCard) : null;
  const safeHeroName = (heroName || "").replace(/'/g, "\\'");
  const heroArtBannerHTML = heroArtUrl
    ? `<div class="deck-hero-art-banner"><img class="${getCardImgFadeClass(heroArtUrl)}" src="${heroArtUrl}" alt="${safeHeroName}" decoding="async" onload="markCardImgLoaded(this)" onerror="if(!this.dataset.triedRawFallback){handleCardArtError('${safeHeroName}', this);}else{this.parentElement.style.display='none';}"></div>`
    : '';

  const clickAttr = clickExpr ? `onclick="${clickExpr}"` : 'style="cursor:default;"';
  if (compact) {
    return `
      <div class="deck-card-option deck-card-compact ${isSelected ? 'selected' : ''}" ${clickAttr}>
        ${heroArtBannerHTML}
        <h3 style="margin:6px 0 0 0; font-size:0.95rem; text-align:center;">${deckKey}</h3>
      </div>
    `;
  }
  const tokensHTML = (() => {
    const recToks = getDeckRecipeTokens(recipe);
    if (recToks.length === 0) return '';
    return `
      <div style="margin-top:4px; display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
        <span style="font-size:0.62rem; color:#f59e0b; font-weight:bold;">Tokens:</span>
        ${recToks.map(t => `<span style="font-size:0.60rem; background:rgba(245,158,11,0.15); border:1px solid rgba(245,158,11,0.4); color:#fef08a; padding:0 5px; border-radius:4px;">${t.name || t["Card Name"]}</span>`).join('')}
      </div>
    `;
  })();

  return `
    <div class="deck-card-option ${isSelected ? 'selected' : ''}" ${clickAttr}>
      ${heroArtBannerHTML}
      <div style="display:flex; justify-content:space-between; align-items:center; width:100%; margin-bottom:4px;">
        <span style="font-size:0.65rem; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:${factionColor}; background:rgba(15,23,42,0.85); padding:2px 7px; border-radius:999px; border:1px solid ${factionColor}55;">
          ${faction || 'Custom Deck'}
        </span>
        <div style="display:flex; align-items:center; gap:5px;">
          <span style="font-size:0.62rem; font-weight:700; text-transform:uppercase; padding:1px 5px; border-radius:4px; ${isOfficialDeck ? 'background:#1e293b; color:#94a3b8; border:1px solid #475569;' : 'background:rgba(88,28,135,0.6); color:#d8b4fe; border:1px solid rgba(147,51,234,0.5);'}">
            ${isOfficialDeck ? '&#128737;&#65039; Official' : '&#129514; Community'}
          </span>
          <span style="font-size:0.68rem; color:var(--text-dim); font-weight:700;">${totalCards} Cards</span>
        </div>
      </div>
      <h3 style="margin-bottom:2px; font-size:1.05rem;">${deckKey}</h3>
      <div style="font-size:0.8rem; color:var(--gold); font-weight:700; margin-bottom:2px;">Hero: ${heroName}</div>
      <p style="font-size:0.72rem; color:var(--text-dim);">${heroClass ? heroClass + ' • ' : ''}${recipe.creator ? 'By ' + recipe.creator : 'Saved Deck'}</p>
      ${tokensHTML}
    </div>
  `;
}

function renderDeckSelectionUI() {
  const box = document.getElementById('deck-selection-box');
  const oppBox = document.getElementById('opponent-deck-selection-box');
  const countLabel = document.getElementById('saved-deck-count-label');
  const oppCountLabel = document.getElementById('opp-deck-count-label');
  const oppSelect = document.getElementById('opponent-deck-select');
  if (!box && !oppBox) return;

  updateArenaCommunityToggleUI();

  const allKeys = Object.keys(DECK_RECIPES);
  const keys = allKeys.filter(deckKey => {
    if (arenaIncludeCommunityDecks) return true;
    return getDeckOfficialStatus(deckKey, DECK_RECIPES[deckKey]);
  });
  const eligibleKeys = keys.length > 0 ? keys : allKeys;

  const countText = `${keys.length} ${arenaIncludeCommunityDecks ? 'Total' : 'Official'} Deck${keys.length === 1 ? '' : 's'} Available`;
  if (countLabel) countLabel.innerText = countText;
  if (oppCountLabel) oppCountLabel.innerText = countText;

  if (!eligibleKeys.includes(gameState.player1DeckKey)) {
    gameState.player1DeckKey = eligibleKeys[0];
  }
  if (!eligibleKeys.includes(gameState.player2DeckKey) || (eligibleKeys.length > 1 && gameState.player2DeckKey === gameState.player1DeckKey)) {
    gameState.player2DeckKey = eligibleKeys.find(k => k !== gameState.player1DeckKey) || eligibleKeys[0];
  }

  if (box) {
    box.innerHTML = eligibleKeys.map(deckKey => {
      const safeKey = deckKey.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
      return buildDeckOptionCardHTML(deckKey, false, `openDeckDetailSubmenu('${safeKey}', 'player')`, true);
    }).join('');
  }

  if (oppBox) {
    oppBox.innerHTML = eligibleKeys.map(deckKey => {
      const safeKey = deckKey.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
      return buildDeckOptionCardHTML(deckKey, false, `openDeckDetailSubmenu('${safeKey}', 'opponent')`, true);
    }).join('');
  }

  if (oppSelect) {
    oppSelect.innerHTML = eligibleKeys.map(deckKey => {
      const recipe = DECK_RECIPES[deckKey];
      const heroCard = CARDS_DATA[recipe.hero] || CARDS_BY_NAME[(recipe.hero || "").replace(/^Hero_/, '')];
      const heroName = heroCard ? heroCard.name : (recipe.hero || "").replace(/^Hero_/, '');
      const isOfficialDeck = getDeckOfficialStatus(deckKey, recipe);
      const selectedAttr = (deckKey === gameState.player2DeckKey) ? 'selected' : '';
      return `<option value="${deckKey.replace(/"/g, '&quot;')}" ${selectedAttr}>${isOfficialDeck ? '&#128737;&#65039;' : '&#129514;'} ${deckKey} (${heroName})</option>`;
    }).join('');
    if (gameState.player2DeckKey && eligibleKeys.includes(gameState.player2DeckKey)) {
      oppSelect.value = gameState.player2DeckKey;
    } else if (oppSelect.value) {
      gameState.player2DeckKey = oppSelect.value;
    }
  }

  if (typeof renderSinglePlayerVersusUI === 'function') {
    renderSinglePlayerVersusUI();
  }
}

function selectDeck(key) {
  if (!DECK_RECIPES[key]) return;
  const prevP1 = gameState.player1DeckKey;
  gameState.player1DeckKey = key;
  const allKeys = Object.keys(DECK_RECIPES);
  const keys = allKeys.filter(deckKey => {
    if (arenaIncludeCommunityDecks) return true;
    return getDeckOfficialStatus(deckKey, DECK_RECIPES[deckKey]);
  });
  const eligibleKeys = keys.length > 0 ? keys : allKeys;
  if (gameState.player2DeckKey === key && eligibleKeys.length > 1) {
    gameState.player2DeckKey = eligibleKeys.find(k => k !== key && k !== prevP1) || eligibleKeys.find(k => k !== key) || key;
  }
  renderDeckSelectionUI();
}

function selectOpponentDeck(key) {
  if (!DECK_RECIPES[key]) return;
  gameState.player2DeckKey = key;
}

async function loadSavedDecksFromLocalAndCloud() {
  // 1. Read from shared localStorage immediately
  try {
    const localCardsRaw = localStorage.getItem('lorefall_cards_v29');
    const localDecksRaw = localStorage.getItem('lorefall_saved_decks_v29');
    const parsedCards = localCardsRaw ? JSON.parse(localCardsRaw) : null;
    const parsedDecks = localDecksRaw ? JSON.parse(localDecksRaw) : null;
    syncDecksAndCards(parsedCards, parsedDecks);
  } catch (err) {
    console.warn("Could not read localStorage decks:", err);
    renderDeckSelectionUI();
  }

  // 2. Also fetch fresh cards + saved_decks from Supabase so standalone or fresh sessions have all Saved Decks
  try {
    const [cardsRes, decksRes] = await Promise.all([
      fetch(`${SUPABASE_URL_ARENA}/rest/v1/cards?select=*`, {
        headers: { apikey: SUPABASE_KEY_ARENA, Authorization: `Bearer ${SUPABASE_KEY_ARENA}` }
      }),
      fetch(`${SUPABASE_URL_ARENA}/rest/v1/saved_decks?select=*`, {
        headers: { apikey: SUPABASE_KEY_ARENA, Authorization: `Bearer ${SUPABASE_KEY_ARENA}` }
      })
    ]);

    const cloudCards = cardsRes.ok ? await cardsRes.json() : null;
    const cloudDecksRows = decksRes.ok ? await decksRes.json() : null;
    let cloudDecksMap = null;
    if (Array.isArray(cloudDecksRows) && cloudDecksRows.length > 0) {
      cloudDecksMap = {};
      cloudDecksRows.forEach(row => {
        let cleanCards = row.cards || {};
        let isOff = null;
        if (cleanCards._meta && cleanCards._meta.isOfficial !== undefined) {
          isOff = Boolean(cleanCards._meta.isOfficial);
          const { _meta, ...rest } = cleanCards;
          cleanCards = rest;
        } else if (row.is_official !== undefined && row.is_official !== null) {
          isOff = Boolean(row.is_official);
        } else {
          isOff = getDeckOfficialStatus(row.name, row);
        }
        cloudDecksMap[row.name] = {
          heroId: row.hero_id,
          creator: row.creator,
          date: row.date,
          cards: cleanCards,
          isOfficial: isOff
        };
      });
    }
    if (cloudCards || cloudDecksMap) {
      syncDecksAndCards(cloudCards, cloudDecksMap);
    }
  } catch (err) {
    console.warn("Supabase sync in Arena skipped:", err);
  }
}

// Logged-in profile state & Arena Supabase client
let currentLoggedInUser = localStorage.getItem('lorefall_user') || '';
let arenaRealtimeClient = null;

function getArenaRealtimeClient() {
  if (!arenaRealtimeClient && window.supabase && SUPABASE_URL_ARENA && SUPABASE_KEY_ARENA) {
    try {
      arenaRealtimeClient = window.supabase.createClient(SUPABASE_URL_ARENA, SUPABASE_KEY_ARENA);
    } catch (e) {
      console.warn("Failed to init Supabase client in Arena:", e);
    }
  }
  return arenaRealtimeClient;
}

let onlineSession = {
  active: false,
  role: null, // 'HOST' or 'CHALLENGER'
  gametype: '1V1', // '1V1', 'FFA', or 'TEAMS'
  roomCode: '',
  password: '',
  channel: null,
  myPlayerIndex: 0,
  myUsername: '',
  hostInfo: null,
  challengerInfo: null,
  lobbyPlayers: [null, null, null, null],
  stagingState: null
};

function getPlayerDomPrefix(pIdx) {
  if (pIdx === getBottomPrimaryIndex()) return 'p1';
  if (isTeamsMode()) {
    if (pIdx === getBottomPartnerIndex()) return 'p1b';
    if (pIdx === getTopPartnerIndex()) return 'p2b';
  }
  return 'p2';
}

function getPlayerBoardZonePrefix(pIdx) {
  return isSameTeam(pIdx, getBottomPrimaryIndex()) ? 'p1' : 'p2';
}

// Listen for instant postMessage sync from parent index.html and storage events
window.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'LOREFALL_SYNC') {
    if (e.data.currentUser !== undefined) {
      currentLoggedInUser = e.data.currentUser || '';
      checkOnlineAuthAndRender();
    }
    syncDecksAndCards(e.data.cards, e.data.savedDecks);
    renderOnlineDeckOptions();
  }
  if (e.data && e.data.type === 'LOREFALL_AUDIO_SYNC') {
    if (typeof AudioManager !== 'undefined') {
      try {
        const vBgm = localStorage.getItem('lorefall_vol_bgm');
        if (vBgm !== null) AudioManager.bgmVolume = parseFloat(vBgm);
        const vClick = localStorage.getItem('lorefall_vol_click');
        if (vClick !== null) AudioManager.clickVolume = parseFloat(vClick);
        const vHover = localStorage.getItem('lorefall_vol_hover');
        if (vHover !== null) AudioManager.hoverVolume = parseFloat(vHover);
        const mBgm = localStorage.getItem('lorefall_mute_bgm');
        if (mBgm !== null) AudioManager.bgmMuted = mBgm === 'true';
        const mClick = localStorage.getItem('lorefall_mute_click');
        if (mClick !== null) AudioManager.clickMuted = mClick === 'true';
        const mHover = localStorage.getItem('lorefall_mute_hover');
        if (mHover !== null) AudioManager.hoverMuted = mHover === 'true';
        AudioManager.updateBGMVolume();
        AudioManager.syncUI();
      } catch (err) {}
    }
  }
});

window.addEventListener('storage', (e) => {
  if (e.key && (e.key.startsWith('lorefall_vol_') || e.key.startsWith('lorefall_mute_'))) {
    if (typeof AudioManager !== 'undefined') {
      try {
        const vBgm = localStorage.getItem('lorefall_vol_bgm');
        if (vBgm !== null) AudioManager.bgmVolume = parseFloat(vBgm);
        const vClick = localStorage.getItem('lorefall_vol_click');
        if (vClick !== null) AudioManager.clickVolume = parseFloat(vClick);
        const vHover = localStorage.getItem('lorefall_vol_hover');
        if (vHover !== null) AudioManager.hoverVolume = parseFloat(vHover);
        const mBgm = localStorage.getItem('lorefall_mute_bgm');
        if (mBgm !== null) AudioManager.bgmMuted = mBgm === 'true';
        const mClick = localStorage.getItem('lorefall_mute_click');
        if (mClick !== null) AudioManager.clickMuted = mClick === 'true';
        const mHover = localStorage.getItem('lorefall_mute_hover');
        if (mHover !== null) AudioManager.hoverMuted = mHover === 'true';
        AudioManager.updateBGMVolume();
        AudioManager.syncUI();
      } catch (err) {}
    }
  }
  if (e.key === 'lorefall_saved_decks_v29' || e.key === 'lorefall_cards_v29') {
    try {
      const localCards = JSON.parse(localStorage.getItem('lorefall_cards_v29') || 'null');
      const localDecks = JSON.parse(localStorage.getItem('lorefall_saved_decks_v29') || 'null');
      syncDecksAndCards(localCards, localDecks);
      renderOnlineDeckOptions();
    } catch (err) {}
  }
  if (e.key === 'lorefall_user') {
    currentLoggedInUser = localStorage.getItem('lorefall_user') || '';
    checkOnlineAuthAndRender();
  }
});

let currentMenuCategory = 'SINGLE';
let selectedTutorialMode = 'TUTORIAL';

function showMainMenu() {
  document.getElementById('menu-screen')?.classList.remove('deck-select-mode');
  if (typeof AudioManager !== 'undefined' && AudioManager.stopBGM) AudioManager.stopBGM();
  if (typeof toggleMobileHandDrawer === 'function') toggleMobileHandDrawer(false);
  const combatLog = document.getElementById('combat-log-box');
  if (combatLog) combatLog.style.display = 'none';

  const mainMenu = document.getElementById('arena-main-menu');
  const panelSingle = document.getElementById('cat-panel-single');
  const panelMulti = document.getElementById('cat-panel-multi');
  const panelTut = document.getElementById('cat-panel-tut');

  if (mainMenu) {
    mainMenu.classList.remove('menu-hidden');
    mainMenu.style.removeProperty('display');
    mainMenu.style.display = 'flex';
  }
  if (panelSingle) {
    panelSingle.style.setProperty('display', 'none', 'important');
    panelSingle.classList.add('menu-hidden');
  }
  if (panelMulti) {
    panelMulti.style.setProperty('display', 'none', 'important');
    panelMulti.classList.add('menu-hidden');
  }
  if (panelTut) {
    panelTut.style.setProperty('display', 'none', 'important');
    panelTut.classList.add('menu-hidden');
  }

  if (onlineSession.active) {
    cancelOnlineSession(true);
  }
}

function openMenuSubmenu(cat) {
  const menuScreenEl = document.getElementById('menu-screen');
  if (menuScreenEl) menuScreenEl.classList.remove('deck-select-mode');
  const mainMenu = document.getElementById('arena-main-menu');
  if (mainMenu) {
    mainMenu.style.setProperty('display', 'none', 'important');
    mainMenu.classList.add('menu-hidden');
  }

  currentMenuCategory = cat;

  const panelSingle = document.getElementById('cat-panel-single');
  const panelMulti = document.getElementById('cat-panel-multi');
  const panelTut = document.getElementById('cat-panel-tut');
  
  if (panelSingle) {
    if (cat === 'SINGLE') {
      panelSingle.style.removeProperty('display');
      panelSingle.style.display = 'flex';
      panelSingle.classList.remove('menu-hidden');
    } else {
      panelSingle.style.setProperty('display', 'none', 'important');
      panelSingle.classList.add('menu-hidden');
    }
  }
  if (panelMulti) {
    if (cat === 'MULTI') {
      panelMulti.style.removeProperty('display');
      panelMulti.style.display = 'flex';
      panelMulti.classList.remove('menu-hidden');
    } else {
      panelMulti.style.setProperty('display', 'none', 'important');
      panelMulti.classList.add('menu-hidden');
    }
  }
  if (panelTut) {
    if (cat === 'TUTORIAL') {
      panelTut.style.removeProperty('display');
      panelTut.style.display = 'flex';
      panelTut.classList.remove('menu-hidden');
    } else {
      panelTut.style.setProperty('display', 'none', 'important');
      panelTut.classList.add('menu-hidden');
    }
  }

  if (cat === 'MULTI') {
    setGameMode('ONLINE');
  } else if (cat === 'TUTORIAL') {
    setGameMode(selectedTutorialMode);
  } else {
    setSinglePlayerStep('MODE');
  }
}

function selectMenuCategory(cat) {
  openMenuSubmenu(cat);
}

let currentSinglePlayerStep = 'MODE';
let selectedSinglePlayerMode = 'AI';

function setSinglePlayerStep(step) {
  currentSinglePlayerStep = step;
  const menuScreenEl = document.getElementById('menu-screen');
  if (menuScreenEl) {
    menuScreenEl.classList.toggle('deck-select-mode', step === 'PLAYER_DECK' || step === 'OPPONENT_DECK');
  }
  const stepIds = {
    MODE: 'sp-step-mode',
    DIFFICULTY: 'sp-step-difficulty',
    PLAYER_DECK: 'sp-step-player-deck',
    OPPONENT_DECK: 'sp-step-opponent-deck',
    VERSUS: 'sp-step-versus'
  };
  Object.entries(stepIds).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (key === step) {
      el.style.display = 'flex';
      el.classList.remove('sp-step-enter');
      void el.offsetWidth;
      el.classList.add('sp-step-enter');
    } else {
      el.style.display = 'none';
      el.classList.remove('sp-step-enter');
    }
  });

  const isSandbox = (selectedSinglePlayerMode === 'TEST');
  const titleMap = {
    MODE: '⚔️ Single Player',
    DIFFICULTY: '⚔️ Choose AI Difficulty',
    PLAYER_DECK: '⚔️ Single Player',
    OPPONENT_DECK: '⚔️ Single Player',
    VERSUS: '⚔️ Matchup Ready'
  };
  const titleEl = document.getElementById('sp-header-title');
  if (titleEl) titleEl.innerText = titleMap[step] || '⚔️ Single Player';

  const backLabelEl = document.getElementById('sp-back-label');
  if (backLabelEl) backLabelEl.innerText = (step === 'MODE') ? 'Back to Main Menu' : 'Back';

  const stepOrder = isSandbox ? ['MODE', 'PLAYER_DECK', 'OPPONENT_DECK', 'VERSUS'] : ['MODE', 'DIFFICULTY', 'PLAYER_DECK', 'OPPONENT_DECK', 'VERSUS'];
  const stepNum = Math.max(1, stepOrder.indexOf(step) + 1);
  const pillEl = document.getElementById('sp-step-indicator');
  if (pillEl) pillEl.innerText = `Step ${stepNum} of ${stepOrder.length}`;

  if (step === 'PLAYER_DECK' || step === 'OPPONENT_DECK') {
    renderDeckSelectionUI();
    if (step === 'OPPONENT_DECK') {
      const banner = document.getElementById('sp-selected-player-banner');
      if (banner) {
        const p1Key = gameState.player1DeckKey;
        const p1Recipe = DECK_RECIPES[p1Key];
        const p1Hero = p1Recipe ? (CARDS_DATA[p1Recipe.hero] || CARDS_BY_NAME[(p1Recipe.hero || "").replace(/^Hero_/, '')]) : null;
        const p1HeroName = p1Hero ? p1Hero.name : ((p1Recipe?.hero || "").replace(/^Hero_/, '') || "Hero");
        banner.innerHTML = `
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span style="color:#34d399; font-weight:800;">✓ YOUR DECK LOCKED IN:</span>
            <strong style="color:var(--gold);">${p1Key}</strong>
            <span style="color:#94a3b8; font-size:0.8rem;">(Hero: ${p1HeroName})</span>
          </div>
          <button class="btn btn-secondary" onclick="setSinglePlayerStep('PLAYER_DECK')" style="padding:4px 12px; font-size:0.75rem;">Change</button>
        `;
      }
    }
  } else if (step === 'VERSUS') {
    renderSinglePlayerVersusUI();
  }
}

function goBackSinglePlayerStep() {
  if (currentSinglePlayerStep === 'MODE') {
    showMainMenu();
  } else if (currentSinglePlayerStep === 'DIFFICULTY') {
    setSinglePlayerStep('MODE');
  } else if (currentSinglePlayerStep === 'PLAYER_DECK') {
    setSinglePlayerStep(selectedSinglePlayerMode === 'TEST' ? 'MODE' : 'DIFFICULTY');
  } else if (currentSinglePlayerStep === 'OPPONENT_DECK') {
    setSinglePlayerStep('PLAYER_DECK');
  } else if (currentSinglePlayerStep === 'VERSUS') {
    setSinglePlayerStep('OPPONENT_DECK');
  } else {
    showMainMenu();
  }
}

function chooseSinglePlayerMode(mode) {
  selectedSinglePlayerMode = mode;
  setSinglePlayerMode(mode);
  if (mode === 'TEST') {
    setSinglePlayerStep('PLAYER_DECK');
  } else {
    setSinglePlayerStep('DIFFICULTY');
  }
}

function chooseSinglePlayerDifficulty(diff) {
  setAIDifficulty(diff);
  setSinglePlayerStep('PLAYER_DECK');
}

async function openDeckDetailSubmenu(deckKey, targetRole = 'player') {
  const recipe = DECK_RECIPES[deckKey];
  if (!recipe) return;

  const heroCard = CARDS_DATA[recipe.hero] || CARDS_BY_NAME[(recipe.hero || "").replace(/^Hero_/, '')];
  const heroName = heroCard ? heroCard.name : (recipe.hero || "Unknown Hero").replace(/^Hero_/, '');
  const faction = heroCard ? (heroCard.faction || "Factionless") : "Custom";
  const heroClass = heroCard ? (heroCard.heroClass || heroCard.unitClass || "") : "";
  const heroRace = heroCard ? (heroCard.race || "") : "";
  const totalCards = (recipe.cards || []).reduce((sum, item) => sum + (item.count || 0), 0);
  const isOfficialDeck = getDeckOfficialStatus(deckKey, recipe);

  let factionColor = "#94a3b8";
  if (/Crusader/i.test(faction) || /Crusader/i.test(deckKey)) factionColor = "#38bdf8";
  else if (/Dominion/i.test(faction) || /Dominion/i.test(deckKey)) factionColor = "#f43f5e";
  else if (/Rootbound/i.test(faction) || /Rootbound/i.test(deckKey)) factionColor = "#10b981";
  else if (/Hollowed/i.test(faction) || /Hollowed/i.test(deckKey)) factionColor = "#a855f7";

  const heroArtUrl = (heroCard && hasCardArt(heroCard)) ? getCardArtUrl(heroCard) : null;
  const safeHeroName = (heroName || "").replace(/'/g, "\\'");
  const heroArtHTML = heroArtUrl
    ? `<div class="deck-detail-art-col"><img class="deck-detail-hero-img ${getCardImgFadeClass(heroArtUrl)}" src="${heroArtUrl}" alt="${safeHeroName}" decoding="async" onload="markCardImgLoaded(this)" onerror="if(!this.dataset.triedRawFallback){handleCardArtError('${safeHeroName}', this);}else{this.parentElement.style.display='none';}"></div>`
    : '';

  const manaVal = heroCard && heroCard.mana !== undefined ? heroCard.mana : '-';
  const hpVal = heroCard && heroCard.health !== undefined ? heroCard.health : '-';
  const powVal = heroCard && heroCard.power !== undefined ? heroCard.power : '-';
  const dexVal = heroCard && heroCard.dexterity !== undefined ? heroCard.dexterity : '-';
  const heroAbilities = (heroCard && heroCard.abilities && heroCard.abilities.trim())
    ? heroCard.abilities.trim().replace(/\n/g, '<br>')
    : '<span style="color:#64748b; font-style:italic;">No printed Hero ability.</span>';

  const recToks = getDeckRecipeTokens(recipe);
  const tokensHTML = recToks.length > 0
    ? `<div class="deck-detail-tokens"><span style="color:#f59e0b; font-weight:700;">Tokens:</span> ${recToks.map(t => `<span class="deck-detail-token-pill">${t.name || t["Card Name"]}</span>`).join('')}</div>`
    : '';

  const bodyHTML = `
    <div class="deck-detail-submenu-wrap">
      ${heroArtHTML}
      <div class="deck-detail-info-col">
        <div class="deck-detail-badges">
          <span class="deck-detail-faction-pill" style="color:${factionColor}; border-color:${factionColor}66;">${faction}</span>
          <span class="deck-detail-type-pill ${isOfficialDeck ? 'official' : 'community'}">${isOfficialDeck ? '🛡️ Official' : '🧪 Community'}</span>
          <span class="deck-detail-count-pill">${totalCards} Cards</span>
        </div>
        <div class="deck-detail-title">${deckKey}</div>
        <div class="deck-detail-meta">Hero: <strong>${heroName}</strong>${heroRace || heroClass ? ` (${[heroRace, heroClass].filter(Boolean).join(' ')})` : ''} • ${recipe.creator ? 'By ' + recipe.creator : 'Saved Deck'}</div>
        <div class="deck-detail-hero-stats">
          <span class="dd-stat dd-mana">💧 Mana: <strong>${manaVal}</strong></span>
          <span class="dd-stat dd-hp">❤️ HP: <strong>${hpVal}</strong></span>
          <span class="dd-stat dd-pow">💥 Power: <strong>${powVal}</strong></span>
          <span class="dd-stat dd-dex">⚡ Dex: <strong>${dexVal}</strong></span>
        </div>
        <div class="deck-detail-ability-box">
          <div class="deck-detail-ability-label">Hero Ability</div>
          <div class="deck-detail-ability-text">${heroAbilities}</div>
        </div>
        ${tokensHTML}
      </div>
    </div>
  `;

  const modalBox = document.getElementById('modal-content');
  if (modalBox) modalBox.classList.add('wide-modal');
  let confirmed = false;
  try {
    confirmed = await showModalAsync(
      targetRole === 'opponent' ? "Opponent Deck Details" : "Deck Details",
      bodyHTML,
      [
        { text: "✓ Use This Deck", value: true, color: "#059669" },
        { text: "← Back", value: false }
      ]
    );
  } finally {
    if (modalBox) modalBox.classList.remove('wide-modal');
  }
  if (!confirmed) return;
  if (targetRole === 'opponent') chooseOpponentDeck(deckKey);
  else choosePlayerDeck(deckKey);
}

function choosePlayerDeck(key) {
  selectDeck(key);
  setSinglePlayerStep('OPPONENT_DECK');
}

function chooseOpponentDeck(key) {
  selectOpponentDeck(key);
  setSinglePlayerStep('VERSUS');
}

function renderSinglePlayerVersusUI() {
  const row = document.getElementById('sp-versus-cards-row');
  if (!row) return;
  const p1Key = gameState.player1DeckKey;
  const p2Key = gameState.player2DeckKey;
  const isSandbox = (selectedSinglePlayerMode === 'TEST' || gameState.gameMode === 'TEST');
  const diffLabel = (gameState.aiDifficulty || 'MEDIUM').charAt(0) + (gameState.aiDifficulty || 'MEDIUM').slice(1).toLowerCase();
  const modePillText = isSandbox ? '🛠️ Sandbox (Pass & Play)' : `⚔️ Standard • ${diffLabel} AI`;

  row.innerHTML = `
    <div class="sp-versus-slot">
      <div class="sp-versus-card-label">Your Deck</div>
      ${buildDeckOptionCardHTML(p1Key, true, '')}
    </div>
    <div class="sp-versus-center">
      <div class="sp-vs-badge">VS</div>
      <div class="sp-versus-mode-pill">${modePillText}</div>
    </div>
    <div class="sp-versus-slot">
      <div class="sp-versus-card-label is-opp">Opponent's Deck</div>
      ${buildDeckOptionCardHTML(p2Key, true, '')}
    </div>
  `;
}

function setSinglePlayerMode(mode) {
  selectedSinglePlayerMode = mode;
  setGameMode(mode);
  const btnStd = document.getElementById('btn-sp-standard');
  const btnSbx = document.getElementById('btn-sp-sandbox');
  if (btnStd) btnStd.classList.toggle('active', mode === 'AI');
  if (btnSbx) btnSbx.classList.toggle('active', mode === 'TEST');

  const startBtn = document.getElementById('btn-start-battle');
  if (startBtn) {
    if (mode === 'TEST') {
      startBtn.innerText = "🛠️ Begin Sandbox Battle";
      startBtn.style.background = 'linear-gradient(135deg, #0284c7, #0369a1)';
      startBtn.style.borderColor = '#38bdf8';
      startBtn.style.boxShadow = '0 0 16px rgba(56, 189, 248, 0.4)';
    } else {
      startBtn.innerText = "⚔️ Begin Battle";
      startBtn.style.background = '';
      startBtn.style.borderColor = '';
      startBtn.style.boxShadow = '';
    }
  }
}

function setTutorialSelection(mode) {
  selectedTutorialMode = mode;
  const qCard = document.getElementById('card-tut-quick');
  const idCard = document.getElementById('card-tut-indepth');
  if (qCard) qCard.classList.toggle('active', mode === 'TUTORIAL');
  if (idCard) idCard.classList.toggle('active', mode === 'INDEPTH_TUTORIAL');

  const btn = document.getElementById('btn-start-tut-launch');
  if (btn) {
    if (mode === 'TUTORIAL') {
      btn.innerText = "⚡ Start Quickstart Tutorial";
      btn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
      btn.style.borderColor = '#fbbf24';
      btn.style.boxShadow = '0 0 20px rgba(245, 158, 11, 0.4)';
    } else {
      btn.innerText = "📖 Start In-Depth Battle Tutorial";
      btn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
      btn.style.borderColor = '#34d399';
      btn.style.boxShadow = '0 0 20px rgba(16, 185, 129, 0.4)';
    }
  }
  setGameMode(mode);
}

function startSelectedTutorial() {
  setGameMode(selectedTutorialMode);
  startGame();
}

function adjustSandboxResource(pIdx, type, delta) {
  const targetIdx = (gameState.gameMode === "TEST" && pIdx === 0 && gameState.activePlayerIndex === 1) ? 1 : pIdx;
  const p = gameState.players[targetIdx];
  if (!p) return;
  if (type === 'mana') {
    p.manaPool = Math.max(0, (p.manaPool || 0) + delta);
    addLogEntry(`[SANDBOX] ${p.name} Mana set to ${p.manaPool}`);
  } else if (type === 'gold') {
    p.gold = Math.max(0, (p.gold || 0) + delta);
    addLogEntry(`[SANDBOX] ${p.name} Gold set to ${p.gold}`);
  }
  renderAll();
}

function promptSetSandboxResource(pIdx, type) {
  const targetIdx = (gameState.gameMode === "TEST" && pIdx === 0 && gameState.activePlayerIndex === 1) ? 1 : pIdx;
  const p = gameState.players[targetIdx];
  if (!p) return;
  const current = (type === 'mana') ? p.manaPool : p.gold;
  const label = (type === 'mana') ? "Mana Pool" : "Gold Tokens";
  const valStr = prompt(`[Sandbox Mode - ${p.name}] Enter new ${label} value:`, current);
  if (valStr !== null) {
    const parsed = parseInt(valStr, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      if (type === 'mana') p.manaPool = parsed;
      else p.gold = parsed;
      addLogEntry(`[SANDBOX] ${p.name} ${label} manually set to ${parsed}`);
      renderAll();
    }
  }
}

function refillSandboxResources(pIdx) {
  const targetIdx = (gameState.gameMode === "TEST" && pIdx === 0 && gameState.activePlayerIndex === 1) ? 1 : pIdx;
  const p = gameState.players[targetIdx];
  if (!p) return;
  p.manaPool = 99;
  p.gold = 99;
  addLogEntry(`[SANDBOX] Refilled ${p.name} Mana and Gold to 99!`);
  renderAll();
}

function setGameMode(mode) {
  gameState.gameMode = mode;
  document.body.classList.toggle('test-mode', mode === 'TEST');

  const btnAi = document.getElementById('btn-mode-ai');
  if (btnAi) btnAi.classList.toggle('active', mode === 'AI');
  const btnPvp = document.getElementById('btn-mode-pvp');
  if (btnPvp) btnPvp.classList.toggle('active', mode === 'ONLINE');
  const btnTest = document.getElementById('btn-mode-test');
  if (btnTest) btnTest.classList.toggle('active', mode === 'TEST');

  const tutBtn = document.getElementById('btn-mode-tutorial');
  if (tutBtn) tutBtn.classList.toggle('active', mode === 'TUTORIAL');
  const indepthBtn = document.getElementById('btn-mode-indepth');
  if (indepthBtn) indepthBtn.classList.toggle('active', mode === 'INDEPTH_TUTORIAL');

  const startBtn = document.getElementById('btn-start-battle');
  const onlinePanel = document.getElementById('online-multiplayer-panel');

  if (mode === 'ONLINE') {
    if (onlinePanel) onlinePanel.style.display = 'flex';
    checkOnlineAuthAndRender();
  } else if (mode === 'TUTORIAL' || mode === 'INDEPTH_TUTORIAL') {
    if (onlinePanel) onlinePanel.style.display = 'none';
    if (onlineSession.active) cancelOnlineSession(true);
  } else if (mode === 'TEST') {
    if (startBtn) {
      startBtn.innerText = "🛠️ Begin Sandbox Battle";
      startBtn.style.background = 'linear-gradient(135deg, #0284c7, #0369a1)';
      startBtn.style.borderColor = '#38bdf8';
      startBtn.style.boxShadow = '0 0 16px rgba(56, 189, 248, 0.4)';
    }
    if (onlinePanel) onlinePanel.style.display = 'none';
    if (onlineSession.active) cancelOnlineSession(true);
  } else {
    if (startBtn) {
      startBtn.innerText = "⚔️ Begin Battle";
      startBtn.style.background = '';
      startBtn.style.borderColor = '';
      startBtn.style.boxShadow = '';
    }
    if (onlinePanel) onlinePanel.style.display = 'none';
    if (onlineSession.active) cancelOnlineSession(true);
  }
}

function setAIDifficulty(diff) {
  gameState.aiDifficulty = diff;
  document.getElementById('btn-diff-easy').classList.toggle('active', diff === 'EASY');
  document.getElementById('btn-diff-medium').classList.toggle('active', diff === 'MEDIUM');
  document.getElementById('btn-diff-hard').classList.toggle('active', diff === 'HARD');
}

function switchOnlineTab(tab) {
  const hostForm = document.getElementById('online-host-form');
  const joinForm = document.getElementById('online-join-form');
  const btnHost = document.getElementById('btn-subtab-host');
  const btnJoin = document.getElementById('btn-subtab-join');
  const stagingBox = document.getElementById('online-staging-box');

  if (stagingBox) stagingBox.style.display = 'none';

  if (tab === 'HOST') {
    if (hostForm) hostForm.style.display = 'flex';
    if (joinForm) joinForm.style.display = 'none';
    if (btnHost) btnHost.classList.add('active');
    if (btnJoin) btnJoin.classList.remove('active');
  } else {
    if (hostForm) hostForm.style.display = 'none';
    if (joinForm) joinForm.style.display = 'flex';
    if (btnHost) btnHost.classList.remove('active');
    if (btnJoin) btnJoin.classList.add('active');
  }
}

function renderOnlineDeckOptions() {
  const hostSelect = document.getElementById('online-host-deck-select');
  const joinSelect = document.getElementById('online-join-deck-select');
  const keys = Object.keys(DECK_RECIPES);
  if (!keys.length) return;

  const optionsHTML = keys.map(k => {
    const r = DECK_RECIPES[k];
    const heroCard = CARDS_DATA[r.hero] || CARDS_BY_NAME[(r.hero || "").replace(/^Hero_/, '')];
    const heroName = heroCard ? heroCard.name : (r.hero || "").replace(/^Hero_/, '');
    const cardCount = (r.cards || []).reduce((s, c) => s + (c.count || 0), 0);
    return `<option value="${k.replace(/"/g, '&quot;')}">${k} — Hero: ${heroName} (${cardCount} Cards)</option>`;
  }).join('');

  if (hostSelect) {
    const prev = hostSelect.value;
    hostSelect.innerHTML = optionsHTML;
    if (keys.includes(gameState.player1DeckKey)) hostSelect.value = gameState.player1DeckKey;
    else if (keys.includes(prev)) hostSelect.value = prev;
  }
  if (joinSelect) {
    const prev = joinSelect.value;
    joinSelect.innerHTML = optionsHTML;
    if (keys.includes(prev)) joinSelect.value = prev;
  }
}

function checkOnlineAuthAndRender() {
  const user = currentLoggedInUser || localStorage.getItem('lorefall_user') || '';
  const loginReq = document.getElementById('online-login-required-msg');
  const loggedInCont = document.getElementById('online-logged-in-container');
  const userBadge = document.getElementById('online-user-badge');

  if (!user) {
    if (loginReq) loginReq.style.display = 'flex';
    if (loggedInCont) loggedInCont.style.display = 'none';
  } else {
    if (loginReq) loginReq.style.display = 'none';
    if (loggedInCont) loggedInCont.style.display = 'flex';
    if (userBadge) userBadge.innerText = 'Profile: ' + user;
    renderOnlineDeckOptions();
    const codeInput = document.getElementById('online-host-room-code');
    if (codeInput && !codeInput.value) {
      codeInput.value = user.toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);
    }
  }
}

function requestParentAuthModal() {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'OPEN_AUTH_MODAL', message: 'Please log in to host or join an online session.' }, '*');
  } else {
    showToast("Please log in with your profile.", true);
  }
}

function sanitizeRoomCode(code) {
  return (code || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

function getCardDataForDeck(deckKey) {
  const r = DECK_RECIPES[deckKey];
  if (!r) return null;
  return CARDS_DATA[r.hero] || CARDS_BY_NAME[(r.hero || "").replace(/^Hero_/, '')] || null;
}

function sendOnlineBroadcast(payload) {
  if (!onlineSession.channel) return;
  try {
    onlineSession.channel.send({
      type: 'broadcast',
      event: 'online_event',
      payload: payload
    });
  } catch (err) {
    console.warn("Online broadcast error:", err);
  }
}

function setOnlineGametype(type) {
  onlineSession.gametype = type;
  const b1 = document.getElementById('btn-mp-type-1v1');
  const bFfa = document.getElementById('btn-mp-type-ffa');
  const bTeams = document.getElementById('btn-mp-type-teams');
  if (b1) b1.classList.toggle('active', type === '1V1');
  if (bFfa) bFfa.classList.toggle('active', type === 'FFA');
  if (bTeams) bTeams.classList.toggle('active', type === 'TEAMS');

  const desc = document.getElementById('online-gametype-desc');
  if (desc) {
    if (type === 'FFA') {
      desc.innerHTML = `<strong style="color:#fbbf24;">Free For All (4 Players Max):</strong> Every player for themselves! You may target different opponents across your 3 Strikes. Last Hero standing wins!`;
    } else if (type === 'TEAMS') {
      desc.innerHTML = `<strong style="color:#c084fc;">Teams 2v2 (2 Teams of 2):</strong> Teammates take simultaneous turns, share a 3-slot Battle Zone &amp; Bench, and each have their own Support Zone, Hero &amp; Mana/Gold pools!`;
    } else {
      desc.innerHTML = `Classic 1v1 head-to-head battle between 2 players.`;
    }
  }
}

function getMaxPlayersForGametype(type) {
  return (type === 'FFA' || type === 'TEAMS') ? 4 : 2;
}

function showOnlineStaging(state) {
  onlineSession.stagingState = state;
  const hostForm = document.getElementById('online-host-form');
  const joinForm = document.getElementById('online-join-form');
  const subtabsRow = document.getElementById('online-subtabs-row');
  const stagingBox = document.getElementById('online-staging-box');
  const header = document.getElementById('online-staging-header');
  const launchBtn = document.getElementById('btn-online-launch');
  const fillBotsBtn = document.getElementById('btn-online-fill-bots');
  const swapTeamsBtn = document.getElementById('btn-online-swap-teams');

  if (!stagingBox) return;

  if (hostForm) hostForm.style.display = 'none';
  if (joinForm) joinForm.style.display = 'none';
  if (subtabsRow) subtabsRow.style.display = 'none';
  stagingBox.style.display = 'flex';

  const gType = onlineSession.gametype || '1V1';
  const maxP = getMaxPlayersForGametype(gType);
  const modeLabel = gType === 'TEAMS' ? 'Teams (2v2)' : (gType === 'FFA' ? 'Free For All (4P)' : '1v1 Duel');

  for (let i = 0; i < 4; i++) {
    const cardEl = document.getElementById(`staging-card-p${i + 1}`);
    const roleEl = document.getElementById(`staging-p${i + 1}-role`);
    const nameEl = document.getElementById(`staging-p${i + 1}-name`);
    const deckEl = document.getElementById(`staging-p${i + 1}-deck`);
    const heroEl = document.getElementById(`staging-p${i + 1}-hero`);
    if (!cardEl) continue;

    if (i >= maxP) {
      cardEl.style.display = 'none';
      continue;
    }
    cardEl.style.display = 'flex';

    if (gType === 'TEAMS') {
      const teamNum = i < 2 ? 1 : 2;
      const teamColor = teamNum === 1 ? '#38bdf8' : '#f43f5e';
      cardEl.style.borderColor = teamColor;
      if (roleEl) {
        roleEl.style.color = teamColor;
        roleEl.innerText = `Team ${teamNum} • Player ${i + 1}${i === 0 ? ' (Host)' : ''}`;
      }
    } else {
      const colors = ['#38bdf8', '#c084fc', '#fbbf24', '#fb7185'];
      cardEl.style.borderColor = colors[i];
      if (roleEl) {
        roleEl.style.color = colors[i];
        roleEl.innerText = `Player ${i + 1}${i === 0 ? ' (Host)' : ''}`;
      }
    }

    const slotInfo = onlineSession.lobbyPlayers && onlineSession.lobbyPlayers[i];
    if (slotInfo) {
      const isMe = (onlineSession.myPlayerIndex === i);
      nameEl.innerHTML = `${slotInfo.username}${isMe ? ' <span style="color:#10b981; font-size:0.75rem;">(You)</span>' : ''}${slotInfo.isAI ? ' <span style="color:#38bdf8; font-size:0.72rem;">[AI]</span>' : ''}`;
      deckEl.innerText = slotInfo.deckKey || '-';
      const hCard = getCardDataForDeck(slotInfo.deckKey);
      heroEl.innerText = "Hero: " + (hCard ? hCard.name : "Custom");
    } else {
      nameEl.innerText = state === 'JOIN_CONNECTING' ? "Connecting..." : "Waiting for Player...";
      deckEl.innerText = "-";
      heroEl.innerText = "-";
    }
  }

  const filledCount = (onlineSession.lobbyPlayers || []).slice(0, maxP).filter(Boolean).length;
  const readyToLaunch = (gType === 'FFA') ? (filledCount >= 3) : (filledCount === maxP);

  if (state === 'JOIN_CONNECTING') {
    header.innerHTML = `Connecting to <strong>${onlineSession.roomCode}</strong>...<br><span style="font-size:0.8rem; color:#cbd5e1; font-weight:normal;">Verifying password with Host...</span>`;
    if (launchBtn) launchBtn.style.display = 'none';
    if (fillBotsBtn) fillBotsBtn.style.display = 'none';
    if (swapTeamsBtn) swapTeamsBtn.style.display = 'none';
  } else {
    header.innerHTML = `Room <strong>${onlineSession.roomCode}</strong> &bull; <span style="color:#38bdf8;">${modeLabel}</span> (${filledCount}/${maxP} Players)`;
    if (onlineSession.role === 'HOST') {
      if (fillBotsBtn) {
        const hasEmpty = filledCount < maxP;
        fillBotsBtn.style.display = hasEmpty ? 'inline-block' : 'none';
      }
      if (swapTeamsBtn) {
        swapTeamsBtn.style.display = (gType === 'TEAMS' && filledCount >= 2) ? 'inline-block' : 'none';
      }
      if (launchBtn) {
        launchBtn.style.display = readyToLaunch ? 'inline-block' : 'none';
        launchBtn.innerText = `⚔️ Launch ${modeLabel}`;
      }
      if (!readyToLaunch) {
        header.innerHTML += `<br><span style="font-size:0.78rem; color:#cbd5e1; font-weight:normal;">Waiting for players to join with room code &amp; password (or click "Fill Open Slots with AI")...</span>`;
      }
    } else {
      if (launchBtn) launchBtn.style.display = 'none';
      if (fillBotsBtn) fillBotsBtn.style.display = 'none';
      if (swapTeamsBtn) swapTeamsBtn.style.display = 'none';
      header.innerHTML += `<br><span style="font-size:0.8rem; color:#38bdf8; font-weight:normal;">Connected as Player ${onlineSession.myPlayerIndex + 1}! Waiting for Host to launch match...</span>`;
    }
  }
}

function fillOnlineOpenSlotsWithBots() {
  if (onlineSession.role !== 'HOST') return;
  const gType = onlineSession.gametype || '1V1';
  const maxP = getMaxPlayersForGametype(gType);
  const allKeys = Object.keys(DECK_RECIPES);
  const officialKeys = allKeys.filter(k => getDeckOfficialStatus(k, DECK_RECIPES[k]));
  const deckPool = officialKeys.length > 0 ? officialKeys : allKeys;

  for (let i = 1; i < maxP; i++) {
    if (!onlineSession.lobbyPlayers[i]) {
      const botDeck = deckPool[i % deckPool.length] || deckPool[0];
      onlineSession.lobbyPlayers[i] = {
        username: `AI Bot ${i}`,
        deckKey: botDeck,
        deckData: DECK_RECIPES[botDeck],
        isAI: true
      };
    }
  }
  onlineSession.challengerInfo = onlineSession.lobbyPlayers[1];
  broadcastLobbySync();
  showOnlineStaging('PAIRED');
}

function cycleOnlineTeams() {
  if (onlineSession.role !== 'HOST' || onlineSession.gametype !== 'TEAMS') return;
  // Rotate slots 1, 2, 3 so Host (slot 0) can pair with any player
  const p1 = onlineSession.lobbyPlayers[1];
  const p2 = onlineSession.lobbyPlayers[2];
  const p3 = onlineSession.lobbyPlayers[3];
  onlineSession.lobbyPlayers[1] = p2;
  onlineSession.lobbyPlayers[2] = p3;
  onlineSession.lobbyPlayers[3] = p1;
  onlineSession.challengerInfo = onlineSession.lobbyPlayers[1];
  broadcastLobbySync();
  showOnlineStaging('PAIRED');
}

function broadcastLobbySync() {
  sendOnlineBroadcast({
    type: 'LOBBY_SYNC',
    gametype: onlineSession.gametype,
    lobbyPlayers: onlineSession.lobbyPlayers
  });
}

function startHostingOnlineRoom() {
  const user = currentLoggedInUser || localStorage.getItem('lorefall_user') || '';
  if (!user) {
    requestParentAuthModal();
    return;
  }

  const roomCodeInput = document.getElementById('online-host-room-code').value.trim();
  const passwordInput = document.getElementById('online-host-password').value.trim();
  const deckKey = document.getElementById('online-host-deck-select').value;

  if (!roomCodeInput) {
    showToast("Please enter a Room Code.", true);
    return;
  }
  if (!passwordInput) {
    showToast("Session Password is mandatory!", true);
    return;
  }
  if (!deckKey || !DECK_RECIPES[deckKey]) {
    showToast("Please select a valid Saved Deck.", true);
    return;
  }

  const client = getArenaRealtimeClient();
  if (!client) {
    showToast("Online multiplayer connection unavailable.", true);
    return;
  }

  if (onlineSession.channel) {
    onlineSession.channel.unsubscribe();
  }

  onlineSession.active = true;
  onlineSession.role = 'HOST';
  onlineSession.roomCode = roomCodeInput;
  onlineSession.password = passwordInput;
  onlineSession.myPlayerIndex = 0;
  onlineSession.myUsername = user;
  onlineSession.hostInfo = {
    username: user,
    deckKey: deckKey,
    deckData: DECK_RECIPES[deckKey],
    isAI: false
  };
  onlineSession.challengerInfo = null;
  onlineSession.lobbyPlayers = [onlineSession.hostInfo, null, null, null];

  const chanName = 'lorefall_room_' + sanitizeRoomCode(roomCodeInput);
  const chan = client.channel(chanName, {
    config: { broadcast: { self: false } }
  });
  onlineSession.channel = chan;

  chan.on('broadcast', { event: 'online_event' }, ({ payload }) => {
    handleHostNetworkEvent(payload);
  });

  chan.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      showOnlineStaging('HOST_WAITING');
    } else if (status === 'CHANNEL_ERROR') {
      showToast("Could not host room. Please try again.", true);
    }
  });
}

function joinOnlineRoom() {
  const user = currentLoggedInUser || localStorage.getItem('lorefall_user') || '';
  if (!user) {
    requestParentAuthModal();
    return;
  }

  const roomCodeInput = document.getElementById('online-join-room-code').value.trim();
  const passwordInput = document.getElementById('online-join-password').value.trim();
  const deckKey = document.getElementById('online-join-deck-select').value;

  if (!roomCodeInput) {
    showToast("Please enter the Host's Room Code.", true);
    return;
  }
  if (!passwordInput) {
    showToast("Session Password is mandatory!", true);
    return;
  }
  if (!deckKey || !DECK_RECIPES[deckKey]) {
    showToast("Please select a valid Saved Deck.", true);
    return;
  }

  const client = getArenaRealtimeClient();
  if (!client) {
    showToast("Online multiplayer connection unavailable.", true);
    return;
  }

  if (onlineSession.channel) {
    onlineSession.channel.unsubscribe();
  }

  onlineSession.active = true;
  onlineSession.role = 'CHALLENGER';
  onlineSession.roomCode = roomCodeInput;
  onlineSession.password = passwordInput;
  onlineSession.myPlayerIndex = 1;
  onlineSession.myUsername = user;
  onlineSession.challengerInfo = {
    username: user,
    deckKey: deckKey,
    deckData: DECK_RECIPES[deckKey],
    isAI: false
  };
  onlineSession.hostInfo = null;
  onlineSession.lobbyPlayers = [null, onlineSession.challengerInfo, null, null];

  const chanName = 'lorefall_room_' + sanitizeRoomCode(roomCodeInput);
  const chan = client.channel(chanName, {
    config: { broadcast: { self: false } }
  });
  onlineSession.channel = chan;

  chan.on('broadcast', { event: 'online_event' }, ({ payload }) => {
    handleChallengerNetworkEvent(payload);
  });

  chan.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      showOnlineStaging('JOIN_CONNECTING');
      sendOnlineBroadcast({
        type: 'JOIN_REQUEST',
        username: user,
        password: passwordInput,
        deckKey: deckKey,
        deckData: DECK_RECIPES[deckKey]
      });
    } else if (status === 'CHANNEL_ERROR') {
      showToast("Could not connect to room. Please try again.", true);
    }
  });
}

function handleCommonOnlineUIEvents(payload) {
  if (!payload || !payload.type) return false;
  if (payload.type === 'UI_PHASE_CHANGE') {
    if (payload.phaseName) {
      showToast("Phase Shift: " + payload.phaseName + " PHASE");
    }
    return true;
  }
  if (payload.type === 'UI_ACTION_SHOWCASE') {
    const actingPlayer = (gameState && gameState.players) ? gameState.players[payload.playerIndex] : null;
    const actingName = actingPlayer ? actingPlayer.name : 'Opponent';
    const myIdx = getLocalPlayerIndex();
    const isActor = (Number(payload.playerIndex) === Number(myIdx));
    if (onlineSession.role === 'HOST' && isActor) {
      // Local host already initiated this showcase locally; ignore echoed broadcast
      return true;
    }
    const cardTitle = payload.title || payload.card?.name;
    const localCard = (cardTitle ? (CARDS_BY_NAME[cardTitle] || CARDS_DATA[cardTitle] || CARDS_BY_NAME[cardTitle.toLowerCase()]) : null);
    const card = payload.card ? Object.assign({}, localCard || {}, payload.card) : (localCard || { name: cardTitle || 'Action', type: 'Action' });

    let resolvedTargetSlotId = null;
    if (payload.targetInfo) {
      const slotEl = getSlotElementForCardInfo(payload.targetInfo);
      if (slotEl && slotEl.id) resolvedTargetSlotId = slotEl.id;
    }
    if (!resolvedTargetSlotId && payload.targetSlotId) {
      resolvedTargetSlotId = payload.targetSlotId;
    }

    showActionShowcase({
      card: card,
      actionTag: isActor ? 'YOU PLAYED' : (payload.actionTag || `${actingName.toUpperCase()} ACTION`),
      title: cardTitle || card.name,
      description: payload.description,
      targetSlotId: resolvedTargetSlotId,
      playerIndex: payload.playerIndex
    });
    if (!isActor && typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) {
      AudioManager.playCardPlay();
    }
    return true;
  }
  if (payload.type === 'UI_SOUND') {
    if (typeof AudioManager !== 'undefined') {
      if (payload.sound === 'cardPlay' && AudioManager.playCardPlay) AudioManager.playCardPlay();
      else if (payload.sound === 'slash1' && AudioManager.playSlash1) AudioManager.playSlash1();
      else if (payload.sound === 'slash2' && AudioManager.playSlash2) AudioManager.playSlash2();
      else if (payload.sound === 'mana' && AudioManager.playManaPowerUp) AudioManager.playManaPowerUp();
      else if (payload.sound === 'gold' && AudioManager.playGold) AudioManager.playGold();
    }
    return true;
  }
  if (payload.type === 'UI_ABILITY_NARRATION') {
    if (typeof showAbilityNarrationBanner === 'function') showAbilityNarrationBanner();
    return true;
  }
  if (payload.type === 'UI_ACTION_SHOWCASE_ACK') {
    dismissActionShowcase(true);
    return true;
  }
  if (payload.type === 'UI_ROLL_FORCE_WIN') {
    window._onlineRollReadySet = new Set();
    performAnimatedRoll(payload.title, payload.text, null, payload.modifier, payload.targetVal, true, null, payload.rollerIndex, true);
    return true;
  }
  if (payload.type === 'UI_ROLL_PREPARE') {
    window._onlineRollReadySet = new Set();
    performAnimatedRoll(payload.title, payload.text, null, payload.modifier, payload.targetVal, payload.forceWin, payload.rollDetails, payload.rollerIndex, true);
    return true;
  }
  if (payload.type === 'UI_ROLL_TRIGGER') {
    if (typeof activeRollAnimationContext !== 'undefined' && activeRollAnimationContext && activeRollAnimationContext.startRoll) {
      activeRollAnimationContext.startRoll(payload.finalRoll, payload.rollDetails);
    }
    return true;
  }
  if (payload.type === 'UI_ROLL_CONTINUE_STATUS') {
    const cBtn = document.getElementById('roll-continue-btn') || document.querySelector('#modal-actions button');
    if (cBtn && !cBtn.disabled) {
      cBtn.innerText = "✓ Opponent Ready — Click Continue";
    }
    return true;
  }
  if (payload.type === 'UI_ROLL_CONTINUE_DONE') {
    window._onlineRollReadySet = new Set();
    if (typeof activeRollAnimationContext !== 'undefined' && activeRollAnimationContext && activeRollAnimationContext.finish) {
      activeRollAnimationContext.finish();
    }
    return true;
  }
  if (payload.type === 'UI_ROLL_ANIMATION') {
    window._onlineRollReadySet = new Set();
    if (typeof activeRollAnimationContext !== 'undefined' && activeRollAnimationContext && activeRollAnimationContext.startRoll) {
      activeRollAnimationContext.startRoll(payload.finalRoll, payload.rollDetails);
    } else {
      performAnimatedRoll(payload.title, payload.text, payload.finalRoll, payload.modifier, payload.targetVal, payload.forceWin, payload.rollDetails, payload.rollerIndex, true);
    }
    return true;
  }
  if (payload.type === 'UI_CLASH_MODAL_HIDE') {
    const cm = document.getElementById('clash-modal');
    if (cm) cm.style.display = 'none';
    return true;
  }
  if (payload.type === 'UI_BOARD_TARGET_REQUEST') {
    if (Number(payload.targetPlayerIndex) !== Number(getLocalPlayerIndex())) return true;
    const cm = document.getElementById('clash-modal');
    if (cm) cm.style.display = 'none';
    if (typeof dismissActionShowcase === 'function') dismissActionShowcase(true);
    const p = (gameState && gameState.players) ? gameState.players[payload.targetPlayerIndex] : null;
    if (p && typeof promptForBoardTarget === 'function') {
      const resolvedCard = (typeof CARDS_BY_NAME !== 'undefined' && payload.sourceCardName && CARDS_BY_NAME[payload.sourceCardName])
        ? CARDS_BY_NAME[payload.sourceCardName]
        : { name: payload.sourceCardName || 'Ability' };
      promptForBoardTarget(
        p,
        `Select a target for <strong>${payload.sourceCardName || 'Ability'}</strong>.`,
        (tP, tType, tSlot, tUnit) => {
          sendOnlineBroadcast({
            type: 'CLIENT_BOARD_TARGET_RESPONSE',
            requestId: payload.requestId,
            targetInfo: tUnit ? {
              playerIndex: tP.index,
              zone: tType,
              slot: tSlot,
              cardName: tUnit.name
            } : null
          });
        },
        resolvedCard,
        payload.reqType,
        payload.abilityText || null
      );
    }
    return true;
  }
  if (payload.type === 'UI_PROMPT_DEFENDER') {
    if (Number(payload.targetPlayerIndex) !== Number(getLocalPlayerIndex())) return true;
    const cm = document.getElementById('clash-modal');
    if (cm) cm.style.display = 'none';
    const opp = (gameState && gameState.players) ? gameState.players[payload.targetPlayerIndex] : null;
    if (opp) {
      let targetUnit = (payload.tType === 'hero') ? opp.hero : (payload.tType === 'bz' ? opp.battleZone[payload.tSlot] : opp.bench[payload.tSlot]);
      if (targetUnit) {
        promptDefenderDeclarationAsync(resolveLiveAttackerInfo(payload.aInfo), opp, payload.tType, payload.tSlot, targetUnit);
      }
    }
    return true;
  }
  if (payload.type === 'UI_OPEN_ATTACKER_WAITING') {
    if (Number(payload.aInfo?.playerIndex) !== Number(getLocalPlayerIndex())) return true;
    const opp = (gameState && gameState.players) ? gameState.players[payload.targetPlayerIndex] : null;
    if (opp) {
      let targetUnit = (payload.tType === 'hero') ? opp.hero : (payload.tType === 'bz' ? opp.battleZone[payload.tSlot] : opp.bench[payload.tSlot]);
      if (targetUnit) {
        openClashAttackerWaiting(resolveLiveAttackerInfo(payload.aInfo), opp, payload.tType, payload.tSlot, targetUnit);
      }
    }
    return true;
  }
  if (payload.type === 'UI_DEFENDER_RESPONSE') {
    if (typeof clearCombatDeclarationOverlay === 'function') clearCombatDeclarationOverlay();
    setupClashContext(resolveLiveAttackerInfo(payload.aInfo), payload.defenderPlayerIndex, payload.tType, payload.tSlot, payload.isCounter, payload.heroCounterAsset, payload.defActiveWeapons, payload.strikeNum);
    currentClash._logChunks = [];
    currentClash._phaseState = 'pre_roll';
    const isLocalDefender = Number(payload.defenderPlayerIndex) === Number(getLocalPlayerIndex());
    if (isLocalDefender) {
      window._defenderResponseOpen = false;
      renderClashScreen();
    } else {
      window._defenderResponseOpen = true;
      showModalAsync("Defender Response", `<div style="text-align:center; font-size:1.2rem; padding: 10px;">${payload.msg}</div>`, [{ text: "Enter Clash Arena", value: true }]).then(() => {
        window._defenderResponseOpen = false;
        if (currentClash) renderClashScreen();
      });
    }
    return true;
  }
  const ensureClientInClashArena = () => {
    if (window._defenderResponseOpen) {
      const gm = document.getElementById('game-modal');
      if (gm && gm.classList.contains('active')) closeModal();
      window._defenderResponseOpen = false;
    }
    const cm = document.getElementById('clash-modal');
    if (currentClash && cm && cm.style.display !== 'flex') {
      renderClashScreen();
    }
  };
  if (payload.type === 'UI_ATTACK_ROLL_DONE') {
    if (currentClash) {
      currentClash.atkDamage = payload.atkDamage;
      currentClash.atkHit = payload.atkHit;
      currentClash.isCrit = payload.isCrit;
      currentClash._phaseState = 'post_attack';
      if (payload.strikesUsed !== undefined) {
        gameState.strikesUsed = payload.strikesUsed;
        updateStrikePips();
      }
      const entryHTML = `<div style="margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid #334155;"><strong>Attacker Roll:</strong><br>${payload.logMsg}</div>`;
      if (!Array.isArray(currentClash._logChunks)) currentClash._logChunks = [];
      currentClash._logChunks.push(entryHTML);
      const wasOpen = document.getElementById('clash-modal')?.style.display === 'flex';
      ensureClientInClashArena();
      if (wasOpen) {
        const logBox = document.getElementById('clash-log');
        if (logBox) logBox.innerHTML += entryHTML;
        updateClashPostAttackActions();
      }
    }
    return true;
  }
  if (payload.type === 'UI_DEFENDER_ROLL_DONE') {
    if (currentClash) {
      currentClash.defDamage = payload.defDamage;
      currentClash._phaseState = 'post_counter';
      const entryHTML = `<div style="margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid #334155;"><strong>Defender Roll:</strong><br>${payload.logMsg}<br>Counter Damage Output: <strong style="color:#10b981; font-size:1.1rem;">${currentClash.defDamage}</strong></div>`;
      if (!Array.isArray(currentClash._logChunks)) currentClash._logChunks = [];
      currentClash._logChunks.push(entryHTML);
      const wasOpen = document.getElementById('clash-modal')?.style.display === 'flex';
      ensureClientInClashArena();
      if (wasOpen) {
        const logBox = document.getElementById('clash-log');
        if (logBox) logBox.innerHTML += entryHTML;
        const acts = document.getElementById('clash-actions');
        if (acts) {
          if (onlineSession.active && !isLocalPlayer(currentClash.attackerPlayer.index)) {
            acts.innerHTML = `<div style="text-align:center; padding:12px; color:#94a3b8; font-size:1.05rem; font-weight:bold;">Waiting for ${currentClash.attackerPlayer.name} to resolve strike...</div>`;
          } else {
            acts.innerHTML = `<button class="btn btn-primary" onclick="resolveClashDamage()">Resolve Strike</button>`;
          }
        }
      }
    }
    return true;
  }
  if (payload.type === 'UI_BOARD_SLASH') {
    if (payload.targetInfo) {
      const remaining = Math.max(0, (window._clashSlashEndAt || 0) - Date.now());
      if (remaining > 0) setTimeout(() => playBoardSlashAnimation(payload.targetInfo, payload.sound || 'slash1'), remaining + 40);
      else playBoardSlashAnimation(payload.targetInfo, payload.sound || 'slash1');
    }
    return true;
  }
  if (payload.type === 'UI_GAME_OVER') {
    const showWinModal = () => {
      if (typeof presentVictoryHeroShowcase === 'function') {
        const winP = (payload.winnerIndex !== null && payload.winnerIndex !== undefined && gameState?.players)
          ? gameState.players[payload.winnerIndex]
          : null;
        presentVictoryHeroShowcase(payload.title || 'VICTORY!', payload.headlineHTML || '', winP, true);
      }
    };
    const holdRemaining = Math.max(0, (window._boardSlashHoldUntil || 0) - Date.now(), (window._clashSlashEndAt || 0) - Date.now());
    if (holdRemaining > 0) setTimeout(showWinModal, holdRemaining + 350);
    else showWinModal();
    return true;
  }
  if (payload.type === 'UI_DRAW_ANIMATION') {
    const p = gameState?.players?.[payload.playerIndex];
    if (p) {
      playCardDrawVisual(p, payload.card || null);
    }
    return true;
  }
  if (payload.type === 'UI_CLASH_RESOLVED') {
    if (currentClash) {
      Object.assign(currentClash, payload.currentClash);
      currentClash._phaseState = 'resolved';
      currentClash._readyPlayers = [];
      currentClash._localCompleteClicked = false;
      if (!Array.isArray(currentClash._logChunks)) currentClash._logChunks = [];
      if (payload.logHTML) currentClash._logChunks.push(payload.logHTML);
      const wasOpen = document.getElementById('clash-modal')?.style.display === 'flex';
      ensureClientInClashArena();
      if (wasOpen) {
        const logBox = document.getElementById('clash-log');
        if (logBox && payload.logHTML) logBox.innerHTML += payload.logHTML;
      }
      const didHit = !currentClash.evaded && (currentClash.atkHit !== false);
      const dUnitClient = currentClash.tUnit;
      const aUnitClient = currentClash.aInfo?.type === 'skill' ? currentClash.attackerPlayer?.hero : currentClash.attacker;
      if (didHit && dUnitClient) {
        const newDHP = Math.max(0, (dUnitClient.currentHealth || 0) - (currentClash.finalDamage || 0));
        const dMax = dUnitClient.maxHealth || dUnitClient.health || 1;
        const dFill = document.getElementById('clash-d-fill');
        const dHpEl = document.getElementById('clash-d-hp');
        if (dFill) dFill.style.width = Math.max(0, (newDHP / dMax) * 100) + '%';
        if (dHpEl) dHpEl.innerText = `${newDHP} / ${dMax}`;
        window._clashSlashEndAt = Date.now() + 1400;
        playClashSlashAnimation('clash-defender-col');
        const defAllyDied = Boolean(currentClash.tType !== 'hero' && (currentClash.finalDamage || 0) >= (dUnitClient.currentHealth || 0));
        if (defAllyDied) dUnitClient._defeatSlashPlayed = true;
        if (typeof AudioManager !== 'undefined') {
          if (defAllyDied && AudioManager.playSlash2) AudioManager.playSlash2();
          else if (AudioManager.playSlash1) AudioManager.playSlash1();
        }
      }
      if ((currentClash.defDamage || 0) > 0 && aUnitClient) {
        const newAHP = Math.max(0, (aUnitClient.currentHealth || 0) - (currentClash.defDamage || 0));
        const aMax = aUnitClient.maxHealth || aUnitClient.health || 1;
        const aFill = document.getElementById('clash-a-fill');
        const aHpEl = document.getElementById('clash-a-hp');
        if (aFill) aFill.style.width = Math.max(0, (newAHP / aMax) * 100) + '%';
        if (aHpEl) aHpEl.innerText = `${newAHP} / ${aMax}`;
        window._clashSlashEndAt = Date.now() + 1400;
        playClashSlashAnimation('clash-attacker-col');
        const atkAllyDied = Boolean(aUnitClient.type !== 'Hero' && (currentClash.defDamage || 0) >= (aUnitClient.currentHealth || 0));
        if (atkAllyDied) aUnitClient._defeatSlashPlayed = true;
        if (typeof AudioManager !== 'undefined') {
          if (atkAllyDied && AudioManager.playSlash2) AudioManager.playSlash2();
          else if (AudioManager.playSlash1) AudioManager.playSlash1();
        }
      }
      renderClashResolvedActions();
    }
    return true;
  }
  if (payload.type === 'UI_CLASH_COMPLETE_STATUS') {
    if (currentClash) {
      currentClash._readyPlayers = Array.isArray(payload.readyPlayers) ? payload.readyPlayers : [];
      currentClash._requiredCompleteCount = payload.requiredCount || 2;
      if (currentClash._phaseState === 'resolved') {
        renderClashResolvedActions();
      }
    }
    return true;
  }
  if (payload.type === 'UI_CLASH_END') {
    if (payload.hasBreakthrough) {
      window._boardSlashHoldUntil = Math.max(window._boardSlashHoldUntil || 0, Date.now() + 1000);
    }
    const remaining = Math.max(0, (window._clashSlashEndAt || 0) - Date.now());
    const closeModalNow = () => {
      const modal = document.getElementById('clash-modal');
      if (modal) modal.style.display = 'none';
      if (typeof clearCombatDeclarationOverlay === 'function') clearCombatDeclarationOverlay();
      currentClash = null;
      if (typeof checkCinematicTurnAndStrikeBanners === 'function') {
        checkCinematicTurnAndStrikeBanners();
      }
    };
    if (remaining > 0) setTimeout(closeModalNow, remaining);
    else closeModalNow();
    return true;
  }
  return false;
}

function handleHostNetworkEvent(payload) {
  if (!payload) return;
  if (handleCommonOnlineUIEvents(payload)) return;
  if (payload.type === 'JOIN_REQUEST') {
    if (payload.password !== onlineSession.password) {
      sendOnlineBroadcast({ type: 'JOIN_REJECT', targetUser: payload.username, reason: 'Incorrect room password.' });
      return;
    }
    const maxP = getMaxPlayersForGametype(onlineSession.gametype);
    // Find existing slot for this user or first open / AI slot
    let slotIdx = -1;
    for (let i = 1; i < maxP; i++) {
      if (onlineSession.lobbyPlayers[i] && onlineSession.lobbyPlayers[i].username === payload.username && !onlineSession.lobbyPlayers[i].isAI) {
        slotIdx = i;
        break;
      }
    }
    if (slotIdx === -1) {
      for (let i = 1; i < maxP; i++) {
        if (!onlineSession.lobbyPlayers[i] || onlineSession.lobbyPlayers[i].isAI) {
          slotIdx = i;
          break;
        }
      }
    }
    if (slotIdx === -1) {
      sendOnlineBroadcast({ type: 'JOIN_REJECT', targetUser: payload.username, reason: `Room is full (${maxP}/${maxP} players).` });
      return;
    }

    const pInfo = {
      username: payload.username,
      deckKey: payload.deckKey,
      deckData: payload.deckData,
      isAI: false
    };
    onlineSession.lobbyPlayers[slotIdx] = pInfo;
    onlineSession.challengerInfo = onlineSession.lobbyPlayers[1];

    if (payload.deckKey && payload.deckData && !DECK_RECIPES[payload.deckKey]) {
      DECK_RECIPES[payload.deckKey] = payload.deckData;
    }
    sendOnlineBroadcast({
      type: 'JOIN_ACCEPT',
      targetUser: payload.username,
      assignedIndex: slotIdx,
      gametype: onlineSession.gametype,
      lobbyPlayers: onlineSession.lobbyPlayers,
      hostUsername: onlineSession.hostInfo.username,
      hostDeckKey: onlineSession.hostInfo.deckKey,
      hostDeckData: onlineSession.hostInfo.deckData
    });
    showOnlineStaging('PAIRED');
  } else if (payload.type === 'CLIENT_ACTION') {
    handleChallengerAction(payload);
  } else if (payload.type === 'ONLINE_ROLLOFF_ROLL') {
    handleOnlineRollOffOpponentRoll(payload.playerIndex, payload.roll);
  } else if (payload.type === 'ONLINE_ROLLOFF_CHOICE') {
    applyOnlineTurnOrderChoice(payload.firstPlayerIndex);
  } else if (payload.type === 'ONLINE_CHALLENGER_SCOUT_DONE') {
    handleOnlineChallengerScoutDone(payload);
  } else if (payload.type === 'STATE_SYNC') {
    gameState = payload.gameState;
    ensureTeamSharedZones();
    if (payload.lastLog) addLogEntry(payload.lastLog, true);
    renderAll();
  } else if (payload.type === 'START_TURN_MANA') {
    if (payload.gameState) {
      gameState = payload.gameState;
      ensureTeamSharedZones();
    }
    renderAll();
    runManaPhase();
  } else if (payload.type === 'UI_LOG') {
    if (payload.text) {
      const p = document.getElementById('log-entries');
      const d = document.createElement('div');
      d.className = 'log-entry';
      d.innerHTML = payload.text;
      p.appendChild(d);
      document.getElementById('combat-log-box').scrollTop = p.scrollHeight;
    }
  } else if (payload.type === 'CLIENT_BOARD_TARGET_RESPONSE') {
    if (window._pendingRemoteBoardTarget && window._pendingRemoteBoardTarget.reqId === payload.requestId) {
      const pendingResolve = window._pendingRemoteBoardTarget.resolve;
      window._pendingRemoteBoardTarget = null;
      let resolvedUnit = null;
      const ti = payload.targetInfo;
      if (ti && gameState && gameState.players && gameState.players[ti.playerIndex]) {
        const tp = gameState.players[ti.playerIndex];
        if (ti.zone === 'hero') resolvedUnit = tp.hero;
        else if (ti.zone === 'bz') resolvedUnit = tp.battleZone[ti.slot];
        else if (ti.zone === 'bench') resolvedUnit = tp.bench[ti.slot];
        else if (ti.zone === 'skill') resolvedUnit = tp.skills[ti.slot];
        else if (ti.zone === 'synergy') resolvedUnit = tp.synergies[ti.slot];
      }
      pendingResolve(resolvedUnit);
    }
  } else if (payload.type === 'UI_ROLL_ANIMATION') {
    performAnimatedRoll(payload.title, payload.text, payload.finalRoll, payload.modifier, payload.targetVal, payload.forceWin, payload.rollDetails, payload.rollerIndex, true);
  } else if (payload.type === 'UI_PASSIVE_POPUP') {
    showPassivePopup({ name: payload.cardName }, payload.text, true);
  } else if (payload.type === 'SURRENDER') {
    const surrIdx = payload.playerIndex !== undefined ? payload.playerIndex : 1;
    const surrP = gameState.players[surrIdx];
    if (surrP && (isFFAMode() || isTeamsMode())) {
      surrP.hero.currentHealth = 0;
      handlePlayerElimination(surrP);
      broadcastOnlineState(`${surrP.name} surrendered!`);
      checkGameOver();
    } else {
      showModal("Victory!", `<div style="text-align:center; font-size:1.1rem; color:#10b981; font-weight:bold;">${surrP?.name || 'Opponent'} surrendered!<br>Victory is yours!</div>`, [
        { text: "Return to Menu", action: () => exitOnlineSession(true) }
      ]);
    }
  } else if (payload.type === 'LEAVE_LOBBY') {
    const leaverIdx = payload.playerIndex;
    if (leaverIdx !== undefined && onlineSession.lobbyPlayers[leaverIdx]) {
      onlineSession.lobbyPlayers[leaverIdx] = null;
    } else {
      onlineSession.lobbyPlayers[1] = null;
    }
    onlineSession.challengerInfo = onlineSession.lobbyPlayers[1];
    showToast("A player disconnected from the lobby.", true);
    broadcastLobbySync();
    showOnlineStaging('PAIRED');
  }
}

function handleChallengerNetworkEvent(payload) {
  if (!payload) return;
  if (handleCommonOnlineUIEvents(payload)) return;
  if (payload.type === 'JOIN_ACCEPT') {
    if (payload.targetUser && payload.targetUser !== onlineSession.myUsername) {
      // Another player joined; update lobby view
      if (payload.lobbyPlayers) {
        onlineSession.gametype = payload.gametype || onlineSession.gametype;
        onlineSession.lobbyPlayers = payload.lobbyPlayers;
        showOnlineStaging('PAIRED');
      }
      return;
    }
    onlineSession.gametype = payload.gametype || '1V1';
    if (payload.assignedIndex !== undefined && Number(payload.assignedIndex) > 0) {
      onlineSession.myPlayerIndex = Number(payload.assignedIndex);
    } else if (!onlineSession.myPlayerIndex || onlineSession.myPlayerIndex === 0) {
      onlineSession.myPlayerIndex = 1;
    }
    onlineSession.hostInfo = {
      username: payload.hostUsername,
      deckKey: payload.hostDeckKey,
      deckData: payload.hostDeckData
    };
    if (payload.lobbyPlayers) {
      onlineSession.lobbyPlayers = payload.lobbyPlayers;
      onlineSession.lobbyPlayers.forEach(lp => {
        if (lp && lp.deckKey && lp.deckData && !DECK_RECIPES[lp.deckKey]) {
          DECK_RECIPES[lp.deckKey] = lp.deckData;
        }
      });
    }
    if (payload.hostDeckKey && payload.hostDeckData && !DECK_RECIPES[payload.hostDeckKey]) {
      DECK_RECIPES[payload.hostDeckKey] = payload.hostDeckData;
    }
    showOnlineStaging('PAIRED');
  } else if (payload.type === 'LOBBY_SYNC') {
    onlineSession.gametype = payload.gametype || onlineSession.gametype;
    if (payload.lobbyPlayers) {
      onlineSession.lobbyPlayers = payload.lobbyPlayers;
      const myNewIdx = onlineSession.lobbyPlayers.findIndex((lp, idx) => idx > 0 && lp && !lp.isAI && lp.username === onlineSession.myUsername);
      if (myNewIdx > 0) onlineSession.myPlayerIndex = myNewIdx;
      else if (!onlineSession.myPlayerIndex || onlineSession.myPlayerIndex === 0) onlineSession.myPlayerIndex = 1;
      onlineSession.lobbyPlayers.forEach(lp => {
        if (lp && lp.deckKey && lp.deckData && !DECK_RECIPES[lp.deckKey]) {
          DECK_RECIPES[lp.deckKey] = lp.deckData;
        }
      });
    }
    showOnlineStaging('PAIRED');
  } else if (payload.type === 'JOIN_REJECT') {
    if (!payload.targetUser || payload.targetUser === onlineSession.myUsername) {
      showToast("Join Failed: " + (payload.reason || "Unable to join session."), true);
      cancelOnlineSession();
    }
  } else if (payload.type === 'MATCH_LAUNCHED') {
    onlineSession.active = true;
    gameState = payload.gameState;
    gameState.gameMode = 'ONLINE';
    gameState.isPreMatchSetup = true;
    if (typeof lastCinematicBannerState !== 'undefined') lastCinematicBannerState.matchKey = null;
    const sbToolbar = document.getElementById('sandbox-toolbar');
    if (sbToolbar) sbToolbar.style.display = 'none';
    if (payload.lobbyPlayers) {
      const myIdx = payload.lobbyPlayers.findIndex((lp, idx) => idx > 0 && lp && !lp.isAI && lp.username === onlineSession.myUsername);
      if (myIdx > 0) onlineSession.myPlayerIndex = myIdx;
    }
    if (!onlineSession.myPlayerIndex || onlineSession.myPlayerIndex === 0) {
      onlineSession.myPlayerIndex = 1;
    }
    ensureTeamSharedZones();

    const gScreen = document.getElementById('game-screen');
    document.getElementById('menu-screen').classList.remove('active');
    gScreen.classList.add('active');
    gScreen.classList.toggle('teams-mode', isTeamsMode());
    gScreen.classList.toggle('ffa-mode', isFFAMode());
    if (typeof AudioManager !== 'undefined') AudioManager.playBGM();

    const badge = document.getElementById('online-match-badge');
    const exitBtn = document.getElementById('btn-session-exit');
    if (badge) { badge.style.display = 'block'; badge.innerText = `Online (${gameState.multiplayerType || '1V1'}): ` + onlineSession.roomCode; }
    if (exitBtn) exitBtn.style.display = 'block';

    addLogEntry(`Online <strong>${gameState.multiplayerType || '1V1'}</strong> Match Started!`);
    if (typeof preloadAllDeckImages === 'function') preloadAllDeckImages();
    renderAll();
    startOnlineTurnOrderRollOff();
  } else if (payload.type === 'ONLINE_ROLLOFF_ROLL') {
    handleOnlineRollOffOpponentRoll(payload.playerIndex, payload.roll);
  } else if (payload.type === 'ONLINE_ROLLOFF_CHOICE') {
    applyOnlineTurnOrderChoice(payload.firstPlayerIndex);
  } else if (payload.type === 'ONLINE_HOST_SCOUT_DONE') {
    handleOnlineHostScoutDone();
  } else if (payload.type === 'ONLINE_SCOUT_ALL_COMPLETE') {
    handleOnlineScoutAllComplete(payload);
  } else if (payload.type === 'STATE_SYNC') {
    gameState = payload.gameState;
    ensureTeamSharedZones();
    if (payload.lastLog) addLogEntry(payload.lastLog, true);
    renderAll();
  } else if (payload.type === 'START_TURN_MANA') {
    if (payload.gameState) {
      gameState = payload.gameState;
      ensureTeamSharedZones();
    }
    renderAll();
    runManaPhase();
  } else if (payload.type === 'UI_LOG') {
    if (payload.text) {
      const p = document.getElementById('log-entries');
      const d = document.createElement('div');
      d.className = 'log-entry';
      d.innerHTML = payload.text;
      p.appendChild(d);
      document.getElementById('combat-log-box').scrollTop = p.scrollHeight;
    }
  } else if (payload.type === 'CLIENT_BOARD_TARGET_RESPONSE') {
    if (window._pendingRemoteBoardTarget && window._pendingRemoteBoardTarget.reqId === payload.requestId) {
      const pendingResolve = window._pendingRemoteBoardTarget.resolve;
      window._pendingRemoteBoardTarget = null;
      let resolvedUnit = null;
      const ti = payload.targetInfo;
      if (ti && gameState && gameState.players && gameState.players[ti.playerIndex]) {
        const tp = gameState.players[ti.playerIndex];
        if (ti.zone === 'hero') resolvedUnit = tp.hero;
        else if (ti.zone === 'bz') resolvedUnit = tp.battleZone[ti.slot];
        else if (ti.zone === 'bench') resolvedUnit = tp.bench[ti.slot];
        else if (ti.zone === 'skill') resolvedUnit = tp.skills[ti.slot];
        else if (ti.zone === 'synergy') resolvedUnit = tp.synergies[ti.slot];
      }
      pendingResolve(resolvedUnit);
    }
  } else if (payload.type === 'UI_ROLL_ANIMATION') {
    performAnimatedRoll(payload.title, payload.text, payload.finalRoll, payload.modifier, payload.targetVal, payload.forceWin, payload.rollDetails, payload.rollerIndex, true);
  } else if (payload.type === 'UI_PASSIVE_POPUP') {
    showPassivePopup({ name: payload.cardName }, payload.text, true);
  } else if (payload.type === 'SURRENDER') {
    const surrIdx = payload.playerIndex !== undefined ? payload.playerIndex : 0;
    const surrP = gameState.players[surrIdx];
    if (surrP && (isFFAMode() || isTeamsMode())) {
      surrP.hero.currentHealth = 0;
      handlePlayerElimination(surrP);
      renderAll();
      checkGameOver();
    } else {
      showModal("Victory!", `<div style="text-align:center; font-size:1.1rem; color:#10b981; font-weight:bold;">${surrP?.name || 'Host'} surrendered!<br>Victory is yours!</div>`, [
        { text: "Return to Menu", action: () => exitOnlineSession(true) }
      ]);
    }
  } else if (payload.type === 'HOST_CLOSED') {
    showModal("Session Disconnected", "Host closed the session.", [
      { text: "Return to Menu", action: () => exitOnlineSession(true) }
    ]);
  }
}

function cancelOnlineSession(silent = false) {
  if (onlineSession.channel) {
    if (onlineSession.role === 'HOST') {
      sendOnlineBroadcast({ type: 'HOST_CLOSED' });
    } else {
      sendOnlineBroadcast({ type: 'LEAVE_LOBBY', playerIndex: onlineSession.myPlayerIndex });
    }
    onlineSession.channel.unsubscribe();
    onlineSession.channel = null;
  }
  onlineSession.active = false;
  onlineSession.role = null;
  onlineSession.hostInfo = null;
  onlineSession.challengerInfo = null;
  onlineSession.lobbyPlayers = [null, null, null, null];
  onlineSession.stagingState = null;

  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  if (modal) modal.classList.remove('active');
  if (modalContent) modalContent.classList.remove('wide-modal');

  const stagingBox = document.getElementById('online-staging-box');
  const subtabsRow = document.getElementById('online-subtabs-row');
  const hostForm = document.getElementById('online-host-form');
  const joinForm = document.getElementById('online-join-form');

  if (stagingBox) stagingBox.style.display = 'none';
  if (subtabsRow) subtabsRow.style.display = 'flex';
  if (hostForm) hostForm.style.display = 'flex';
  if (joinForm) joinForm.style.display = 'none';

  if (!silent) showToast("Online session closed.");
}

function exitOnlineSession(force = false) {
  if (!force && !confirm("Are you sure you want to surrender and exit the online session?")) {
    return;
  }
  sendOnlineBroadcast({ type: 'SURRENDER', playerIndex: onlineSession.myPlayerIndex });
  if (onlineSession.channel) {
    onlineSession.channel.unsubscribe();
    onlineSession.channel = null;
  }
  onlineSession.active = false;
  if (typeof toggleMobileHandDrawer === 'function') toggleMobileHandDrawer(false);
  const combatLog = document.getElementById('combat-log-box');
  if (combatLog) combatLog.style.display = 'none';

  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  if (modal) modal.classList.remove('active');
  if (modalContent) modalContent.classList.remove('wide-modal');

  const gScreen = document.getElementById('game-screen');
  gScreen.classList.remove('active', 'teams-mode', 'ffa-mode');
  document.getElementById('menu-screen').classList.add('active');

  const badge = document.getElementById('online-match-badge');
  const exitBtn = document.getElementById('btn-session-exit');
  if (badge) badge.style.display = 'none';
  if (exitBtn) exitBtn.style.display = 'none';

  setGameMode('AI');
  showMainMenu();
}

async function promptQuitBattle() {
  const isTut = typeof tutorialState !== 'undefined' && tutorialState?.active;
  const isOnline = Boolean(onlineSession && onlineSession.active);
  const promptTitle = isTut ? "Exit Tutorial?" : "Forfeit Battle?";
  const promptMsg = isTut 
    ? "Are you sure you want to exit the tutorial and return to the Main Menu?" 
    : (isOnline
        ? "Are you sure you want to forfeit this online match and return to the Main Menu?"
        : "Are you sure you want to forfeit this battle and return to the Main Menu?");

  const confirmed = await showModalAsync(
    promptTitle, 
    `<div style="text-align:center; padding:10px 0; color:#cbd5e1; font-size:0.95rem;">${promptMsg}</div>`,
    [
      { text: "Forfeit & Return to Menu", value: true, color: "#be123c" },
      { text: "Continue Battle", value: false }
    ]
  );
  if (!confirmed) return;

  if (isOnline) {
    exitOnlineSession(true);
    return;
  }
  quitBattleToMenu();
}

function isBattleAborted(expectedEpoch) {
  if (typeof gameState === 'undefined' || !gameState || gameState.gameOver) return true;
  if (expectedEpoch !== undefined && (window._battleSessionEpoch || 0) !== expectedEpoch) return true;
  return false;
}

function quitBattleToMenu() {
  if (typeof gameState !== 'undefined' && gameState) gameState.gameOver = true;
  window._battleSessionEpoch = (window._battleSessionEpoch || 0) + 1;
  if (window._combatAutoEndTimer) {
    clearTimeout(window._combatAutoEndTimer);
    window._combatAutoEndTimer = null;
  }
  if (typeof actionShowcaseResolve === 'function') {
    const res = actionShowcaseResolve;
    actionShowcaseResolve = null;
    try { res(); } catch(e) {}
  }
  if (typeof AudioManager !== 'undefined' && AudioManager.stopBGM) AudioManager.stopBGM();
  if (typeof cleanupTutorialEngine === 'function') {
    cleanupTutorialEngine();
  }
  closeModal();
  closeCardDetail();
  const clashModal = document.getElementById('clash-modal');
  if (clashModal) clashModal.style.display = 'none';
  if (typeof clearCombatDeclarationOverlay === 'function') clearCombatDeclarationOverlay();
  const showcaseOverlay = document.getElementById('action-showcase-overlay');
  if (showcaseOverlay) showcaseOverlay.style.display = 'none';
  if (typeof cancelTargeting === 'function') {
    cancelTargeting(true);
  }
  if (typeof toggleMobileHandDrawer === 'function') toggleMobileHandDrawer(false);
  const combatLog = document.getElementById('combat-log-box');
  if (combatLog) combatLog.style.display = 'none';

  const gScreen = document.getElementById('game-screen');
  gScreen.classList.remove('active', 'teams-mode', 'ffa-mode');
  document.getElementById('menu-screen').classList.add('active');
  showMainMenu();
  addLogEntry("Battle ended. Returned to Main Menu.");
}

async function launchOnlineMatchAsHost() {
  if (onlineSession.role !== 'HOST') return;
  const gType = onlineSession.gametype || '1V1';
  const maxP = getMaxPlayersForGametype(gType);
  const activeSlots = onlineSession.lobbyPlayers.slice(0, maxP).filter(Boolean);
  if (activeSlots.length < 2) return;

  gameState.gameMode = "ONLINE";
  gameState.multiplayerType = gType;
  gameState.viewedOpponentIndex = (gType === 'TEAMS') ? 2 : 1;
  gameState.player1DeckKey = activeSlots[0].deckKey;
  gameState.player2DeckKey = activeSlots[1].deckKey;

  gameState.players = activeSlots.map((slot, idx) =>
    createPlayer(idx, `${slot.username} (${slot.deckKey})`, slot.deckKey, Boolean(slot.isAI))
  );
  ensureTeamSharedZones();

  gameState.turnNumber = 1;
  gameState.isPreMatchSetup = true;
  if (typeof lastCinematicBannerState !== 'undefined') lastCinematicBannerState.matchKey = null;
  gameState.firstPlayerIndex = null;
  gameState.activePlayerIndex = null;
  gameState.currentPhaseIndex = 0;
  gameState.strikesUsed = 0;
  gameState.maxStrikes = 3;
  gameState.skillLearnedThisTurn = false;
  gameState.tradedThisTurn = false;

  for (let p = 0; p < gameState.players.length; p++) {
    drawCardsRaw(gameState.players[p], 8);
  }

  const gScreen = document.getElementById('game-screen');
  document.getElementById('menu-screen').classList.remove('active');
  gScreen.classList.add('active');
  gScreen.classList.toggle('teams-mode', isTeamsMode());
  gScreen.classList.toggle('ffa-mode', isFFAMode());
  gameState.gameMode = 'ONLINE';
  const sbToolbar = document.getElementById('sandbox-toolbar');
  if (sbToolbar) sbToolbar.style.display = 'none';
  if (typeof AudioManager !== 'undefined') AudioManager.playBGM();

  const badge = document.getElementById('online-match-badge');
  const exitBtn = document.getElementById('btn-session-exit');
  if (badge) { badge.style.display = 'block'; badge.innerText = `Online (${gType}): ` + onlineSession.roomCode; }
  if (exitBtn) exitBtn.style.display = 'block';

  sendOnlineBroadcast({
    type: 'MATCH_LAUNCHED',
    lobbyPlayers: activeSlots,
    gameState: JSON.parse(JSON.stringify(gameState))
  });

  addLogEntry(`Online <strong>${gType}</strong> Match Started (${gameState.players.length} Players)!`);
  if (typeof preloadAllDeckImages === 'function') preloadAllDeckImages();
  renderAll();

  startOnlineTurnOrderRollOff();
}

/* =========================================================================
   ONLINE MULTIPLAYER: TURN-ORDER D20 ROLL-OFF & SIMULTANEOUS SCOUTING
   ========================================================================= */

let onlineRollOffState = {
  rolls: [null, null, null, null],
  animDone: [false, false, false, false],
  isRolling: false,
  tieCount: 0
};

let onlineScoutState = {
  donePlayers: [false, false, false, false],
  currentMaxHand: 8,
  keptSet: null
};

function animateOnlineDie(dieEl, finalRoll, onFinish) {
  if (!dieEl) {
    if (onFinish) onFinish();
    return;
  }
  let startTime = Date.now();
  let delay = 35;
  function step() {
    let elapsed = Date.now() - startTime;
    if (elapsed > 900) {
      dieEl.innerText = finalRoll;
      dieEl.style.transform = "scale(1.22)";
      setTimeout(() => {
        dieEl.style.transform = "scale(1)";
        if (onFinish) onFinish();
      }, 160);
    } else {
      dieEl.innerText = Math.floor(Math.random() * 20) + 1;
      delay += (elapsed > 450 ? 15 : 0);
      setTimeout(step, delay);
    }
  }
  step();
}

function startOnlineTurnOrderRollOff(isTie = false) {
  const numP = gameState.players.length;
  onlineRollOffState.rolls = new Array(numP).fill(null);
  onlineRollOffState.animDone = new Array(numP).fill(false);
  onlineRollOffState.isRolling = false;
  if (!isTie) onlineRollOffState.tieCount = 0;

  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  if (modalContent) modalContent.classList.remove('wide-modal');

  const myIdx = onlineSession.myPlayerIndex;
  const isTeams = isTeamsMode();

  document.getElementById('modal-title').innerText = isTie 
    ? `Turn Order Roll-Off (Tiebreaker #${onlineRollOffState.tieCount}!)` 
    : `Turn Order Roll-Off (${isTeams ? 'Teams 2v2 Combined D20' : (isFFAMode() ? 'Free For All D20' : '1v1 D20')})`;

  const colors = ['#38bdf8', '#c084fc', '#fbbf24', '#f43f5e'];
  const diceBoxesHTML = gameState.players.map((p, idx) => {
    const teamTag = isTeams ? `<div style="font-size:0.65rem; color:${idx < 2 ? '#38bdf8' : '#f43f5e'}; font-weight:800;">TEAM ${idx < 2 ? '1' : '2'}</div>` : '';
    return `
      <div class="rolloff-combatant" style="min-width:110px;">
        ${teamTag}
        <div style="font-weight:700; color:${colors[idx % colors.length]}; font-size:0.82rem;">
          ${p.name} ${myIdx === idx ? '<span style="color:#10b981; font-weight:800;">(You)</span>' : ''}
        </div>
        <div class="rolloff-die" id="rolloff-die-p${idx + 1}" style="border-color:${colors[idx % colors.length]};">?</div>
      </div>
    `;
  }).join('');

  document.getElementById('modal-body').innerHTML = `
    <div style="text-align:center; font-size:0.92rem; color:#cbd5e1;">
      ${isTeams
        ? `All 4 players roll a <strong>D20</strong> and combine their roll with their teammate's roll! Highest team total chooses which team goes first.`
        : `All players roll a <strong>D20</strong> die. Highest roll chooses who takes the first turn.`}
      <br><span style="font-size:0.78rem; color:var(--text-dim);">(First Player/Team skips their 1st Draw Step and 1st Combat Phase.)</span>
    </div>
    <div class="rolloff-arena" style="flex-wrap:wrap; gap:12px;">
      ${diceBoxesHTML}
    </div>
    <div id="rolloff-status" style="text-align:center; font-size:0.98rem; min-height:36px; font-weight:600; color:#cbd5e1;">
      ${isTie ? "Tie! Roll your D20 for the tiebreaker!" : "Roll your D20 to determine turn order!"}
    </div>
  `;

  const actionsEl = document.getElementById('modal-actions');
  actionsEl.innerHTML = "";

  const rollBtn = document.createElement('button');
  rollBtn.id = 'btn-rolloff-mine';
  rollBtn.className = 'btn btn-primary';
  rollBtn.style.width = '100%';
  rollBtn.style.padding = '14px';
  rollBtn.style.fontSize = '1.1rem';
  rollBtn.innerText = isTie ? "🎲 Roll D20 Tiebreaker" : "🎲 Roll Your D20";
  rollBtn.onclick = () => {
    if (onlineRollOffState.isRolling) return;
    onlineRollOffState.isRolling = true;
    rollBtn.disabled = true;
    rollBtn.innerText = "Rolling...";

    if (typeof AudioManager !== 'undefined') AudioManager.playDiceRoll();

    const myRoll = Math.floor(Math.random() * 20) + 1;
    onlineRollOffState.rolls[myIdx] = myRoll;

    sendOnlineBroadcast({
      type: 'ONLINE_ROLLOFF_ROLL',
      playerIndex: myIdx,
      roll: myRoll
    });

    const myDie = document.getElementById(`rolloff-die-p${myIdx + 1}`);
    const statusEl = document.getElementById('rolloff-status');
    if (statusEl) {
      statusEl.innerHTML = `<span style="color:#38bdf8;">You rolled a <strong>${myRoll}</strong>!</span>`;
    }

    animateOnlineDie(myDie, myRoll, () => {
      onlineRollOffState.animDone[myIdx] = true;
      rollBtn.style.display = 'none';
      checkOnlineRollOffBothDone();
    });

    // If Host and there are AI bots in the match, roll for AI bots automatically!
    if (onlineSession.role === 'HOST') {
      gameState.players.forEach((p, idx) => {
        if (p.isAI && onlineRollOffState.rolls[idx] === null) {
          setTimeout(() => {
            if (onlineRollOffState.rolls[idx] !== null) return;
            const botRoll = Math.floor(Math.random() * 20) + 1;
            sendOnlineBroadcast({
              type: 'ONLINE_ROLLOFF_ROLL',
              playerIndex: idx,
              roll: botRoll
            });
            handleOnlineRollOffOpponentRoll(idx, botRoll);
          }, 350 * idx);
        }
      });
    }
  };

  actionsEl.appendChild(rollBtn);
  modal.classList.add('active');
}

function handleOnlineRollOffOpponentRoll(playerIndex, oppRoll) {
  onlineRollOffState.rolls[playerIndex] = oppRoll;

  const oppDie = document.getElementById(`rolloff-die-p${playerIndex + 1}`);
  const oppPlayer = gameState.players[playerIndex];
  const oppName = oppPlayer ? oppPlayer.name : `Player ${playerIndex + 1}`;

  const statusEl = document.getElementById('rolloff-status');
  if (statusEl && !onlineRollOffState.isRolling) {
    statusEl.innerHTML = `<span style="color:#f43f5e;">${oppName} rolled a <strong>${oppRoll}</strong>!</span> Click below to roll your D20!`;
  }

  animateOnlineDie(oppDie, oppRoll, () => {
    onlineRollOffState.animDone[playerIndex] = true;
    checkOnlineRollOffBothDone();
  });
}

function checkOnlineRollOffBothDone() {
  const numP = gameState.players.length;
  const allRolled = onlineRollOffState.rolls.slice(0, numP).every(r => r !== null);
  const allAnim = onlineRollOffState.animDone.slice(0, numP).every(Boolean);

  if (!allRolled || !allAnim) {
    const myIdx = onlineSession.myPlayerIndex;
    const haveMyRoll = onlineRollOffState.rolls[myIdx] !== null;
    const statusEl = document.getElementById('rolloff-status');
    if (statusEl && haveMyRoll && !allRolled) {
      statusEl.innerHTML = `<span style="font-size:0.9rem; color:var(--gold);">Waiting for remaining players to roll...</span>`;
    }
    return;
  }

  const rolls = onlineRollOffState.rolls.slice(0, numP);
  const myIdx = onlineSession.myPlayerIndex;
  const statusEl = document.getElementById('rolloff-status');
  const actionsEl = document.getElementById('modal-actions');

  if (isTeamsMode()) {
    const team1Total = (rolls[0] || 0) + (rolls[1] || 0);
    const team2Total = (rolls[2] || 0) + (rolls[3] || 0);
    if (team1Total === team2Total) {
      onlineRollOffState.tieCount++;
      addLogEntry(`Team Turn Order Roll tied at ${team1Total} vs ${team2Total}! Re-rolling tiebreaker...`);
      if (statusEl) {
        statusEl.innerHTML = `<span style="color:var(--gold); font-size:1.05rem; font-weight:800;">Team Tie (${team1Total} vs ${team2Total})! Re-rolling tiebreaker...</span>`;
      }
      if (actionsEl) {
        actionsEl.innerHTML = "";
        const retryBtn = document.createElement('button');
        retryBtn.className = 'btn btn-primary';
        retryBtn.style.width = '100%';
        retryBtn.style.padding = '12px';
        retryBtn.innerText = "🎲 Roll Team Tiebreaker";
        retryBtn.onclick = () => startOnlineTurnOrderRollOff(true);
        actionsEl.appendChild(retryBtn);
      }
      return;
    }

    const winningTeam = team1Total > team2Total ? 0 : 1;
    const winnerCaptainIdx = winningTeam === 0 ? 0 : 2;
    const winnerCaptain = gameState.players[winnerCaptainIdx];
    addLogEntry(`Team Roll-Off: <strong>Team 1</strong> rolled ${rolls[0]} + ${rolls[1]} = <strong>${team1Total}</strong> vs <strong>Team 2</strong> (${rolls[2]} + ${rolls[3]} = <strong>${team2Total}</strong>). <strong>Team ${winningTeam + 1}</strong> wins!`);

    if (winnerCaptain.isAI && onlineSession.role === 'HOST') {
      setTimeout(() => handleOnlineTurnOrderSelection(winnerCaptainIdx), 900);
      return;
    }

    if (getTeamIndex(myIdx) === winningTeam) {
      if (statusEl) {
        statusEl.innerHTML = `
          <span style="color:#10b981; font-weight:800; font-size:1.1rem;">Your Team Won the Roll (${Math.max(team1Total, team2Total)} vs ${Math.min(team1Total, team2Total)})!</span><br>
          <span style="font-size:0.9rem; color:#cbd5e1;">Choose which Team takes the First Turn:</span>
        `;
      }
      if (actionsEl) {
        actionsEl.innerHTML = "";
        const btnFirst = document.createElement('button');
        btnFirst.className = 'btn btn-primary';
        btnFirst.style.flex = '1';
        btnFirst.style.padding = '12px';
        btnFirst.innerText = `Team ${winningTeam + 1} (Your Team) Goes 1st`;
        btnFirst.onclick = () => handleOnlineTurnOrderSelection(winningTeam === 0 ? 0 : 2);

        const btnSecond = document.createElement('button');
        btnSecond.className = 'btn btn-secondary';
        btnSecond.style.flex = '1';
        btnSecond.style.padding = '12px';
        btnSecond.innerText = `Team ${winningTeam === 0 ? 2 : 1} Goes 1st`;
        btnSecond.onclick = () => handleOnlineTurnOrderSelection(winningTeam === 0 ? 2 : 0);

        actionsEl.appendChild(btnFirst);
        actionsEl.appendChild(btnSecond);
      }
    } else {
      if (statusEl) {
        statusEl.innerHTML = `
          <span style="color:#f43f5e; font-weight:800; font-size:1.1rem;">Team ${winningTeam + 1} Won the Roll (${Math.max(team1Total, team2Total)} vs ${Math.min(team1Total, team2Total)})!</span><br>
          <span style="font-size:0.9rem; color:var(--gold);">Waiting for Team ${winningTeam + 1} to choose turn order...</span>
        `;
      }
      if (actionsEl) actionsEl.innerHTML = "";
    }
    return;
  }

  // 1v1 or Free For All (FFA)
  const maxRoll = Math.max(...rolls);
  const topIndices = rolls.map((r, i) => r === maxRoll ? i : -1).filter(i => i !== -1);

  if (topIndices.length > 1) {
    onlineRollOffState.tieCount++;
    addLogEntry(`Turn Order Roll tied for highest at ${maxRoll}! Re-rolling tiebreaker...`);
    if (statusEl) {
      statusEl.innerHTML = `<span style="color:var(--gold); font-size:1.1rem; font-weight:800;">Highest Roll Tied at ${maxRoll}! Re-rolling tiebreaker...</span>`;
    }
    if (actionsEl) {
      actionsEl.innerHTML = "";
      const retryBtn = document.createElement('button');
      retryBtn.className = 'btn btn-primary';
      retryBtn.style.width = '100%';
      retryBtn.style.padding = '12px';
      retryBtn.innerText = "🎲 Roll Tiebreaker";
      retryBtn.onclick = () => startOnlineTurnOrderRollOff(true);
      actionsEl.appendChild(retryBtn);
    }
    return;
  }

  const winnerIdx = topIndices[0];
  const winner = gameState.players[winnerIdx];
  const rollSummary = gameState.players.map((p, i) => `<strong>${p.name}</strong>: ${rolls[i]}`).join(', ');
  addLogEntry(`Turn Order Roll (${rollSummary}) — <strong>${winner.name}</strong> wins with ${maxRoll}!`);

  if (winner.isAI && onlineSession.role === 'HOST') {
    setTimeout(() => handleOnlineTurnOrderSelection(winnerIdx), 900);
    return;
  }

  if (winnerIdx === myIdx) {
    if (statusEl) {
      statusEl.innerHTML = `
        <span style="color:#10b981; font-weight:800; font-size:1.15rem;">You Won the Roll (${maxRoll})!</span><br>
        <span style="font-size:0.9rem; color:#cbd5e1;">Choose who takes the First Turn:</span>
      `;
    }
    if (actionsEl) {
      actionsEl.innerHTML = "";
      gameState.players.forEach((p, idx) => {
        const btn = document.createElement('button');
        btn.className = idx === myIdx ? 'btn btn-primary' : 'btn btn-secondary';
        btn.style.flex = '1';
        btn.style.padding = '10px';
        btn.innerText = idx === myIdx ? `You Go 1st` : `${p.name} Goes 1st`;
        btn.onclick = () => handleOnlineTurnOrderSelection(idx);
        actionsEl.appendChild(btn);
      });
    }
  } else {
    if (statusEl) {
      statusEl.innerHTML = `
        <span style="color:#f43f5e; font-weight:800; font-size:1.15rem;">${winner.name} Won the Roll (${maxRoll})!</span><br>
        <span style="font-size:0.9rem; color:var(--gold);">Waiting for ${winner.name} to choose who takes the First Turn...</span>
      `;
    }
    if (actionsEl) actionsEl.innerHTML = "";
  }
}

function handleOnlineTurnOrderSelection(firstPlayerIdx) {
  sendOnlineBroadcast({
    type: 'ONLINE_ROLLOFF_CHOICE',
    firstPlayerIndex: firstPlayerIdx
  });
  applyOnlineTurnOrderChoice(firstPlayerIdx);
}

function applyOnlineTurnOrderChoice(firstPlayerIdx) {
  let effectiveFirst = firstPlayerIdx;
  if (isTeamsMode()) {
    const tIdx = getTeamIndex(firstPlayerIdx);
    const candA = tIdx === 0 ? 0 : 2;
    const candB = tIdx === 0 ? 1 : 3;
    if (gameState.players[candA] && !gameState.players[candA].isAI) effectiveFirst = candA;
    else if (gameState.players[candB] && !gameState.players[candB].isAI) effectiveFirst = candB;
  }
  gameState.firstPlayerIndex = effectiveFirst;
  gameState.activePlayerIndex = effectiveFirst;

  const chosenPlayer = gameState.players[effectiveFirst];
  if (isTeamsMode()) {
    const teamNum = getTeamIndex(effectiveFirst) + 1;
    addLogEntry(`<strong>Team ${teamNum}</strong> (${chosenPlayer.name}'s Team) will take the First Turn!`);
  } else {
    addLogEntry(`<strong>${chosenPlayer.name}</strong> was chosen to take the First Turn!`);
  }

  startOnlineScoutPhase();
}

function startOnlineScoutPhase() {
  const numP = gameState.players.length;
  onlineScoutState.donePlayers = new Array(numP).fill(false);
  onlineScoutState.currentMaxHand = 8;

  // If Host, run AI scout phase automatically for any AI bot slots
  if (onlineSession.role === 'HOST') {
    gameState.players.forEach((p, idx) => {
      if (p.isAI) {
        runScoutPhase(p);
        onlineScoutState.donePlayers[idx] = true;
      }
    });
  }

  const myIdx = onlineSession.myPlayerIndex;
  const myPlayer = gameState.players[myIdx];

  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  if (modalContent) modalContent.classList.add('wide-modal');

  onlineScoutState.keptSet = new Set(myPlayer.hand.map((_, idx) => idx));

  function renderOnlineScoutUI() {
    const nextMax = onlineScoutState.currentMaxHand - 1;
    const keptCount = onlineScoutState.keptSet.size;
    const returnCount = myPlayer.hand.length - keptCount;

    document.getElementById('modal-title').innerText = `Scout Hand — ${myPlayer.name} (${myPlayer.hand.length} Cards)`;

    let cardsHTML = myPlayer.hand.map((card, idx) => {
      const isKept = onlineScoutState.keptSet.has(idx);
      const hasArt = hasCardArt(card);
      if (hasArt) {
        const artUrl = getCardArtUrl(card);
        const safeName = (card.name || "").replace(/'/g, "\\'");
        return `
          <div class="scout-card ${isKept ? 'kept' : 'unwanted'}" onclick="window.toggleOnlineScoutCard(${idx})" onmouseenter="showArenaPreview(event, ${myPlayer.index}, 'scout', ${idx})" onmouseleave="hideArenaPreview()" style="padding:4px; align-items:center;">
            <img class="${getCardImgFadeClass(artUrl)}" src="${artUrl}" alt="${card.name}" decoding="async" fetchpriority="high" onload="markCardImgLoaded(this)" style="width:100%; aspect-ratio:5/7; object-fit:contain; border-radius:6px; display:block;" onerror="handleCardArtError('${safeName}', this)">
            <div class="scout-badge" style="width:100%; margin-top:4px;">${isKept ? '✓ Keep Card' : '↻ Shuffle Back'}</div>
          </div>
        `;
      } else {
        let costStr = card.manaCost !== undefined ? `${card.manaCost} M` : (card.goldCost !== undefined ? `${card.goldCost}` : (card.skillLevel ? `Lv.${card.skillLevel}` : ''));
        let costColor = card.goldCost !== undefined ? 'var(--gold)' : 'var(--mana)';
        let statLine = [];
        if (card.health) statLine.push(`❤️${card.health}`);
        if (card.attack || card.rangedAttack) statLine.push(`⚔️${card.attack || card.rangedAttack}`);
        if (card.power) statLine.push(`💥${card.power}`);
        if (card.dexterity) statLine.push(`⚡${card.dexterity}`);
        if (card.defenseModifier) statLine.push(`🛡️+${card.defenseModifier}`);
        return `
          <div class="scout-card ${isKept ? 'kept' : 'unwanted'}" onclick="window.toggleOnlineScoutCard(${idx})" onmouseenter="showArenaPreview(event, ${myPlayer.index}, 'scout', ${idx})" onmouseleave="hideArenaPreview()">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:4px;">
              <div style="font-weight:800; font-size:0.78rem; color:#fff; line-height:1.15;">${card.name}</div>
              ${costStr ? `<span style="background:${costColor}; color:#000; font-weight:900; font-size:0.65rem; padding:1px 5px; border-radius:4px; white-space:nowrap;">${costStr}</span>` : ''}
            </div>
            <div style="font-size:0.65rem; color:var(--text-dim); text-transform:uppercase;">${card.type}${card.unitClass ? ' • ' + card.unitClass : (card.subtype ? ' • ' + card.subtype : '')}</div>
            ${statLine.length ? `<div style="font-size:0.7rem; color:#e2e8f0; display:flex; gap:6px; flex-wrap:wrap;">${statLine.join(' ')}</div>` : ''}
            <div style="font-size:0.65rem; color:#94a3b8; line-height:1.25; flex-grow:1; overflow:hidden; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical;">${(card.abilities || 'No abilities.').replace(/\n+/g, ' ')}</div>
            <div class="scout-badge">${isKept ? '✓ Keep Card' : '↻ Shuffle Back'}</div>
          </div>
        `;
      }
    }).join('');

    document.getElementById('modal-body').innerHTML = `
      <div class="scout-header-row">
        <div class="scout-instruction-text">
          Click cards to toggle <strong style="color:#6ee7b7;">✓ Keep</strong> and <strong style="color:#fda4af;">↻ Shuffle Back</strong> (hover to preview). ${nextMax >= 1 ? `Scout draws up to <strong>${nextMax} cards</strong>.` : `Min Scout hand size (1) reached.`}
        </div>
        <div class="scout-btn-row">
          <button class="btn btn-secondary scout-quick-btn" onclick="window.setAllOnlineScoutCards(true)">Keep All</button>
          <button class="btn btn-secondary scout-quick-btn" onclick="window.setAllOnlineScoutCards(false)">Shuffle All</button>
        </div>
      </div>
      <div class="scout-grid">${cardsHTML}</div>
    `;

    const actionsEl = document.getElementById('modal-actions');
    actionsEl.innerHTML = "";

    if (nextMax >= 1) {
      const scoutBtn = document.createElement('button');
      scoutBtn.className = 'btn btn-secondary';
      scoutBtn.style.borderColor = '#a855f7';
      scoutBtn.style.color = '#e9d5ff';
      scoutBtn.innerText = returnCount > 0
        ? `↻ Scout (Keep ${keptCount}, Draw to ${nextMax})`
        : `↻ Scout (Mark unwanted cards first)`;
      scoutBtn.onclick = () => {
        if (returnCount === 0) {
          showToast("Click at least 1 unwanted card to shuffle back, or click 'Keep Hand & Ready'!");
          return;
        }
        hideArenaPreview();
        const keptCards = [];
        const returnedCards = [];
        myPlayer.hand.forEach((c, i) => {
          if (onlineScoutState.keptSet.has(i)) keptCards.push(c);
          else returnedCards.push(c);
        });
        myPlayer.hand = keptCards;
        myPlayer.deck.push(...returnedCards);
        shuffleDeck(myPlayer.deck);
        onlineScoutState.currentMaxHand = nextMax;
        const drawNeed = Math.max(0, onlineScoutState.currentMaxHand - myPlayer.hand.length);
        drawCardsRaw(myPlayer, drawNeed);
        onlineScoutState.keptSet = new Set(myPlayer.hand.map((_, i) => i));
        addLogEntry(`<strong>${myPlayer.name}</strong> Scouted: kept ${keptCards.length}, shuffled ${returnedCards.length} back, and drew ${drawNeed} (Hand: ${myPlayer.hand.length}).`);
        renderAll();
        renderOnlineScoutUI();
      };
      actionsEl.appendChild(scoutBtn);
    }

    const keepBtn = document.createElement('button');
    keepBtn.className = 'btn btn-primary';
    keepBtn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
    keepBtn.innerText = `✓ Keep Hand (${myPlayer.hand.length} Cards) & Ready`;
    keepBtn.onclick = () => {
      hideArenaPreview();
      submitOnlineScoutHand();
    };
    actionsEl.appendChild(keepBtn);
  }

  window.toggleOnlineScoutCard = (idx) => {
    if (onlineScoutState.keptSet.has(idx)) onlineScoutState.keptSet.delete(idx);
    else onlineScoutState.keptSet.add(idx);
    renderOnlineScoutUI();
  };

  window.setAllOnlineScoutCards = (keepAll) => {
    if (keepAll) onlineScoutState.keptSet = new Set(myPlayer.hand.map((_, i) => i));
    else onlineScoutState.keptSet.clear();
    renderOnlineScoutUI();
  };

  modal.classList.add('active');
  renderOnlineScoutUI();
}

function submitOnlineScoutHand() {
  const myIdx = onlineSession.myPlayerIndex;
  const myPlayer = gameState.players[myIdx];

  const modalContent = document.getElementById('modal-content');
  if (modalContent) modalContent.classList.remove('wide-modal');

  document.getElementById('modal-title').innerText = "Scout Phase — Hand Ready";
  document.getElementById('modal-body').innerHTML = `
    <div style="text-align:center; padding:28px 12px;">
      <div style="font-size:2.5rem; margin-bottom:10px;">⏳</div>
      <div style="font-size:1.2rem; font-weight:800; color:#10b981; margin-bottom:8px;">
        Hand Locked In! (${myPlayer.hand.length} Cards)
      </div>
      <div id="online-scout-waiting-msg" style="font-size:0.95rem; color:#cbd5e1;">
        Waiting for other players to finish scouting...
      </div>
      <div style="margin-top:14px; font-size:0.8rem; color:var(--text-dim);">
        Turn 1 will begin automatically once all players are ready.
      </div>
    </div>
  `;
  document.getElementById('modal-actions').innerHTML = "";

  if (myIdx !== 0) {
    sendOnlineBroadcast({
      type: 'ONLINE_CHALLENGER_SCOUT_DONE',
      playerIndex: myIdx,
      hand: myPlayer.hand,
      deck: myPlayer.deck,
      keptCount: myPlayer.hand.length
    });
  } else {
    onlineScoutState.donePlayers[0] = true;
    sendOnlineBroadcast({
      type: 'ONLINE_HOST_SCOUT_DONE',
      keptCount: myPlayer.hand.length
    });
    if (onlineScoutState.donePlayers.every(Boolean)) {
      finalizeOnlineScoutAndStart();
    }
  }
}

function handleOnlineHostScoutDone() {
  const msgEl = document.getElementById('online-scout-waiting-msg');
  if (msgEl) {
    msgEl.innerHTML = `<span style="color:#10b981; font-weight:700;">Host is ready!</span> Waiting for remaining players...`;
  } else {
    showToast(`${gameState.players[0].name} has locked in their hand!`);
  }
}

function handleOnlineChallengerScoutDone(payload) {
  const pIdx = payload.playerIndex !== undefined ? payload.playerIndex : 1;
  if (gameState.players[pIdx]) {
    gameState.players[pIdx].hand = payload.hand;
    gameState.players[pIdx].deck = payload.deck;
  }
  onlineScoutState.donePlayers[pIdx] = true;

  if (onlineScoutState.donePlayers.every(Boolean)) {
    finalizeOnlineScoutAndStart();
  } else {
    showToast(`${gameState.players[pIdx]?.name || 'Player'} has locked in their hand!`);
  }
}

async function finalizeOnlineScoutAndStart() {
  gameState.players.forEach(p => {
    addLogEntry(`<strong>${p.name}</strong> locked in their hand (${p.hand.length} cards).`);
  });
  addLogEntry(`All players ready! <strong>Turn 1 Begins!</strong>`);

  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  if (modal) modal.classList.remove('active');
  if (modalContent) modalContent.classList.remove('wide-modal');

  gameState.currentPhaseIndex = 0;
  gameState.isPreMatchSetup = false;

  sendOnlineBroadcast({
    type: 'ONLINE_SCOUT_ALL_COMPLETE',
    gameState: JSON.parse(JSON.stringify(gameState))
  });

  await runManaPhase();
  renderAll();
}

async function handleOnlineScoutAllComplete(payload) {
  gameState = payload.gameState;
  gameState.isPreMatchSetup = false;
  ensureTeamSharedZones();
  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  if (modal) modal.classList.remove('active');
  if (modalContent) modalContent.classList.remove('wide-modal');

  addLogEntry(`All players ready! <strong>Turn 1 Begins!</strong>`, true);
  renderAll();
  if (isPlayerActiveTurn(getLocalPlayerIndex()) && onlineSession.role !== 'HOST') {
    renderAll();
  }
}

async function handleChallengerAction(payload) {
  if (!onlineSession.active || onlineSession.role !== 'HOST') return;
  const pIdx = payload.playerIndex !== undefined ? payload.playerIndex : 1;
  const p1 = gameState.players[pIdx];
  if (!p1 || p1.isEliminated) return;

  const action = payload.action;
  if (action === 'advancePhase') {
    if (isPlayerActiveTurn(pIdx)) {
      await advancePhase(false, pIdx);
      broadcastOnlineState();
    }
  } else if (action === 'playAlly') {
    const card = p1.hand[payload.cardIndex];
    if (card && p1.manaPool >= card.manaCost) {
      let targetArr = payload.choice === "bz" ? p1.battleZone : p1.bench;
      const targetSlot = (payload.replaceSlot !== undefined && payload.replaceSlot !== null)
        ? payload.replaceSlot
        : ((payload.targetSlot !== undefined && targetArr[payload.targetSlot] === null)
            ? payload.targetSlot
            : targetArr.findIndex(s => s === null));

      if (targetSlot !== -1 && targetSlot !== undefined) {
        if (targetArr[targetSlot] !== null) {
          const discarded = targetArr[targetSlot];
          if (discarded.equipment && discarded.equipment.length > 0) {
            discarded.equipment.forEach(eq => {
              const eqOwner = gameState.players[eq.ownerIndex ?? p1.index] || p1;
              eqOwner.discard.push(eq);
              addLogEntry(`Equipment <strong>${eq.name}</strong> was discarded.`);
            });
            discarded.equipment = [];
          }
          const discardedOwner = gameState.players[discarded.ownerIndex ?? p1.index] || p1;
          discardedOwner.discard.push(discarded);
          addLogEntry(`${p1.name} discarded <strong>${discarded.name}</strong> from ${payload.choice === "bz" ? "Battle Zone" : "Bench"} to make room for <strong>${card.name}</strong>.`);
          targetArr[targetSlot] = null;
        }

        p1.manaPool -= card.manaCost;
        p1.hand.splice(payload.cardIndex, 1);
        card.currentHealth = card.health;
        card.charge = 0;
        card.chargeAddedThisTurn = 0;
        card.isExhausted = false;
        card.hasAttackedThisTurn = false;
        card.benchLocked = false;
        card.ownerIndex = pIdx;
        if (payload.choice === "bz" && p1.nextAllyBonusDex) {
          card.dexterity = (card.dexterity || 0) + p1.nextAllyBonusDex;
          p1.nextAllyBonusDex = 0;
        }
        targetArr[targetSlot] = card;
        ensureTeamSharedZones(pIdx);
        addLogEntry(`${p1.name} deployed <strong>${card.name}</strong> to ${payload.choice === "bz" ? "Battle Zone" : "Bench"}.`);
        renderAll();
        broadcastOnlineState();
        await triggerCardPlayShowcase(p1, card, `${p1.name.toUpperCase()} DEPLOYED ALLY`, `Deployed to ${payload.choice === "bz" ? "Battle Zone" : "Bench"}`, null, findCardBoardInfo(card));
        await executeHook(card, 'onPlay', { triggerPlayer: p1 });
        await dispatchGlobalHook('onAllyEnterPlay', { triggerPlayer: p1, targetAlly: card });
        renderAll();
        broadcastOnlineState();
      }
    }
  } else if (action === 'playSkill') {
    const card = p1.hand[payload.cardIndex];
    const alreadyLearned = isTeamsMode() ? p1.skillLearnedThisTurn : gameState.skillLearnedThisTurn;
    if (card && p1.manaPool >= card.manaCost && !alreadyLearned) {
      await learnSkill(p1, payload.cardIndex);
      broadcastOnlineState();
    }
  } else if (action === 'playSynergy') {
    const card = p1.hand[payload.cardIndex];
    if (card && p1.manaPool >= card.manaCost) {
      await playSynergy(p1, payload.cardIndex);
      broadcastOnlineState();
    }
  } else if (action === 'playFlash') {
    await playFlashCard(p1, payload.cardIndex, { chosenChoiceIdx: payload.chosenChoiceIdx, targetInfo: payload.targetInfo });
    broadcastOnlineState();
  } else if (action === 'modifyCharge') {
    const targetOwnerIdx = payload.targetOwnerIndex !== undefined ? payload.targetOwnerIndex : pIdx;
    modifyCharge(targetOwnerIdx, payload.zone, payload.slotIndex, payload.delta, pIdx);
    broadcastOnlineState();
  } else if (action === 'modifyEquipCharge') {
    const targetOwnerIdx = payload.targetOwnerIndex !== undefined ? payload.targetOwnerIndex : pIdx;
    const ownerPlayer = gameState.players[targetOwnerIdx] || p1;
    let owner = (payload.ownerZone === 'hero') ? ownerPlayer.hero : (payload.ownerZone === 'bz' ? ownerPlayer.battleZone[payload.ownerSlot] : ownerPlayer.bench[payload.ownerSlot]);
    let eqCard = owner?.equipment?.[payload.equipIdx];
    if (eqCard) {
      if (payload.delta > 0 && p1.manaPool >= 1) {
        p1.manaPool -= 1;
        eqCard.charge = (eqCard.charge || 0) + 1;
        eqCard.chargeAddedThisTurn = (eqCard.chargeAddedThisTurn || 0) + 1;
      } else if (payload.delta < 0 && (eqCard.chargeAddedThisTurn || 0) > 0) {
        p1.manaPool += 1;
        eqCard.charge -= 1;
        eqCard.chargeAddedThisTurn -= 1;
      }
      renderAll();
      broadcastOnlineState();
    }
  } else if (action === 'swapSlots') {
    await swapPlayerSlots(pIdx, payload.fromZone, payload.fromSlot, payload.toZone, payload.toSlot);
    broadcastOnlineState();
  } else if (action === 'playEquip') {
    const card = p1.hand[payload.cardIndex];
    if (card && p1.gold >= card.goldCost) {
      const targetPlayerIdx = payload.targetPlayerIndex !== undefined ? payload.targetPlayerIndex : pIdx;
      const targetP = gameState.players[targetPlayerIdx] || p1;
      let targetUnit = (payload.targetType === 'hero') ? targetP.hero : targetP.battleZone[payload.targetSlot];
      if (targetUnit) {
        p1.gold -= card.goldCost;
        p1.hand.splice(payload.cardIndex, 1);
        card.charge = 0;
        card.chargeAddedThisTurn = 0;
        card.ownerIndex = pIdx;
        if (!targetUnit.equipment) targetUnit.equipment = [];
        targetUnit.equipment.push(card);
        addLogEntry(`${p1.name} equipped <strong>${card.name}</strong> to ${targetUnit.name}.`);
        await triggerCardPlayShowcase(p1, card, `${p1.name.toUpperCase()} EQUIPPED ITEM`, `Equipped ${card.name} onto ${targetUnit.name}`, null, findCardBoardInfo(targetUnit));
        renderAll();
        broadcastOnlineState();
      }
    }
  } else if (action === 'declareAttack') {
    const oppIdx = payload.targetPlayerIndex !== undefined ? payload.targetPlayerIndex : 0;
    const opp = gameState.players[oppIdx] || gameState.players[0];
    let targetUnit = (payload.tType === 'hero') ? opp.hero : (payload.tType === 'bz' ? opp.battleZone[payload.tSlot] : opp.bench[payload.tSlot]);
    if (targetUnit) {
      const liveAInfo = resolveLiveAttackerInfo(payload.aInfo);
      const atkPlayer = gameState.players[liveAInfo.playerIndex] || p1;
      const tgtInfo = {
        playerIndex: oppIdx,
        targetType: payload.tType,
        targetSlot: payload.tSlot,
        playerName: opp.name,
        cardName: targetUnit.name
      };
      if (!opp.isAI) {
        sendOnlineBroadcast({
          type: 'UI_OPEN_ATTACKER_WAITING',
          aInfo: liveAInfo,
          targetPlayerIndex: oppIdx,
          tType: payload.tType,
          tSlot: payload.tSlot
        });
      }
      if (!opp.isAI && oppIdx !== 0) {
        sendOnlineBroadcast({
          type: 'UI_PROMPT_DEFENDER',
          aInfo: liveAInfo,
          targetPlayerIndex: oppIdx,
          tType: payload.tType,
          tSlot: payload.tSlot
        });
      } else {
        await promptDefenderDeclarationAsync(liveAInfo, opp, payload.tType, payload.tSlot, targetUnit);
      }
      broadcastOnlineState();
    }
  } else if (action === 'defenderDecision') {
    if (typeof clearCombatDeclarationOverlay === 'function') clearCombatDeclarationOverlay();
    const opp = gameState.players[payload.playerIndex];
    let targetUnit = (payload.finalTargetType === 'hero') ? opp.hero : (payload.finalTargetType === 'bz' ? opp.battleZone[payload.finalTargetSlot] : opp.bench[payload.finalTargetSlot]);
    await executeStrikeResolution(resolveLiveAttackerInfo(payload.aInfo), opp, payload.finalTargetType, payload.finalTargetSlot, targetUnit, payload.isCounter, payload.heroCounterAsset, payload.defActiveWeapons);
    broadcastOnlineState();
  } else if (action === 'resolveClashDamage') {
    await resolveClashDamage();
    broadcastOnlineState();
  } else if (action === 'closeClashAndApply') {
    await handleOnlineCompleteStrikeReady(p1.index);
  } else if (action === 'completeStrikeReady') {
    await handleOnlineCompleteStrikeReady(p1.index);
  } else if (action === 'rollClashDefender') {
    await rollClashDefender();
    broadcastOnlineState();
  } else if (action === 'rollContinueReady') {
    handleOnlineRollContinueReady(p1.index);
  } else if (action === 'tradeCard') {
    const cIdx = payload.cardIndex !== undefined ? payload.cardIndex : payload.handIndex;
    const card = p1.hand[cIdx];
    const alreadyTraded = isTeamsMode() ? p1.tradedThisTurn : gameState.tradedThisTurn;
    if (card && !alreadyTraded) {
      const val = card.tradeValue || card.goldCost || 1;
      p1.gold += val;
      p1.hand.splice(cIdx, 1);
      p1.discard.push(card);
      p1.tradedThisTurn = true;
      if (!isTeamsMode()) gameState.tradedThisTurn = true;
      addLogEntry(`${p1.name} traded <strong>${card.name}</strong> for ${val} Gold.`);
      if (typeof AudioManager !== 'undefined' && AudioManager.playGold) AudioManager.playGold();
      await triggerCardPlayShowcase(p1, card, `${p1.name.toUpperCase()} TRADED CARD`, `Traded ${card.name} for +${val} Gold`);
      renderAll();
      broadcastOnlineState();
    }
  }
}

function promptOnlineEquip(pIdx, cardIndex) {
  const p = gameState.players[pIdx];
  const card = p.hand[cardIndex];
  if (!card) return;

  const options = [{ text: `${p.hero.name} (Hero)`, value: { targetPlayerIndex: pIdx, targetType: 'hero', targetSlot: 0 } }];
  if (isTeamsMode()) {
    const mateIdx = getTeammateIndex(pIdx);
    const mate = gameState.players[mateIdx];
    if (mate && !mate.isEliminated) {
      options.push({ text: `${mate.hero.name} (Teammate Hero)`, value: { targetPlayerIndex: mateIdx, targetType: 'hero', targetSlot: 0 } });
    }
  }
  p.battleZone.forEach((u, i) => {
    if (u) options.push({ text: `${u.name} (BZ Slot ${i + 1})`, value: { targetPlayerIndex: pIdx, targetType: 'bz', targetSlot: i } });
  });

  options.push({ text: "Cancel", value: null });

  showModalAsync("Equip " + card.name, "Select unit to equip:", options).then(res => {
    if (!res) return;
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      playerIndex: pIdx,
      action: 'playEquip',
      cardIndex: cardIndex,
      targetPlayerIndex: res.targetPlayerIndex,
      targetType: res.targetType,
      targetSlot: res.targetSlot
    });
  });
}

window._pendingRemoteBoardTarget = null;
function requestRemoteBoardTarget(triggerPlayer, card, reqType, abilityText = null) {
  return new Promise((resolve) => {
    const reqId = 'tgt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    window._pendingRemoteBoardTarget = { reqId, resolve };
    sendOnlineBroadcast({
      type: 'UI_BOARD_TARGET_REQUEST',
      requestId: reqId,
      targetPlayerIndex: triggerPlayer.index,
      sourceCardName: card ? card.name : 'Ability',
      reqType,
      abilityText
    });
  });
}

function broadcastOnlineState(lastLogMsg) {
  if (!onlineSession.active) return;
  ensureTeamSharedZones();
  sendOnlineBroadcast({
    type: 'STATE_SYNC',
    gameState: JSON.parse(JSON.stringify(gameState)),
    lastLog: lastLogMsg || null
  });
}

function handleOnlineRollContinueReady(playerIndex) {
  if (!onlineSession.active || onlineSession.role !== 'HOST') return;
  if (!window._onlineRollReadySet) window._onlineRollReadySet = new Set();
  window._onlineRollReadySet.add(Number(playerIndex));

  let requiredHumans = [];
  if (typeof currentClash !== 'undefined' && currentClash) {
    const involved = new Set();
    if (currentClash.attackerPlayer && !currentClash.attackerPlayer.isAI && !currentClash.attackerPlayer.isEliminated) {
      involved.add(Number(currentClash.attackerPlayer.index));
    }
    if (currentClash.defenderPlayer && !currentClash.defenderPlayer.isAI && !currentClash.defenderPlayer.isEliminated) {
      involved.add(Number(currentClash.defenderPlayer.index));
    }
    requiredHumans = Array.from(involved);
  } else {
    requiredHumans = (gameState.players || [])
      .filter(p => p && !p.isAI && !p.isEliminated)
      .map(p => Number(p.index));
  }

  const allReady = requiredHumans.length <= 1 || requiredHumans.every(idx => window._onlineRollReadySet.has(idx));
  if (!allReady) {
    if (!window._onlineRollReadySet.has(Number(getLocalPlayerIndex()))) {
      const cBtn = document.getElementById('roll-continue-btn') || document.querySelector('#modal-actions button');
      if (cBtn && !cBtn.disabled) cBtn.innerText = "✓ Opponent Ready — Click Continue";
    }
    sendOnlineBroadcast({
      type: 'UI_ROLL_CONTINUE_STATUS',
      readyPlayers: Array.from(window._onlineRollReadySet)
    });
    return;
  }

  window._onlineRollReadySet = new Set();
  sendOnlineBroadcast({ type: 'UI_ROLL_CONTINUE_DONE' });
  if (typeof activeRollAnimationContext !== 'undefined' && activeRollAnimationContext && activeRollAnimationContext.finish) {
    activeRollAnimationContext.finish();
  }
}

