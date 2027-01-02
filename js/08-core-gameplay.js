/* =========================================================================
   CORE GAMEPLAY ACTIONS
   ========================================================================= */

async function drawCard(player, isFromAbility = false) {
  if (player.deck.length === 0) { addLogEntry(player.name + " Loot deck is empty!"); return null; }
  const c = player.deck.pop(); player.hand.push(c); addLogEntry(player.name + " drew 1 card (" + c.name + ").");
  player.cardsDrawnThisTurn += 1;
  if (isFromAbility && !window.LOREFALL_SIM_FAST) {
    if (!onlineSession.active || onlineSession.role === 'HOST') {
      playCardDrawVisual(player, c);
    }
    if (onlineSession.active && onlineSession.role === 'HOST') {
      sendOnlineBroadcast({
        type: 'UI_DRAW_ANIMATION',
        playerIndex: player.index,
        card: {
          name: c.name, type: c.type, subtype: c.subtype,
          manaCost: c.manaCost, goldCost: c.goldCost,
          abilities: typeof c.abilities === 'string' ? c.abilities : '',
          image_url: c.image_url || ''
        }
      });
    }
  }
  await dispatchGlobalHook('onDrawCard', { triggerPlayer: player, isFromAbility });
  renderAll(); return c;
}

let _healHookDepth = 0;
async function healCharacter(player, target, amount) {
  const ownerP = gameState.players.find(pl => pl && (pl.hero === target || pl.battleZone.includes(target) || pl.bench.includes(target))) || player;
  const healMult = typeof getFriendlyAllyHealMultiplier === 'function' ? getFriendlyAllyHealMultiplier(ownerP, target) : 1;
  const effectiveAmt = amount * healMult;
  let actualGained = 0;
  if (target.type === "Hero") {
      const maxH = target.maxHealth || target.health;
      const prevH = target.currentHealth;
      target.currentHealth = Math.min(maxH, target.currentHealth + effectiveAmt);
      actualGained = target.currentHealth - prevH;
      addLogEntry(`${target.name} healed for ${actualGained} (Cap: ${maxH}).`);
  } else {
      const prevH = target.currentHealth;
      target.currentHealth = target.currentHealth + effectiveAmt;
      actualGained = target.currentHealth - prevH;
      addLogEntry(`${target.name} healed for ${actualGained}${healMult > 1 ? ` (doubled x${healMult}!)` : ''} (New HP: ${target.currentHealth}).`);
  }
  if (actualGained > 0 && _healHookDepth < 3) {
      gameState.healthGainedThisTurn = (gameState.healthGainedThisTurn || 0) + actualGained;
      _healHookDepth++;
      try {
          await dispatchGlobalHook('onHeal', { triggerPlayer: player, healedTarget: target, amount: actualGained });
      } finally {
          _healHookDepth = Math.max(0, _healHookDepth - 1);
      }
  }
  renderAll(); 
}

async function setPhase(phaseName) {
  if (!gameState || gameState.gameOver) return;
  const phaseEpoch = window._battleSessionEpoch || 0;
  gameState.currentPhaseIndex = PHASES.indexOf(phaseName); updatePhaseTracker(); showToast("Phase Shift: " + phaseName + " PHASE");
  if (onlineSession.active) {
    sendOnlineBroadcast({
      type: 'UI_PHASE_CHANGE',
      phaseName: phaseName,
      activePlayerIndex: gameState.activePlayerIndex
    });
  }
  const player = gameState.players[gameState.activePlayerIndex];
  const activeMembers = isTeamsMode()
    ? gameState.players.filter(p => p && isSameTeam(p.index, gameState.activePlayerIndex) && !p.isEliminated)
    : [player].filter(Boolean);

  if (phaseName === "COMMAND") {
    activeMembers.forEach(p => {
      [...p.battleZone, ...p.bench, ...p.skills].forEach(u => { if (u) { u.benchLocked = false; u.chargeAddedThisTurn = 0; } });
      if (p.hero.equipment) p.hero.equipment.forEach(eq => { if (eq) eq.chargeAddedThisTurn = 0; });
    });
    // If in Teams mode and a human player has an AI teammate on their team, let the AI teammate execute its Command Phase actions alongside the human!
    if (isTeamsMode() && player && !player.isAI && (!onlineSession.active || onlineSession.role === 'HOST')) {
      setTimeout(async () => {
        if (typeof isBattleAborted === 'function' && isBattleAborted(phaseEpoch)) return;
        if (PHASES[gameState.currentPhaseIndex] !== "COMMAND") return;
        for (const mate of activeMembers) {
          if (mate.isAI && !mate.isEliminated && !mate._aiCommandDoneThisTurn) {
            mate._aiCommandDoneThisTurn = true;
            await runAITeammateCommandPhase(mate);
            if (onlineSession.active && onlineSession.role === 'HOST') {
              broadcastOnlineState();
            }
          }
        }
      }, 750);
    }
  } else if (phaseName === "COMBAT") {
    // If we are in Teams mode and there is a living AI teammate on the active team while a human triggered COMBAT, let the AI teammate play its Command Phase actions first!
    if (isTeamsMode() && !player.isAI) {
      for (const mate of activeMembers) {
        if (mate.isAI && !mate._aiCommandDoneThisTurn) {
          mate._aiCommandDoneThisTurn = true;
          await runAITeammateCommandPhase(mate);
        }
      }
    }

    gameState.strikesUsed = 0;
    gameState.maxStrikes = 3;
    gameState.selectedAttacker = null;
    updateStrikePips();

    // Start of Combat Phase: Resolve Curse D20 check & Poison Chance rolls
    for (const p of activeMembers) {
      if (p.isCursed) {
        const cRoll = rollD20();
        const cDex = getStat(p.hero, 'dexterity', p);
        const cTotal = cRoll + cDex;
        await performAnimatedRoll("Curse Check", `<strong>${p.hero.name}</strong> rolls D20 + Dex to lift Curse! (Need 20+)`, cRoll, cDex, 20, false, null, p.index);
        if (cTotal >= 20) {
          p.isCursed = false;
          addLogEntry(`<strong style="color:#10b981;">Curse Lifted!</strong> (${cRoll} + ${cDex} = ${cTotal})`);
          await dispatchGlobalHook('onChanceWin', { triggerPlayer: p, rollerUnit: p.hero });
        } else {
          addLogEntry(`<span style="color:#a855f7;">Curse persists (${cRoll} + ${cDex} = ${cTotal} < 20). ${p.name}'s units have Disadvantage!</span>`);
        }
      }
    }

    const poisonedUnits = [...player.battleZone, ...player.bench].filter(u => u && u.isPoisoned);
    for (const pUnit of poisonedUnits) {
      const pRoll = rollD20();
      const pDex = getStat(pUnit, 'dexterity', player);
      const pTotal = pRoll + pDex;
      await performAnimatedRoll("Poison Check", `<strong>${pUnit.name}</strong> is poisoned! Rolling for chance to survive (11+)`, pRoll, pDex, 11, false, null, player.index);
      if (pTotal < 11) {
        addLogEntry(`<strong style="color:#f43f5e;">${pUnit.name} succumbed to Poison!</strong> (${pRoll} + ${pDex} = ${pTotal})`);
        pUnit.currentHealth = 0;
        await checkDefeated(player, pUnit);
      } else {
        addLogEntry(`<span style="color:#10b981;">${pUnit.name} survived Poison this turn (${pRoll} + ${pDex} = ${pTotal}).</span>`);
        await dispatchGlobalHook('onChanceWin', { triggerPlayer: player, rollerUnit: pUnit });
      }
    }

    const isTutorialCombat = typeof tutorialState !== 'undefined' && tutorialState && tutorialState.active;
    if (!isTutorialCombat && (!onlineSession.active || onlineSession.role === 'HOST') && player && !player.isAI && typeof hasAnyAvailableStrikes === 'function' && !hasAnyAvailableStrikes(gameState.activePlayerIndex)) {
      showToast("No strikes available — advancing to End Phase.");
      await setPhase("END");
      return;
    }
  } else if (phaseName === "END") {
    // End Phase: Benched Allies (Garrison Bonus) gain +1 Charge; choose 1 learned Skill to gain +1 Charge.
    const isTutorialActive = typeof tutorialState !== 'undefined' && tutorialState && tutorialState.active;
    if (!isTutorialActive && player) {
      player.bench.forEach(ally => {
        if (ally && ally.chargeReq !== undefined) {
          ally.charge = (ally.charge || 0) + 1;
          addLogEntry(`<strong style='color:#a855f7;'>Garrison Bonus:</strong> ${ally.name} on Bench gained +1 Charge⚡ (${ally.charge}⚡).`);
        }
      });
      for (const p of activeMembers) {
        const learnedSkills = (p.skills || []).map((s, idx) => ({ skill: s, idx })).filter(x => x.skill && x.skill.chargeReq !== undefined);
        if (learnedSkills.length === 1) {
          const sk = learnedSkills[0].skill;
          sk.charge = (sk.charge || 0) + 1;
          addLogEntry(`<strong style='color:#a855f7;'>End Phase Skill Bonus:</strong> ${sk.name} gained +1 Charge⚡ (${sk.charge}⚡).`);
        } else if (learnedSkills.length > 1) {
          let chosenSkill = null;
          if (p.isAI) {
            learnedSkills.sort((a, b) => {
              const aUncharged = (a.skill.charge || 0) === 0 ? 1 : 0;
              const bUncharged = (b.skill.charge || 0) === 0 ? 1 : 0;
              if (aUncharged !== bUncharged) return bUncharged - aUncharged;
              return (b.skill.skillLevel || 1) - (a.skill.skillLevel || 1);
            });
            chosenSkill = learnedSkills[0].skill;
          } else if (!onlineSession.active || isLocalPlayer(p.index)) {
            const opts = learnedSkills.map(x => ({
              text: `${x.skill.name} (Lv.${x.skill.skillLevel || 1} • ${x.skill.charge || 0}⚡)`,
              value: x.skill
            }));
            chosenSkill = await showModalAsync("End Phase Skill Bonus", `Choose <strong>1</strong> learned Skill to gain <strong>+1 Charge⚡</strong>:`, opts);
            if (!chosenSkill) chosenSkill = learnedSkills[0].skill;
          } else {
            chosenSkill = learnedSkills[0].skill;
          }
          if (chosenSkill) {
            chosenSkill.charge = (chosenSkill.charge || 0) + 1;
            addLogEntry(`<strong style='color:#a855f7;'>End Phase Skill Bonus:</strong> ${chosenSkill.name} gained +1 Charge⚡ (${chosenSkill.charge}⚡).`);
          }
        }
      }
    }
  }
  renderAll();
  if (onlineSession.active) {
    broadcastOnlineState();
  }
  checkAIAction();
}

