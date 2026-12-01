/* =========================================================================
   CORE GAME INIT
   ========================================================================= */

function getDeckRecipeTokens(recipe) {
  if (!recipe) return [];
  const foundTokens = [];
  const seenNames = new Set();

  const addTok = (tok) => {
    if (!tok) return;
    const name = tok.name || tok["Card Name"] || "";
    if (name && !seenNames.has(name.toLowerCase())) {
      seenNames.add(name.toLowerCase());
      foundTokens.push(tok);
    }
  };

  // 1. Explicit tokens in recipe
  if (Array.isArray(recipe.tokens) && recipe.tokens.length > 0) {
    recipe.tokens.forEach(tokNameOrId => {
      const clean = String(tokNameOrId).replace(/^Token_/, '').trim();
      const tData = CARDS_DATA[tokNameOrId] || CARDS_DATA["Token_" + clean] || CARDS_BY_NAME[clean] || CARDS_BY_NAME[clean.toLowerCase()] || Object.values(CARDS_DATA).find(c => c && (c.name?.toLowerCase() === clean.toLowerCase() || c.id?.toLowerCase() === clean.toLowerCase()));
      if (tData) addTok(tData);
    });
  }

  // 2. Auto-detect tokens referenced in abilities / text
  const allCardsInRecipe = [];
  if (recipe.hero) {
    const hData = CARDS_DATA[recipe.hero] || CARDS_BY_NAME[(recipe.hero || "").replace(/^Hero_/, '')];
    if (hData) allCardsInRecipe.push(hData);
  }
  if (Array.isArray(recipe.cards)) {
    recipe.cards.forEach(item => {
      const cData = CARDS_DATA[item.id] || (item.name ? CARDS_BY_NAME[item.name] : null);
      if (cData) allCardsInRecipe.push(cData);
    });
  }

  const allRegisteredTokens = Object.values(CARDS_DATA).filter(c => c && (c.type === 'Token' || c._type === 'Token' || c.id?.startsWith('Token_')));
  allRegisteredTokens.forEach(tok => {
    const tName = (tok.name || tok["Card Name"] || "").trim().toLowerCase();
    if (!tName) return;
    for (const card of allCardsInRecipe) {
      const abText = String(card.abilities || card.description || card["Abilities"] || "").toLowerCase();
      const notes = String(card["Status Notes"] || "").toLowerCase();
      if (abText.includes(tName) || notes.includes(tName)) {
        addTok(tok);
        break;
      }
    }
  });

  return foundTokens;
}

function createPlayer(index, name, deckKey, isAI = false) {
  const recipe = DECK_RECIPES[deckKey] || (typeof BUILTIN_DECK_RECIPES !== 'undefined' && BUILTIN_DECK_RECIPES[deckKey]) || Object.values(DECK_RECIPES)[0] || (typeof BUILTIN_DECK_RECIPES !== 'undefined' && Object.values(BUILTIN_DECK_RECIPES)[0]);
  let heroData = CARDS_DATA[recipe.hero] || CARDS_BY_NAME[(recipe.hero || "").replace(/^Hero_/, '')] || CARDS_DATA["Hero_Favar Dahv, Scholar"];
  const heroCard = JSON.parse(JSON.stringify(heroData));
  let deck = [];
  recipe.cards.forEach(item => {
    for (let i = 0; i < item.count; i++) {
      let cData = CARDS_DATA[item.id] || (item.name ? CARDS_BY_NAME[item.name] : null);
      if (cData) {
        let c = JSON.parse(JSON.stringify(cData));
        c.instanceId = 'card_' + Math.random().toString(36).substr(2, 9);
        c.ownerIndex = index;
        deck.push(c);
      }
    }
  });
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return {
    index, name, deckKey, isAI, isEliminated: false, cardsDrawnThisTurn: 0,
    skillLearnedThisTurn: false, tradedThisTurn: false,
    hero: { ...heroCard, rangedAttack: 0, currentHealth: heroCard.health, equipment: [], isExhausted: false, ownerIndex: index },
    manaPool: 0, gold: 3, hand: [], deck: deck, discard: [],
    tokens: getDeckRecipeTokens(recipe),
    battleZone: [null, null, null], bench: [null, null, null], skills: [null, null, null], synergies: [null, null, null]
  };
}

function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
}

function drawCardsRaw(player, count) {
  for (let i = 0; i < count; i++) {
    if (player.deck.length === 0) break;
    player.hand.push(player.deck.pop());
  }
}