async function advancePhase(fromAI = false, fromNetworkPlayerIndex = null) {
  if (!gameState || gameState.gameOver) return;
  const activeP = gameState.players[gameState.activePlayerIndex];
  const isBotTurn = Boolean(activeP && activeP.isAI);
  if (onlineSession.active && fromNetworkPlayerIndex === null) {
    if (!fromAI && !(isBotTurn && onlineSession.role === 'HOST') && !isPlayerActiveTurn(onlineSession.myPlayerIndex)) {
      showToast("It is not your turn!");
      return;
    }
    if (onlineSession.role !== 'HOST') {
      sendOnlineBroadcast({
        type: 'CLIENT_ACTION',
        playerIndex: onlineSession.myPlayerIndex,
        action: 'advancePhase'
      });
      return;
    }
  }

  const current = PHASES[gameState.currentPhaseIndex];
  if (current === "MANA") await setPhase("COMMAND");
  else if (current === "COMMAND") {
    const isFirstTurnTeamOrPlayer = isTeamsMode()
      ? (gameState.turnNumber === 1 && isSameTeam(gameState.activePlayerIndex, gameState.firstPlayerIndex))
      : (gameState.turnNumber === 1 && gameState.activePlayerIndex === gameState.firstPlayerIndex);
    if (isFirstTurnTeamOrPlayer && gameState.gameMode !== "TUTORIAL") {
      if (isTeamsMode()) {
        const activeMembers = gameState.players.filter(p => p && isSameTeam(p.index, gameState.activePlayerIndex) && !p.isEliminated);
        for (const mate of activeMembers) {
          if (mate.isAI && !mate._aiCommandDoneThisTurn) {
            mate._aiCommandDoneThisTurn = true;
            await runAITeammateCommandPhase(mate);
          }
        }
      }
      addLogEntry(`First Turn Rule: <strong>${isTeamsMode() ? 'Team ' + (getTeamIndex(gameState.activePlayerIndex) + 1) : gameState.players[gameState.activePlayerIndex].name}</strong> skips the Combat Phase.`);
      await setPhase("END");
    } else await setPhase("COMBAT");
  } else if (current === "COMBAT") {
    if (gameState.irithMandatoryStrike) {
      showToast("Irith Goldenthorn must strike after if able!", true);
      return;
    }
    await setPhase("END");
  }
  else if (current === "END") await resolveEndPhase();

  if (typeof onTutorialAction === 'function') {
    onTutorialAction('PHASE_ADVANCED', { phase: PHASES[gameState.currentPhaseIndex] });
  }

  if (onlineSession.active && onlineSession.role === 'HOST') {
    broadcastOnlineState();
  }
}

async function runManaPhase() {
  gameState.isPreMatchSetup = false;
  gameState.currentPhaseIndex = 0;
  ensureTeamSharedZones();
  const activeP = gameState.players[gameState.activePlayerIndex];
  const oppP = getPrimaryOpponentForPlayer(gameState.activePlayerIndex);
  const activeMembers = isTeamsMode()
    ? gameState.players.filter(p => p && isSameTeam(p.index, gameState.activePlayerIndex) && !p.isEliminated)
    : [activeP].filter(Boolean);

  if (isFFAMode() && gameState.activePlayerIndex !== getLocalPlayerIndex()) {
    gameState.viewedOpponentIndex = gameState.activePlayerIndex;
  }

  gameState.strikesUsed = 0; gameState.maxStrikes = 3; gameState.skillLearnedThisTurn = false; gameState.tradedThisTurn = false; updateStrikePips();
  gameState.enemiesDefeatedThisTurn = false;
  gameState.healthGainedThisTurn = 0;
  (gameState.players || []).forEach(pl => { if (pl) pl.defeatedEnemyAllyThisTurn = false; });
  // Clear "until your next turn" effects cast by the newly active player(s)
  const activeIdxs = new Set(activeMembers.map(am => am.index));
  (gameState.players || []).forEach(pl => {
    if (!pl) return;
    [pl.hero, ...pl.battleZone, ...pl.bench, ...pl.skills].forEach(u => {
      if (!u) return;
      Object.keys(u).forEach(k => {
        if (k.startsWith("untilNextTurnOwner_")) {
          const kwName = k.slice("untilNextTurnOwner_".length);
          if (activeIdxs.has(u[k])) {
            delete u["untilNextTurn_" + kwName];
            delete u[k];
          }
        }
      });
    });
  });
  gameState.enemyTookNonCombatDamageThisTurn = false;

  activeMembers.forEach(p => {
    p.cardsDrawnThisTurn = 0;
    p.nextAllyBonusDex = 0;
    p.skillLearnedThisTurn = false;
    p.tradedThisTurn = false;
    p._aiCommandDoneThisTurn = false;
    [p.hero, ...(p.hero.equipment || []), ...p.battleZone, ...p.bench, ...p.skills, ...p.synergies].forEach(c => {
      if (c) {
        c.usedThisTurn = false;
        c.usesThisTurn = 0;
        if (c.equipment) c.equipment.forEach(eq => { if (eq) { eq.usedThisTurn = false; eq.usesThisTurn = 0; } });
      }
    });
  });
  
  // Expire "until your next turn" debuffs (e.g. Soporific Dart) on opponent units
  gameState.players.forEach(pl => {
    if (pl && !isSameTeam(pl.index, gameState.activePlayerIndex)) {
      [pl.hero, ...pl.battleZone, ...pl.bench].forEach(u => {
        if (u && u.soporificPowerDebuff) delete u.soporificPowerDebuff;
      });
    }
  });

  // Handle revived allies that discard at start of next turn (Tainted Awakening)
  for (const u of [...activeP.battleZone, ...activeP.bench]) {
      if (u && u.discardAtTurnStart) {
          delete u.discardAtTurnStart;
          addLogEntry(`${u.name} was discarded at the start of turn.`);
          if (activeP.battleZone.includes(u)) activeP.battleZone[activeP.battleZone.indexOf(u)] = null;
          if (activeP.bench.includes(u)) activeP.bench[activeP.bench.indexOf(u)] = null;
          const ownerP = gameState.players[u.ownerIndex ?? activeP.index] || activeP;
          ownerP.discard.push(u);
      }
  }
  shiftSlotsLeft(activeP);
  ensureTeamSharedZones(activeP.index);

  activeMembers.forEach(p => {
    if (!p) return;
    if (p.hero) {
      if (p.hero.isFrozen) { p.hero.isFrozen = false; } else { p.hero.isExhausted = false; }
      if (Array.isArray(p.hero.equipment)) {
        p.hero.equipment.forEach(eq => { if (eq) eq.isExhausted = false; });
      }
    }
    [...p.battleZone, ...p.bench].forEach(ally => {
      if (ally) {
        ally.currentHealth = ally.maxHealth || ally.health;
        if (ally.isFrozen) { ally.isFrozen = false; } else { ally.isExhausted = false; }
        if (Array.isArray(ally.equipment)) {
          ally.equipment.forEach(eq => { if (eq) eq.isExhausted = false; });
        }
      }
    });
    [p.hero, ...p.battleZone, ...p.bench, ...p.skills].forEach(u => {
      if (u) {
        Object.keys(u).forEach(k => { if(k.startsWith("temp")) delete u[k]; });
      }
    });
  });

  const isFirstTurnSkipDraw = isTeamsMode()
    ? (gameState.turnNumber === 1 && isSameTeam(gameState.activePlayerIndex, gameState.firstPlayerIndex))
    : (gameState.turnNumber === 1 && gameState.activePlayerIndex === gameState.firstPlayerIndex);

  let anySelfDrew = false;
  let anyDrew = false;
  for (const p of activeMembers) {
    if (!isFirstTurnSkipDraw) {
      const drawn = await drawCard(p, false);
      if (drawn) {
        anyDrew = true;
        if (isLocalPlayer(p.index) && !p.isAI) anySelfDrew = true;
        if (!onlineSession.active || onlineSession.role === 'HOST') {
          playCardDrawVisual(p, drawn);
        }
        if (onlineSession.active && onlineSession.role === 'HOST') {
          sendOnlineBroadcast({
            type: 'UI_DRAW_ANIMATION',
            playerIndex: p.index,
            card: {
              name: drawn.name, type: drawn.type, subtype: drawn.subtype,
              manaCost: drawn.manaCost, goldCost: drawn.goldCost,
              abilities: typeof drawn.abilities === 'string' ? drawn.abilities : '',
              image_url: drawn.image_url || ''
            }
          });
        }
      }
    } else {
      addLogEntry(`First Turn Rule: <strong>${p.name}</strong> skips the Draw Step.`);
    }
  }

  updatePhaseTracker(); renderAll();
  if (onlineSession.active && onlineSession.role === 'HOST') {
    broadcastOnlineState();
  }
  if (anyDrew && !window.LOREFALL_SIM_FAST) {
    await new Promise(r => setTimeout(r, anySelfDrew ? 1650 : 1050));
  }

  for (const p of activeMembers) {
    if (!p.isEliminated) {
      let manaGen = p.hero.mana;
      p.manaPool += manaGen;
      addLogEntry(p.name + " generated " + manaGen + " Mana.");
    }
    await dispatchGlobalHook('onTurnStart', { triggerPlayer: p });
    if (p.hand.length > 10) {
      const discarded = p.hand.pop();
      p.discard.push(discarded);
      addLogEntry("Hand limit exceeded! Discarded " + discarded.name + ".");
    }
  }

  updatePhaseTracker(); renderAll();
  if (onlineSession.active && onlineSession.role === 'HOST') {
    broadcastOnlineState();
  }
  const waitForManaBannerAndAdvance = async () => {
    if (PHASES[gameState.currentPhaseIndex] !== "MANA") return;
    if (typeof cinematicBannerRunning !== 'undefined' && (cinematicBannerRunning || (Array.isArray(cinematicBannerQueue) && cinematicBannerQueue.length > 0))) {
      setTimeout(waitForManaBannerAndAdvance, 120);
      return;
    }
    await setPhase("COMMAND");
  };
  setTimeout(waitForManaBannerAndAdvance, window.LOREFALL_SIM_FAST ? 5 : (window.LOREFALL_FAST_TEST ? 90 : 1150));
}