async function runTurnOrderRollOff() {
  return new Promise(resolve => {
    const modal = document.getElementById('game-modal');
    const modalContent = document.getElementById('modal-content');
    modalContent.classList.remove('wide-modal');
    const p1 = gameState.players[0];
    const p2 = gameState.players[1];

    function renderRollOffPrompt(tieAttempt = false) {
      document.getElementById('modal-title').innerText = tieAttempt ? "Turn Order Roll-Off (Tiebreaker!)" : "Determining Turn Order";
      document.getElementById('modal-body').innerHTML = `
        <div style="text-align:center; font-size:0.95rem; color:#cbd5e1;">
          Both players roll a <strong>D20</strong>. The winner chooses who takes the first turn.<br>
          <span style="font-size:0.8rem; color:var(--text-dim);">(First Player skips their 1st Draw Step and 1st Combat Phase.)</span>
        </div>
        <div class="rolloff-arena">
          <div class="rolloff-combatant">
            <div style="font-weight:700; color:var(--mana); font-size:0.9rem;">${p1.name}</div>
            <div class="rolloff-die" id="rolloff-die-p1">?</div>
          </div>
          <div style="font-weight:800; color:var(--gold); font-size:1.2rem;">VS</div>
          <div class="rolloff-combatant">
            <div style="font-weight:700; color:#f43f5e; font-size:0.9rem;">${p2.name}</div>
            <div class="rolloff-die" id="rolloff-die-p2" style="border-color:#f43f5e;">?</div>
          </div>
        </div>
        <div id="rolloff-status" style="text-align:center; font-size:1.05rem; min-height:28px; font-weight:600;"></div>
      `;
      const actionsEl = document.getElementById('modal-actions');
      actionsEl.innerHTML = "";
      const rollBtn = document.createElement('button');
      rollBtn.className = 'btn btn-primary';
      rollBtn.style.width = '100%';
      rollBtn.style.padding = '14px';
      rollBtn.style.fontSize = '1.1rem';
      rollBtn.innerText = tieAttempt ? "🎲 Roll D20 Tiebreaker" : "🎲 Roll D20 for Turn Order";
      rollBtn.onclick = () => {
        rollBtn.style.display = 'none';
        const r1 = Math.floor(Math.random() * 20) + 1;
        const r2 = Math.floor(Math.random() * 20) + 1;
        const d1 = document.getElementById('rolloff-die-p1');
        const d2 = document.getElementById('rolloff-die-p2');
        const statusEl = document.getElementById('rolloff-status');
        let startTime = Date.now();
        let delay = 35;

        function animateDice() {
          let elapsed = Date.now() - startTime;
          if (elapsed > 1000) {
            d1.innerText = r1;
            d2.innerText = r2;
            d1.style.transform = "scale(1.18)";
            d2.style.transform = "scale(1.18)";
            setTimeout(() => { d1.style.transform = "scale(1)"; d2.style.transform = "scale(1)"; }, 160);

            if (r1 === r2) {
              statusEl.innerHTML = `<span style="color:var(--gold);">Tie (${r1} vs ${r2})! Roll again!</span>`;
              addLogEntry(`Turn Order Roll tied at ${r1}! Re-rolling...`);
              const retryBtn = document.createElement('button');
              retryBtn.className = 'btn btn-primary';
              retryBtn.style.width = '100%';
              retryBtn.innerText = "🎲 Re-Roll Tiebreaker";
              retryBtn.onclick = () => renderRollOffPrompt(true);
              actionsEl.appendChild(retryBtn);
              return;
            }

            const winnerIdx = r1 > r2 ? 0 : 1;
            const winner = gameState.players[winnerIdx];
            addLogEntry(`Turn Order Roll: <strong>${p1.name}</strong> rolled ${r1}, <strong>${p2.name}</strong> rolled ${r2}. <strong>${winner.name}</strong> wins!`);

            if (!winner.isAI) {
              statusEl.innerHTML = `<span style="color:#10b981;">${winner.name} wins the roll (${Math.max(r1, r2)} vs ${Math.min(r1, r2)})!</span><br><span style="font-size:0.9rem; color:#cbd5e1;">Choose who takes the first turn:</span>`;
              const btnFirst = document.createElement('button');
              btnFirst.className = 'btn btn-primary';
              btnFirst.style.flex = '1';
              btnFirst.innerText = `${winner.name} Goes 1st`;
              btnFirst.onclick = () => {
                modal.classList.remove('active');
                resolve(winnerIdx);
              };
              const btnSecond = document.createElement('button');
              btnSecond.className = 'btn btn-secondary';
              btnSecond.style.flex = '1';
              btnSecond.innerText = `${gameState.players[1 - winnerIdx].name} Goes 1st`;
              btnSecond.onclick = () => {
                modal.classList.remove('active');
                resolve(1 - winnerIdx);
              };
              actionsEl.appendChild(btnFirst);
              actionsEl.appendChild(btnSecond);
            } else {
              // AI wins the roll and chooses whether to go 1st or 2nd dynamically based on strategy, hero class, and early tempo
              const diff = gameState.aiDifficulty || "MEDIUM";
              let aiWantsFirst = false;
              if (diff === "EASY") {
                aiWantsFirst = (Math.random() < 0.5);
              } else {
                // Early-game Rulebook tempo:
                // Going 1st skips Draw & Combat on Turn 1, so only Setup/Ramp hands want 1st
                // (e.g. Level 1 Skill + Synergy, or Level 1 Skill + early Ally for Turn-1 Skill Bonus & board establish).
                // Aggro / No-Lvl-1-Skill / Heavy hands prefer Going 2nd for the extra draw & immediate Turn-1 Combat.
                const aiHand = winner.hand || [];
                const heroMana = winner.hero?.mana || 4;
                const hasLvl1Skill = aiHand.some(c => c && c.type === "Skill" && (c.skillLevel || 1) === 1 && (c.manaCost || 0) <= heroMana);
                const hasCheapSynergy = aiHand.some(c => c && c.type === "Synergy" && (c.manaCost || 0) <= heroMana);
                const earlyAllies = aiHand.filter(c => c && c.type === "Ally" && (c.manaCost || 0) <= 2);
                const hasSturdyVanguard = aiHand.some(c => c && c.type === "Ally" && (c.manaCost || 0) <= heroMana && (c.health || 0) >= 5);

                if (diff === "HARD") {
                  if (hasLvl1Skill && (hasCheapSynergy || hasSturdyVanguard)) {
                    aiWantsFirst = true; // Prime setup hand: lock Turn-1 Skill/Synergy & free End-Phase Skill Charge
                  } else if (!hasLvl1Skill && earlyAllies.length === 0) {
                    aiWantsFirst = false; // Bricked/heavy hand: desperately needs Turn-1 draw going 2nd
                  } else if (hasLvl1Skill && earlyAllies.length >= 1) {
                    aiWantsFirst = (Math.random() < 0.70);
                  } else {
                    aiWantsFirst = false; // Aggro or lacking Lvl-1 Skill: take Turn-1 draw + immediate Combat
                  }
                } else {
                  if (hasLvl1Skill && (hasCheapSynergy || earlyAllies.length >= 1)) {
                    aiWantsFirst = (Math.random() < 0.65);
                  } else {
                    aiWantsFirst = (Math.random() < 0.35);
                  }
                }
              }

              const aiChoiceIdx = aiWantsFirst ? winnerIdx : (1 - winnerIdx);
              const chosenPlayer = gameState.players[aiChoiceIdx];
              statusEl.innerHTML = `<span style="color:#f43f5e;">${winner.name} wins the roll (${r2} vs ${r1})!</span><br><span style="font-size:0.95rem; color:var(--gold);">${winner.name} chooses <strong>${chosenPlayer.name}</strong> to take the first turn!</span>`;
              const contBtn = document.createElement('button');
              contBtn.className = 'btn btn-primary';
              contBtn.style.width = '100%';
              contBtn.innerText = "Continue to Scout Phase";
              contBtn.onclick = () => {
                modal.classList.remove('active');
                resolve(aiChoiceIdx);
              };
              actionsEl.appendChild(contBtn);
            }
          } else {
            d1.innerText = Math.floor(Math.random() * 20) + 1;
            d2.innerText = Math.floor(Math.random() * 20) + 1;
            delay += (elapsed > 500 ? 15 : 0);
            setTimeout(animateDice, delay);
          }
        }
        animateDice();
      };
      actionsEl.appendChild(rollBtn);
      modal.classList.add('active');
    }

    renderRollOffPrompt(false);
  });
}