async function resolveEndPhase() {
    ensureTeamSharedZones();
    const activeP = gameState.players[gameState.activePlayerIndex];
    const activeMembers = isTeamsMode()
      ? gameState.players.filter(p => p && isSameTeam(p.index, gameState.activePlayerIndex) && !p.isEliminated)
      : [activeP].filter(Boolean);

    // In Lorefall rules, unused mana persists and carries over across turns (mana is NOT reset to 0 in the End Phase).
    // Exhaustion and Ally health damage only reset at the beginning of each player's own turn (in runManaPhase).
    gameState.players.forEach(p => {
        if (!p) return;
        [...p.battleZone, ...p.bench].forEach(ally => {
            if (ally) {
                ally.chargeAddedThisTurn = 0;
            }
        });
        [p.hero, ...p.battleZone, ...p.bench, ...p.skills].forEach(u => {
            if (u) {
                Object.keys(u).forEach(k => { if (k.startsWith("temp")) delete u[k]; });
            }
        });
    });

  if (isTeamsMode()) {
    const nextTeamIdx = 1 - getTeamIndex(gameState.activePlayerIndex);
    const candA = nextTeamIdx === 0 ? 0 : 2;
    const candB = nextTeamIdx === 0 ? 1 : 3;
    const preferHuman = (gameState.players[candA] && !gameState.players[candA].isEliminated && !gameState.players[candA].isAI)
      ? candA
      : ((gameState.players[candB] && !gameState.players[candB].isEliminated && !gameState.players[candB].isAI)
          ? candB
          : ((gameState.players[candA] && !gameState.players[candA].isEliminated) ? candA : candB));
    gameState.activePlayerIndex = preferHuman;
    if (getTeamIndex(gameState.activePlayerIndex) === getTeamIndex(gameState.firstPlayerIndex)) {
      gameState.turnNumber += 1;
    }
  } else if (isFFAMode()) {
    const totalP = gameState.players.length;
    let nextIdx = (gameState.activePlayerIndex + 1) % totalP;
    let wrappedToFirst = (nextIdx === gameState.firstPlayerIndex);
    for (let step = 0; step < totalP; step++) {
      if (gameState.players[nextIdx] && !gameState.players[nextIdx].isEliminated) break;
      nextIdx = (nextIdx + 1) % totalP;
      if (nextIdx === gameState.firstPlayerIndex) wrappedToFirst = true;
    }
    gameState.activePlayerIndex = nextIdx;
    if (wrappedToFirst) gameState.turnNumber += 1;
  } else {
    gameState.activePlayerIndex = 1 - gameState.activePlayerIndex;
    if (gameState.activePlayerIndex === gameState.firstPlayerIndex) gameState.turnNumber += 1;
  }

  gameState.currentPhaseIndex = 0;
  updateTurnIndicator();
  if (onlineSession.active && onlineSession.role !== 'HOST') {
    renderAll();
    return;
  }
  await runManaPhase();
}

async function playCardFromHand(cardIndex) {
  toggleMobileHandDrawer(false);
  const myIdx = getLocalPlayerIndex();
  if (onlineSession.active) {
    if (!isPlayerActiveTurn(myIdx)) {
      showToast("It is not your turn!");
      return;
    }
  }

  const p = gameState.players[myIdx]; if (!p || p.isAI || p.isEliminated) return;
  const currentPhase = PHASES[gameState.currentPhaseIndex]; const card = p.hand[cardIndex]; if (!card) return;
  
  if (card.type === "Flash") {
    await promptPlayFlash(p, cardIndex);
    return;
  }
  if (currentPhase !== "COMMAND") { showToast("You can only play cards during Command Phase!"); return; }
  
  if (card.type === "Ally") { if (p.manaPool < card.manaCost) { showToast("Not enough Mana!"); return; } promptDeployAlly(p, cardIndex); } 
  else if (card.type === "Skill") {
    if (p.manaPool < card.manaCost) { showToast("Not enough Mana!"); return; }
    const alreadyLearned = isTeamsMode() ? p.skillLearnedThisTurn : gameState.skillLearnedThisTurn;
    if (alreadyLearned) { showToast("Limit 1 Skill learned per turn!"); return; }
    if (onlineSession.active && onlineSession.role !== 'HOST') {
      sendOnlineBroadcast({ type: 'CLIENT_ACTION', playerIndex: myIdx, action: 'playSkill', cardIndex });
      return;
    }
    await learnSkill(p, cardIndex);
  } 
  else if (card.type === "Equipment") {
    if (p.gold < card.goldCost) { showToast("Not enough Gold!"); return; }
    if (onlineSession.active && onlineSession.role !== 'HOST') {
      promptOnlineEquip(myIdx, cardIndex);
      return;
    }
    promptEquip(p, cardIndex);
  } 
  else if (card.type === "Synergy") {
    if (p.manaPool < card.manaCost) { showToast("Not enough Mana!"); return; }
    if (onlineSession.active && onlineSession.role !== 'HOST') {
      sendOnlineBroadcast({ type: 'CLIENT_ACTION', playerIndex: myIdx, action: 'playSynergy', cardIndex });
      return;
    }
    await playSynergy(p, cardIndex);
  }
}

async function promptPlayFlash(player, cardIndex) {
  const card = player.hand[cardIndex];
  if (!card) return;
  const isItem = card.subtype === "Item" || (card.subtype !== "Event" && card.goldCost !== undefined);
  const isEvent = card.subtype === "Event" || (card.subtype !== "Item" && card.manaCost !== undefined && card.goldCost === undefined);
  const reqGold = Number(card.goldCost) || 0;
  const reqMana = Number(card.manaCost) || 0;
  if (isItem && player.gold < reqGold) { showToast("Not enough Gold for Item!"); return; }
  if (isEvent && player.manaPool < reqMana) { showToast("Not enough Mana for Flash Action!"); return; }

  let chosenChoiceIdx = undefined;
  let targetInfo = null;

  // 1. Check for chooseOne
  const chooseOneAbility = card.mechanics?.passiveAbilities?.find(a => a.effect && a.effect.action === "chooseOne");
  if (chooseOneAbility) {
    const effect = chooseOneAbility.effect;
    const choices = effect.choices.map((choice, idx) => {
      let text = `Option ${idx + 1}`;
      if (choice.action === "resourceGain") text = `Gain ${choice.amount} ${choice.type}`;
      if (choice.action === "addCharge") text = `+${choice.amount} Charge to ${choice.target === 'targetSkill' ? 'Skill' : 'Ally'}`;
      if (choice.action === "searchDeck") text = `Search Loot Deck`;
      return { text: text, value: idx };
    });
    choices.push({ text: "Cancel", value: null });
    const abilityText = card.abilities || "Choose an effect for this card.";
    const selectedIdx = await showModalAsync(`Activating: ${card.name}`, `<strong>Ability:</strong> <i>${abilityText}</i><br><br>Choose an option:`, choices);
    if (selectedIdx === null || selectedIdx === undefined) return;
    chosenChoiceIdx = selectedIdx;

    const chosenSubEffect = effect.choices[chosenChoiceIdx];
    if (chosenSubEffect && isBoardTargetType(chosenSubEffect.target)) {
      if (!hasValidBoardTarget(player, chosenSubEffect.target)) {
        showToast("No valid targets on the board!");
        return;
      }
      const chosenText = chosenSubEffect.text || (choices[chosenChoiceIdx] && choices[chosenChoiceIdx].text) || null;
      const chosenUnit = await new Promise(res => {
        promptForBoardTarget(player, `Select a target for ${card.name}.`, (tP, tType, tSlot, tUnit) => {
          if (tUnit && tP) {
            targetInfo = { playerIndex: tP.index, targetType: tType, targetSlot: tSlot };
          }
          res(tUnit);
        }, card, chosenSubEffect.target, chosenText);
      });
      if (!chosenUnit) return;
    }
  } else {
    // 2. Check if card has an onPlay ability requiring a board target
    let reqType = null;
    let matchingOnPlayAbility = null;
    if (card.mechanics?.passiveAbilities) {
      for (const ability of card.mechanics.passiveAbilities) {
        if (ability.trigger === "onPlay" && ability.effect) {
          if (isBoardTargetType(ability.effect.target)) { reqType = ability.effect.target; matchingOnPlayAbility = ability; break; }
          else if (ability.effect.successEffect && isBoardTargetType(ability.effect.successEffect.target)) { reqType = ability.effect.successEffect.target; matchingOnPlayAbility = ability; break; }
        }
      }
    }
    if (reqType) {
      if (!hasValidBoardTarget(player, reqType)) {
        showToast("No valid targets on the board!");
        return;
      }
      const onPlayAbilityText = (matchingOnPlayAbility && typeof getSpecificAbilityText === 'function')
        ? getSpecificAbilityText(card, matchingOnPlayAbility)
        : null;
      const chosenUnit = await new Promise(res => {
        promptForBoardTarget(player, `Select a target for ${card.name}.`, (tP, tType, tSlot, tUnit) => {
          if (tUnit && tP) {
            targetInfo = { playerIndex: tP.index, targetType: tType, targetSlot: tSlot };
          }
          res(tUnit);
        }, card, reqType, onPlayAbilityText);
      });
      if (!chosenUnit) return;
    }
  }

  if (onlineSession.active && onlineSession.role !== 'HOST') {
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      playerIndex: player.index,
      action: 'playFlash',
      cardIndex: cardIndex,
      chosenChoiceIdx: chosenChoiceIdx,
      targetInfo: targetInfo
    });
    return;
  }

  await playFlashCard(player, cardIndex, { chosenChoiceIdx, targetInfo });
}