async function runScoutPhase(player) {
  if (player.isAI) {
    const diff = gameState.aiDifficulty || "MEDIUM";
    const profile = getAIDifficultyProfile(diff);
    if (profile.scoutMaxPasses <= 0) {
      addLogEntry(`${player.name} kept their starting hand of ${player.hand.length} cards.`);
      return;
    }
    const startGold = player.gold || 3;
    const isReactiveFlashKeep = (c) => {
      if (!c || c.type !== "Flash" || typeof classifyFlashCard !== "function") return false;
      const cls = classifyFlashCard(c);
      return (cls.isHeal || cls.isEvasion) && (c.goldCost !== undefined ? c.goldCost <= startGold : (c.manaCost || 0) <= 2);
    };
    let scoutPass = 0;
    let scoutTargetMax = 7;
    while (scoutPass < profile.scoutMaxPasses && player.hand.length >= scoutTargetMax + 1) {
      const hasLvl1Skill = player.hand.some(c => c.type === "Skill" && c.skillLevel === 1);
      const earlyAllies = player.hand.filter(c => c.type === "Ally" && (c.manaCost || 0) <= 3);
      const needMore = (scoutPass === 0)
        ? (diff === "HARD" ? (!hasLvl1Skill && earlyAllies.length < 2) || (!hasLvl1Skill && earlyAllies.length === 0) : (!hasLvl1Skill && earlyAllies.length === 0))
        : (!hasLvl1Skill && earlyAllies.length === 0);
      if (!needMore) break;

      const kept = player.hand.filter(c =>
        (c.type === "Skill" && c.skillLevel === 1) ||
        (hasLvl1Skill && c.type === "Skill" && c.skillLevel === 2) ||
        (c.type === "Ally" && (c.manaCost || 0) <= 3) ||
        (c.type === "Synergy" && (c.manaCost || 0) <= 2) ||
        isReactiveFlashKeep(c)
      );
      const unwanted = player.hand.filter(c => !kept.includes(c));
      if (unwanted.length === 0) break;

      player.hand = [...kept];
      player.deck.push(...unwanted);
      shuffleDeck(player.deck);
      const toDraw = Math.max(0, scoutTargetMax - player.hand.length);
      drawCardsRaw(player, toDraw);
      scoutPass++;
      scoutTargetMax--;
      addLogEntry(`${player.name} performed Scout #${scoutPass} (kept ${kept.length}, drew to ${player.hand.length} cards).`);
    }
    if (scoutPass === 0) {
      addLogEntry(`${player.name} kept their starting hand of ${player.hand.length} cards.`);
    } else {
      renderAll();
    }
    return;
  }

  let currentMaxHand = 8;
  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  modalContent.classList.add('wide-modal');

  return new Promise(resolve => {
    function showScoutStep() {
      // Default all cards in current hand to kept (true) so player can click any unwanted cards to shuffle back, or use quick toggle buttons
      let keptSet = new Set(player.hand.map((_, idx) => idx));

      function renderScoutUI() {
        const nextMax = currentMaxHand - 1;
        const keptCount = keptSet.size;
        const returnCount = player.hand.length - keptCount;

        document.getElementById('modal-title').innerText = `Scout Hand — ${player.name} (${player.hand.length} Cards)`;

        let cardsHTML = player.hand.map((card, idx) => {
          const isKept = keptSet.has(idx);
          const hasArt = hasCardArt(card);
          if (hasArt) {
            const artUrl = getCardArtUrl(card);
            const safeName = (card.name || "").replace(/'/g, "\\'");
            return `
              <div class="scout-card ${isKept ? 'kept' : 'unwanted'}" onclick="window.toggleScoutCard(${idx})" onmouseenter="showArenaPreview(event, ${player.index}, 'scout', ${idx})" onmouseleave="hideArenaPreview()" style="padding:4px; align-items:center;">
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
              <div class="scout-card ${isKept ? 'kept' : 'unwanted'}" onclick="window.toggleScoutCard(${idx})" onmouseenter="showArenaPreview(event, ${player.index}, 'scout', ${idx})" onmouseleave="hideArenaPreview()">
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
              <button class="btn btn-secondary scout-quick-btn" onclick="window.setAllScoutCards(true)">Keep All</button>
              <button class="btn btn-secondary scout-quick-btn" onclick="window.setAllScoutCards(false)">Shuffle All</button>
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
              showToast("Click at least 1 unwanted card to shuffle back, or click 'Keep Hand & Start'!");
              return;
            }
            hideArenaPreview();
            const keptCards = [];
            const returnedCards = [];
            player.hand.forEach((c, i) => {
              if (keptSet.has(i)) keptCards.push(c);
              else returnedCards.push(c);
            });
            player.hand = keptCards;
            player.deck.push(...returnedCards);
            shuffleDeck(player.deck);
            currentMaxHand = nextMax;
            const drawNeed = Math.max(0, currentMaxHand - player.hand.length);
            drawCardsRaw(player, drawNeed);
            addLogEntry(`<strong>${player.name}</strong> Scouted: kept ${keptCards.length}, shuffled ${returnedCards.length} back, and drew ${drawNeed} (Hand: ${player.hand.length}).`);
            renderAll();
            showScoutStep();
          };
          actionsEl.appendChild(scoutBtn);
        }

        const keepBtn = document.createElement('button');
        keepBtn.className = 'btn btn-primary';
        keepBtn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
        keepBtn.innerText = `✓ Keep Hand (${player.hand.length} Cards) & Ready`;
        keepBtn.onclick = () => {
          hideArenaPreview();
          modal.classList.remove('active');
          modalContent.classList.remove('wide-modal');
          addLogEntry(`<strong>${player.name}</strong> locked in their hand of ${player.hand.length} cards.`);
          if (typeof onTutorialAction === 'function') onTutorialAction('SCOUT_KEPT', { player });
          resolve();
        };
        actionsEl.appendChild(keepBtn);
      }

      window.toggleScoutCard = (idx) => {
        if (keptSet.has(idx)) keptSet.delete(idx);
        else keptSet.add(idx);
        renderScoutUI();
      };

      window.setAllScoutCards = (keepAll) => {
        if (keepAll) keptSet = new Set(player.hand.map((_, i) => i));
        else keptSet.clear();
        renderScoutUI();
      };

      modal.classList.add('active');
      renderScoutUI();
      if (typeof updateTutorialUI === 'function') updateTutorialUI();
    }

    showScoutStep();
  });
}

async function startGame() {
  if (typeof AudioManager !== 'undefined') {
    AudioManager.playBGM();
  }
  if (gameState.gameMode === "TUTORIAL") {
    startTutorialBattle();
    return;
  }
  if (gameState.gameMode === "INDEPTH_TUTORIAL") {
    startInDepthTutorialBattle();
    return;
  }
  onlineSession.active = false;
  onlineSession.myPlayerIndex = 0;
  gameState.multiplayerType = "1V1";
  gameState.viewedOpponentIndex = 1;
  const gScreen = document.getElementById('game-screen');
  if (gScreen) gScreen.classList.remove('teams-mode', 'ffa-mode');
  const badge = document.getElementById('online-match-badge');
  const exitBtn = document.getElementById('btn-session-exit');
  if (badge) badge.style.display = 'none';
  if (exitBtn) exitBtn.style.display = 'none';

  document.getElementById('menu-screen').classList.remove('active'); document.getElementById('game-screen').classList.add('active');
  if (typeof initMobileHandDrawerDrag === 'function') initMobileHandDrawerDrag();
  if (typeof resetMobileDrawerPosition === 'function') resetMobileDrawerPosition();
  const sbToolbar = document.getElementById('sandbox-toolbar');
  if (sbToolbar) sbToolbar.style.display = (gameState.gameMode === "TEST") ? 'flex' : 'none';
  const isSandbox = (gameState.gameMode === "TEST");
  const p1IsAI = false; 
  const p2IsAI = !isSandbox && (gameState.gameMode === "AI");
  const diffLabel = gameState.aiDifficulty === "EASY" ? "Easy" : (gameState.aiDifficulty === "HARD" ? "Hard" : "Medium");
  const p1Name = currentLoggedInUser ? currentLoggedInUser : "Player 1";
  const oppSelect = document.getElementById('opponent-deck-select');
  if (oppSelect && oppSelect.value && DECK_RECIPES[oppSelect.value]) {
    gameState.player2DeckKey = oppSelect.value;
  }
  gameState.players = [
    createPlayer(0, p1Name + " (" + gameState.player1DeckKey + ")", gameState.player1DeckKey, p1IsAI),
    createPlayer(1, (p2IsAI ? `AI [${diffLabel}] (` : "Player 2 (") + gameState.player2DeckKey + ")", gameState.player2DeckKey, p2IsAI)
  ];
  preloadAllDeckImages();
  gameState.turnNumber = 1;
  gameState.isPreMatchSetup = true;
  if (typeof lastCinematicBannerState !== 'undefined') lastCinematicBannerState.matchKey = null;
  for (let p = 0; p < 2; p++) {
    drawCardsRaw(gameState.players[p], 8);
  }
  renderAll();

  // 1. D20 Roll-Off to determine who takes the first turn
  const chosenFirstIdx = await runTurnOrderRollOff();
  gameState.firstPlayerIndex = chosenFirstIdx;
  gameState.activePlayerIndex = chosenFirstIdx;
  document.getElementById('turn-indicator').innerText = "Turn 1 • " + gameState.players[gameState.activePlayerIndex].name;
  addLogEntry(`<strong>${gameState.players[chosenFirstIdx].name}</strong> will take the First Turn!`);
  renderAll();

  // 2. Scout Phase for both players
  await runScoutPhase(gameState.players[0]);
  await runScoutPhase(gameState.players[1]);

  // 3. Begin Turn 1 Mana Phase
  runManaPhase(); renderAll();
}