async function playFlashCard(player, cardIndex, networkData = null) {
  const card = player.hand[cardIndex];
  if (!card) return;
  const isEvent = card.subtype === "Event" || card.subtype === "Action" || (card.subtype !== "Item" && card.manaCost !== undefined && card.goldCost === undefined);
  const isItem = !isEvent && (card.subtype === "Item" || card.goldCost !== undefined);
  const reqGold = Number(card.goldCost) || 0;
  const reqMana = Number(card.manaCost) || 0;
  if (isItem && player.gold < reqGold) { showToast("Not enough Gold for Item!"); return; }
  if (isEvent && player.manaPool < reqMana) { showToast("Not enough Mana for Flash Action!"); return; }

  if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) {
    AudioManager.playCardPlay();
  }
  if (isItem) player.gold -= reqGold; else player.manaPool -= reqMana;
  player.hand.splice(cardIndex, 1); player.discard.push(card);
  
  const context = { triggerPlayer: player, isFlashCard: true };
  if (networkData) {
    if (networkData.chosenChoiceIdx !== undefined) context.chosenChoiceIdx = networkData.chosenChoiceIdx;
    if (networkData.targetInfo) {
      context.targetInfo = networkData.targetInfo;
      context.targetUnit = resolveUnitFromTargetInfo(networkData.targetInfo);
    }
  }

  const flashHasBoardTargetAbility = Boolean(
    card.mechanics?.passiveAbilities?.some(ab =>
      ab.trigger === "onPlay" && ab.effect && (
        isBoardTargetType(ab.effect.target) ||
        (ab.effect.successEffect && isBoardTargetType(ab.effect.successEffect.target)) ||
        (ab.effect.action === "chooseOne" && Array.isArray(ab.effect.choices) && ab.effect.choices.some(ch => ch && isBoardTargetType(ch.target)))
      )
    )
  );

  if (context.targetInfo) {
    const resolvedTgtInfo = (context.targetUnit ? findCardBoardInfo(context.targetUnit) : null) || context.targetInfo;
    const tgtLabel = (resolvedTgtInfo && resolvedTgtInfo.cardName)
      ? `\n🎯 Targeting ${resolvedTgtInfo.playerName || ''}'s ${resolvedTgtInfo.cardName}`
      : '';
    context._showcaseShownWithTarget = true;
    await triggerCardPlayShowcase(player, card, `${player.name.toUpperCase()} PLAYED FLASH`, `Activated ${card.name} (${card.subtype || 'Action'})${tgtLabel}`, null, resolvedTgtInfo);
  } else if (!flashHasBoardTargetAbility) {
    const selfHeroInfo = findCardBoardInfo(player.hero);
    context._showcaseShownWithTarget = true;
    await triggerCardPlayShowcase(player, card, `${player.name.toUpperCase()} PLAYED FLASH`, `Activated ${card.name} (${card.subtype || 'Action'})`, null, selfHeroInfo);
  }

  await executeHook(card, 'onPlay', context);
  if (!context._showcaseShownWithTarget) {
    const selfHeroInfo = findCardBoardInfo(player.hero);
    await triggerCardPlayShowcase(player, card, `${player.name.toUpperCase()} PLAYED FLASH`, `Activated ${card.name} (${card.subtype || 'Action'})`, null, selfHeroInfo);
  }
  renderAll();
  if (typeof onTutorialAction === 'function') onTutorialAction('FLASH_PLAYED', { card });
  if (onlineSession.active) {
    broadcastOnlineState();
  }
}

function promptDeployAlly(player, cardIndex) {
  const card = player.hand[cardIndex];
  if (!card) return;
  const bzCount = player.battleZone.filter(s => s !== null).length;
  const benchCount = player.bench.filter(s => s !== null).length;
  const bzLabel = bzCount >= 3 ? "Battle Zone (Full — Replace)" : `Battle Zone (${bzCount}/3)`;
  const benchLabel = benchCount >= 3 ? "Bench (Full — Replace)" : `Bench (${benchCount}/3)`;

  showModalAsync("Deploy " + card.name, "Choose where to deploy:", [
    { text: bzLabel, value: "bz" },
    { text: benchLabel, value: "bench" },
    { text: "Cancel", value: null }
  ]).then(async choice => {
      if (!choice) return;
      let targetArr = choice === "bz" ? player.battleZone : player.bench;
      let openSlot = targetArr.findIndex(s => s === null);
      let targetSlot = openSlot;
      let replaceSlot = null;
      let discardedAlly = null;

      if (openSlot === -1) {
        const zoneName = choice === "bz" ? "Battle Zone" : "Bench";
        const replaceOptions = targetArr.map((ally, idx) => {
          const hp = ally.currentHealth !== undefined ? ally.currentHealth : ally.health;
          const chg = ally.charge || 0;
          const atk = ally.attack || ally.rangedAttack || 0;
          return {
            text: `Discard ${ally.name} (❤️${hp} | ⚡${chg} | ⚔️${atk})`,
            value: idx
          };
        });
        replaceOptions.push({ text: "Cancel", value: null });

        const chosenIdx = await showModalAsync(
          `Replace Ally in ${zoneName}?`,
          `Your ${zoneName} is full (3/3). Select an ally to discard to make room for <strong>${card.name}</strong>:`,
          replaceOptions
        );
        if (chosenIdx === null || chosenIdx === undefined) return;
        replaceSlot = chosenIdx;
        targetSlot = chosenIdx;
        discardedAlly = targetArr[replaceSlot];
      }

      if (onlineSession.active && onlineSession.role !== 'HOST') {
        sendOnlineBroadcast({
          type: 'CLIENT_ACTION',
          playerIndex: player.index,
          action: 'playAlly',
          cardIndex: cardIndex,
          choice: choice,
          targetSlot: targetSlot,
          replaceSlot: replaceSlot
        });
        return;
      }

      if (discardedAlly) {
        const zoneName = choice === "bz" ? "Battle Zone" : "Bench";
        addLogEntry(`${player.name} discarded <strong>${discardedAlly.name}</strong> from ${zoneName} to make room for <strong>${card.name}</strong>.`);
        if (discardedAlly.equipment && discardedAlly.equipment.length > 0) {
          discardedAlly.equipment.forEach(eq => {
            const eqOwner = gameState.players[eq.ownerIndex ?? player.index] || player;
            eqOwner.discard.push(eq);
            addLogEntry(`Equipment <strong>${eq.name}</strong> attached to ${discardedAlly.name} was discarded.`);
          });
          discardedAlly.equipment = [];
        }
        const allyOwner = gameState.players[discardedAlly.ownerIndex ?? player.index] || player;
        allyOwner.discard.push(discardedAlly);
        await dispatchGlobalHook('onAllyLeavePlay', { triggerPlayer: player, ally: discardedAlly });
        targetArr[targetSlot] = null;
      }

      if (card._isDeploying) return;
      card._isDeploying = true;
      const prx = getPlayerBoardZonePrefix(player.index);
      const handEl = document.getElementById(`p1-hand-card-${cardIndex}`);
      const destEl = document.getElementById(`${prx}-${choice}-${targetSlot}`);
      if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) AudioManager.playCardPlay();
      if (handEl && destEl) {
        await animateCardGlide(handEl, destEl, { flip: true });
      }

      delete card._isDeploying;
      player.manaPool -= card.manaCost; player.hand.splice(cardIndex, 1);
      card.currentHealth = card.health; card.charge = 0; card.chargeAddedThisTurn = 0; card.isExhausted = false; card.benchLocked = (choice === "bench");
      card.ownerIndex = player.index;
      if (choice === "bz" && player.nextAllyBonusDex) {
          card.dexterity = (card.dexterity || 0) + player.nextAllyBonusDex;
          addLogEntry(`${card.name} entered the Battle Zone with +${player.nextAllyBonusDex} Dexterity from Vanguard Momentum!`);
          player.nextAllyBonusDex = 0;
      }
      targetArr[targetSlot] = card;
      ensureTeamSharedZones(player.index);
      addLogEntry(player.name + " deployed " + card.name + ".");
      renderAll();
      if (onlineSession.active) broadcastOnlineState();
      await triggerCardPlayShowcase(player, card, `${player.name.toUpperCase()} DEPLOYED ALLY`, `Deployed to ${choice === "bz" ? "Battle Zone" : "Bench"}`, null, findCardBoardInfo(card));
      if (typeof onTutorialAction === 'function') onTutorialAction('DEPLOY_DONE', { card, choice });
      await executeHook(card, 'onPlay', { triggerPlayer: player });
      await dispatchGlobalHook('onAllyEnterPlay', { triggerPlayer: player, targetAlly: card });
      renderAll();
      if (onlineSession.active) broadcastOnlineState();
  });
  if (typeof onTutorialAction === 'function') onTutorialAction('PROMPT_DEPLOY_OPENED', { card });
}

async function learnSkill(player, cardIndex) {
  const card = player.hand[cardIndex]; 
  if (!card || card._isLearning) return;
  const alreadyLearned = isTeamsMode() ? player.skillLearnedThisTurn : gameState.skillLearnedThisTurn;
  if (alreadyLearned) { showToast("Already learned a Skill this turn!"); return; }
  if (player.manaPool < (card.manaCost || 0)) { showToast("Not enough Mana!"); return; }
  card._isLearning = true;

  if (onlineSession.active && onlineSession.role !== 'HOST') {
    setTimeout(() => { if (card) delete card._isLearning; }, 1500);
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      playerIndex: player.index,
      action: 'playSkill',
      cardIndex: cardIndex
    });
    return;
  }

  const targetLevel = card.skillLevel; 
  const slotIdx = targetLevel - 1;

  // Prerequisite check: Level 2 requires Level 1; Level 3 requires Level 2 (unless a higher-level skill is already learned)
  if (targetLevel > 1) {
    const requiredPrevSkill = player.skills[targetLevel - 2];
    const hasHigherSkill = player.skills.slice(targetLevel).some(Boolean);
    if (!requiredPrevSkill && !hasHigherSkill) {
      delete card._isLearning;
      showToast(`Cannot learn Level ${targetLevel} Skill! You must learn a Level ${targetLevel - 1} Skill first.`);
      return;
    }
  }

  if (player.skills[slotIdx]) {
    if (!player.isAI) {
        let proceed = await showModalAsync(
            "Replace Skill?", 
            `Discard <strong>${player.skills[slotIdx].name}</strong> and replace with <strong>${card.name}</strong>?`, 
            [ { text: "Replace", value: true, color: "#be123c" }, { text: "Cancel", value: false } ]
        );
        if (!proceed) { delete card._isLearning; return; } // Stop the action if the user cancels
    }
    player.discard.push(player.skills[slotIdx]);
    addLogEntry(`${player.name} discarded <strong>${player.skills[slotIdx].name}</strong> to make room.`);
  }

  const prx = getPlayerDomPrefix(player.index);
  const handEl = document.getElementById(`p1-hand-card-${cardIndex}`);
  const destEl = document.getElementById(`${prx}-skill-${slotIdx}`);
  if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) AudioManager.playCardPlay();
  if (handEl && destEl) {
    await animateCardGlide(handEl, destEl, { flip: true });
  }

  player.manaPool -= card.manaCost; 
  player.hand.splice(cardIndex, 1); 
  delete card._isLearning;
  card.charge = 0; 
  card.ownerIndex = player.index;
  player.skills[slotIdx] = card; 
  if (isTeamsMode()) player.skillLearnedThisTurn = true;
  else gameState.skillLearnedThisTurn = true;
  addLogEntry(player.name + " learned Skill: <strong>" + card.name + "</strong>!"); 
  await triggerCardPlayShowcase(player, card, `${player.name.toUpperCase()} LEARNED SKILL`, `Learned Level ${targetLevel} Skill: ${card.name}`, null, findCardBoardInfo(card));
  await executeHook(card, 'onPlay', { triggerPlayer: player });
  renderAll();
  if (typeof onTutorialAction === 'function') onTutorialAction('SKILL_LEARNED', { card });
  if (onlineSession.active) broadcastOnlineState();
}

function getEquipmentCategory(card) {
  if (!card) return 'accessory';
  const eqType = (card.equipmentType || "").toLowerCase();
  const subType = (card.equipmentSubtype || card.subtype || "").toLowerCase();
  if (eqType.includes("armor") || ["tunic", "chestplate", "robe", "vest", "armor"].includes(subType) || (card.defenseModifier !== undefined && !eqType.includes("shield") && !subType.includes("shield"))) {
    return 'armor';
  }
  if (eqType.includes("two-handed") || subType.includes("two-handed")) {
    return 'two_handed_weapon';
  }
  if (eqType.includes("shield") || subType.includes("shield")) {
    return 'shield';
  }
  if (eqType.includes("one-handed") || subType.includes("one-handed") || eqType.includes("weapon") || card.attack || card.rangedAttack !== undefined) {
    return 'one_handed_weapon';
  }
  return 'accessory';
}

function canUnitEquipCard(unit, equipCard) {
  if (!unit || !equipCard) return false;

  // 1. Specific card-level restrictions (class/name)
  const rest = equipCard.mechanics?.equipRestriction;
  if (rest) {
    if (rest.allowedNames && rest.allowedNames.length > 0) {
      const matchName = rest.allowedNames.some(n => (unit.name || "").toLowerCase().includes(n.toLowerCase()));
      if (!matchName) return false;
    }
    if (rest.allowedClasses && rest.allowedClasses.length > 0) {
      const uClass = (unit.heroClass || unit.unitClass || "").toLowerCase();
      const matchClass = rest.allowedClasses.some(c => uClass.includes(c.toLowerCase()));
      if (!matchClass) return false;
    }
  }

  // 2. Lorefall Beta Rules Equipment Slot Constraints:
  // - 1 Armor slot (cannot equip multiple Armors, e.g. stacking Tunics / Robes / Chestplates).
  // - 2 Hand slots:
  //   * 1 Two-Handed Weapon (takes both hands; cannot equip with any other weapon or shield).
  //   * Up to 2 One-Handed Weapons (dual wielding).
  //   * 1 One-Handed Weapon and 1 Shield.
  //   * Cannot equip 2 Shields.
  // - Cannot equip duplicate copies of the same card unless they are 1-handed weapons.
  const currentEquip = unit.equipment || [];
  const newCat = getEquipmentCategory(equipCard);

  if (newCat === 'armor') {
    if (currentEquip.some(eq => getEquipmentCategory(eq) === 'armor')) {
      return false; // Already has armor equipped
    }
  } else if (newCat === 'two_handed_weapon') {
    if (currentEquip.some(eq => ['two_handed_weapon', 'one_handed_weapon', 'shield'].includes(getEquipmentCategory(eq)))) {
      return false; // Hands are not empty
    }
  } else if (newCat === 'shield') {
    if (currentEquip.some(eq => getEquipmentCategory(eq) === 'shield')) {
      return false; // Cannot equip 2 shields
    }
    if (currentEquip.some(eq => getEquipmentCategory(eq) === 'two_handed_weapon')) {
      return false; // Two-handed weapon occupies both hands
    }
    const handItems = currentEquip.filter(eq => ['one_handed_weapon', 'shield'].includes(getEquipmentCategory(eq))).length;
    if (handItems >= 2) {
      return false; // Both hands occupied
    }
  } else if (newCat === 'one_handed_weapon') {
    if (currentEquip.some(eq => getEquipmentCategory(eq) === 'two_handed_weapon')) {
      return false; // Two-handed weapon occupies both hands
    }
    const handItems = currentEquip.filter(eq => ['one_handed_weapon', 'shield'].includes(getEquipmentCategory(eq))).length;
    if (handItems >= 2) {
      return false; // Both hands occupied
    }
  } else {
    // Other / Accessories: prevent duplicate copy of exact same card
    if (currentEquip.some(eq => eq.id === equipCard.id || eq.name === equipCard.name)) {
      return false;
    }
  }

  return true;
}

function promptEquip(player, cardIndex) {
  const card = player.hand[cardIndex];
  let candidates = [];
  if (canUnitEquipCard(player.hero, card)) {
    candidates.push({ label: "Hero (" + player.hero.name + ")", isHero: true, targetPlayer: player });
  }
  if (isTeamsMode()) {
    const mateIdx = getTeammateIndex(player.index);
    const mate = gameState.players[mateIdx];
    if (mate && !mate.isEliminated && canUnitEquipCard(mate.hero, card)) {
      candidates.push({ label: "Teammate Hero (" + mate.hero.name + ")", isHero: true, targetPlayer: mate });
    }
  }
  player.battleZone.forEach((u, i) => {
    if (u && canUnitEquipCard(u, card)) {
      candidates.push({ label: "Vanguard/Flank " + (i+1) + " (" + u.name + ")", slot: i, targetPlayer: player });
    }
  });
  if (candidates.length === 0) {
    showToast(`${card.name} cannot be equipped to any character currently in play!`);
    return;
  }
  const actions = candidates.map(t => ({
    text: t.label, action: async () => {
      closeModal();
      if (onlineSession.active && onlineSession.role !== 'HOST') {
        sendOnlineBroadcast({
          type: 'CLIENT_ACTION',
          playerIndex: player.index,
          action: 'playEquip',
          cardIndex: cardIndex,
          targetType: t.isHero ? 'hero' : 'bz',
          targetSlot: t.slot !== undefined ? t.slot : 0,
          targetPlayerIndex: t.targetPlayer ? t.targetPlayer.index : player.index
        });
        return;
      }
      if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) AudioManager.playCardPlay();
      player.gold -= card.goldCost; player.hand.splice(cardIndex, 1);
      card.charge = 0; card.chargeAddedThisTurn = 0; card.ownerIndex = player.index;
      if (t.isHero) t.targetPlayer.hero.equipment.push(card); 
      else { const ally = player.battleZone[t.slot]; if (!ally.equipment) ally.equipment = []; ally.equipment.push(card); }
      const equippedUnit = t.isHero ? t.targetPlayer.hero : player.battleZone[t.slot];
      const equippedName = equippedUnit.name;
      addLogEntry(`${player.name} equipped <strong>${card.name}</strong> to <strong>${equippedName}</strong>.`);
      await triggerCardPlayShowcase(player, card, `${player.name.toUpperCase()} EQUIPPED ITEM`, `Equipped ${card.name} onto ${equippedName}`, null, findCardBoardInfo(equippedUnit));
      renderAll();
      if (typeof onTutorialAction === 'function') onTutorialAction('EQUIP_DONE', { card, target: t });
      if (onlineSession.active) broadcastOnlineState();
    }
  }));
  actions.push({ text: "Cancel", action: closeModal }); 
  const c = document.getElementById('modal-actions'); c.innerHTML = "";
  actions.forEach(a => { const b = document.createElement('button'); b.className = 'btn btn-primary'; b.innerText = a.text; b.onclick = a.action; c.appendChild(b); });
  document.getElementById('modal-title').innerText = "Equip " + card.name;
  document.getElementById('modal-body').innerHTML = "Select character to equip:";
  document.getElementById('game-modal').classList.add('active');
  if (typeof onTutorialAction === 'function') onTutorialAction('PROMPT_EQUIP_OPENED', { card });
  if (typeof updateTutorialUI === 'function') {
    setTimeout(updateTutorialUI, 30);
    setTimeout(updateTutorialUI, 120);
  }
}

async function playSynergy(player, cardIndex) {
  const card = player.hand[cardIndex]; 
  if (!card || card._isPlaying) return;
  if (player.manaPool < (card.manaCost || 0)) { showToast("Not enough Mana!"); return; }
  const openSlot = player.synergies.findIndex(s => s === null);
  if (openSlot === -1) { showToast("Synergy slots full!"); return; }
  card._isPlaying = true;

  if (onlineSession.active && onlineSession.role !== 'HOST') {
    setTimeout(() => { if (card) delete card._isPlaying; }, 1500);
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      playerIndex: player.index,
      action: 'playSynergy',
      cardIndex: cardIndex
    });
    return;
  }

  const prx = getPlayerDomPrefix(player.index);
  const handEl = document.getElementById(`p1-hand-card-${cardIndex}`);
  const destEl = document.getElementById(`${prx}-synergy-${openSlot}`);
  if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) AudioManager.playCardPlay();
  if (handEl && destEl) {
    await animateCardGlide(handEl, destEl, { flip: true });
  }

  player.manaPool -= card.manaCost; 
  player.hand.splice(cardIndex, 1); 
  delete card._isPlaying;
  card.ownerIndex = player.index;
  player.synergies[openSlot] = card;
  addLogEntry(player.name + " played Synergy: " + card.name + ".");
  await triggerCardPlayShowcase(player, card, `${player.name.toUpperCase()} PLAYED SYNERGY`, `Activated Synergy: ${card.name}`, null, findCardBoardInfo(card));
  await executeHook(card, 'onPlay', { triggerPlayer: player }); 
  renderAll();
  if (typeof onTutorialAction === 'function') onTutorialAction('SYNERGY_PLAYED', { card });
  if (onlineSession.active) broadcastOnlineState();
}

function modifyCharge(playerIndex, zone, slotIndex, delta, spenderIndex = null) {
  const spenderIdx = spenderIndex !== null ? spenderIndex : getLocalPlayerIndex();
  const spender = gameState.players[spenderIdx] || gameState.players[playerIndex];
  const p = gameState.players[playerIndex];
  if (!p || !spender || spender.isAI || spender.isEliminated) return;
  if (!isPlayerActiveTurn(spenderIdx) || !isSameTeam(spenderIdx, playerIndex)) return;
  if (PHASES[gameState.currentPhaseIndex] !== "COMMAND") return;

  if (onlineSession.active && onlineSession.role !== 'HOST' && spenderIndex === null) {
    if (delta > 0 && spender.manaPool >= 1 && typeof AudioManager !== 'undefined' && AudioManager.playManaPowerUp) {
      AudioManager.playManaPowerUp();
    }
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      playerIndex: spenderIdx,
      action: 'modifyCharge',
      targetOwnerIndex: playerIndex,
      zone: zone,
      slotIndex: slotIndex,
      delta: delta
    });
    return;
  }

  let unit = null;
  if (zone === 'bz') unit = p.battleZone[slotIndex]; 
  else if (zone === 'bench') unit = p.bench[slotIndex]; 
  else if (zone === 'skill') unit = p.skills[slotIndex];
  else if (zone === 'equip') unit = p.hero.equipment[slotIndex];
  else if (typeof zone === 'string' && zone.startsWith('bzEquip_')) {
    const uSlot = parseInt(zone.split('_')[1], 10);
    unit = p.battleZone[uSlot]?.equipment?.[slotIndex];
  } else if (typeof zone === 'string' && zone.startsWith('benchEquip_')) {
    const uSlot = parseInt(zone.split('_')[1], 10);
    unit = p.bench[uSlot]?.equipment?.[slotIndex];
  }
  if (!unit) return;
  if (unit.type === 'Hero') return;

  if (typeof tutorialState !== 'undefined' && tutorialState && tutorialState.active) {
    if (delta < 0) {
      showToast("Cannot remove charge during tutorial!");
      return;
    }
    const steps = typeof getActiveTutorialSteps === 'function' ? getActiveTutorialSteps() : [];
    const currentStep = steps[tutorialState.stepIndex];
    if (currentStep) {
      if (currentStep.id === 'charge_sniper_add' || currentStep.id === 'charge_bench_add' || currentStep.id === 'charge_sniper_select' || currentStep.id === 'charge_bench_select') {
        const needed = Math.max(1, 2 - (unit.charge || 0));
        const spend = Math.min(needed, spender.manaPool);
        spender.manaPool -= spend;
        unit.charge = (unit.charge || 0) + spend;
        unit.chargeAddedThisTurn = (unit.chargeAddedThisTurn || 0) + spend;
        if (spend > 0 && typeof AudioManager !== 'undefined' && AudioManager.playManaPowerUp) {
          AudioManager.playManaPowerUp();
        }
        renderAll();
        if (spenderIndex === null && typeof onTutorialAction === 'function') {
          onTutorialAction('CHARGE_MODIFIED', { pIdx: playerIndex, zone, slot: slotIndex, delta: spend, fromBoard: true });
        }
        return;
      }
      if (currentStep.id === 'id_turn2_add_sniper_bench_charge' && (unit.charge || 0) >= 1) {
        showToast("👉 Windrider Sniper already received +1 Charge!");
        return;
      }
      if (currentStep.id === 'id_turn3_add_bash_charge' && (unit.charge || 0) >= 1) {
        showToast("👉 Bash already received +1 Charge!");
        return;
      }
      if (currentStep.id === 'id_turn3_add_sniper_charge' && (unit.charge || 0) >= 3) {
        showToast("👉 Windrider Sniper is already fully charged (3/3)!");
        return;
      }
      if (currentStep.id === 'id_turn4_add_sword_charge' && (unit.charge || 0) >= 1) {
        showToast("👉 Sharpened Broadsword already received +1 Charge!");
        return;
      }
    }
  }

  if (delta > 0) {
    if (spender.manaPool < 1) { showToast("No Mana left!"); return; }
    spender.manaPool -= 1; unit.charge = (unit.charge || 0) + 1; unit.chargeAddedThisTurn = (unit.chargeAddedThisTurn || 0) + 1;
    if (typeof AudioManager !== 'undefined' && AudioManager.playManaPowerUp) {
      AudioManager.playManaPowerUp();
    }
    if (onlineSession.active) {
      sendOnlineBroadcast({ type: 'UI_SOUND', sound: 'mana' });
    }
  } else if (delta < 0) {
    if ((unit.chargeAddedThisTurn || 0) <= 0) { showToast("Can only remove Charge added this Phase!"); return; }
    unit.charge -= 1; unit.chargeAddedThisTurn -= 1; spender.manaPool += 1;
  }
  renderAll();
  if (onlineSession.active) {
    broadcastOnlineState();
  }
  if (spenderIndex === null && typeof onTutorialAction === 'function') {
    onTutorialAction('CHARGE_MODIFIED', { pIdx: playerIndex, zone, slot: slotIndex, delta, fromBoard: true });
  }
}

async function retreatToBench(playerIndex, bzSlot) {
  const p = gameState.players[playerIndex]; if (PHASES[gameState.currentPhaseIndex] !== "COMMAND") return;
  const unit = p.battleZone[bzSlot]; if (!unit) return;
  const benchSlot = p.bench.findIndex(s => s === null);
  if (benchSlot === -1) { showToast("Bench full! Drag unit to swap positions with any slot."); return; }
  if (onlineSession.active && onlineSession.role !== 'HOST') {
    sendOnlineBroadcast({ type: 'CLIENT_ACTION', playerIndex: getLocalPlayerIndex(), action: 'swapSlots', fromZone: 'bz', fromSlot: bzSlot, toZone: 'bench', toSlot: benchSlot });
    return;
  }
  await swapPlayerSlots(playerIndex, 'bz', bzSlot, 'bench', benchSlot);
}

async function deployFromBench(playerIndex, benchSlot) {
  const p = gameState.players[playerIndex]; if (PHASES[gameState.currentPhaseIndex] !== "COMMAND") return;
  const unit = p.bench[benchSlot]; if (!unit) return;
  const bzSlot = p.battleZone.findIndex(s => s === null);
  if (bzSlot === -1) { showToast("Battle Zone full! Drag unit to swap positions with any slot."); return; }
  if (onlineSession.active && onlineSession.role !== 'HOST') {
    sendOnlineBroadcast({ type: 'CLIENT_ACTION', playerIndex: getLocalPlayerIndex(), action: 'swapSlots', fromZone: 'bench', fromSlot: benchSlot, toZone: 'bz', toSlot: bzSlot });
    return;
  }
  await swapPlayerSlots(playerIndex, 'bench', benchSlot, 'bz', bzSlot);
  if (typeof onTutorialAction === 'function') onTutorialAction('DEPLOYED_FROM_BENCH', { playerIndex, benchSlot, unit });
}

