/* =========================================================================
   DRAG AND DROP & FORMATION SWAPPING SYSTEM
   ========================================================================= */
window.draggedBoardSlot = null;
window.draggedHandCard = null;

function onBoardCardDragStart(e, pIdx, zone, slot) {
  window.draggedBoardSlot = { pIdx, zone, slot };
  window.draggedHandCard = null;
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', `${zone}:${slot}`); } catch (err) {}
  const prx = (zone === 'bz' || zone === 'bench') ? getPlayerBoardZonePrefix(pIdx) : getPlayerDomPrefix(pIdx);
  const el = document.getElementById(`${prx}-${zone}-${slot}`);
  if (el) el.classList.add('slot-is-dragging');
}

function onBoardCardDragEnd(e) {
  document.querySelectorAll('.slot-is-dragging').forEach(el => el.classList.remove('slot-is-dragging'));
  document.querySelectorAll('.slot-drag-hover').forEach(el => el.classList.remove('slot-drag-hover'));
  window.draggedBoardSlot = null;
}

function onBoardSlotDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const slotEl = e.currentTarget;
  if (slotEl && !slotEl.classList.contains('slot-drag-hover')) {
    slotEl.classList.add('slot-drag-hover');
  }
}

function onBoardSlotDragLeave(e) {
  const slotEl = e.currentTarget;
  if (slotEl) slotEl.classList.remove('slot-drag-hover');
}

async function onBoardSlotDrop(e, pIdx, toZone, toSlot) {
  e.preventDefault();
  const slotEl = e.currentTarget;
  if (slotEl) slotEl.classList.remove('slot-drag-hover');
  document.querySelectorAll('.slot-is-dragging').forEach(el => el.classList.remove('slot-is-dragging'));

  // If dropped from hand
  if (window.draggedHandCard) {
    const { pIdx: handPIdx, cardIndex } = window.draggedHandCard;
    window.draggedHandCard = null;
    toggleMobileHandDrawer(false);
    const sameSide = (toZone === 'bz' || toZone === 'bench') ? isSameTeam(handPIdx, pIdx) : (handPIdx === pIdx);
    if (!sameSide) {
      showToast(handPIdx !== pIdx && isSameTeam(handPIdx, pIdx) ? "Deploy Skills & Synergies to your own Support Zone!" : "Cannot deploy onto opponent's board!");
      return;
    }
    const p = gameState.players[handPIdx];
    const card = p?.hand?.[cardIndex];
    if (!card) return;

    if (card.type === "Ally" && (toZone === "bz" || toZone === "bench")) {
      await deployAllyToSlot(p, cardIndex, toZone, toSlot);
    } else if (card.type === "Skill" && toZone === "skill") {
      const targetSlot = (card.skillLevel || 1) - 1;
      if (toSlot !== targetSlot) {
        showToast(`Level ${card.skillLevel} Skill belongs in Skill Slot ${card.skillLevel}!`);
        return;
      }
      if (p.manaPool < card.manaCost) { showToast("Not enough Mana!"); return; }
      const alreadyLearned = isTeamsMode() ? p.skillLearnedThisTurn : gameState.skillLearnedThisTurn;
      if (alreadyLearned) { showToast("Limit 1 Skill learned per turn!"); return; }
      await learnSkill(p, cardIndex);
    } else if (card.type === "Synergy" && toZone === "synergy") {
      if (p.manaPool < card.manaCost) { showToast("Not enough Mana!"); return; }
      await playSynergy(p, cardIndex);
    }
    return;
  }

  // If dropped from another board slot
  if (window.draggedBoardSlot) {
    const { pIdx: fromPIdx, zone: fromZone, slot: fromSlot } = window.draggedBoardSlot;
    window.draggedBoardSlot = null;
    if (!isSameTeam(fromPIdx, pIdx)) return;
    const actingIdx = getLocalPlayerIndex();
    if (onlineSession.active && onlineSession.role !== 'HOST') {
      sendOnlineBroadcast({
        type: 'CLIENT_ACTION',
        playerIndex: actingIdx,
        action: 'swapSlots',
        fromZone,
        fromSlot,
        toZone,
        toSlot
      });
      return;
    }
    const swapped = await swapPlayerSlots(actingIdx, fromZone, fromSlot, toZone, toSlot);
    if (swapped && fromZone === 'bench' && toZone === 'bz') {
      if (typeof closeCardDetail === 'function') closeCardDetail();
      if (typeof onTutorialAction === 'function') {
        onTutorialAction('DEPLOYED_FROM_BENCH', { playerIndex: actingIdx, benchSlot: fromSlot, fromDrag: true });
      }
    }
  }
}

function onHandCardDragStart(e, pIdx, cardIndex) {
  window.draggedHandCard = { pIdx, cardIndex };
  window.draggedBoardSlot = null;
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', `hand:${cardIndex}`); } catch (err) {}
  const el = e.currentTarget;
  if (el) el.classList.add('hand-is-dragging');
  document.body.classList.add('mobile-hand-dragging');
}

function onHandCardDragEnd(e) {
  document.querySelectorAll('.hand-is-dragging').forEach(el => el.classList.remove('hand-is-dragging'));
  document.querySelectorAll('.slot-drag-hover').forEach(el => el.classList.remove('slot-drag-hover'));
  window.draggedHandCard = null;
  document.body.classList.remove('mobile-hand-dragging');
}

function animateCardGlide(fromEl, toEl, options = {}) {
  return new Promise((resolve) => {
    if (!fromEl || !toEl) { resolve(); return; }

    const fromRect = fromEl.getBoundingClientRect();
    const toRect = toEl.getBoundingClientRect();

    if (fromRect.width === 0 || toRect.width === 0 || fromRect.height === 0 || toRect.height === 0) {
      resolve();
      return;
    }

    const fromAspect = fromRect.width / fromRect.height;
    const toAspect = toRect.width / toRect.height;
    const isAspectChanging = Math.abs(fromAspect - toAspect) > 0.15;

    // Use uniform scale to NEVER squash or stretch card artwork
    const uniformScale = toRect.width / fromRect.width;
    const targetHeight = isAspectChanging ? (toRect.height / uniformScale) : fromRect.height;

    // Center-to-center delta for pixel-perfect placement with center transform-origin
    const fromCenterX = fromRect.left + fromRect.width / 2;
    const fromCenterY = fromRect.top + fromRect.height / 2;
    const toCenterX = toRect.left + toRect.width / 2;
    const toCenterY = toRect.top + toRect.height / 2;
    const dx = toCenterX - fromCenterX;
    const dy = toCenterY - fromCenterY;

    // Create wrapper container to manage clipping without distorting inner content
    const container = document.createElement('div');
    container.id = 'floating-glide-' + Math.random().toString(36).substr(2, 9);
    container.style.position = 'fixed';
    container.style.top = fromRect.top + 'px';
    container.style.left = fromRect.left + 'px';
    container.style.width = fromRect.width + 'px';
    container.style.height = fromRect.height + 'px';
    container.style.zIndex = '99999';
    container.style.pointerEvents = 'none';
    container.style.margin = '0';
    container.style.borderRadius = '8px';
    container.style.overflow = 'hidden';
    container.style.boxShadow = '0 18px 40px rgba(0,0,0,0.92), 0 0 25px rgba(56, 189, 248, 0.75)';
    container.style.transformOrigin = 'center center';
    container.style.transition = 'transform 0.42s cubic-bezier(0.2, 0.9, 0.3, 1), height 0.42s cubic-bezier(0.2, 0.9, 0.3, 1), border-radius 0.42s ease, box-shadow 0.42s ease';

    const visualEl = fromEl.querySelector('.card-mini, .hand-card-img, .hand-card') || fromEl;
    const innerContent = visualEl.cloneNode(true);
    if (visualEl.classList && visualEl.classList.contains('card-mini')) {
      innerContent.style.width = '100%';
      innerContent.style.height = '100%';
    } else {
      innerContent.style.width = '100%';
      innerContent.style.height = 'auto';
    }
    innerContent.style.display = 'block';
    innerContent.style.pointerEvents = 'none';
    innerContent.style.margin = '0';
    container.appendChild(innerContent);

    if (options.flip) {
      container.style.transform = 'perspective(1000px) translateY(-16px) rotateX(15deg) scale(1.08)';
    } else {
      container.style.transform = 'scale(1.08) translateY(-10px)';
    }

    document.body.appendChild(container);
    fromEl.style.opacity = '0.1';

    void container.offsetHeight;

    requestAnimationFrame(() => {
      container.style.transform = `translate(${dx}px, ${dy}px) scale(${uniformScale}) perspective(1000px) rotateX(0deg)`;
      if (isAspectChanging) {
        container.style.height = targetHeight + 'px';
        container.style.borderRadius = '6px';
      }
      container.style.boxShadow = '0 6px 14px rgba(0,0,0,0.6)';
    });

    setTimeout(() => {
      if (container.parentNode) container.parentNode.removeChild(container);
      fromEl.style.opacity = '';
      resolve();
    }, 430);
  });
}

function hasEmptySlotToLeft(arr) {
  if (!arr || !Array.isArray(arr)) return false;
  let foundEmpty = false;
  for (let i = 0; i < arr.length; i++) {
    const slot = arr[i];
    if (slot === null || slot === undefined) {
      foundEmpty = true;
    } else if (foundEmpty) {
      return true;
    }
  }
  return false;
}

async function deployAllyToSlot(player, cardIndex, choice, targetSlot) {
  const card = player.hand[cardIndex];
  if (!card || card._isDeploying) return;
  if (player.manaPool < card.manaCost) { showToast("Not enough Mana!"); return; }
  let targetArr = (choice === "bz") ? player.battleZone : player.bench;
  if (targetArr[targetSlot] !== null) {
    showToast("That slot is already occupied! Drop on an empty slot or drag existing units to swap.");
    return;
  }

  // Formation rule: Automatically snap to the leftmost empty slot so there is no empty slot to the left
  const firstEmpty = targetArr.findIndex(s => s === null);
  if (firstEmpty !== -1 && firstEmpty < targetSlot) {
    targetSlot = firstEmpty;
  }

  if (onlineSession.active && onlineSession.role !== 'HOST') {
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      playerIndex: player.index,
      action: 'playAlly',
      cardIndex: cardIndex,
      choice: choice,
      targetSlot: targetSlot
    });
    return;
  }

  card._isDeploying = true;
  const prx = getPlayerBoardZonePrefix(player.index);
  const handEl = document.getElementById(`p1-hand-card-${cardIndex}`);
  const destEl = document.getElementById(`${prx}-${choice}-${targetSlot}`);

  if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) AudioManager.playCardPlay();

  // Glide and flip card from hand directly over to slot
  if (handEl && destEl) {
    await animateCardGlide(handEl, destEl, { flip: true });
  }

  delete card._isDeploying;
  player.manaPool -= card.manaCost;
  player.hand.splice(cardIndex, 1);
  card.currentHealth = card.health;
  card.charge = 0;
  card.chargeAddedThisTurn = 0;
  card.isExhausted = false;
  card.benchLocked = false;
  card.ownerIndex = player.index;
  card._justDeployed = true;
  if (choice === "bz" && player.nextAllyBonusDex) {
    card.dexterity = (card.dexterity || 0) + player.nextAllyBonusDex;
    addLogEntry(`${card.name} entered the Battle Zone with +${player.nextAllyBonusDex} Dexterity from Vanguard Momentum!`);
    player.nextAllyBonusDex = 0;
  }
  targetArr[targetSlot] = card;
  ensureTeamSharedZones(player.index);
  const slotName = choice === 'bz' ? (targetSlot === 0 ? 'Vanguard' : targetSlot === 1 ? 'Flank' : 'Rear') : `Bench Slot ${targetSlot + 1}`;
  addLogEntry(`${player.name} deployed <strong>${card.name}</strong> to ${slotName}.`);
  renderAll();
  if (onlineSession.active) broadcastOnlineState();
  if (typeof onTutorialAction === 'function') onTutorialAction('DEPLOY_DONE', { card, choice });
  await executeHook(card, 'onPlay', { triggerPlayer: player });
  await dispatchGlobalHook('onAllyEnterPlay', { triggerPlayer: player, targetAlly: card });
  renderAll();
  if (onlineSession.active) broadcastOnlineState();
}

async function swapPlayerSlots(pIdx, fromZone, fromSlot, toZone, toSlot, isAICall = false) {
  const p = gameState.players[pIdx];
  if (!p) return;
  if (p.isAI && !isAICall) return;
  if (!isPlayerActiveTurn(pIdx)) {
    if (!isAICall) showToast("It is not your turn!");
    return;
  }
  if (PHASES[gameState.currentPhaseIndex] !== "COMMAND") {
    if (!isAICall) showToast("Formation can only be adjusted during Command Phase!");
    return;
  }

  const fromArr = (fromZone === 'bz') ? p.battleZone : p.bench;
  const toArr = (toZone === 'bz') ? p.battleZone : p.bench;
  const sourceUnit = fromArr[fromSlot];
  const targetUnit = toArr[toSlot];

  if (!sourceUnit) return false;
  if (fromZone === toZone && fromSlot === toSlot) return false;

  if (typeof tutorialState !== 'undefined' && tutorialState && tutorialState.active && !isAICall) {
    const steps = typeof getActiveTutorialSteps === 'function' ? getActiveTutorialSteps() : [];
    const currentStep = steps[tutorialState.stepIndex];
    const stepId = currentStep ? currentStep.id : null;
    const allowBastionMove = (stepId === 'id_turn2_select_bastion_bench' || stepId === 'id_turn2_deploy_bastion_bz') &&
      fromZone === 'bench' && toZone === 'bz' && sourceUnit.name === 'Bastion Defender';
    const allowSniperMove = (stepId === 'id_turn3_select_sniper_bench' || stepId === 'id_turn3_deploy_sniper_bz') &&
      fromZone === 'bench' && toZone === 'bz' && sourceUnit.name === 'Windrider Sniper';
    if (!allowBastionMove && !allowSniperMove) {
      showToast("Moving card slots is disabled during this tutorial step!");
      return false;
    }
  }

  // If moving into an empty slot in a different zone, snap destination to the leftmost open slot
  let effectiveToSlot = toSlot;
  if (!targetUnit && fromZone !== toZone) {
    const firstEmptyDest = toArr.findIndex(s => s === null);
    if (firstEmptyDest !== -1) effectiveToSlot = firstEmptyDest;
  }

  // If moving to an empty slot in the same zone where nothing is between fromSlot and toSlot, nothing changes
  if (!targetUnit && fromZone === toZone) {
    const otherUnits = fromArr.filter((u, idx) => u !== null && idx !== fromSlot);
    if (otherUnits.length === 0) return;
    effectiveToSlot = Math.min(toSlot, otherUnits.length);
    if (effectiveToSlot === fromSlot) return;
  }

  const prx = getPlayerBoardZonePrefix(pIdx);
  const fromElId = `${prx}-${fromZone}-${fromSlot}`;
  const toElId = `${prx}-${toZone}-${effectiveToSlot}`;
  const fromEl = document.getElementById(fromElId);
  const toEl = document.getElementById(toElId);

  if (typeof AudioManager !== 'undefined' && AudioManager.playCardPlay) {
    AudioManager.playCardPlay();
  }

  // Animate physical glide/hover across the board (including any units shifting left to fill an empty gap)
  const glides = [];
  if (fromEl && toEl) {
    glides.push(animateCardGlide(fromEl, toEl));
    if (targetUnit) {
      glides.push(animateCardGlide(toEl, fromEl));
    }
  }
  if (!targetUnit) {
    if (fromZone !== toZone) {
      // Units to the right of fromSlot in fromZone shift 1 slot left
      for (let i = fromSlot + 1; i < fromArr.length; i++) {
        if (fromArr[i]) {
          const shiftFromEl = document.getElementById(`${prx}-${fromZone}-${i}`);
          const shiftToEl = document.getElementById(`${prx}-${fromZone}-${i - 1}`);
          if (shiftFromEl && shiftToEl) glides.push(animateCardGlide(shiftFromEl, shiftToEl));
        }
      }
    } else if (fromZone === toZone && effectiveToSlot > fromSlot) {
      for (let i = fromSlot + 1; i <= effectiveToSlot; i++) {
        if (fromArr[i]) {
          const shiftFromEl = document.getElementById(`${prx}-${fromZone}-${i}`);
          const shiftToEl = document.getElementById(`${prx}-${fromZone}-${i - 1}`);
          if (shiftFromEl && shiftToEl) glides.push(animateCardGlide(shiftFromEl, shiftToEl));
        }
      }
    }
  }
  if (glides.length > 0) {
    await Promise.all(glides);
  }

  // Swap units in array and compact left so there is never an empty slot to the left
  if (!targetUnit && fromZone === toZone) {
    fromArr[fromSlot] = null;
    fromArr[toSlot] = sourceUnit;
  } else {
    fromArr[fromSlot] = targetUnit;
    toArr[effectiveToSlot] = sourceUnit;
  }
  shiftSlotsLeft(p);
  ensureTeamSharedZones(pIdx);

  if (fromZone === 'bench' && toZone === 'bz') {
    sourceUnit.benchLocked = false;
  }

  if (targetUnit) {
    addLogEntry(`${p.name} swapped <strong>${sourceUnit.name}</strong> with <strong>${targetUnit.name}</strong>.`);
  } else {
    const finalSlot = ((toZone === 'bz') ? p.battleZone : p.bench).indexOf(sourceUnit);
    const slotIdxForLog = finalSlot !== -1 ? finalSlot : effectiveToSlot;
    const destName = toZone === 'bz' ? (slotIdxForLog === 0 ? 'Vanguard' : slotIdxForLog === 1 ? 'Flank' : 'Rear') : `Bench Slot ${slotIdxForLog + 1}`;
    addLogEntry(`${p.name} moved <strong>${sourceUnit.name}</strong> to ${destName}.`);
  }

  renderAll();

  if (typeof onTutorialAction === 'function') onTutorialAction('SLOT_SWAPPED', { fromZone, fromSlot, toZone, toSlot: effectiveToSlot });
  if (onlineSession.active) {
    broadcastOnlineState();
  }
  return true;
}

function updateSlotContentSafe(el, newHTML) {
  if (!el) return;
  const hasDeadAnim = el.querySelector && el.querySelector('.anim-card-die');
  if (el._currentCardHTML === newHTML && !hasDeadAnim) return;
  el._currentCardHTML = newHTML;
  el.innerHTML = newHTML;
}

let lastRenderedPlayerStats = {};
let lastRenderedGameRef = null;
let drawFlashTimer = null;

function triggerStatGainFlash(el, floatLabel, typeClass) {
  if (!el) return;
  el.classList.remove('stat-gain-flash', 'stat-gain-hp', 'stat-gain-mana', 'stat-gain-gold', 'stat-gain-charge');
  void el.offsetWidth;
  el.classList.add('stat-gain-flash', typeClass);
  setTimeout(() => {
    el.classList.remove('stat-gain-flash', typeClass);
  }, 800);

  if (floatLabel) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      const pop = document.createElement('div');
      pop.className = `stat-gain-float ${typeClass}`;
      pop.textContent = floatLabel;
      pop.style.left = `${rect.left + rect.width / 2}px`;
      pop.style.top = `${Math.max(10, rect.top - 6)}px`;
      document.body.appendChild(pop);
      setTimeout(() => pop.remove(), 1180);
    }
  }
}

let lastDrawnPreviewCard = null;
let lastDrawnPreviewPlayerIdx = null;

function openDrawFlashCardDetail() {
  if (!lastDrawnPreviewCard) return;
  if (drawFlashTimer) {
    clearTimeout(drawFlashTimer);
    drawFlashTimer = null;
  }
  const overlay = document.getElementById('draw-flash-overlay');
  if (overlay) overlay.classList.remove('visible');
  openReadOnlyCardPreview(lastDrawnPreviewCard, lastDrawnPreviewPlayerIdx);
}

function playCardDrawVisual(player, card) {
  if (!player) return;
  const pIdx = player.index;
  const isSelf = isLocalPlayer(pIdx) && !player.isAI;
  const prx = getPlayerDomPrefix(pIdx);

  if (isSelf && card) {
    lastDrawnPreviewCard = card;
    lastDrawnPreviewPlayerIdx = pIdx;
    if (window.LOREFALL_SIM_FAST) return;

    // Remove any previous draw flyer still in flight
    document.querySelectorAll('.draw-flyer-card').forEach(el => el.remove());

    const lootEl = document.getElementById(`${prx}-loot-count`)?.closest('.pile-box') || document.getElementById(`${prx}-loot-count`);
    const lRect = lootEl ? lootEl.getBoundingClientRect() : null;
    const startX = (lRect && lRect.width > 0) ? (lRect.left + lRect.width / 2) : 48;
    const startY = (lRect && lRect.height > 0) ? (lRect.top + lRect.height / 2) : (window.innerHeight - 64);

    const handEl = document.getElementById(`${prx}-hand`);
    const mobilePill = document.getElementById('mobile-hand-pill');
    const hRect = (handEl && handEl.getBoundingClientRect().width > 0)
      ? handEl.getBoundingClientRect()
      : ((mobilePill && mobilePill.getBoundingClientRect().width > 0) ? mobilePill.getBoundingClientRect() : null);
    const handX = hRect ? (hRect.left + hRect.width * 0.72) : (window.innerWidth / 2);
    const handY = hRect ? (hRect.top + hRect.height / 2) : (window.innerHeight - 36);

    let frontHTML = '';
    if (hasCardArt(card)) {
      const artUrl = getCardArtUrl(card);
      const safeName = (card.name || '').replace(/'/g, "\\'");
      frontHTML = `<img class="${getCardImgFadeClass(artUrl)}" src="${artUrl}" alt="${card.name}" decoding="async" fetchpriority="high" onload="markCardImgLoaded(this)" onerror="handleCardArtError('${safeName}', this)">`;
    } else {
      frontHTML = generateClassicFullCardView(card, player, 'hand', 0, false, "MANA", true);
    }

    const flyer = document.createElement('div');
    flyer.className = 'draw-flyer-card';
    flyer.style.left = `${startX}px`;
    flyer.style.top = `${startY}px`;
    flyer.style.transform = 'translate(-50%, -50%) scale(0.32)';
    flyer.innerHTML = `
      <div class="draw-flyer-badge">DREW • ${card.name}</div>
      <div class="draw-flyer-inner">
        <div class="draw-flyer-face draw-flyer-back"></div>
        <div class="draw-flyer-face draw-flyer-front">${frontHTML}</div>
      </div>
    `;

    let flyOutTimer = null;
    let removeTimer = null;
    flyer.onclick = (e) => {
      e.stopPropagation();
      if (flyOutTimer) clearTimeout(flyOutTimer);
      if (removeTimer) clearTimeout(removeTimer);
      flyer.remove();
      openReadOnlyCardPreview(card, pIdx);
    };
    document.body.appendChild(flyer);

    // 1. Fly from bottom-left loot pile to screen center & flip face-up
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        flyer.style.left = '50%';
        flyer.style.top = '50%';
        flyer.style.transform = 'translate(-50%, -50%) scale(1)';
        flyer.classList.add('flipped');
      });
    });

    // 2. Hold ~1s center preview, then quickly fly to hand
    flyOutTimer = setTimeout(() => {
      flyer.classList.add('to-hand');
      flyer.style.left = `${handX}px`;
      flyer.style.top = `${handY}px`;
      flyer.style.transform = 'translate(-50%, -50%) scale(0.28)';
      flyer.style.opacity = '0';
      removeTimer = setTimeout(() => flyer.remove(), 270);
    }, 1300);
    return;
  }

  // Opponent draw: animate a card-back sliding from their deck toward their hero
  const deckEl = document.getElementById(`${prx}-loot-count`)?.parentElement || document.getElementById(`${prx}-loot-count`);
  const heroEl = document.getElementById(`${prx}-hero-slot`);
  if (!deckEl || !heroEl) return;
  const dRect = deckEl.getBoundingClientRect();
  const hRect = heroEl.getBoundingClientRect();
  if (dRect.width === 0 || hRect.width === 0) return;

  const flyer = document.createElement('div');
  flyer.className = 'flying-card-back';
  flyer.innerHTML = '✦';
  flyer.style.left = `${dRect.left + dRect.width / 2 - 34}px`;
  flyer.style.top = `${dRect.top + dRect.height / 2 - 48}px`;
  flyer.style.transform = 'scale(0.75) rotate(-8deg)';
  document.body.appendChild(flyer);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      flyer.style.left = `${hRect.left + hRect.width / 2 - 34}px`;
      flyer.style.top = `${hRect.top + hRect.height / 2 - 48}px`;
      flyer.style.transform = 'scale(1.05) rotate(4deg)';
    });
  });
  setTimeout(() => {
    flyer.style.opacity = '0';
    setTimeout(() => flyer.remove(), 260);
  }, 820);
}

function renderPlayer(pIdx, explicitPrx = null) {
  const p = gameState.players[pIdx]; 
  if (!p) return;
  const prx = explicitPrx || getPlayerDomPrefix(pIdx);
  const shortName = (p.name || '').split(' (')[0];
  const nameLabel = document.getElementById(prx + "-name-label");
  if (nameLabel) nameLabel.innerText = p.isEliminated ? `${shortName} (DEFEATED)` : shortName;

  if (isTeamsMode()) {
    const sklLbl = document.getElementById(prx + "-skl-label");
    const synLbl = document.getElementById(prx + "-syn-label");
    if (sklLbl) sklLbl.innerText = `${shortName} Skills`;
    if (synLbl) synLbl.innerText = `${shortName} Synergies`;
  } else {
    const sklLbl = document.getElementById(prx + "-skl-label");
    const synLbl = document.getElementById(prx + "-syn-label");
    if (sklLbl) sklLbl.innerText = `Skills (L1-L3)`;
    if (synLbl) synLbl.innerText = `Synergies`;
  }

  const hpValEl = document.getElementById(prx + "-hp-val");
  if (hpValEl) hpValEl.innerText = p.hero.currentHealth + " / " + p.hero.maxHealth;
  const manaEl = document.getElementById(prx + "-mana-val");
  const goldEl = document.getElementById(prx + "-gold-val");
  if (manaEl) {
    manaEl.innerText = p.manaPool;
    if (gameState.gameMode === "TEST") {
      manaEl.style.cursor = 'pointer';
      manaEl.title = `Click to set Mana for ${p.name} (Sandbox Mode)`;
      manaEl.onclick = () => promptSetSandboxResource(pIdx, 'mana');
    } else {
      manaEl.style.cursor = 'default';
      manaEl.title = '';
      manaEl.onclick = null;
    }
  }
  if (goldEl) {
    goldEl.innerText = p.gold;
    if (gameState.gameMode === "TEST") {
      goldEl.style.cursor = 'pointer';
      goldEl.title = `Click to set Gold for ${p.name} (Sandbox Mode)`;
      goldEl.onclick = () => promptSetSandboxResource(pIdx, 'gold');
    } else {
      goldEl.style.cursor = 'default';
      goldEl.title = '';
      goldEl.onclick = null;
    }
  }
  const defValEl = document.getElementById(prx + "-def-val");
  if (defValEl) defValEl.innerText = getStat(p.hero, "defense", p);
  const lootCountEl = document.getElementById(prx + "-loot-count");
  if (lootCountEl) lootCountEl.innerText = p.deck.length;
  const handCountEl = document.getElementById(prx + "-hand-count");
  if (handCountEl) handCountEl.innerText = p.hand.length;
  const discardEl = document.getElementById(prx + "-discard-count");
  if (discardEl) discardEl.innerText = (p.discard || []).length;
  const tokenCountEl = document.getElementById(prx + "-token-count");
  if (tokenCountEl) tokenCountEl.innerText = (p.tokens || []).length;

  if (prx === 'p2') {
    const oppLootD = document.getElementById('p2-drawer-loot-count');
    if (oppLootD) oppLootD.innerText = p.deck.length;
    const oppHandD = document.getElementById('p2-drawer-hand-count');
    if (oppHandD) oppHandD.innerText = p.hand.length;
    const oppDiscD = document.getElementById('p2-drawer-discard-count');
    if (oppDiscD) oppDiscD.innerText = (p.discard || []).length;
    const oppTokenD = document.getElementById('p2-drawer-token-count');
    if (oppTokenD) oppTokenD.innerText = (p.tokens || []).length;
  }
  
  const localPlayerIdx = getLocalPlayerIndex();
  const curPhaseName = PHASES[gameState.currentPhaseIndex];
  const isMobileBoard = window.matchMedia && (window.matchMedia('(max-height: 560px)').matches || window.matchMedia('(max-width: 950px)').matches);
  const canChargeHeroEquip = Boolean(!isMobileBoard && p && !p.isAI && isPlayerActiveTurn(localPlayerIdx) && isSameTeam(localPlayerIdx, pIdx) && curPhaseName === "COMMAND");
  const heroEquips = (p.hero.equipment && Array.isArray(p.hero.equipment)) ? p.hero.equipment : [];
  const heroEquipPeeksHTML = heroEquips.map((eq, eqIdx) => {
    if (!eq) return '';
    const bottomOffset = -7 + (eqIdx * 19);
    const zVal = Math.max(1, 10 - eqIdx);
    const eqTitle = (eq.name || 'Equipment').replace(/"/g, '&quot;');
    const hasChReq = eq.chargeReq !== undefined;
    const isChReady = hasChReq && !eq.isExhausted && (eq.charge || 0) >= 1;
    const chClickable = hasChReq && canChargeHeroEquip;
    const chargeStr = hasChReq ? `${eq.isExhausted ? '💤 ' : ''}⚡${eq.charge || 0}` : (eq.goldCost !== undefined ? `${eq.goldCost}G` : '');
    const costBadgeClass = `hero-equip-peek-cost${chClickable ? ' charge-clickable' : ''}${isChReady ? ' charge-ready' : ''}`;
    const costBadgeAttrs = chClickable
      ? ` onclick="event.stopPropagation(); modifyCharge(${pIdx}, 'equip', ${eqIdx}, 1);" title="Click to +1 Charge (1 Mana)"`
      : '';
    return `
      <div class="hero-equip-peek${eq.isExhausted ? ' exhausted' : ''}"
           data-eq-idx="${eqIdx}"
           style="bottom: calc(100% + ${bottomOffset}px); z-index: ${zVal};${eq.isExhausted ? ' opacity:0.6; filter:grayscale(0.65);' : ''}"
           title="${eqTitle}"
           onclick="event.stopPropagation(); openEquipmentDetail(${pIdx}, 'hero', 0, ${eqIdx}, event)"
           onmouseenter="showArenaPreview(event, ${pIdx}, 'equip', ${eqIdx})"
           onmouseleave="hideArenaPreview()">
        <span class="hero-equip-peek-name">${eq.name || 'Equipment'}</span>
        ${chargeStr ? `<span class="${costBadgeClass}"${costBadgeAttrs}>${chargeStr}</span>` : ''}
      </div>
    `;
  }).join('');
  const heroSlotEl = document.getElementById(prx + "-hero-slot");
  if (heroSlotEl) {
    heroSlotEl.classList.toggle('eliminated-hero', Boolean(p.isEliminated));
    const heroHTML = heroEquipPeeksHTML + createCardHTML(p.hero, pIdx, 'hero', 0);
    updateSlotContentSafe(heroSlotEl, heroHTML);
    heroSlotEl.onclick = (e) => { if (!e.target.closest('.hero-equip-peek')) handleCardInteraction(pIdx, 'hero', 0); };
    heroSlotEl.onmouseenter = (e) => showArenaPreview(e, pIdx, 'hero', 0);
    heroSlotEl.onmouseleave = () => hideArenaPreview();
  }

  const isMyTurn = (isPlayerActiveTurn(pIdx) && !p.isAI);
  const isCommand = (PHASES[gameState.currentPhaseIndex] === "COMMAND");
  const isMobileTouch = window.matchMedia && (window.matchMedia('(max-height: 560px)').matches || window.matchMedia('(max-width: 950px)').matches);
  const canDrag = isMyTurn && isCommand && !isMobileTouch;
  
  // Render Battle Zone and Bench only on primary prefixes ('p1' and 'p2') since Teams share Battle Zone & Bench
  if (prx === 'p1' || prx === 'p2') {
    for (let s = 0; s < 3; s++) {
      const elBz = document.getElementById(prx + "-bz-" + s); const unitBz = p.battleZone[s];
      if (elBz) {
        elBz.classList.remove('anim-card-die');
        elBz.style.opacity = '1';
        const m = elBz.querySelector('.card-mini');
        if (m) {
          m.classList.remove('anim-card-die');
          m.style.opacity = '';
          m.style.filter = '';
          m.style.transform = '';
        }
        const bzHTML = unitBz ? createCardHTML(unitBz, pIdx, 'bz', s) : `<span style='position:absolute; font-size:0.6rem; color:#475569; pointer-events:none;'>${s===0?'VANGUARD':s===1?'FLANK':'REAR'}</span>`; 
        updateSlotContentSafe(elBz, bzHTML);
        elBz.onclick = () => handleCardInteraction(pIdx, 'bz', s);
        elBz.onmouseenter = unitBz ? (e) => showArenaPreview(e, pIdx, 'bz', s) : null;
        elBz.onmouseleave = unitBz ? () => hideArenaPreview() : null;

        if (canDrag) {
          if (unitBz) {
            elBz.setAttribute('draggable', 'true');
            elBz.ondragstart = (e) => onBoardCardDragStart(e, pIdx, 'bz', s);
            elBz.ondragend = (e) => onBoardCardDragEnd(e);
          } else {
            elBz.removeAttribute('draggable');
            elBz.ondragstart = null;
            elBz.ondragend = null;
          }
          elBz.ondragover = (e) => onBoardSlotDragOver(e);
          elBz.ondragleave = (e) => onBoardSlotDragLeave(e);
          elBz.ondrop = (e) => onBoardSlotDrop(e, pIdx, 'bz', s);
        } else {
          elBz.removeAttribute('draggable');
          elBz.ondragstart = null;
          elBz.ondragend = null;
          elBz.ondragover = null;
          elBz.ondragleave = null;
          elBz.ondrop = null;
        }
      }
      
      const elB = document.getElementById(prx + "-bench-" + s); const unitB = p.bench[s];
      if (elB) {
        elB.classList.remove('anim-card-die');
        elB.style.opacity = '1';
        const m = elB.querySelector('.card-mini');
        if (m) {
          m.classList.remove('anim-card-die');
          m.style.opacity = '';
          m.style.filter = '';
          m.style.transform = '';
        }
        const benchHTML = unitB ? createCardHTML(unitB, pIdx, 'bench', s) : ""; 
        updateSlotContentSafe(elB, benchHTML);
        elB.onclick = () => handleCardInteraction(pIdx, 'bench', s);
        elB.onmouseenter = unitB ? (e) => showArenaPreview(e, pIdx, 'bench', s) : null;
        elB.onmouseleave = unitB ? () => hideArenaPreview() : null;

        if (canDrag) {
          if (unitB) {
            elB.setAttribute('draggable', 'true');
            elB.ondragstart = (e) => onBoardCardDragStart(e, pIdx, 'bench', s);
            elB.ondragend = (e) => onBoardCardDragEnd(e);
          } else {
            elB.removeAttribute('draggable');
            elB.ondragstart = null;
            elB.ondragend = null;
          }
          elB.ondragover = (e) => onBoardSlotDragOver(e);
          elB.ondragleave = (e) => onBoardSlotDragLeave(e);
          elB.ondrop = (e) => onBoardSlotDrop(e, pIdx, 'bench', s);
        } else {
          elB.removeAttribute('draggable');
          elB.ondragstart = null;
          elB.ondragend = null;
          elB.ondragover = null;
          elB.ondragleave = null;
          elB.ondrop = null;
        }
      }
    }
  }
  
  let prof = 0;
  for (let s = 0; s < 3; s++) {
    const elSk = document.getElementById(prx + "-skill-" + s); const sk = p.skills[s];
    const skHTML = sk ? createCardHTML(sk, pIdx, 'skill', s) : "";
    if (sk) prof++;
    if (elSk) {
      updateSlotContentSafe(elSk, skHTML);
      elSk.onclick = () => handleCardInteraction(pIdx, 'skill', s);
      elSk.onmouseenter = sk ? (e) => showArenaPreview(e, pIdx, 'skill', s) : null;
      elSk.onmouseleave = sk ? () => hideArenaPreview() : null;
      if (canDrag) {
        elSk.ondragover = (e) => onBoardSlotDragOver(e);
        elSk.ondragleave = (e) => onBoardSlotDragLeave(e);
        elSk.ondrop = (e) => onBoardSlotDrop(e, pIdx, 'skill', s);
      } else {
        elSk.ondragover = null;
        elSk.ondragleave = null;
        elSk.ondrop = null;
      }
    }
    
    const elSyn = document.getElementById(prx + "-synergy-" + s); const syn = p.synergies[s];
    const synHTML = syn ? createCardHTML(syn, pIdx, 'synergy', s) : "";
    if (elSyn) {
      updateSlotContentSafe(elSyn, synHTML);
      elSyn.onclick = () => handleCardInteraction(pIdx, 'synergy', s);
      elSyn.onmouseenter = syn ? (e) => showArenaPreview(e, pIdx, 'synergy', s) : null;
      elSyn.onmouseleave = syn ? () => hideArenaPreview() : null;
      if (canDrag) {
        elSyn.ondragover = (e) => onBoardSlotDragOver(e);
        elSyn.ondragleave = (e) => onBoardSlotDragLeave(e);
        elSyn.ondrop = (e) => onBoardSlotDrop(e, pIdx, 'synergy', s);
      } else {
        elSyn.ondragover = null;
        elSyn.ondragleave = null;
        elSyn.ondrop = null;
      }
    }
  }
  const profBadgeEl = document.getElementById(prx + "-prof-badge");
  if (profBadgeEl) profBadgeEl.innerText = "Prof: " + prof;

  // Detect Health, Mana, Gold, and Charge gains & flash/light up changed stats
  const matchKey = (gameState.players || []).map(pl => pl?.hero?.instanceId || pl?.name || '').join('|');
  if (lastRenderedGameRef !== matchKey) {
    lastRenderedGameRef = matchKey;
    lastRenderedPlayerStats = {};
  }
  const prev = lastRenderedPlayerStats[pIdx];
  const curCards = {};
  const trackUnit = (u, slotEl, fallbackKey = '') => {
    if (!u) return;
    const uKey = u.instanceId || fallbackKey;
    if (!uKey) return;
    const hp = u.currentHealth ?? u.health ?? 0;
    const chg = u.charge ?? 0;
    curCards[uKey] = { hp, chg };
    const prevU = prev?.cards?.[uKey];
    if (prevU && slotEl) {
      if (hp > prevU.hp) {
        triggerStatGainFlash(slotEl.querySelector('.mini-hp') || slotEl, `+${hp - prevU.hp} HP`, 'stat-gain-hp');
      }
      if (chg > prevU.chg) {
        triggerStatGainFlash(slotEl.querySelector('.mini-charge-icon') || slotEl, `+${chg - prevU.chg}⚡`, 'stat-gain-charge');
        if (typeof AudioManager !== 'undefined' && AudioManager.playManaPowerUp) AudioManager.playManaPowerUp();
      }
    }
  };

  if (prev) {
    const heroSlot = document.getElementById(prx + "-hero-slot");
    if (p.manaPool > prev.manaPool) {
      const diff = p.manaPool - prev.manaPool;
      triggerStatGainFlash(document.getElementById(prx + "-mana-val"), `+${diff} Mana`, 'stat-gain-mana');
      if (typeof AudioManager !== 'undefined' && AudioManager.playManaPowerUp) AudioManager.playManaPowerUp();
    }
    if (p.gold > prev.gold) {
      const diff = p.gold - prev.gold;
      triggerStatGainFlash(document.getElementById(prx + "-gold-val"), `+${diff} Gold`, 'stat-gain-gold');
      if (typeof AudioManager !== 'undefined' && AudioManager.playGold) AudioManager.playGold();
    }
    if (p.hero.currentHealth > prev.heroHP) {
      const diff = p.hero.currentHealth - prev.heroHP;
      triggerStatGainFlash(document.getElementById(prx + "-hp-val"), `+${diff} HP`, 'stat-gain-hp');
      if (heroSlot) triggerStatGainFlash(heroSlot.querySelector('.mini-hp'), null, 'stat-gain-hp');
    }
  }

  const trackEquip = (eqList, parentSlotEl, fallbackPrefix, selectorPrefix) => {
    if (!eqList || !Array.isArray(eqList)) return;
    eqList.forEach((eq, eqIdx) => {
      if (!eq) return;
      const eqKey = eq.instanceId || `${fallbackPrefix}:eq:${eqIdx}:${eq.name || ''}`;
      const chg = eq.charge ?? 0;
      curCards[eqKey] = { hp: 0, chg };
      const prevEq = prev?.cards?.[eqKey];
      if (prevEq && chg > prevEq.chg && parentSlotEl) {
        const badgeEl = parentSlotEl.querySelector(`${selectorPrefix}[data-eq-idx="${eqIdx}"] ${selectorPrefix}-cost`) || parentSlotEl.querySelector(`${selectorPrefix}[data-eq-idx="${eqIdx}"]`) || parentSlotEl;
        triggerStatGainFlash(badgeEl, `+${chg - prevEq.chg}⚡`, 'stat-gain-charge');
        if (typeof AudioManager !== 'undefined' && AudioManager.playManaPowerUp) AudioManager.playManaPowerUp();
      }
    });
  };

  trackEquip(p.hero?.equipment, document.getElementById(prx + "-hero-slot"), `${prx}:hero`, '.hero-equip-peek');

  for (let s = 0; s < 3; s++) {
    if (prx === 'p1' || prx === 'p2') {
      const bzEl = document.getElementById(prx + "-bz-" + s);
      const benchEl = document.getElementById(prx + "-bench-" + s);
      trackUnit(p.battleZone[s], bzEl, `${prx}:bz:${s}:${p.battleZone[s]?.name || ''}`);
      trackUnit(p.bench[s], benchEl, `${prx}:bench:${s}:${p.bench[s]?.name || ''}`);
      trackEquip(p.battleZone[s]?.equipment, bzEl, `${prx}:bz:${s}`, '.ally-equip-bar');
      trackEquip(p.bench[s]?.equipment, benchEl, `${prx}:bench:${s}`, '.ally-equip-bar');
    }
    trackUnit(p.skills[s], document.getElementById(prx + "-skill-" + s), `${prx}:skill:${s}:${p.skills[s]?.name || ''}`);
  }

  lastRenderedPlayerStats[pIdx] = {
    manaPool: p.manaPool,
    gold: p.gold,
    heroHP: p.hero.currentHealth,
    cards: curCards
  };
}

function renderHand(overridePlayerIdx = null) {
  const myIdx = (overridePlayerIdx !== null && overridePlayerIdx !== undefined)
    ? overridePlayerIdx
    : ((onlineSession.active) ? getLocalPlayerIndex() : getBottomPrimaryIndex());
  const p = gameState.players[myIdx]; 
  const handBox = document.getElementById('player-hand-container');
  if (!p || !handBox) return;
  handBox.innerHTML = '';
  handBox.dataset.handPlayerIndex = String(myIdx);
  const isMyTurn = (isPlayerActiveTurn(myIdx) && !p.isAI);
  const isCommand = (PHASES[gameState.currentPhaseIndex] === "COMMAND");

  const cardCount = p.hand.length;
  // MTG Arena dynamic overlap scaling based on container width & hand size
  const containerW = handBox.clientWidth || 600;
  const isCompactScreen = window.matchMedia('(max-width: 900px) and (min-height: 561px), (max-height: 650px)').matches;
  const isMobileDrawer = window.matchMedia('(max-height: 560px), ((max-width: 950px) and (orientation: landscape))').matches;
  const approxCardWidth = isMobileDrawer ? 65 : (isCompactScreen ? 70 : 90);

  let baseOverlap = isCompactScreen ? 28 : (isMobileDrawer ? 24 : 36);
  let hoverOverlap = isCompactScreen ? 5 : (isMobileDrawer ? 4 : 6);

  if (cardCount > 1) {
    const availableWidth = Math.max(160, containerW - 36);
    const minNeededOverlap = Math.ceil(approxCardWidth - (availableWidth - approxCardWidth) / (cardCount - 1));
    if (minNeededOverlap > baseOverlap) {
      baseOverlap = Math.min(approxCardWidth - 12, minNeededOverlap);
    }
    if (cardCount > 6) {
      hoverOverlap = Math.min(26, hoverOverlap + Math.round((cardCount - 6) * 2.5));
    }
  }

  handBox.style.setProperty('--hand-overlap', `-${baseOverlap}px`);
  handBox.style.setProperty('--hand-hover-overlap', `-${hoverOverlap}px`);

  p.hand.forEach((card, idx) => {
    const el = document.createElement('div');
    el.id = 'p1-hand-card-' + idx;
    el.dataset.handIndex = idx;
    el.dataset.playerIndex = String(myIdx);
    el.dataset.cardName = card.name || "";
    if (hasCardArt(card)) {
      el.className = 'hand-card';
      const artUrl = getCardArtUrl(card);
      const safeName = (card.name || "").replace(/'/g, "\\'");
      el.innerHTML = `<img class="hand-card-img ${getCardImgFadeClass(artUrl)}" src="${artUrl}" alt="${card.name}" decoding="async" fetchpriority="high" onload="markCardImgLoaded(this)" onerror="handleCardArtError('${safeName}', this)">`;
    } else {
      // Classic pre-image hand card layout for cards without images
      el.className = 'hand-card classic-hand-card';
      let costBadge = "";
      if (card.manaCost !== undefined) costBadge = `<div class="card-cost">${card.manaCost}</div>`;
      else if (card.goldCost !== undefined) costBadge = `<div class="card-cost gold-cost">${card.goldCost}</div>`;
      let statsHTML = "";
      if (card.health) statsHTML += `<span>❤️${card.health}</span>`;
      if (card.attack || card.rangedAttack) statsHTML += `<span>⚔️${card.attack || card.rangedAttack}</span>`;
      if (card.power) statsHTML += `<span>💥${card.power}</span>`;
      else if (card.powerModifier) statsHTML += `<span>💥+${card.powerModifier}</span>`;
      if (card.dexterity && card.type !== "Equipment") statsHTML += `<span>⚡${card.dexterity}</span>`;
      if (card.defenseModifier) statsHTML += `<span>🛡️+${card.defenseModifier}</span>`;
      if (card.defenseDieRollModifier) statsHTML += `<span>🛡️${card.defenseDieRollModifier}</span>`;
      el.innerHTML = `
        <div>
          <div class="card-header"><div class="card-name">${card.name}</div>${costBadge}</div>
          <div class="card-type-tag">${card.type} ${card.skillLevel ? 'Lv.' + card.skillLevel : ''}</div>
        </div>
        <div class="card-stats"><div class="card-stats-row">${statsHTML}</div></div>
      `;
    }

    if (isMyTurn && isCommand) {
      el.setAttribute('draggable', 'true');
      el.ondragstart = (e) => onHandCardDragStart(e, myIdx, idx);
      el.ondragend = (e) => onHandCardDragEnd(e);
    }

    el.onmouseenter = (e) => showArenaPreview(e, myIdx, 'hand', idx);
    el.onmouseleave = () => hideArenaPreview();
    el.onclick = () => {
      hideArenaPreview();
      if (gameState.flashSelectionState) {
        const fs = gameState.flashSelectionState;
        const matching = fs.acts.filter(a => a.actionType === 'flash' && a.idx === idx);
        if (matching.length === 0) {
          showToast("That card is not a playable Flash card right now.");
          return;
        }
        executeFlashSelectionChoice(matching);
        return;
      }
      if (gameState.handDiscardSelectionState) {
        executeHandDiscardChoice(idx);
        return;
      }
      openCardDetail(myIdx, 'hand', idx);
    };
    handBox.appendChild(el);
  });

  // Update mobile drawer & floating pill counts and indicators
  const pillCount = document.getElementById('mobile-hand-count-pill');
  if (pillCount) pillCount.innerText = cardCount;
  const headerCount = document.getElementById('mdh-hand-count');
  if (headerCount) headerCount.innerText = cardCount;
  const pillMana = document.getElementById('mobile-mana-pill');
  if (pillMana) pillMana.innerText = p.manaPool ?? 0;
  const pillGold = document.getElementById('mobile-gold-pill');
  if (pillGold) pillGold.innerText = p.gold ?? 0;

  const pillBtn = document.getElementById('mobile-hand-toggle-btn');
  if (pillBtn) {
    const hasPlayable = isMyTurn && isCommand && p.hand.some(c => {
      if (c.manaCost !== undefined && p.manaPool < c.manaCost) return false;
      if (c.goldCost !== undefined && p.gold < c.goldCost) return false;
      return true;
    });
    pillBtn.classList.toggle('has-playable-cards', Boolean(hasPlayable));
  }

  if (typeof initMobileHandTouchSift === 'function') {
    initMobileHandTouchSift();
  }
}

window.addEventListener('resize', () => {
  if (document.getElementById('game-screen')?.classList.contains('active')) {
    renderHand();
  }
});

function getEffectiveAttackDie(card, player) {
  if (!card) return "D4";
  if (card.temp_overrideAttackValue !== undefined && card.temp_overrideAttackValue !== null) return String(card.temp_overrideAttackValue);
  if (card.temp_overrideAttackDie) return card.temp_overrideAttackDie;
  let atkDie = card.attack;
  if (card.mechanics && Array.isArray(card.mechanics.staticModifiers)) {
    const p = player || (typeof gameState !== 'undefined' && gameState.players ? gameState.players[gameState.activePlayerIndex] : null);
    for (const mod of card.mechanics.staticModifiers) {
      if (mod.effect && (mod.effect.action === "overrideAttackDie" || mod.effect.action === "overrideAttackDieTemp") && evaluateCondition(mod.condition, card, { triggerPlayer: p })) {
        atkDie = mod.effect.value;
      }
    }
  }
  return atkDie;
}

const BOARD_KEYWORD_CHECKS = [
  { check: "freeze", defKey: "Freeze" },
  { check: "blind", defKey: "Blind" },
  { check: "doubleAdvantage", defKey: "Double Advantage" },
  { check: "advantage", defKey: "Advantage" },
  { check: "disadvantage", defKey: "Disadvantage" },
  { check: "pierceProof", defKey: "Pierce Proof" },
  { check: "piercing", defKey: "Piercing" },
  { check: "knockback", defKey: "Knockback" },
  { check: "overreach", defKey: "Overreach" },
  { check: "leach", defKey: "Leach" },
  { check: "poison", defKey: "Poison" },
  { check: "aptitude", defKey: "Aptitude" },
  { check: "allegiance", defKey: "Allegiance" },
  { check: "overcharge", defKey: "Overcharge" },
  { check: "protectionFromRanged", defKey: "Protection from Ranged" },
  { check: "protection", defKey: "Protection" },
  { check: "revive", defKey: "Revive" },
  { check: "chanceForCritical", defKey: "Chance for Critical" },
  { check: "chanceForEvasion", defKey: "Chance for Evasion" }
];

function getBoardKeywordBadgesHTML(card, player, zone) {
  if (!card) return "";
  const seen = new Set();
  const badges = [];
  const addKw = (defKey) => {
    const def = KEYWORD_DEFINITIONS[defKey] || findKeywordDef(defKey);
    if (!def || seen.has(def.name)) return;
    seen.add(def.name);
    const cleanDesc = escapeHtmlAttr(def.shortDesc || def.fullText);
    const cleanName = escapeHtmlAttr(def.name);
    const icon = def.icon || "✨";
    badges.push(`<span class="keyword-highlight board-kw-badge" data-keyword="${cleanName}" data-desc="${cleanDesc}" data-icon="${icon}" tabindex="0">${icon}</span>`);
  };

  const addStatus = (defKey, statusClass, shortLabel = "") => {
    const def = KEYWORD_DEFINITIONS[defKey] || findKeywordDef(defKey);
    if (!def || seen.has("status_" + def.name)) return;
    seen.add("status_" + def.name);
    const cleanDesc = escapeHtmlAttr(def.shortDesc || def.fullText);
    const cleanName = escapeHtmlAttr(def.name);
    const icon = def.icon || "✨";
    const labelHTML = shortLabel ? `<span>${shortLabel}</span>` : "";
    badges.push(`<span class="keyword-highlight board-kw-badge status-badge ${statusClass}" data-keyword="${cleanName}" data-desc="${cleanDesc}" data-icon="${icon}" tabindex="0">${icon}${labelHTML}</span>`);
  };

  if (card.isFrozen) addStatus("Frozen", "status-frozen", "FROZEN");
  if (card.isPoisoned) addStatus("Poison", "status-poison", "POISON");
  if (card.isBlinded || card.temp_blind) addStatus("Blind", "status-blind", "BLIND");
  if (card.noExhaustNextStrike) addStatus("No Exhaust", "status-free-strike", "NO EXHAUST");
  if (zone === 'hero' && player && player.isCursed) addStatus("Curse", "status-curse", "CURSED");

  BOARD_KEYWORD_CHECKS.forEach(item => {
    if (checkKeyword(card, player, item.check)) {
      if (item.defKey === "Advantage" && seen.has("Double Advantage")) return;
      addKw(item.defKey);
    }
  });

  if (badges.length === 0) return "";
  return `<div class="board-kw-strip">${badges.join('')}</div>`;
}

function createCardHTML(card, pIdx, zone, slot) {
  let isEx = card.isExhausted; if (zone === 'skill' || zone === 'hero') { isEx = gameState.players[pIdx].hero.isExhausted; }
  const ex = isEx ? "exhausted" : ""; 
  const frozenClass = card.isFrozen ? "card-frozen" : ""; 
  const sel = (gameState.selectedAttacker && (gameState.selectedAttacker.playerIndex === pIdx || (isTeamsMode() && (zone === 'bz' || zone === 'bench') && isSameTeam(gameState.selectedAttacker.playerIndex, pIdx))) && gameState.selectedAttacker.slot === slot && (gameState.selectedAttacker.type === zone || (gameState.selectedAttacker.type === 'ally' && zone === 'bz') || (gameState.selectedAttacker.type === 'bench_ally' && zone === 'bench') || (gameState.selectedAttacker.type==='skill' && zone==='hero' && gameState.selectedAttacker.playerIndex === pIdx))) ? "selected-attacker" : "";
  
  let hpBar = "";
  if (card.type === "Hero" || card.type === "Ally") {
      let maxH = card.maxHealth || card.health;
      let hpPct = Math.max(0, Math.min(100, (card.currentHealth / maxH) * 100));
      hpBar = `<div class="health-bar-container"><div class="health-bar-fill" style="width:${hpPct}%;"></div></div>`;
  }
  
  let p = gameState.players[pIdx];
  const ownerBadgeHTML = (isTeamsMode() && (zone === 'bz' || zone === 'bench'))
    ? `<div class="ally-owner-badge" title="Controlled by ${gameState.players[card.ownerIndex ?? pIdx]?.name || ''}">P${(card.ownerIndex ?? pIdx) + 1}</div>`
    : "";

  const deployAnimClass = card._justDeployed ? 'anim-flip-deploy' : '';
  card._justDeployed = false;

  const acts = (card.mechanics && card.mechanics.activatedAbilities) || [];
  const currentPhase = gameState.currentPhase || (typeof PHASES !== 'undefined' && PHASES[gameState.currentPhaseIndex]) || "COMMAND";
  const hasReadyAbility = Boolean(p && isPlayerActiveTurn(pIdx) && !p.isAI && (zone === 'bz' || zone === 'bench' || zone === 'skill' || zone === 'hero') && acts.some(ab => canActivateAbility(card, ab, p, zone, currentPhase, false)));
  const activatableClass = hasReadyAbility ? "has-activatable-ability" : "";
  const kwBadgesHTML = getBoardKeywordBadgesHTML(card, p, zone);
  const localIdx = getLocalPlayerIndex();
  const canBenchStrikeQuick = (zone === 'bench' && checkKeyword(card, p, "canStrikeFromBench"));
  const isStrikeZoneQuick = (zone === 'bz' || zone === 'skill' || canBenchStrikeQuick);
  const strikeExhaustedQuick = (zone === 'skill') ? Boolean(p?.hero?.isExhausted) : Boolean(card.isExhausted);
  const hasAttackCapQuick = Boolean(card.type !== "Hero" && (card.attack || card.rangedAttack !== undefined || zone === 'skill' || zone === 'bz' || canBenchStrikeQuick));
  const canQuickStrike = Boolean(
    p && !p.isAI &&
    isPlayerActiveTurn(localIdx) && isSameTeam(localIdx, pIdx) &&
    currentPhase === "COMBAT" &&
    isStrikeZoneQuick &&
    hasAttackCapQuick &&
    !strikeExhaustedQuick &&
    (card.chargeReq === undefined || (card.charge || 0) >= 1) &&
    (gameState.strikesUsed || 0) < (gameState.maxStrikes || 3)
  );
  const quickStrikeBtnHTML = canQuickStrike
    ? `<button type="button" class="board-quick-strike-btn" title="Declare Strike" onclick="event.stopPropagation(); quickDeclareBoardStrike(${pIdx}, '${zone}', ${slot});">&#9876;&#65039; Strike</button>`
    : "";

  // 1. HERO SLOT: Landscape picture-only board state (matches Allies, with fatter HP bar in CSS)
  if (zone === 'hero') {
    if (!hasCardArt(card) && !hasBoardCardArt(card)) {
      let atk = card.attack ? (getEffectiveAttackDie(card, p) || card.attack) : '-';
      let pow = getStat(card, 'power', p);
      let stats = `<div class="card-stats-row"><span>❤️${card.currentHealth}</span><span>⚔️${atk}</span></div><div class="card-stats-row"><span>💥${pow}</span><span>⚡${getStat(card, 'dexterity', p)}</span></div>`;
      return `<div class="card-mini classic-mini hero-mini ${ex} ${frozenClass} ${sel} ${deployAnimClass} ${activatableClass}" data-instance-id="${card.instanceId || ''}" data-pidx="${pIdx}" data-zone="hero" data-slot="0"><div class="card-header"><div class="card-name">${card.name}</div></div><div class="card-stats" style="margin-bottom:3px;">${stats}</div>${hpBar}</div>`;
    }
    const useBoardArt = hasBoardCardArt(card);
    const artUrl = useBoardArt ? getBoardCardArtUrl(card) : getCardArtUrl(card);
    const boardInfo = useBoardArt && typeof getBoardCardInfo === 'function' ? getBoardCardInfo(card) : null;
    const isFullCard = useBoardArt ? Boolean(boardInfo && boardInfo.isFullCard) : true;
    const safeName = (card.name || "").replace(/'/g, "\\'");
    const manaVal = card.mana !== undefined ? getStat(card, 'mana', p) : "";
    const dexVal = card.dexterity !== undefined ? getStat(card, 'dexterity', p) : "";
    const hpVal = card.currentHealth !== undefined ? card.currentHealth : (card.health !== undefined ? card.health : "");
    const powVal = getStat(card, 'power', p);
    const atkVal = card.attack ? (getEffectiveAttackDie(card, p) || card.attack) : "";
    const atkClass = (card.attackType === "Ranged") ? "mini-atk-ranged" : "mini-atk-melee";
    const atkBadgeHTML = atkVal !== "" ? `<div class="mini-atk-icon mini-atk-badge mini-hero-atk ${atkClass}"><span>${atkVal}</span></div>` : '';

    return `
      <div class="card-mini hero-mini ${ex} ${frozenClass} ${sel} ${deployAnimClass} ${activatableClass}" data-instance-id="${card.instanceId || ''}" data-pidx="${pIdx}" data-zone="hero" data-slot="0">
        <div class="board-hover-name">${card.name}</div>
        <img class="card-mini-img ${isFullCard ? 'board-crop-img' : ''} ${getCardImgFadeClass(artUrl)}" src="${artUrl}" alt="${card.name}" decoding="async" fetchpriority="high" onload="markCardImgLoaded(this); if(this.naturalHeight > this.naturalWidth * 1.2) this.classList.add('board-crop-img');" onerror="${useBoardArt ? `handleBoardCardArtError('${safeName}', this)` : `handleCardArtError('${safeName}', this)`}">
        <div class="mini-stat-overlay">
          ${kwBadgesHTML}
          ${manaVal !== "" ? `<div class="mini-mana"><span>${manaVal}</span></div>` : ''}
          ${dexVal !== "" ? `<div class="mini-dex"><span>${dexVal}</span></div>` : ''}
          ${atkBadgeHTML}
          ${hpVal !== "" ? `<div class="mini-hp"><span>${hpVal}</span></div>` : ''}
          ${powVal !== "" ? `<div class="mini-pow"><span>${powVal}</span></div>` : ''}
        </div>
        ${hpBar}
      </div>
    `;
  }

  // 2. NON-HERO BOARD SLOTS (Battle Zone, Bench, Skill, Synergy) - 10:7 aspect ratio (pixels 60 to 760 crop)
  if (hasBoardCardArt(card)) {
    const artUrl = getBoardCardArtUrl(card);
    const safeName = (card.name || "").replace(/'/g, "\\'");
    const boardInfo = getBoardCardInfo(card);
    const isFullCard = boardInfo ? Boolean(boardInfo.isFullCard) : false;

    const isSkill = (card.type === "Skill" || zone === 'skill');
    const isAlly = (card.type === "Ally" || zone === 'bz' || zone === 'bench');
    const isSynergy = (card.type === "Synergy" || zone === 'synergy');
    const isEquipment = (card.type === "Equipment" || zone === 'equip');

    // On allies on the board, live mana stat is removed (it's their play cost, not a live stat)
    // On skills/synergies/equipment on board, no mana cost stat on board
    let manaVal = "";
    if (!isAlly && !isSkill && !isSynergy && !isEquipment) {
      manaVal = (card.manaCost !== undefined) ? card.manaCost : (card.goldCost !== undefined ? card.goldCost : (card.mana !== undefined ? card.mana : ""));
    }
    const dexVal = (isAlly && card.dexterity !== undefined) ? getStat(card, 'dexterity', p) : "";
    const hpVal = isAlly ? (card.currentHealth !== undefined ? card.currentHealth : (card.health !== undefined ? card.health : "")) : "";
    const powVal = isAlly ? getStat(card, 'power', p) : "";
    const atkVal = (card.attack || card.rangedAttack !== undefined)
      ? (card.attackType === "Ranged"
          ? (isEquipment ? `+${card.rangedAttack}` : getStat(card, 'rangedAttack', p))
          : (getEffectiveAttackDie(card, p) || card.attack))
      : (card.type === "Equipment" && card.powerModifier ? `+${card.powerModifier}` : "");

    let chClass = "mini-charge-icon charge-meter";
    let atkPosClass = "";

    if (isSkill) {
      atkPosClass = "mini-skill-atk";      // bottom-left corner
      chClass += " mini-skill-charge";    // bottom-right corner
    } else if (isAlly) {
      chClass += " mini-ally-charge";     // where mana was: top-left corner
      atkPosClass = "mini-ally-atk";      // middle bottom
    }

    const isMobileBoard = window.matchMedia && (window.matchMedia('(max-height: 560px)').matches || window.matchMedia('(max-width: 950px)').matches);
    const canClickCharge = Boolean(
      !isMobileBoard &&
      p && !p.isAI && isPlayerActiveTurn(localIdx) && isSameTeam(localIdx, pIdx) &&
      currentPhase === "COMMAND" &&
      (zone === 'bz' || zone === 'bench' || zone === 'skill') &&
      card.chargeReq !== undefined && card.type !== "Hero"
    );
    const isChargedReady = Boolean(card.chargeReq !== undefined && card.type !== "Hero" && (card.charge || 0) >= 1);
    const chargedCardClass = isChargedReady ? 'card-charged-ready' : '';
    const chExtraClass = `${canClickCharge ? 'charge-clickable' : ''} ${isChargedReady ? 'charge-ready' : ''}`.trim();
    const chClickAttr = canClickCharge
      ? ` onclick="event.stopPropagation(); modifyCharge(${pIdx}, '${zone}', ${slot}, 1);" title="Click to +1 Charge (1 Mana)"`
      : '';

    let chBadge = (card.chargeReq !== undefined && card.type !== "Hero")
      ? `<div class="${chClass} ${chExtraClass}"${chClickAttr}><span>${card.charge || 0}</span></div>`
      : "";

    const allyEquips = (isAlly && card.equipment && Array.isArray(card.equipment)) ? card.equipment.filter(Boolean) : [];
    const canChargeAllyEquip = Boolean(!isMobileBoard && p && !p.isAI && isPlayerActiveTurn(localIdx) && isSameTeam(localIdx, pIdx) && currentPhase === "COMMAND" && (zone === 'bz' || zone === 'bench'));
    const allyEquipBarsHTML = allyEquips.map((eq, eqIdx) => {
      const hasChReq = eq.chargeReq !== undefined;
      const isChReady = hasChReq && !eq.isExhausted && (eq.charge || 0) >= 1;
      const chClickable = hasChReq && canChargeAllyEquip;
      const chargeStr = hasChReq ? `${eq.isExhausted ? '💤 ' : ''}⚡${eq.charge || 0}` : (eq.goldCost !== undefined ? `${eq.goldCost}G` : '');
      const costClass = `ally-equip-bar-cost${chClickable ? ' charge-clickable' : ''}${isChReady ? ' charge-ready' : ''}`;
      const equipZoneKey = `${zone}Equip_${slot}`;
      const costAttrs = chClickable
        ? ` onclick="event.stopPropagation(); modifyCharge(${pIdx}, '${equipZoneKey}', ${eqIdx}, 1);" title="Click to +1 Charge (1 Mana)"`
        : '';
      const eqTitle = (eq.name || 'Equipment').replace(/"/g, '&quot;');
      const bottomOffset = -6 + (eqIdx * 16);
      const zVal = Math.max(1, 10 - eqIdx);
      return `
        <div class="ally-equip-bar${eq.isExhausted ? ' exhausted' : ''}"
             data-eq-idx="${eqIdx}"
             style="bottom: calc(100% + ${bottomOffset}px); z-index: ${zVal};${eq.isExhausted ? ' opacity:0.6; filter:grayscale(0.65);' : ''}"
             title="${eqTitle}"
             onclick="event.stopPropagation(); openEquipmentDetail(${pIdx}, '${zone}', ${slot}, ${eqIdx}, event)"
             onmouseenter="event.stopPropagation(); showArenaPreview(event, ${pIdx}, '${equipZoneKey}', ${eqIdx})"
             onmouseleave="hideArenaPreview()">
          <span class="ally-equip-bar-name">${eq.name || 'Equipment'}</span>
          ${chargeStr ? `<span class="${costClass}"${costAttrs}>${chargeStr}</span>` : ''}
        </div>
      `;
    }).join('');
    const allyEquipClass = allyEquips.length > 0 ? 'has-ally-equip' : '';

    const isGoldCost = card.goldCost !== undefined;
    const costClass = isGoldCost ? 'mini-gold' : 'mini-mana';
    const atkClass = (card.attackType === "Ranged") ? "mini-atk-ranged" : "mini-atk-melee";
    const atkBadgeHTML = atkVal !== "" ? `<div class="mini-atk-icon mini-atk-badge ${atkClass} ${atkPosClass}"><span>${atkVal}</span></div>` : '';
    const zoneClass = isSkill ? 'skill-mini' : (isAlly ? 'ally-mini' : (isSynergy ? 'synergy-mini' : ''));

    return `
      ${allyEquipBarsHTML}
      <div class="card-mini ${zoneClass} ${allyEquipClass} ${ex} ${frozenClass} ${sel} ${deployAnimClass} ${activatableClass} ${chargedCardClass}" data-instance-id="${card.instanceId || ''}" data-pidx="${pIdx}" data-zone="${zone}" data-slot="${slot}">
        <div class="board-hover-name">${card.name}</div>
        <img class="card-mini-img ${isFullCard ? 'board-crop-img' : ''} ${getCardImgFadeClass(artUrl)}" src="${artUrl}" alt="${card.name}" decoding="async" onload="markCardImgLoaded(this); if(this.naturalHeight > this.naturalWidth * 1.2) this.classList.add('board-crop-img');" onerror="handleBoardCardArtError('${safeName}', this)">
        ${ownerBadgeHTML}
        <div class="mini-stat-overlay">
          ${kwBadgesHTML}
          ${manaVal !== "" ? `<div class="${costClass}"><span>${manaVal}</span></div>` : ''}
          ${dexVal !== "" ? `<div class="mini-dex"><span>${dexVal}</span></div>` : ''}
          ${chBadge}
          ${atkBadgeHTML}
          ${hpVal !== "" ? `<div class="mini-hp"><span>${hpVal}</span></div>` : ''}
          ${powVal !== "" ? `<div class="mini-pow"><span>${powVal}</span></div>` : ''}
        </div>
        ${hpBar}
        ${quickStrikeBtnHTML}
      </div>
    `;
  }

  // 3. NON-HERO BOARD SLOTS WITHOUT UPDATED BOARD ART:
  // Procedural / styled layout adapted for the new 10:7 aspect ratio
  let stats = "";
  if (card.type === "Hero" || card.type === "Ally") {
    let atk = card.attack ? (getEffectiveAttackDie(card, p) || card.attack) : (card.rangedAttack !== undefined ? getStat(card, 'rangedAttack', p) : '-');
    let pow = getStat(card, 'power', p);
    stats = `<div class="card-stats-row"><span>❤️${card.currentHealth}</span><span>⚔️${atk}</span></div><div class="card-stats-row"><span>💥${pow}</span><span>⚡${getStat(card, 'dexterity', p)}</span></div>`;
  } else if (card.type === "Skill") {
    let atk = card.attack ? (getEffectiveAttackDie(card, p) || card.attack) : (card.rangedAttack !== undefined ? getStat(card, 'rangedAttack', p) : '-');
    stats = `<div class="card-stats-row"><span>⚔️${atk}</span><span>💥${getStat(card, 'power', p)}</span></div>`;
  } else if (card.type === "Equipment") {
    let statBonus = [];
    if (card.attack) statBonus.push(`⚔️+${card.attack}`);
    if (card.rangedAttack !== undefined) statBonus.push(`🏹+${card.rangedAttack}`);
    if (card.powerModifier) statBonus.push(`💥+${card.powerModifier}`);
    if (card.defenseModifier) statBonus.push(`🛡️+${card.defenseModifier}`);
    if (card.defenseDieRollModifier) statBonus.push(`🛡️${card.defenseDieRollModifier}`);
    stats = `<div class="card-stats-row" style="justify-content:center;"><span>${statBonus.join(' ') || 'Equipment'}</span></div>`;
  } else if (card.type === "Synergy") {
    stats = `<div class="card-stats-row" style="justify-content:center;"><span style="color:var(--gold); font-size:0.6rem;">⚡ SYNERGY</span></div>`;
  }

  const isMobileBoard = window.matchMedia && (window.matchMedia('(max-height: 560px)').matches || window.matchMedia('(max-width: 950px)').matches);
  const canClickCharge = Boolean(
    !isMobileBoard &&
    p && !p.isAI && isPlayerActiveTurn(localIdx) && isSameTeam(localIdx, pIdx) &&
    currentPhase === "COMMAND" &&
    (zone === 'bz' || zone === 'bench' || zone === 'skill') &&
    card.chargeReq !== undefined && card.type !== "Hero"
  );
  const isChargedReady = Boolean(card.chargeReq !== undefined && card.type !== "Hero" && (card.charge || 0) >= 1);
  const chargedCardClass = isChargedReady ? 'card-charged-ready' : '';
  const chExtraClass = `${canClickCharge ? 'charge-clickable' : ''} ${isChargedReady ? 'charge-ready' : ''}`.trim();
  const chClickAttr = canClickCharge
    ? ` onclick="event.stopPropagation(); modifyCharge(${pIdx}, '${zone}', ${slot}, 1);" title="Click to +1 Charge (1 Mana)"`
    : '';

  let ch = (card.chargeReq !== undefined && card.type !== "Hero")
    ? `<div class="mini-charge-icon charge-meter ${chExtraClass}"${chClickAttr} style="position:static; transform:none; width:22px; height:22px; font-size:0.8rem;"><span>${card.charge || 0}</span></div>`
    : "";
  let eqBadge = (card.equipment && card.equipment.length > 0 && zone !== 'hero')
    ? `<span style="background:rgba(15,23,42,0.9); color:var(--gold); border:1px solid var(--gold); border-radius:3px; font-size:0.55rem; font-weight:bold; padding:0 3px;">🛡️${card.equipment.length}</span>`
    : "";

  let costBadge = "";
  if (card.manaCost !== undefined && zone !== 'skill' && zone !== 'synergy' && zone !== 'bz' && zone !== 'bench') {
    costBadge = `<span style="color:var(--mana); font-size:0.68rem; font-weight:bold; font-family:'Runa Serif',Georgia,serif;">${card.manaCost}M</span>`;
  } else if (card.goldCost !== undefined) {
    costBadge = `<span style="color:var(--gold); font-size:0.68rem; font-weight:bold; font-family:'Runa Serif',Georgia,serif;">${card.goldCost}</span>`;
  }

  const subType = card.skillLevel ? `Skill Lv.${card.skillLevel}` : (card.class ? `${card.type || ''} • ${card.class}` : (card.type || ''));

  return `
    <div class="card-mini classic-mini ${ex} ${sel} ${chargedCardClass} ${deployAnimClass} ${activatableClass}" data-instance-id="${card.instanceId || ''}" data-pidx="${pIdx}" data-zone="${zone}" data-slot="${slot}">
      <div class="card-header">
        <div class="card-name" title="${card.name}">${card.name}</div>
        ${costBadge}
      </div>
      <div class="card-type-row">
        <span class="card-type-tag">${subType}</span>
        <div style="display:flex; align-items:center; gap:2px;">
          ${ch}
          ${eqBadge}
        </div>
      </div>
      <div class="card-stats">${stats}</div>
      ${hpBar}
      ${quickStrikeBtnHTML}
    </div>
  `;
}

function isActivatedAbilityChunk(chunk) {
  return /^(\[(?:Mana|Gold)\b|\[\d+\s*(?:Mana|Gold)\]|\d+\s*(?:Mana|Gold)\s*[:\-]|Pay\s+\d+|Spend\s+\d+|Exhaust\b|Tap\b|\bDiscard\b|\bSacrifice\b|Once\s+per\s+turn|Up\s+to\s+twice\s+per\s+turn|If\s+you\s+have\s+struck\s+twice\s+this\s+turn|During\s+your\s+(?:command|combat)\s+phase|Lose\s+\d+\s+health\s*:)/i.test((chunk || "").trim());
}

function isKeywordReminderChunk(chunk) {
  return /^(Curse|Poison|Leach|Leech|Overreach|Revive|Advantage|Allegiance|Piercing|Pierce Proof|Knockback|Freeze|Aptitude|Overcharge|Blind|Protection)\s*[:(]/i.test((chunk || "").trim());
}

function isClearlyPassiveChunk(chunk) {
  return /^(Strike\s+\d+\s*[:\-]|Proficiency\s+\d+\s*[:\-]|When\b|Whenever\b|User\b|If\s+(?!you\s+have\s+struck)|All\b|Other\b|\+\d)/i.test((chunk || "").trim());
}

// Maps each paragraph of card text to an activated ability index (or null for passive text).
// Guarantees every entry in card.mechanics.activatedAbilities is rendered as a clickable box.
function buildAbilityLayout(card) {
  const acts = (card.mechanics && card.mechanics.activatedAbilities) || [];
  let normalizedAb = card.abilities || "";
  while (/(?:^|\n)choose\s+one\s*:[^\n]*(?:\r?\n[^\n]*)*?\r?\n\s*\r?\n(?=[-•*–—])/i.test(normalizedAb)) {
    normalizedAb = normalizedAb.replace(/((?:^|\n)choose\s+one\s*:[^\n]*(?:\r?\n[^\n]*)*?)\r?\n\s*\r?\n(?=[-•*–—])/gi, "$1\n");
  }
  const chunks = normalizedAb.split(/\r?\n\s*\r?\n/).map(c => c.trim()).filter(Boolean);
  const layout = chunks.map(text => ({ text, actIdx: null }));
  let next = 0;
  // Pass 1: chunks with recognizable activated wording
  layout.forEach(item => {
    if (next < acts.length && isActivatedAbilityChunk(item.text)) item.actIdx = next++;
  });
  // Pass 2: leftover abilities claim remaining non-reminder, non-obviously-passive chunks
  if (next < acts.length) {
    layout.forEach(item => {
      if (next < acts.length && item.actIdx === null && !isKeywordReminderChunk(item.text) && !isClearlyPassiveChunk(item.text)) item.actIdx = next++;
    });
  }
  // Pass 3: any remaining abilities claim any unassigned non-reminder chunk
  if (next < acts.length) {
    layout.forEach(item => {
      if (next < acts.length && item.actIdx === null && !isKeywordReminderChunk(item.text)) item.actIdx = next++;
    });
  }
  // Pass 4: still unassigned -> append a generic activation box
  while (next < acts.length) {
    const ab = acts[next] || {};
    const c = ab.cost || {};
    const costBits = [];
    if (c.mana) costBits.push(c.maxSpend ? `[Mana:${c.mana}-${c.maxSpend}]` : `[Mana:${c.mana}]`);
    if (c.gold) costBits.push(`[Gold:${c.gold}]`);
    if (c.exhaust || c.exhaustHero) costBits.push("Exhaust:");
    const actName = (ab.effect && ab.effect.action) ? ab.effect.action.replace(/([A-Z])/g, ' $1').toLowerCase() : "ability";
    layout.push({ text: `${costBits.join(' ')} Activate: ${actName}`.trim(), actIdx: next++ });
  }
  return layout;
}

function canActivateAbility(card, ab, p, zone, phase, omitActions = false) {
  if (!p || p.isAI || p.isEliminated || omitActions || zone === 'hand') return false;
  if (!ab) return false;
  if (onlineSession.active && p.index !== onlineSession.myPlayerIndex) return false;
  const cost = ab.cost || {};
  const isMyTurn = isPlayerActiveTurn(p.index);
  if (!isMyTurn) return false;
  if (cost.phase && phase.toLowerCase() !== cost.phase.toLowerCase()) return false;
  if (cost.mana && (p.manaPool || 0) < cost.mana) return false;
  if (cost.gold && (p.gold || 0) < cost.gold) return false;
  if (cost.exhaust && card.isExhausted) return false;
  if (cost.exhaustHero && p.hero && p.hero.isExhausted) return false;
  if ((cost.exhaust || cost.exhaustHero) && card.type !== "Hero" && card.chargeReq !== undefined && (card.charge || 0) < card.chargeReq) return false;
  if (cost.oncePerTurn && card.usedThisTurn) return false;
  if (cost.maxUsesPerTurn && (card.usesThisTurn || 0) >= cost.maxUsesPerTurn) return false;
  if (cost.requiresStrikesUsed && (gameState.strikesUsed || 0) < cost.requiresStrikesUsed) return false;
  if (cost.sacrificeStrike && (gameState.strikesUsed || 0) >= gameState.maxStrikes) return false;
  if (cost.sacrificeAlly) {
    const hasFriendlyAlly = [...(p.battleZone || []), ...(p.bench || [])].some(Boolean);
    if (!hasFriendlyAlly) return false;
  }
  if (cost.discard) {
    const reqType = cost.discard.type;
    const reqCount = cost.discard.count || 1;
    const matching = (p.hand || []).filter(c => !reqType || reqType === 'Card' || c.type === reqType);
    if (matching.length < reqCount) return false;
    if (cost.discard.matchingAttribute === 'skillLevel' && reqCount > 1) {
      const byLevel = {};
      matching.forEach(c => { const l = c.skillLevel || 1; byLevel[l] = (byLevel[l] || 0) + 1; });
      if (!Object.values(byLevel).some(cnt => cnt >= reqCount)) return false;
    }
  }
  return true;
}

const KEYWORD_DEFINITIONS = {
  "Frozen": {
    name: "Frozen",
    icon: "❄️",
    shortDesc: "Exhausted and will not ready at the start of your next turn.",
    fullText: "Frozen: This character is exhausted and will not ready at the start of its controller's next turn."
  },
  "Freeze": {
    name: "Freeze",
    icon: "❄️",
    shortDesc: "Roll for chance. If successful, defending enemy is exhausted until your next turn.",
    fullText: "Freeze (Roll for chance. If successful, defending enemy is exhausted until your next turn.)"
  },
  "Blind": {
    name: "Blind",
    icon: "👁️",
    shortDesc: "Enemies targeted by affected character roll chance for evasion.",
    fullText: "Blind (Enemies targeted by affected character roll chance for evasion.)"
  },
  "Double Advantage": {
    name: "Double Advantage",
    icon: "🎲🎲",
    shortDesc: "Roll three attack dice and take the highest result.",
    fullText: "Roll with double advantage."
  },
  "Advantage": {
    name: "Advantage",
    icon: "🎲",
    shortDesc: "Roll two attack dice and take the higher result.",
    fullText: "User has advantage."
  },
  "Disadvantage": {
    name: "Disadvantage",
    icon: "⚠️",
    shortDesc: "Roll two dice and take the lower result.",
    fullText: "Target rolls with disadvantage on chance and attack rolls."
  },
  "Pierce Proof": {
    name: "Pierce Proof",
    icon: "🛡️",
    shortDesc: "Immune to piercing damage.",
    fullText: "Pierce Proof (Immune to piercing damage.)"
  },
  "Piercing": {
    name: "Piercing",
    icon: "🗡️",
    shortDesc: "Ignores all defense ratings when dealing damage.",
    fullText: "Piercing (Ignores all defense ratings.)"
  },
  "Knockback": {
    name: "Knockback",
    icon: "💥",
    shortDesc: "Depletes all charge from defending enemy or their learned skill.",
    fullText: "Knockback (When defending enemy takes combat damage, they lose all charge. If defender is a hero, choose a card among their learned skills. That skill loses all charge.)"
  },
  "Overreach": {
    name: "Overreach",
    icon: "🏹",
    shortDesc: "Can strike any enemy ally regardless of Vanguard frontline priority.",
    fullText: "Overreach (Can strike any enemy ally regardless of Vanguard frontline priority.)"
  },
  "Leach": {
    name: "Leach",
    icon: "🩸",
    shortDesc: "Whenever this character deals combat damage, they gain 1 health after the strike resolves.",
    fullText: "Leach (Whenever this character deals combat damage, they gain 1 health after the strike resolves.)"
  },
  "Poison": {
    name: "Poison",
    icon: "🧪",
    shortDesc: "Affected ally rolls for chance at the start of their controller's combat phase. If unsuccessful, that ally is defeated. Poison cannot affect a hero.",
    fullText: "Poison (Affected ally rolls for chance at the start of their controller's combat phase. If unsuccessful, that ally is defeated. Poison cannot affect a hero.)"
  },
  "Curse": {
    name: "Curse",
    icon: "🔮",
    shortDesc: "Target rolls with disadvantage on chance and attack rolls.",
    fullText: "Curse (Target rolls with disadvantage on chance and attack rolls.)"
  },
  "Aptitude": {
    name: "Aptitude",
    icon: "⚡",
    shortDesc: "Roll X times with advantage where X is your proficiency.",
    fullText: "Aptitude (Roll X times with advantage where X is your proficiency.)"
  },
  "Allegiance": {
    name: "Allegiance",
    icon: "🤝",
    shortDesc: "All other characters of the same class type as this character get advantage.",
    fullText: "Allegiance (All other characters of the same class type as this character get advantage.)"
  },
  "Overcharge": {
    name: "Overcharge",
    icon: "⚡",
    shortDesc: "This ally, or hero using this skill, gets +1 power for every charge on it.",
    fullText: "Overcharge (This ally, or hero using this skill, gets +1 power for every charge on it.)"
  },
  "Chance for Critical": {
    name: "Chance for Critical",
    icon: "🎯",
    shortDesc: "Grants chance to roll critical hit on next strike.",
    fullText: "Target character gets chance for critical this turn."
  },
  "Chance for Evasion": {
    name: "Chance for Evasion",
    icon: "💨",
    shortDesc: "Grants chance to evade incoming combat damage.",
    fullText: "Target character gets chance for evasion this turn."
  },
  "Critical": {
    name: "Critical",
    icon: "🎯",
    shortDesc: "Grants chance to roll critical hit on next strike.",
    fullText: "Target character gets chance for critical this turn."
  },
  "Evasion": {
    name: "Evasion",
    icon: "💨",
    shortDesc: "Grants chance to evade incoming combat damage.",
    fullText: "Target character gets chance for evasion this turn."
  },
  "Protection": {
    name: "Protection",
    icon: "🛡️",
    shortDesc: "Cannot be the target of.",
    fullText: "Protection (Cannot be the target of.)"
  },
  "Protection from Ranged": {
    name: "Protection from Ranged",
    icon: "🛡️",
    shortDesc: "Cannot be targeted by Ranged strikes.",
    fullText: "Protection from Ranged (Cannot be the target of any ranged strike.)"
  },
  "No Exhaust": {
    name: "No Exhaust",
    icon: "⚡",
    shortDesc: "Does not exhaust on their next strike.",
    fullText: "Does not exhaust on their next strike."
  },
  "Revive": {
    name: "Revive",
    icon: "✨",
    shortDesc: "Return an ally card from your discard pile to the battlefield.",
    fullText: "Revive target ally."
  }
};

const KEYWORD_SORTED_NAMES = Object.keys(KEYWORD_DEFINITIONS).sort((a, b) => b.length - a.length);
const KEYWORD_REGEX = new RegExp(`\\b(${KEYWORD_SORTED_NAMES.map(s => s.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')).join('|')})\\b`, 'gi');

function escapeHtmlAttr(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function findKeywordDef(rawName) {
  if (!rawName) return null;
  const name = String(rawName).trim().toLowerCase();
  for (const k of Object.keys(KEYWORD_DEFINITIONS)) {
    if (k.toLowerCase() === name) return KEYWORD_DEFINITIONS[k];
  }
  if (name === "protectionfromenemyabilities" || name.includes("protection")) return KEYWORD_DEFINITIONS["Protection"];
  if (name === "pierceproof" || name === "pierce_proof") return KEYWORD_DEFINITIONS["Pierce Proof"];
  if (name === "doubleadvantage" || name === "double_advantage") return KEYWORD_DEFINITIONS["Double Advantage"];
  if (name === "chanceforcritical" || name === "chance_for_critical" || name === "critical") return KEYWORD_DEFINITIONS["Chance for Critical"];
  if (name === "chanceforevasion" || name === "chance_for_evasion" || name === "evasion") return KEYWORD_DEFINITIONS["Chance for Evasion"];
  if (name === "canstrikefrombench") return KEYWORD_DEFINITIONS["Overreach"];
  return null;
}

function highlightKeywordsInText(text) {
  if (!text) return "";
  // Split on HTML tags so we never replace keywords inside tag attributes or element names
  const tokens = text.split(/(<[^>]+>)/g);
  return tokens.map(token => {
    if (token.startsWith("<") && token.endsWith(">")) {
      return token;
    }
    return token.replace(KEYWORD_REGEX, (match) => {
      const def = findKeywordDef(match);
      if (!def) return match;
      const cleanDesc = escapeHtmlAttr(def.shortDesc || def.fullText);
      const cleanName = escapeHtmlAttr(def.name);
      const icon = def.icon || "✨";
      return `<span class="keyword-highlight" data-keyword="${cleanName}" data-desc="${cleanDesc}" data-icon="${icon}" tabindex="0">${match}</span>`;
    });
  }).join('');
}

function getKeywordsOnCard(card) {
  if (!card) return [];
  const found = new Set();
  const text = (card.abilities || '') + ' ' + (card.description || '');
  for (const kw of Object.keys(KEYWORD_DEFINITIONS)) {
    if (kw === "Critical" || kw === "Evasion") continue;
    const reg = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}\\b`, 'i');
    if (reg.test(text)) {
      found.add(KEYWORD_DEFINITIONS[kw].name);
    }
  }
  if (card.mechanics) {
    const checkMod = (m) => {
      if (m && m.effect && m.effect.action === "grantKeyword" && m.effect.value) {
        const def = findKeywordDef(m.effect.value);
        if (def) found.add(def.name);
      }
    };
    (card.mechanics.staticModifiers || []).forEach(checkMod);
    (card.mechanics.passiveAbilities || []).forEach(p => { if (p && p.effect) checkMod(p); });
  }
  return Array.from(found);
}

let keywordListenersAttached = false;
function attachKeywordTooltipListeners() {
  if (keywordListenersAttached) return;
  keywordListenersAttached = true;

  let tooltip = document.getElementById('keyword-floating-tooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.id = 'keyword-floating-tooltip';
    tooltip.className = 'keyword-floating-tooltip';
    tooltip.style.display = 'none';
    tooltip.innerHTML = `
      <div class="kft-header">
        <span class="kft-icon" id="kft-icon">✨</span>
        <span class="kft-title" id="kft-title">Keyword</span>
      </div>
      <div class="kft-body" id="kft-body">Description</div>
    `;
    document.body.appendChild(tooltip);
  }

  const iconEl = document.getElementById('kft-icon');
  const titleEl = document.getElementById('kft-title');
  const bodyEl = document.getElementById('kft-body');

  function show(el) {
    const kwName = el.getAttribute('data-keyword') || el.innerText.trim();
    const def = findKeywordDef(kwName);
    const desc = el.getAttribute('data-desc') || (def ? (def.shortDesc || def.fullText) : '');
    const icon = el.getAttribute('data-icon') || (def ? (def.icon || '✨') : '✨');

    if (!desc) return;

    if (iconEl) iconEl.innerText = icon;
    if (titleEl) titleEl.innerText = def ? def.name : kwName;
    if (bodyEl) bodyEl.innerText = desc;

    tooltip.style.display = 'block';

    const rect = el.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();

    let left = rect.left + (rect.width / 2) - (tipRect.width / 2);
    const margin = 10;
    if (left < margin) left = margin;
    if (left + tipRect.width > window.innerWidth - margin) {
      left = window.innerWidth - tipRect.width - margin;
    }

    let top = rect.top - tipRect.height - 8;
    if (top < margin) {
      top = rect.bottom + 8;
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    tooltip.classList.add('active');
  }

  function hide() {
    tooltip.classList.remove('active');
    setTimeout(() => {
      if (!tooltip.classList.contains('active')) {
        tooltip.style.display = 'none';
      }
    }, 150);
  }

  document.addEventListener('mouseover', (e) => {
    const target = e.target.closest('.keyword-highlight');
    if (target) show(target);
  });

  document.addEventListener('mouseout', (e) => {
    const target = e.target.closest('.keyword-highlight');
    if (target) hide();
  });

  document.addEventListener('focusin', (e) => {
    const target = e.target.closest('.keyword-highlight');
    if (target) show(target);
  });

  document.addEventListener('focusout', (e) => {
    const target = e.target.closest('.keyword-highlight');
    if (target) hide();
  });

  window.addEventListener('scroll', () => hide(), true);
}
if (typeof document !== 'undefined') {
  if (document.readyState !== 'loading') attachKeywordTooltipListeners();
  else document.addEventListener('DOMContentLoaded', attachKeywordTooltipListeners);
}

function formatAbilityReminderItalics(text) {
  if (!text) return "";
  let formatted = text.replace(/\(([^)]+)\)/g, '<span class="ability-reminder">($1)</span>');
  formatted = highlightKeywordsInText(formatted);
  return formatted.replace(/\r?\n/g, '<br>');
}

function renderAbilityBoxesHTML(card, p, zone, slot, phase, omitActions, disabledOpacity) {
  const layout = buildAbilityLayout(card);
  return layout.map(item => {
    const html = formatAbilityReminderItalics(item.text);
    if (item.actIdx === null) {
      return `<div class="passive-ability-text">${html}</div>`;
    }
    const ab = (card.mechanics && card.mechanics.activatedAbilities && card.mechanics.activatedAbilities[item.actIdx]) || {};
    const canActivate = canActivateAbility(card, ab, p, zone, phase, omitActions);
    if (canActivate) {
      return `<div class="activated-ability-box can-activate" onclick="activateSpecificAbility(${p.index}, '${zone}', ${slot}, ${item.actIdx})">${html}</div>`;
    }
    return `<div class="activated-ability-box cannot-activate" style="cursor:default; opacity:${disabledOpacity};">${html}</div>`;
  }).join('');
}

function generateClassicFullCardView(card, p, zone, slot, isMyTurn, phase, omitActions = false) {
  const isInPlay = (zone === 'hero' || zone === 'bz' || zone === 'ally' || zone === 'bench' || zone === 'skill' || zone === 'synergy' || zone === 'equip');
  const manaCost = card.manaCost !== undefined ? card.manaCost : (card.goldCost !== undefined ? card.goldCost : (card.mana !== undefined ? card.mana : ""));
  const isSkillOrSynergy = (card.type === "Skill" || card.type === "Synergy" || zone === 'skill' || zone === 'synergy');
  let classicTopRightHTML = "";
  if (isSkillOrSynergy) {
    const goldVal = card.tradeValue !== undefined ? card.tradeValue : (card.goldCost !== undefined ? card.goldCost : "");
    if (goldVal !== "") {
      classicTopRightHTML = `<div class="fc-live-stat fc-icon-gold" style="position:relative; animation:none; flex-shrink:0;" title="Live Gold (Trade Value)"><span>${goldVal}</span></div>`;
    } else {
      classicTopRightHTML = `<div style="width:45px; flex-shrink:0;"></div>`;
    }
  } else if (card.type === "Hero" || card.type === "Ally") {
    const dex = card.dexterity !== undefined ? getStat(card, 'dexterity', p) : "";
    if (dex !== "") {
      classicTopRightHTML = `<div class="fc-live-stat fc-icon-dex" style="position:relative; animation:none; flex-shrink:0;" title="Live Dexterity"><span>${dex}</span></div>`;
    } else {
      classicTopRightHTML = `<div style="width:45px; flex-shrink:0;"></div>`;
    }
  } else {
    classicTopRightHTML = `<div style="width:45px; flex-shrink:0;"></div>`;
  }
  let typeStr = `${card.type.toUpperCase()}`;
  if (card.race) typeStr += ` - ${card.race.toUpperCase()}`;
  if (card.unitClass) typeStr += ` ${card.unitClass.toUpperCase()}`;
  if (card.subtype) typeStr += ` - ${card.subtype.toUpperCase()}`;
  if (card.skillLevel) typeStr += ` - LVL ${card.skillLevel}`;

  let attackBoxHTML = ""; let canStrike = false;
  let isExhausted = (zone === 'skill' || zone === 'hero') ? p.hero.isExhausted : card.isExhausted;
  const hasPowerModBand = (card.type === "Equipment" && !card.attack && card.rangedAttack === undefined && card.powerModifier !== undefined);
  const hasDefModBand = (card.type === "Equipment" && !card.attack && card.rangedAttack === undefined && !hasPowerModBand && (card.defenseModifier !== undefined || card.defenseDieRollModifier !== undefined));
  const hasAttackOrCharge = Boolean((card.type !== "Hero" && (card.attack || card.rangedAttack !== undefined)) || hasPowerModBand || hasDefModBand || (card.chargeReq !== undefined && card.type !== "Hero"));

  if (hasAttackOrCharge) {
    const hasAtkStat = Boolean(card.attack || card.rangedAttack !== undefined || hasPowerModBand || hasDefModBand);
    const atkVal = hasPowerModBand
      ? `+${card.powerModifier}`
      : (hasDefModBand
          ? (card.defenseDieRollModifier ? `🛡️${card.defenseDieRollModifier}` : `🛡️+${card.defenseModifier}`)
          : (card.attackType === "Ranged"
              ? (card.type === "Equipment" ? `+${card.rangedAttack}` : getStat(card, 'rangedAttack', p))
              : (getEffectiveAttackDie(card, p) || card.attack)));
    const atkLabel = hasPowerModBand ? "POWER MOD" : (hasDefModBand ? "DEFENSE" : (hasAtkStat ? (card.type === "Equipment" && card.attackType === "Ranged" ? "RANGED PERK" : "ATTACK") : "CHARGE"));
    const atkMeta = hasPowerModBand
      ? `${(card.attackType || 'MELEE').toUpperCase()} • ${(card.subtype || 'WEAPON').toUpperCase()}`
      : (hasDefModBand
          ? `${card.defenseDieRollModifier ? 'ROLL MODIFIER' : 'STATIC DEFENSE'} • ${(card.subtype || card.equipmentType || 'ARMOR').toUpperCase()}`
          : (hasAtkStat
              ? `${(card.attackType || 'MELEE').toUpperCase()} • ${card.strikeType ? card.strikeType.toUpperCase() : 'SINGLE'}`
              : `${(card.type || '').toUpperCase()} THRESHOLD`));
    const canBenchStrike = (zone === 'bench' && checkKeyword(card, p, "canStrikeFromBench"));
    if (hasAtkStat && isMyTurn && phase === "COMBAT" && (zone === 'bz' || zone === 'skill' || canBenchStrike) && !isExhausted && !omitActions) {
      if ((card.charge || 0) >= 1 && gameState.strikesUsed < gameState.maxStrikes) canStrike = true;
    }
    const isMultiStrikeClassic = Boolean(card.strikeType === "Multi" || (typeof checkKeyword === 'function' && checkKeyword(card, p, "multiStrike")));
    const chargeStrikeIconClass = isMultiStrikeClassic ? 'fc-icon-charge fc-icon-charge-multi' : 'fc-icon-charge';
    const chargeDisplay = card.chargeReq !== undefined
      ? (isInPlay ? `${card.charge || 0}` : `1`)
      : '';
    const atkIconClass = (card.attackType === "Ranged") ? "fc-icon-ranged" : "fc-icon-melee";
    const atkIconHTML = hasAtkStat
      ? `<div class="fc-live-stat fc-icon-atk ${atkIconClass} ${canStrike ? 'ready-to-strike' : ''}" title="${(card.attackType || 'Melee')} Attack"><span class="${String(atkVal).length > 2 ? 'fc-long-val' : ''}">${atkVal}</span></div>`
      : `<div style="width:46px; height:46px; flex-shrink:0;"></div>`;
    const chargeIconHTML = card.chargeReq !== undefined
      ? `<div class="fc-live-stat ${chargeStrikeIconClass}" title="Current Charge (${chargeDisplay}⚡)"><span>${chargeDisplay}</span></div>`
      : `<div style="width:46px; height:46px; flex-shrink:0;"></div>`;

    attackBoxHTML = `
      <div class="fc-attack-box ${canStrike ? 'ready-to-strike' : ''}" 
           ${canStrike ? `onclick="declareStrikeFromDetail(${p.index}, '${zone}', ${slot})"` : ''} 
           title="${canStrike ? 'Click to Declare Strike!' : ''}">
        ${atkIconHTML}
        <div class="fc-attack-center">
          <div class="fc-attack-heading">${atkLabel}</div>
          <div class="fc-attack-subheading">${atkMeta}</div>
        </div>
        ${chargeIconHTML}
      </div>
    `;
  }

  const hp = card.currentHealth !== undefined ? card.currentHealth : (card.health !== undefined ? card.health : "");
  const power = (card.type === "Hero" || card.type === "Ally") ? getStat(card, 'power', p) : (card.powerModifier !== undefined ? `+${card.powerModifier}` : (card.power || ""));

  let actionsHTML = "";
  if (isMyTurn && !omitActions) {
    if (zone === 'hand' && phase === "COMMAND") actionsHTML += `<button class="btn btn-primary" style="width:100%; background:#0ea5e9;" onclick="playFromHandDetail(${slot})">Play / Equip</button>`;
    else if (zone === 'hand' && card.type === 'Flash') actionsHTML += `<button class="btn btn-primary" style="width:100%; background:#8b5cf6;" onclick="playFlashFromHandDetail(${p.index}, ${slot})">Cast Flash</button>`;
    else if (phase === "COMMAND" && zone !== 'hand') {
      if (card.chargeReq !== undefined && (zone === 'bz' || zone === 'bench' || zone === 'skill' || zone === 'equip')) {
        actionsHTML += `<div class="btn-row"><button class="btn btn-secondary" onclick="modifyChargeFromDetail(${p.index}, '${zone}', ${slot}, 1)">+ Add Charge</button><button class="btn btn-secondary" onclick="modifyChargeFromDetail(${p.index}, '${zone}', ${slot}, -1)">- Remove Charge</button></div>`;
      }
      if (zone === 'bz') actionsHTML += `<button class="btn btn-secondary" style="width:100%;" onclick="retreatFromDetail(${p.index}, ${slot})">Retreat to Bench</button>`;
      if (zone === 'bench') actionsHTML += `<button class="btn btn-secondary" style="width:100%;" onclick="deployFromDetail(${p.index}, ${slot})">Deploy to Battle Zone</button>`;
    }
    if (zone !== 'hand') {
      const abilityLayout = buildAbilityLayout(card);
      abilityLayout.forEach(item => {
        if (item.actIdx !== null) {
          const ab = (card.mechanics && card.mechanics.activatedAbilities && card.mechanics.activatedAbilities[item.actIdx]) || {};
          if (canActivateAbility(card, ab, p, zone, phase, omitActions)) {
            let label = item.text.replace(/\r?\n/g, ' ').trim();
            if (label.length > 55) label = label.substring(0, 52) + '...';
            actionsHTML += `<button class="btn btn-primary" style="width:100%; background:linear-gradient(135deg, #059669, #10b981); font-weight:bold; margin-top:4px;" onclick="activateSpecificAbility(${p.index}, '${zone}', ${slot}, ${item.actIdx})">⚡ Activate: ${label}</button>`;
          }
        }
      });
    }
  }

  let abilityHTML = "";
  if (card.abilities || card.mechanics?.activatedAbilities?.length) {
    abilityHTML = renderAbilityBoxesHTML(card, p, zone, slot, phase, omitActions, 0.6);
  } else if (hasPowerModBand) {
    abilityHTML = `<span style='color:#cbd5e1;'>+${card.powerModifier} Power Modifier when charged (${card.chargeReq || 1}⚡).</span>`;
  } else {
    abilityHTML = "<span style='color:#64748b; font-style:italic;'>No special abilities.</span>";
  }

  let equippedSectionHTML = "";
  if (card.equipment && card.equipment.length > 0 && zone !== 'hand' && !omitActions) {
    equippedSectionHTML = `
      <div style="margin-top:8px; background:#090d16; border:1px solid #334155; border-radius:8px; padding:8px;">
        <div style="font-size:0.75rem; font-weight:bold; color:var(--gold); margin-bottom:6px; text-transform:uppercase;">
          Attached Equipment (${card.equipment.length}):
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${card.equipment.map((eq, eqIdx) => `
            <button class="btn btn-secondary" style="padding:6px 10px; font-size:0.75rem; flex:1; min-width:120px;" onclick="openEquipmentDetail(${p.index}, '${zone}', ${slot},${eqIdx})">
              🛡️ ${eq.name} ${eq.chargeReq !== undefined ? `(${eq.charge || 0}/${eq.chargeReq}⚡)` : ''}
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  const isGoldCost = card.goldCost !== undefined;
  const costIconClass = isGoldCost ? 'fc-icon-gold' : 'fc-icon-mana';

  return `
    <div class="full-card-view">
      <div class="fc-top-row">
        ${manaCost !== "" ? `<div class="fc-live-stat ${costIconClass}" style="position:relative; animation:none; flex-shrink:0;" title="Mana / Cost"><span>${manaCost}</span></div>` : `<div style="width:45px; flex-shrink:0;"></div>`}
        <div class="fc-title">${card.name}</div>
        ${classicTopRightHTML}
      </div>
      <div class="fc-art">
        [ Card Artwork ]
        <div class="fc-rarity-badge">${card.rarity || 'Common'}</div>
      </div>
      <div class="fc-type-row">${typeStr}</div>
      ${attackBoxHTML}
      <div class="fc-abilities-box">${abilityHTML}</div>
      <div class="fc-bottom-row">
        ${hp !== "" ? `<div class="fc-live-stat fc-icon-hp" style="position:relative; animation:none; flex-shrink:0;" title="Live Health"><span>${hp}</span></div>` : `<div style="width:60px; flex-shrink:0;"></div>`}
        <div class="fc-faction">${card.faction || 'Factionless'}</div>
        ${power !== "" ? `<div class="fc-live-stat fc-icon-pow" style="position:relative; animation:none; flex-shrink:0;" title="Live Power"><span>${power}</span></div>` : `<div style="width:53px; flex-shrink:0;"></div>`}
      </div>
      ${equippedSectionHTML}
      ${actionsHTML ? `<div class="fc-actions">${actionsHTML}</div>` : ''}
    </div>
  `;
}

function generateFullCardView(card, p, zone, slot, isMyTurn, phase, omitActions = false) {
    if (!hasCardArt(card)) {
        return generateClassicFullCardView(card, p, zone, slot, isMyTurn, phase, omitActions);
    }

    const isInPlay = (zone === 'hero' || zone === 'bz' || zone === 'ally' || zone === 'bench' || zone === 'skill' || zone === 'synergy' || zone === 'equip');
    const boardInfo = getBoardCardInfo(card);
    const artUrl = (isInPlay && boardInfo && boardInfo.isFullCard && !missingBoardArtSet.has(card.name))
      ? getBoardCardArtUrl(card)
      : getCardArtUrl(card);
    const safeName = (card.name || "").replace(/'/g, "\\'");

    // Hand / Scout / non-play previews show ONLY the card image itself
    if (!isInPlay) {
        return `
          <div class="fc-card-art-frame">
            <img src="${artUrl}" class="fc-card-full-img ${getCardImgFadeClass(artUrl)}" alt="${card.name}" decoding="async" fetchpriority="high" onload="markCardImgLoaded(this)" onerror="handleCardArtError('${safeName}', this)">
          </div>
        `;
    }

    // Cards IN PLAY: overlay live stats where stats normally go (card text area remains 100% clean and unblocked)
    const manaCost = card.manaCost !== undefined ? card.manaCost : (card.goldCost !== undefined ? card.goldCost : (card.mana !== undefined ? card.mana : ""));
    const isGoldCost = card.goldCost !== undefined;
    const costIconClass = isGoldCost ? 'fc-icon-gold' : 'fc-icon-mana';

    // Top Right Stat on Live Board Previews:
    // - Skill & Synergy live previews display their live Gold / Trade Value with the Gold coin icon!
    // - Hero & Ally cards display their live Dexterity with the Dexterity lightning icon!
    // - Equipment cards have no top-right stat.
    let topRightStatHTML = "";
    const isSkillOrSynergy = (card.type === "Skill" || card.type === "Synergy" || zone === 'skill' || zone === 'synergy');
    if (isSkillOrSynergy) {
      const goldVal = card.tradeValue !== undefined ? card.tradeValue : (card.goldCost !== undefined ? card.goldCost : "");
      if (goldVal !== "") {
        topRightStatHTML = `<div class="fc-live-stat fc-overlay-dex fc-icon-gold" title="Live Gold (Trade Value)"><span>${goldVal}</span></div>`;
      }
    } else if (card.type === "Hero" || card.type === "Ally") {
      const dex = card.dexterity !== undefined ? getStat(card, 'dexterity', p) : "";
      if (dex !== "") {
        topRightStatHTML = `<div class="fc-live-stat fc-overlay-dex fc-icon-dex" title="Live Dexterity"><span>${dex}</span></div>`;
      }
    }
    
    let attackBadgeHTML = ""; let canStrike = false;
    let isExhausted = (zone === 'skill' || zone === 'hero') ? p.hero.isExhausted : card.isExhausted;
    const hasPowerModBand = (card.type === "Equipment" && !card.attack && card.rangedAttack === undefined && card.powerModifier !== undefined);
    const hasAttackBand = Boolean(card.type !== "Hero" && (card.attack || card.rangedAttack !== undefined || hasPowerModBand));
    
    if (hasAttackBand) {
        const atkVal = hasPowerModBand
            ? `+${card.powerModifier}`
            : (card.attackType === "Ranged"
                ? (card.type === "Equipment" ? `+${card.rangedAttack}` : getStat(card,'rangedAttack',p))
                : (getEffectiveAttackDie(card, p) || card.attack));
        const canBenchStrike = (zone === 'bench' && checkKeyword(card, p, "canStrikeFromBench"));
        if (isMyTurn && phase === "COMBAT" && (zone === 'bz' || zone === 'skill' || canBenchStrike) && !isExhausted && !omitActions) {
            if ((card.charge || 0) >= 1 && gameState.strikesUsed < gameState.maxStrikes) canStrike = true;
        }
        const atkClass = hasPowerModBand ? "fc-icon-pow" : ((card.attackType === "Ranged") ? "fc-icon-ranged" : "fc-icon-melee");
        attackBadgeHTML = `
          <div class="fc-live-stat fc-overlay-atk fc-icon-atk ${atkClass} ${canStrike ? 'ready-to-strike' : ''}" 
               ${canStrike ? `onclick="declareStrikeFromDetail(${p.index}, '${zone}', ${slot})"` : ''} 
               title="${canStrike ? 'Click to Declare Strike!' : (hasPowerModBand ? 'Weapon Power Bonus' : (card.attackType || 'Melee') + ' Attack')}">
            <span class="${String(atkVal).length > 2 ? 'fc-long-val' : ''}">${atkVal}</span>
          </div>
        `;
    }

    let chargeBadgeHTML = "";
    if (card.chargeReq !== undefined && card.type !== "Hero") {
        const curCharge = card.charge || 0;
        const dispCharge = isInPlay ? curCharge : 1;
        const isMultiStrikeOverlay = Boolean(card.strikeType === "Multi" || (typeof checkKeyword === 'function' && checkKeyword(card, p, "multiStrike")));
        const overlayChargeIconClass = isMultiStrikeOverlay ? 'fc-icon-charge fc-icon-charge-multi' : 'fc-icon-charge';
        chargeBadgeHTML = `
          <div class="fc-live-stat fc-overlay-charge ${overlayChargeIconClass}" title="${isInPlay ? `Current Charge (${curCharge}⚡)` : '1 Charge per Strike'}">
            <span>${dispCharge}</span>
          </div>
        `;
    }

    const hp = card.currentHealth !== undefined ? card.currentHealth : (card.health !== undefined ? card.health : "");
    const power = (card.type === "Hero" || card.type === "Ally") ? getStat(card,'power',p) : "";

    const fcTypeClass = `fc-type-${String(card.type || 'card').toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
    return `
      <div class="fc-card-art-frame ${fcTypeClass}">
        <img src="${artUrl}" class="fc-card-full-img ${getCardImgFadeClass(artUrl)}" alt="${card.name}" decoding="async" fetchpriority="high" onload="markCardImgLoaded(this)" onerror="${(isInPlay && boardInfo) ? `handleBoardCardArtError('${safeName}', this)` : `handleCardArtError('${safeName}', this)`}">
        ${manaCost !== "" ? `<div class="fc-live-stat fc-overlay-mana ${costIconClass}" title="Mana / Cost"><span>${manaCost}</span></div>` : ''}
        ${topRightStatHTML}
        ${attackBadgeHTML}
        ${chargeBadgeHTML}
        ${hp !== "" ? `<div class="fc-live-stat fc-overlay-hp fc-icon-hp" title="Live Health"><span>${hp}</span></div>` : ''}
        ${power !== "" ? `<div class="fc-live-stat fc-overlay-pow fc-icon-pow" title="Live Power"><span>${power}</span></div>` : ''}
      </div>
    `;
}

function buildCardSidePanelHTML(card, p, zone, slot, isMyTurn, phase) {
  const isInPlay = (zone === 'hero' || zone === 'bz' || zone === 'ally' || zone === 'bench' || zone === 'skill' || zone === 'synergy' || zone === 'equip');
  const typeStr = [card.type, card.race, card.unitClass || card.class, card.subtype].filter(Boolean).join(' • ');

  // Charge Status Bar
  let chargeBarHTML = "";
  if (card.chargeReq !== undefined && zone !== 'hand' && card.type !== 'Hero') {
    const curCharge = card.charge || 0;
    const isFull = curCharge >= 1;
    chargeBarHTML = `
      <div class="fc-side-charge-badge" style="${isFull ? 'border-color:#10b981; color:#34d399; background:rgba(16,185,129,0.15);' : ''}">
        ⚡ Charge: <strong>${curCharge}</strong> ${isFull ? '✓ (Strike Ready)' : '(Needs 1⚡ to Strike)'}
      </div>
    `;
  }

  // Keywords Badges Header
  const cardKeywords = getKeywordsOnCard(card);
  let keywordsHeaderHTML = "";
  if (cardKeywords.length > 0) {
    keywordsHeaderHTML = `
      <div style="margin-bottom:10px; display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
        <span style="font-size:0.65rem; font-weight:800; color:#94a3b8; text-transform:uppercase; letter-spacing:0.5px;">Keywords:</span>
        ${cardKeywords.map(kw => {
          const def = findKeywordDef(kw);
          if (!def) return '';
          return `<span class="keyword-highlight keyword-pill" data-keyword="${escapeHtmlAttr(def.name)}" data-desc="${escapeHtmlAttr(def.shortDesc || def.fullText)}" data-icon="${escapeHtmlAttr(def.icon || '✨')}" tabindex="0">${def.icon || ''} ${def.name}</span>`;
        }).join('')}
      </div>
    `;
  }

  // Abilities List
  const layout = buildAbilityLayout(card);
  let abilitiesHTML = "";
  if (layout.length > 0) {
    abilitiesHTML = layout.map(item => {
      if (item.actIdx !== null) {
        // Activated Ability
        const ab = (card.mechanics && card.mechanics.activatedAbilities && card.mechanics.activatedAbilities[item.actIdx]) || {};
        const cost = ab.cost || {};
        const canAct = canActivateAbility(card, ab, p, zone, phase, false);

        const pills = [];
        if (cost.mana) pills.push(`<span class="fc-cost-pill pill-mana">💧 ${cost.mana}${cost.maxSpend ? `-${cost.maxSpend}` : ''} Mana</span>`);
        if (cost.gold) pills.push(`<span class="fc-cost-pill pill-gold">🟡 ${cost.gold} Gold</span>`);
        if (cost.exhaust) pills.push(`<span class="fc-cost-pill pill-exhaust">⚡ Exhaust Unit</span>`);
        if (cost.exhaustHero) pills.push(`<span class="fc-cost-pill pill-exhaust">⚡ Exhaust Hero</span>`);
        if (cost.oncePerTurn) pills.push(`<span class="fc-cost-pill pill-rule">⭐ 1 / Turn</span>`);
        if (cost.requiresStrikesUsed) pills.push(`<span class="fc-cost-pill pill-rule">⚔️ Strike ${cost.requiresStrikesUsed}+</span>`);
        if (cost.sacrificeStrike) pills.push(`<span class="fc-cost-pill pill-rule">⚔️ Sac. Strike</span>`);
        if (cost.sacrificeAlly) pills.push(`<span class="fc-cost-pill pill-exhaust">🔥 Sacrifice Ally</span>`);
        if (cost.discard) pills.push(`<span class="fc-cost-pill pill-discard">🃏 Discard ${cost.discard.count || 1} ${cost.discard.type || 'Card'}</span>`);
        if (cost.phase) pills.push(`<span class="fc-cost-pill pill-phase">⌛ ${cost.phase.toUpperCase()}</span>`);

        let reason = "";
        if (zone === 'hand') reason = "In hand (play card first)";
        else if (!isMyTurn) reason = "Opponent's Turn";
        else if (cost.phase && phase.toLowerCase() !== cost.phase.toLowerCase()) reason = `Available in ${cost.phase} phase only`;
        else if (cost.mana && (p.manaPool || 0) < cost.mana) reason = `Needs ${cost.mana} Mana (Have ${p.manaPool || 0})`;
        else if (cost.gold && (p.gold || 0) < cost.gold) reason = `Needs ${cost.gold} Gold (Have ${p.gold || 0})`;
        else if ((cost.exhaust || cost.exhaustHero) && card.type !== "Hero" && card.chargeReq !== undefined && (card.charge || 0) < 1) reason = `Needs 1 Charge (${card.charge || 0}⚡)`;
        else if (cost.exhaust && card.isExhausted) reason = "Already exhausted this turn";
        else if (cost.exhaustHero && p.hero && p.hero.isExhausted) reason = "Hero is exhausted";
        else if (cost.oncePerTurn && card.usedThisTurn) reason = "Already used this turn";
        else if (cost.maxUsesPerTurn && (card.usesThisTurn || 0) >= cost.maxUsesPerTurn) reason = `Max uses reached (${cost.maxUsesPerTurn}/turn)`;
        else if (cost.sacrificeStrike && (gameState.strikesUsed || 0) >= gameState.maxStrikes) reason = "No strikes left to sacrifice";
        else if (cost.requiresStrikesUsed && (gameState.strikesUsed || 0) < cost.requiresStrikesUsed) reason = `Requires striking ${cost.requiresStrikesUsed} times`;
        else if (cost.sacrificeAlly) reason = "No friendly ally to sacrifice";
        else if (cost.discard) reason = `Need ${cost.discard.count || 1} ${cost.discard.type || 'Card'} in hand`;
        else reason = "Cannot activate right now";

        return `
          <div class="fc-side-ability-card ${canAct ? 'is-active' : 'is-inactive'}">
            <div class="fc-side-ability-top">
              <span class="fc-ability-type-tag">⚡ ACTIVATED ABILITY</span>
              <div class="fc-pills-row">${pills.join('')}</div>
            </div>
            <div class="fc-side-ability-text">${formatAbilityReminderItalics(item.text)}</div>
            <div class="fc-side-ability-footer">
              ${canAct 
                ? `<button class="fc-side-activate-btn" onclick="activateSpecificAbility(${p.index}, '${zone}', ${slot}, ${item.actIdx})">⚡ ACTIVATE</button>` 
                : `<div class="fc-side-inactive-badge">🚫 ${reason}</div>`}
            </div>
          </div>
        `;
      } else {
        // Passive or Trait
        return `
          <div class="fc-side-ability-card is-passive">
            <div class="fc-side-ability-top">
              <span class="fc-ability-type-tag passive-tag">🛡️ PASSIVE / TRAIT</span>
            </div>
            <div class="fc-side-ability-text">${formatAbilityReminderItalics(item.text)}</div>
          </div>
        `;
      }
    }).join('');
  } else {
    abilitiesHTML = `<div class="fc-side-empty-abilities">No special abilities printed on this card.</div>`;
  }

  // Action Buttons
  let actionsHTML = "";
  if (isMyTurn) {
    if (zone === 'hand') {
      if (phase === "COMMAND") {
        actionsHTML += `<button class="btn btn-primary" style="width:100%; background:#0ea5e9; font-weight:bold; padding:10px; margin-top:4px;" onclick="playFromHandDetail(${slot})">▶ Play / Equip to Field</button>`;
      } else if (card.type === 'Flash') {
        actionsHTML += `<button class="btn btn-primary" style="width:100%; background:#8b5cf6; font-weight:bold; padding:10px; margin-top:4px;" onclick="playFlashFromHandDetail(${p.index}, ${slot})">⚡ Cast Flash Card</button>`;
      }
    } else if (zone !== 'hand') {
      if (phase === "COMMAND") {
        if (card.chargeReq !== undefined && (zone === 'bz' || zone === 'bench' || zone === 'skill' || zone === 'equip')) {
          actionsHTML += `
            <div class="btn-row" style="margin-top:6px; display:flex; gap:8px;">
              <button class="btn btn-secondary" style="flex:1;" onclick="modifyChargeFromDetail(${p.index}, '${zone}', ${slot}, 1)">+ Add Charge</button>
              <button class="btn btn-secondary" style="flex:1;" onclick="modifyChargeFromDetail(${p.index}, '${zone}', ${slot}, -1)">- Remove Charge</button>
            </div>
          `;
        }
        if (zone === 'bz') {
          actionsHTML += `<button class="btn btn-secondary" style="width:100%; margin-top:6px;" onclick="retreatFromDetail(${p.index}, ${slot})">↩ Retreat to Bench</button>`;
        }
        if (zone === 'bench') {
          actionsHTML += `<button class="btn btn-secondary" style="width:100%; margin-top:6px;" onclick="deployFromDetail(${p.index}, ${slot})">⚔️ Deploy to Battle Zone</button>`;
        }
      }
      // Combat strike declaration button
      if (phase === "COMBAT") {
        let isExhausted = (zone === 'skill' || zone === 'hero') ? p.hero.isExhausted : card.isExhausted;
        const canBenchStrike = (zone === 'bench' && checkKeyword(card, p, "canStrikeFromBench"));
        if ((zone === 'bz' || zone === 'skill' || canBenchStrike) && !isExhausted) {
          if ((card.charge || 0) >= 1 && gameState.strikesUsed < gameState.maxStrikes) {
            actionsHTML += `<button class="btn btn-primary" style="width:100%; background:linear-gradient(135deg, #f43f5e, #be123c); font-weight:bold; padding:10px; margin-top:6px;" onclick="declareStrikeFromDetail(${p.index}, '${zone}', ${slot})">⚔️ Declare Strike</button>`;
          }
        }
      }
      if (phase === "COMMAND" && isMyTurn && (zone === 'bz' || zone === 'bench')) {
        actionsHTML += `<button class="btn btn-secondary" style="width:100%; margin-top:6px; border-color:#38bdf8; color:#bae6fd; font-weight:bold; padding:9px;" onclick="promptMoveBoardAllyFromDetail(${p.index}, '${zone}', ${slot})">🔄 Move Slot</button>`;
      }
      if (zone === 'discard') {
        actionsHTML += `<button class="btn btn-primary" style="width:100%; margin-top:8px; background:linear-gradient(135deg, #0284c7, #0369a1);" onclick="closeCardDetail(); showDiscardInspect(${p.index});">↩ Return to Discard Pile</button>`;
      }
      actionsHTML += `<button class="btn btn-secondary" id="fc-side-close-btn" style="width:100%; margin-top:8px; border-color:#475569; color:#cbd5e1;" onclick="closeCardDetail()">✕ Close Preview & Return to Board</button>`;
    }
  }

  // Attached Equipment
  let equipHTML = "";
  if (card.equipment && card.equipment.length > 0 && zone !== 'hand') {
    equipHTML = `
      <div class="fc-side-section-title" style="margin-top:14px;">ATTACHED EQUIPMENT (${card.equipment.length})</div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${card.equipment.map((eq, eqIdx) => `
          <button class="btn btn-secondary" style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; font-size:0.78rem;" onclick="openEquipmentDetail(${p.index}, '${zone}', ${slot}, ${eqIdx})">
            <span>🛡️ ${eq.name}</span>
            <span style="color:var(--charge); font-weight:bold;">${eq.chargeReq !== undefined ? `${eq.charge || 0}/${eq.chargeReq}⚡` : ''}</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  return `
    <div class="fc-side-panel">
      <div class="fc-side-header">
        <div class="fc-side-card-name">${card.name}</div>
        <div class="fc-side-card-meta">${typeStr || 'Card'} • ${card.faction || 'Factionless'}</div>
        ${chargeBarHTML}
      </div>

      <div class="fc-side-section-title">ABILITIES & TRAITS</div>
      ${keywordsHeaderHTML}
      <div class="fc-side-abilities-list">
        ${abilitiesHTML}
      </div>

      ${actionsHTML ? `
        <div class="fc-side-section-title" style="margin-top:8px;">ACTIONS</div>
        <div class="fc-actions" style="margin-top:0; padding-top:0; border-top:none; margin-bottom:8px;">
          ${actionsHTML}
        </div>
      ` : ''}

      ${equipHTML}
    </div>
  `;
}
async function handleCardInteraction(pIdx, zone, slot) {
  const p = gameState.players[pIdx];
  let card = null;
  
  if (zone === 'hero') card = p.hero;
  else if (zone === 'bz') card = p.battleZone[slot];
  else if (zone === 'bench') card = p.bench[slot];
  else if (zone === 'skill') card = p.skills[slot];
  else if (zone === 'synergy') card = p.synergies[slot];
  else if (zone === 'equip') card = p.hero.equipment[slot];

  // 0. Handle Clash Flash / Ability Board Selection
  if (gameState.flashSelectionState) {
    const fs = gameState.flashSelectionState;
    if (pIdx !== fs.player.index) {
      showToast("Select one of your highlighted cards or Flash cards in hand!");
      return;
    }
    const matching = fs.acts.filter(a =>
      a.actionType === 'ability' &&
      (a.zone === zone || (zone === 'bz' && a.zone === 'allyEquip')) &&
      a.slot === slot
    );
    if (matching.length === 0) {
      showToast("That card has no available Ability right now.");
      return;
    }
    executeFlashSelectionChoice(matching);
    return;
  }

  // 1. Handle Live-Table Ability Targeting (Items, Spells, Passives)
  if (gameState.targetingState) {
    const reqType = gameState.targetingState.targetType;
    const isMine = pIdx === gameState.targetingState.player.index;
    const isAllyZone = (zone === "bz" || zone === "bench");

    if (!isMine && card && (checkKeyword(card, p, "protection") || checkKeyword(card, p, "protectionFromEnemyAbilities"))) {
      showToast(`${card.name || "Target"} has Protection from enemy abilities!`);
      return;
    }

    if (reqType === "targetEnemyAlly") {
      if (isMine || !isAllyZone || !card) {
        showToast("You must select an enemy Ally!");
        return;
      }
    } else if (reqType === "targetFriendlyAlly") {
      if (!isMine || !isAllyZone || !card) {
        showToast("You must select an Ally you control!");
        return;
      }
    } else if (reqType === "targetAlly") {
      // Literal wording: "target ally" = ANY ally on the board (friendly or enemy)
      if (!isAllyZone || !card) {
        showToast("You must select an Ally!");
        return;
      }
    } else if (reqType === "targetMeleeSkill") {
      if (zone !== "skill" || !card || card.attackType !== "Melee") {
        showToast("You must select a Melee Skill!");
        return;
      }
    } else if (reqType === "targetSkill") {
      if (zone !== "skill" || !card) {
        showToast("You must select a learned Skill!");
        return;
      }
    } else if (reqType === "targetAllyOrSkill") {
      if ((!isAllyZone && zone !== "skill") || !card) {
        showToast("You must select an Ally or a Skill!");
        return;
      }
    } else if (reqType === "targetCharacter") {
      if ((!isAllyZone && zone !== "hero") || !card) {
        showToast("You must select a character (Hero or Ally)!");
        return;
      }
    }

    const cb = gameState.targetingState.callback;
    cancelTargeting(false); // Clears the targeting banner
    if (cb) cb(p, zone, slot, card);
    return; // Stop here so the card detail modal doesn't open
  }

  // 2. Handle Combat Strike Targeting
  if (gameState.selectedAttacker) {
    const domPrx = (zone === 'bz' || zone === 'bench') ? getPlayerBoardZonePrefix(pIdx) : getPlayerDomPrefix(pIdx);
    const slotId = `${domPrx}-${zone === 'hero' ? 'hero-slot' : zone + '-' + slot}`;
    const el = document.getElementById(slotId);
    
    if (el && el.classList.contains('targetable')) {
        const aInfo = gameState.selectedAttacker;
        gameState.selectedAttacker = null;
        gameState.irithMandatoryStrike = false;
        document.querySelectorAll('.card-slot').forEach(s => s.classList.remove('targetable'));
        document.querySelectorAll('.card-mini').forEach(s => s.classList.remove('selected-attacker'));

        if (onlineSession.active && onlineSession.role !== 'HOST') {
          sendOnlineBroadcast({
            type: 'CLIENT_ACTION',
            playerIndex: onlineSession.myPlayerIndex,
            action: 'declareAttack',
            aInfo: aInfo,
            targetPlayerIndex: pIdx,
            tType: zone,
            tSlot: slot
          });
          return;
        }

        if (onlineSession.active && onlineSession.role === 'HOST' && !p.isAI) {
          openClashAttackerWaiting(aInfo, p, zone, slot, card);
          sendOnlineBroadcast({
            type: 'UI_PROMPT_DEFENDER',
            aInfo: aInfo,
            targetPlayerIndex: pIdx,
            tType: zone,
            tSlot: slot
          });
          return;
        }

        // Valid enemy clicked! Launch the Clash Arena.
        promptDefenderDeclarationAsync(aInfo, p, zone, slot, card);
        return; 
    } else {
        if (gameState.irithMandatoryStrike) {
          showToast("Irith Goldenthorn must strike after! Please select a valid enemy target.", true);
          highlightCombatTargets();
          return;
        }
        // If you click a non-target or your own card, cancel the attack declaration
        gameState.selectedAttacker = null;
        document.querySelectorAll('.card-slot').forEach(s => s.classList.remove('targetable'));
        document.querySelectorAll('.card-mini').forEach(s => s.classList.remove('selected-attacker'));
        showToast("Attack cancelled.");
        // We let the code fall through here so it naturally opens the card you clicked
    }
  }

  // 3. Standard interaction: On mobile, tap expands card & reveals icons (hold opens full preview)
  if (window._suppressNextBoardClick && Date.now() < window._suppressNextBoardClick) {
    return;
  }
  if (card) {
    const isMobileBoard = window.matchMedia && (window.matchMedia('(max-height: 560px)').matches || window.matchMedia('(max-width: 950px)').matches);
    if (isMobileBoard) {
      const bzPrx = getPlayerBoardZonePrefix(pIdx);
      const domPrx = getPlayerDomPrefix(pIdx);
      let slotId = null;
      if (zone === 'hero') slotId = `${domPrx}-hero-slot`;
      else if (zone === 'bz') slotId = `${bzPrx}-bz-${slot}`;
      else if (zone === 'bench') slotId = `${bzPrx}-bench-${slot}`;
      else if (zone === 'skill') slotId = `${domPrx}-skill-${slot}`;
      else if (zone === 'synergy') slotId = `${domPrx}-synergy-${slot}`;
      const slotEl = slotId ? document.getElementById(slotId) : null;
      if (slotEl) {
        const wasExpanded = slotEl.classList.contains('mobile-card-expanded');
        document.querySelectorAll('.card-slot.mobile-card-expanded').forEach(el => el.classList.remove('mobile-card-expanded'));
        if (!wasExpanded) {
          slotEl.classList.add('mobile-card-expanded');
        }
        return;
      }
    }
    openCardDetail(pIdx, zone, slot);
  }
}
let currentEquipContext = null;

function openEquipmentDetail(pIdx, ownerZone, ownerSlot, equipIdx = 0, event = null) {
  if (event) event.stopPropagation();
  hideArenaPreview();
  if (typeof AudioManager !== 'undefined' && AudioManager.playCardDetail) {
    AudioManager.playCardDetail();
  }
  const p = gameState.players[pIdx];
  let owner = (ownerZone === 'hero') ? p.hero : (ownerZone === 'bz' ? p.battleZone[ownerSlot] : p.bench[ownerSlot]);
  if (!owner || !owner.equipment || owner.equipment.length === 0) return;

  const equipList = owner.equipment;
  const currentIdx = Math.max(0, Math.min(equipIdx, equipList.length - 1));
  const card = equipList[currentIdx];
  if (!card) return;

  currentEquipContext = { pIdx, ownerZone, ownerSlot, equipIdx: currentIdx };

  const myIdx = getLocalPlayerIndex();
  const isMyTurn = onlineSession.active
    ? (isPlayerActiveTurn(myIdx) && isSameTeam(myIdx, pIdx))
    : (isPlayerActiveTurn(pIdx) && !p.isAI);
  const phase = PHASES[gameState.currentPhaseIndex];

  let navHeaderHTML = "";
  if (equipList.length > 1) {
    const prevIdx = (currentIdx - 1 + equipList.length) % equipList.length;
    const nextIdx = (currentIdx + 1) % equipList.length;

    navHeaderHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; background:rgba(0,0,0,0.5); padding:6px 10px; border-radius:8px; border:1px solid #334155;">
        <button class="btn btn-secondary" style="padding:4px 10px; font-size:0.75rem;" onclick="openEquipmentDetail(${pIdx}, '${ownerZone}', ${ownerSlot}, ${prevIdx})">◀ Prev</button>
        <span style="font-size:0.8rem; font-weight:bold; color:var(--gold);">Gear ${currentIdx + 1} of ${equipList.length}</span>
        <button class="btn btn-secondary" style="padding:4px 10px; font-size:0.75rem;" onclick="openEquipmentDetail(${pIdx}, '${ownerZone}', ${ownerSlot}, ${nextIdx})">Next ▶</button>
      </div>
      <div style="display:flex; gap:4px; margin-bottom:10px; overflow-x:auto; padding-bottom:2px;">
        ${equipList.map((eq, i) => `
          <button class="btn btn-secondary ${i === currentIdx ? 'active' : ''}" style="padding:3px 8px; font-size:0.7rem; flex:1; white-space:nowrap; ${i === currentIdx ? 'border-color:var(--gold); color:var(--gold);' : ''}" onclick="openEquipmentDetail(${pIdx}, '${ownerZone}', ${ownerSlot},${i})">
            ${eq.name}
          </button>
        `).join('')}
      </div>
    `;
  }

  const backBtnHTML = `
    <button class="btn btn-secondary" style="width:100%; margin-top:10px; font-size:0.8rem; padding:8px;" onclick="openCardDetail(${pIdx}, '${ownerZone}', ${ownerSlot})">
      ↩ Back to ${owner.name}
    </button>
  `;

  const modal = document.getElementById('card-detail-modal');
  modal.onclick = (e) => { if (e.target === modal) closeCardDetail(); };
  modal.innerHTML = `
    <div class="fc-modal-layout" onclick="event.stopPropagation()">
      <div class="fc-card-col">
        <div class="fc-container">
          <div class="fc-close" onclick="closeCardDetail()">✕</div>
          ${navHeaderHTML}
          ${generateFullCardView(card, p, 'equip', currentIdx, isMyTurn, phase, true)}
          ${backBtnHTML}
        </div>
      </div>
      ${buildCardSidePanelHTML(card, p, 'equip', currentIdx, isMyTurn, phase)}
    </div>
  `;
  modal.style.display = 'flex';
  if (typeof onTutorialAction === 'function') onTutorialAction('CARD_DETAIL_OPENED', { pIdx, zone: 'equip', slot: currentIdx, card });
}

function openCardDetail(pIdx, zone, slot, event = null) {
  if (event) event.stopPropagation();
  hideArenaPreview();
  if (zone === 'equip') {
    openEquipmentDetail(pIdx, 'hero', 0, slot, event);
    return;
  }
  if (typeof AudioManager !== 'undefined' && AudioManager.playCardDetail) {
    AudioManager.playCardDetail();
  }
  currentEquipContext = null;

  const p = gameState.players[pIdx];
  let card = null;
  if (zone === 'hand') card = p.hand[slot]; else if (zone === 'hero') card = p.hero;
  else if (zone === 'bz') card = p.battleZone[slot]; else if (zone === 'bench') card = p.bench[slot];
  else if (zone === 'skill') card = p.skills[slot]; else if (zone === 'synergy') card = p.synergies[slot];
  else if (zone === 'discard') card = p.discard[slot];
  if (!card) return;

  const myIdx = getLocalPlayerIndex();
  const canCrossChargeOrAct = (zone === 'bz' || zone === 'bench' || zone === 'skill') && isTeamsMode() && isSameTeam(myIdx, pIdx);
  const isMyTurn = onlineSession.active 
    ? (isPlayerActiveTurn(myIdx) && (pIdx === myIdx || canCrossChargeOrAct)) 
    : (isPlayerActiveTurn(pIdx) && !p.isAI);
  const phase = PHASES[gameState.currentPhaseIndex];

  const modal = document.getElementById('card-detail-modal');
  modal.onclick = (e) => { if (e.target === modal) closeCardDetail(); };
  modal.innerHTML = `
    <div class="fc-modal-layout" onclick="event.stopPropagation()">
      <div class="fc-card-col">
        <div class="fc-container">
          <div class="fc-close" onclick="closeCardDetail()">✕</div>
          ${generateFullCardView(card, p, zone, slot, isMyTurn, phase, true)}
        </div>
      </div>
      ${buildCardSidePanelHTML(card, p, zone, slot, isMyTurn, phase)}
    </div>
  `;
  modal.style.display = 'flex';
  if (typeof onTutorialAction === 'function') onTutorialAction('CARD_DETAIL_OPENED', { pIdx, zone, slot, card });
}

function closeCardDetail() { 
  document.getElementById('card-detail-modal').style.display = 'none'; 
  currentEquipContext = null;
  if (typeof onTutorialAction === 'function') onTutorialAction('CARD_DETAIL_CLOSED');
  if (typeof updateTutorialUI === 'function') setTimeout(updateTutorialUI, 40);
}
function playFromHandDetail(slot) { closeCardDetail(); toggleMobileHandDrawer(false); playCardFromHand(slot); }
window.slotArrangeState = window.slotArrangeState || { open: false, pIdx: 0, selected: null };
let activeArrangePointerDrag = null;

function cleanupArrangePointerDrag() {
  if (!activeArrangePointerDrag) return;
  if (activeArrangePointerDrag.ghost && activeArrangePointerDrag.ghost.parentNode) {
    activeArrangePointerDrag.ghost.parentNode.removeChild(activeArrangePointerDrag.ghost);
  }
  if (activeArrangePointerDrag.sourceEl) {
    activeArrangePointerDrag.sourceEl.classList.remove('slot-is-dragging');
  }
  if (activeArrangePointerDrag.hoveredEl) {
    activeArrangePointerDrag.hoveredEl.classList.remove('slot-drag-hover');
  }
  if (activeArrangePointerDrag.onMove) document.removeEventListener('pointermove', activeArrangePointerDrag.onMove);
  if (activeArrangePointerDrag.onUp) document.removeEventListener('pointerup', activeArrangePointerDrag.onUp);
  if (activeArrangePointerDrag.onCancel) document.removeEventListener('pointercancel', activeArrangePointerDrag.onCancel);
  activeArrangePointerDrag = null;
}

function closeSlotArrangeModal() {
  cleanupArrangePointerDrag();
  window.slotArrangeState.open = false;
  window.slotArrangeState.selected = null;
  const modal = document.getElementById('slot-arrange-modal');
  if (modal) {
    modal.style.display = 'none';
    modal.innerHTML = '';
  }
}

async function executeArrangeMove(fromZone, fromSlot, toZone, toSlot) {
  const actingIdx = window.slotArrangeState.pIdx;
  window.slotArrangeState.selected = null;
  if (onlineSession.active && onlineSession.role !== 'HOST') {
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      playerIndex: actingIdx,
      action: 'swapSlots',
      fromZone,
      fromSlot,
      toZone,
      toSlot
    });
    renderSlotArrangeModal();
    return;
  }
  await swapPlayerSlots(actingIdx, fromZone, fromSlot, toZone, toSlot);
  if (window.slotArrangeState.open) {
    renderSlotArrangeModal();
  }
}

function handleArrangeSlotTap(zone, slot, hasUnit) {
  const sel = window.slotArrangeState.selected;
  if (!sel) {
    if (!hasUnit) return;
    window.slotArrangeState.selected = { zone, slot };
    renderSlotArrangeModal();
    return;
  }
  if (sel.zone === zone && sel.slot === slot) {
    window.slotArrangeState.selected = null;
    renderSlotArrangeModal();
    return;
  }
  executeArrangeMove(sel.zone, sel.slot, zone, slot);
}

function onArrangeSlotPointerDown(e, zone, slot, hasUnit) {
  if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
  cleanupArrangePointerDrag();

  const sourceEl = e.currentTarget;
  const startX = e.clientX;
  const startY = e.clientY;
  const state = {
    startX,
    startY,
    zone,
    slot,
    hasUnit,
    dragging: false,
    sourceEl,
    ghost: null,
    hoveredEl: null,
    onMove: null,
    onUp: null,
    onCancel: null
  };

  state.onMove = (moveEvt) => {
    if (!state.hasUnit) return;
    const dist = Math.hypot(moveEvt.clientX - state.startX, moveEvt.clientY - state.startY);
    if (!state.dragging && dist > 10) {
      state.dragging = true;
      sourceEl.classList.add('slot-is-dragging');
      const rect = sourceEl.getBoundingClientRect();
      const cardEl = sourceEl.querySelector('.card-mini');
      if (cardEl) {
        const ghost = document.createElement('div');
        ghost.className = 'arrange-drag-ghost';
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.appendChild(cardEl.cloneNode(true));
        document.body.appendChild(ghost);
        state.ghost = ghost;
      }
    }
    if (state.dragging) {
      if (moveEvt.cancelable) moveEvt.preventDefault();
      if (state.ghost) {
        state.ghost.style.left = `${moveEvt.clientX}px`;
        state.ghost.style.top = `${moveEvt.clientY}px`;
      }
      const hits = document.elementsFromPoint(moveEvt.clientX, moveEvt.clientY);
      const targetSlotEl = hits.find(el => el.classList && el.classList.contains('arrange-slot')) || null;
      if (state.hoveredEl && state.hoveredEl !== targetSlotEl) {
        state.hoveredEl.classList.remove('slot-drag-hover');
      }
      if (targetSlotEl && targetSlotEl !== sourceEl) {
        targetSlotEl.classList.add('slot-drag-hover');
        state.hoveredEl = targetSlotEl;
      } else {
        state.hoveredEl = null;
      }
    }
  };

  state.onUp = (upEvt) => {
    const wasDragging = state.dragging;
    let dropZone = null;
    let dropSlot = null;
    if (wasDragging) {
      const hits = document.elementsFromPoint(upEvt.clientX, upEvt.clientY);
      const targetSlotEl = hits.find(el => el.classList && el.classList.contains('arrange-slot'));
      if (targetSlotEl && targetSlotEl !== sourceEl) {
        dropZone = targetSlotEl.getAttribute('data-zone');
        dropSlot = parseInt(targetSlotEl.getAttribute('data-slot'), 10);
      }
    }
    cleanupArrangePointerDrag();
    if (wasDragging) {
      if (dropZone && !Number.isNaN(dropSlot) && (dropZone !== state.zone || dropSlot !== state.slot)) {
        executeArrangeMove(state.zone, state.slot, dropZone, dropSlot);
      }
    } else {
      handleArrangeSlotTap(state.zone, state.slot, state.hasUnit);
    }
  };

  state.onCancel = () => {
    cleanupArrangePointerDrag();
  };

  activeArrangePointerDrag = state;
  document.addEventListener('pointermove', state.onMove, { passive: false });
  document.addEventListener('pointerup', state.onUp, { passive: true });
  document.addEventListener('pointercancel', state.onCancel, { passive: true });
}

function renderSlotArrangeModal() {
  const modal = document.getElementById('slot-arrange-modal');
  if (!modal || !window.slotArrangeState.open) return;
  const actingIdx = window.slotArrangeState.pIdx;
  const p = gameState.players[actingIdx];
  if (!p || PHASES[gameState.currentPhaseIndex] !== "COMMAND") {
    closeSlotArrangeModal();
    return;
  }

  const sel = window.slotArrangeState.selected;
  const selUnit = sel ? ((sel.zone === 'bz' ? p.battleZone[sel.slot] : p.bench[sel.slot]) || null) : null;
  if (sel && !selUnit) {
    window.slotArrangeState.selected = null;
  }

  const bzLabels = ['VANGUARD', 'FLANK', 'REAR'];
  const buildSlotHTML = (zone, slotIdx, tagLabel) => {
    const arr = (zone === 'bz') ? p.battleZone : p.bench;
    const unit = arr[slotIdx];
    const isSelected = Boolean(window.slotArrangeState.selected && window.slotArrangeState.selected.zone === zone && window.slotArrangeState.selected.slot === slotIdx);
    const unitHTML = unit
      ? createCardHTML(unit, actingIdx, zone, slotIdx)
      : `<span class="arrange-empty-label">${tagLabel}</span>`;
    return `
      <div class="arrange-slot ${unit ? 'has-unit' : ''} ${isSelected ? 'arrange-selected' : ''}"
           data-zone="${zone}"
           data-slot="${slotIdx}"
           onpointerdown="onArrangeSlotPointerDown(event, '${zone}', ${slotIdx}, ${unit ? 'true' : 'false'})">
        ${unitHTML}
        <span class="arrange-slot-tag">${tagLabel}</span>
      </div>
    `;
  };

  const hintText = selUnit
    ? `Selected: <strong>${selUnit.name}</strong> — tap any slot to move/swap, or drag any card.`
    : `Drag &amp; drop any unit between slots, or tap a unit then tap a destination.`;

  modal.innerHTML = `
    <div class="slot-arrange-panel" onclick="event.stopPropagation()">
      <div class="slot-arrange-header">
        <div class="slot-arrange-title-wrap">
          <div class="slot-arrange-title">⚔️ Arrange Formation (6 Slots)</div>
          <div class="slot-arrange-hint">${hintText}</div>
        </div>
        <button type="button" class="slot-arrange-done-btn" onclick="closeSlotArrangeModal()">✓ Done</button>
      </div>
      <div class="slot-arrange-rows">
        <div class="slot-arrange-row-block">
          <div class="slot-arrange-row-label">⚔️ Battle Zone</div>
          <div class="slot-arrange-row">
            ${[0, 1, 2].map(i => buildSlotHTML('bz', i, bzLabels[i])).join('')}
          </div>
        </div>
        <div class="slot-arrange-row-block">
          <div class="slot-arrange-row-label">🪑 Bench</div>
          <div class="slot-arrange-row">
            ${[0, 1, 2].map(i => buildSlotHTML('bench', i, `BENCH ${i + 1}`)).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
  modal.style.display = 'flex';
}

function openSlotArrangeModal(pIdx, preselectZone = null, preselectSlot = null) {
  const actingIdx = (onlineSession.active || isTeamsMode()) ? getLocalPlayerIndex() : pIdx;
  window.slotArrangeState = {
    open: true,
    pIdx: actingIdx,
    selected: (preselectZone !== null && preselectSlot !== null) ? { zone: preselectZone, slot: preselectSlot } : null
  };
  renderSlotArrangeModal();
}

function promptMoveBoardAllyFromDetail(pIdx, fromZone, fromSlot) {
  closeCardDetail();
  openSlotArrangeModal(pIdx, fromZone, fromSlot);
}
function playFlashFromHandDetail(pIdx, slot) { closeCardDetail(); toggleMobileHandDrawer(false); playFlashCard(gameState.players[pIdx], slot); }
function modifyChargeFromDetail(pIdx, zone, slot, delta) { 
  const myIdx = getLocalPlayerIndex();
  const spender = gameState.players[myIdx];
  if (zone === 'equip' && currentEquipContext) {
    const p = gameState.players[pIdx];
    if (PHASES[gameState.currentPhaseIndex] === "COMMAND" && spender && !spender.isAI && isPlayerActiveTurn(myIdx) && isSameTeam(myIdx, pIdx)) {
      if (onlineSession.active && onlineSession.role !== 'HOST') {
        sendOnlineBroadcast({
          type: 'CLIENT_ACTION',
          playerIndex: myIdx,
          action: 'modifyEquipCharge',
          targetOwnerIndex: currentEquipContext.pIdx,
          ownerZone: currentEquipContext.ownerZone,
          ownerSlot: currentEquipContext.ownerSlot,
          equipIdx: currentEquipContext.equipIdx,
          delta: delta
        });
        return;
      }
      let owner = (currentEquipContext.ownerZone === 'hero') ? p.hero : (currentEquipContext.ownerZone === 'bz' ? p.battleZone[currentEquipContext.ownerSlot] : p.bench[currentEquipContext.ownerSlot]);
      let eqCard = owner?.equipment?.[currentEquipContext.equipIdx];
      if (eqCard) {
        if (typeof tutorialState !== 'undefined' && tutorialState && tutorialState.active) {
          if (delta < 0) {
            showToast("Cannot remove charge during tutorial!");
            return;
          }
          const steps = typeof getActiveTutorialSteps === 'function' ? getActiveTutorialSteps() : [];
          const currentStep = steps[tutorialState.stepIndex];
          if (currentStep && currentStep.id === 'id_turn4_add_sword_charge' && (eqCard.charge || 0) >= 1) {
            showToast("👉 Sharpened Broadsword already received +1 Charge!");
            return;
          }
        }
        if (delta > 0 && spender.manaPool >= 1) {
          spender.manaPool -= 1;
          eqCard.charge = (eqCard.charge || 0) + 1;
          eqCard.chargeAddedThisTurn = (eqCard.chargeAddedThisTurn || 0) + 1;
        } else if (delta < 0 && (eqCard.chargeAddedThisTurn || 0) > 0) {
          spender.manaPool += 1;
          eqCard.charge -= 1;
          eqCard.chargeAddedThisTurn -= 1;
        } else {
          return;
        }
        renderAll();
        openEquipmentDetail(currentEquipContext.pIdx, currentEquipContext.ownerZone, currentEquipContext.ownerSlot, currentEquipContext.equipIdx);
        if (onlineSession.active) {
          broadcastOnlineState();
        }
        if (typeof onTutorialAction === 'function') onTutorialAction('CHARGE_MODIFIED', { pIdx, zone: 'equip', slot: currentEquipContext.equipIdx, delta });
        return;
      }
    }
  }
  modifyCharge(pIdx, zone, slot, delta, myIdx); 
  openCardDetail(pIdx, zone, slot); 
  if (typeof onTutorialAction === 'function') onTutorialAction('CHARGE_MODIFIED', { pIdx, zone, slot, delta });
}
function retreatFromDetail(pIdx, slot) { closeCardDetail(); retreatToBench(pIdx, slot); }
function deployFromDetail(pIdx, slot) { closeCardDetail(); deployFromBench(pIdx, slot); }
function declareStrikeFromDetail(pIdx, zone, slot) { 
  closeCardDetail(); 
  if (typeof onTutorialAction === 'function') onTutorialAction('STRIKE_DECLARED_FROM_DETAIL', { pIdx, zone, slot });
  selectCombatAttacker(pIdx, zone === 'bz' ? 'ally' : (zone === 'bench' ? 'bench_ally' : 'skill'), slot); 
}
function quickDeclareBoardStrike(pIdx, zone, slot) {
  if (typeof hideArenaPreview === 'function') hideArenaPreview();
  if (typeof onTutorialAction === 'function') onTutorialAction('STRIKE_DECLARED_FROM_DETAIL', { pIdx, zone, slot });
  selectCombatAttacker(pIdx, zone === 'bz' ? 'ally' : (zone === 'bench' ? 'bench_ally' : 'skill'), slot);
}

window.activateSpecificAbility = async function(pIdx, zone, slot, abilityIndex, eqIdx = null) {
  closeCardDetail();
  const p = gameState.players[pIdx];
  let card = null;
  if (zone === 'bz') card = p.battleZone[slot]; 
  else if (zone === 'bench') card = p.bench[slot]; 
  else if (zone === 'synergy') card = p.synergies[slot]; 
  else if (zone === 'hero') card = p.hero; 
  else if (zone === 'equip') card = p.hero.equipment[slot]; 
  else if (zone === 'skill') card = p.skills[slot];
  else if (zone === 'allyEquip') card = p.battleZone[slot]?.equipment?.[eqIdx];
  if (!card || !card.mechanics || !card.mechanics.activatedAbilities) return;

  const ability = card.mechanics.activatedAbilities[abilityIndex]; if (!ability) return;

  let costMana = ability.cost.mana || 0;
  let costGold = ability.cost.gold || 0;
  let reqExhaust = ability.cost.exhaust || false;
  let reqExhaustHero = ability.cost.exhaustHero || false;
  let discardReq = ability.cost.discard || null;
          
  if ((reqExhaust || reqExhaustHero) && card.type !== "Hero" && card.chargeReq !== undefined && (card.charge || 0) < card.chargeReq) {
      showToast(`${card.name} must be fully charged (${card.chargeReq}) to use this ability!`);
      return;
  }

  if (reqExhaustHero && p.hero.isExhausted) {
      showToast(`${p.hero.name} is already exhausted!`);
      return;
  }

  if (ability.cost.sacrificeAlly) {
      const hasFriendlyAlly = [...(p.battleZone || []), ...(p.bench || [])].some(Boolean);
      if (!hasFriendlyAlly) {
          showToast("You must control an Ally to sacrifice!");
          return;
      }
  }
  if (discardReq) {
      const reqType = discardReq.type;
      const reqCount = discardReq.count || 1;
      const matchingCards = p.hand.filter(c => !reqType || reqType === 'Card' || c.type === reqType);
      let hasEnough = matchingCards.length >= reqCount;
      if (hasEnough && discardReq.matchingAttribute === 'skillLevel' && reqCount > 1) {
          const byLevel = {};
          matchingCards.forEach(c => {
              const lvl = c.skillLevel || 1;
              byLevel[lvl] = (byLevel[lvl] || 0) + 1;
          });
          hasEnough = Object.values(byLevel).some(cnt => cnt >= reqCount);
      }
      if (!hasEnough) {
          const label = (reqType && reqType !== 'Card') ? reqType : 'card';
          showToast(discardReq.matchingAttribute === 'skillLevel'
              ? `You need ${reqCount} ${label}s of the same level to discard!`
              : `You need ${reqCount} ${label}(s) to discard!`);
          return;
      }
  }

  if (ability.cost.oncePerTurn && card.usedThisTurn) {
      showToast(`${card.name} has already been used this turn!`);
      return;
  }
  if (ability.cost.maxUsesPerTurn && (card.usesThisTurn || 0) >= ability.cost.maxUsesPerTurn) {
      showToast(`${card.name} can only be used up to ${ability.cost.maxUsesPerTurn} times per turn!`);
      return;
  }
  if (ability.cost.requiresStrikesUsed) {
      if (gameState.strikesUsed < ability.cost.requiresStrikesUsed) {
          showToast(`You must have struck at least ${ability.cost.requiresStrikesUsed} times this turn!`);
          return;
      }
      if (ability.cost.sacrificeStrike && gameState.strikesUsed >= gameState.maxStrikes) {
          showToast(`No remaining strike available to sacrifice!`);
          return;
      }
  }

  if (ability.cost.maxSpend) {
      const currentPhase = PHASES[gameState.currentPhaseIndex];
      if (ability.cost.phase && currentPhase.toLowerCase() !== ability.cost.phase.toLowerCase()) {
          showToast(`Can only be used during ${ability.cost.phase.toUpperCase()} phase!`);
          return;
      }

      const costMana = ability.cost.mana || 1;
      let maxCanAfford = Math.floor(p.manaPool / costMana);
      let maxAllowed = Math.min(ability.cost.maxSpend, maxCanAfford);
      if (maxAllowed < 1) { 
          showToast("Not enough Mana!"); 
          return; 
      }
      
      const perUnitLabel = ability.effect.action === "heal" ? "Health" : (ability.effect.action === "addCharge" ? "Charge" : "x Effect");
      let options = [];
      for (let i = 1; i <= maxAllowed; i++) {
          options.push({ text: `Spend ${i * costMana} Mana (Gain ${i * (ability.effect.amount || 1)} ${perUnitLabel})`, value: i });
      }
      options.push({ text: "Cancel", value: 0 });
      
      let spent = await showModalAsync(card.name, `How much Mana do you want to spend? (Max ${ability.cost.maxSpend})`, options);
      if (!spent) return;
      
      const prevUsed = card.usedThisTurn;
      p.manaPool -= (costMana * spent);
      card.usedThisTurn = true;
      
      let clonedEffect = JSON.parse(JSON.stringify(ability.effect));
      if (typeof clonedEffect.amount === "number") clonedEffect.amount *= spent;
      
      const maxSpendCtx = {
        triggerPlayer: p,
        isActivatedAbility: true,
        abilityText: `Spent ${costMana * spent} Mana: ${getActivatedAbilityText(card, ability, abilityIndex)}`
      };
      await executeEffect(clonedEffect, card, maxSpendCtx);
      if (maxSpendCtx.cancelled) {
        p.manaPool += (costMana * spent);
        card.usedThisTurn = prevUsed;
        renderAll();
        showToast("Ability cancelled.");
        return;
      }
      addLogEntry(`<strong>${p.name}</strong> spent ${costMana * spent} Mana on <strong>${card.name}</strong>!`);
      renderAll();
      if (onlineSession.active) broadcastOnlineState();
      return;
  }

  let proceed = await showModalAsync("Activate Ability", `<strong>${card.name}</strong><br><br><i>Execute this ability?</i>`, [
      { text: "Activate (Pay Costs)", value: true }, { text: "Cancel", value: false }
  ]);
  
  if (proceed) {
      if (costMana > 0 && p.manaPool < costMana) { showToast("Not enough Mana!"); return; }
      if (costGold > 0 && p.gold < costGold) { showToast("Not enough Gold!"); return; }
      if (reqExhaust && card.isExhausted) { showToast("Card is already exhausted!"); return; }
      if (reqExhaustHero && p.hero.isExhausted) { showToast("Hero is already exhausted!"); return; }

      const prevCardExhausted = card.isExhausted;
      const prevHeroExhausted = p.hero.isExhausted;
      const prevUsedThisTurn = card.usedThisTurn;
      const prevUsesThisTurn = card.usesThisTurn;

      if (costMana > 0) p.manaPool -= costMana;
      if (costGold > 0) p.gold -= costGold;
      if (reqExhaust) card.isExhausted = true;
      if (reqExhaustHero) p.hero.isExhausted = true;
      if (ability.cost.oncePerTurn) card.usedThisTurn = true;
      if (ability.cost.maxUsesPerTurn) card.usesThisTurn = (card.usesThisTurn || 0) + 1;
      if (ability.cost.sacrificeStrike) {
          gameState.strikesUsed += 1;
          updateStrikePips();
      }
      
      let contextData = {
        triggerPlayer: p,
        isActivatedAbility: true,
        abilityText: getActivatedAbilityText(card, ability, abilityIndex)
      };
      const discardedCards = [];
      if (discardReq) {
          const chosenIndices = await promptHandDiscardSelection(p, discardReq, card);
          if (!chosenIndices) {
              if (costMana > 0) p.manaPool += costMana;
              if (costGold > 0) p.gold += costGold;
              card.isExhausted = prevCardExhausted;
              p.hero.isExhausted = prevHeroExhausted;
              card.usedThisTurn = prevUsedThisTurn;
              card.usesThisTurn = prevUsesThisTurn;
              if (ability.cost.sacrificeStrike) {
                  gameState.strikesUsed = Math.max(0, gameState.strikesUsed - 1);
                  updateStrikePips();
              }
              renderAll();
              showToast("Ability cancelled.");
              return;
          }
          let discardedLevel = 0;
          // Remove from highest hand index to lowest so splicing doesn't shift earlier indices
          const sortedDesc = [...chosenIndices].sort((a, b) => b - a);
          sortedDesc.forEach(idx => {
              const dc = p.hand[idx];
              if (dc) {
                  if (dc.skillLevel) discardedLevel = dc.skillLevel;
                  discardedCards.push(dc);
                  p.discard.push(dc);
                  p.hand.splice(idx, 1);
              }
          });
          contextData.discardedLevel = discardedLevel;
          renderHand();
      }
      if (ability.cost.sacrificeAlly) {
          const sacTarget = await new Promise(res => {
              promptForBoardTarget(p, "Select an Ally you control to sacrifice.", (tP, tType, tSlot, tUnit) => res(tUnit), card, "targetFriendlyAlly", contextData.abilityText);
          });
          if (!sacTarget) {
              if (costMana > 0) p.manaPool += costMana;
              if (costGold > 0) p.gold += costGold;
              card.isExhausted = prevCardExhausted;
              p.hero.isExhausted = prevHeroExhausted;
              card.usedThisTurn = prevUsedThisTurn;
              card.usesThisTurn = prevUsesThisTurn;
              if (ability.cost.sacrificeStrike) {
                  gameState.strikesUsed = Math.max(0, gameState.strikesUsed - 1);
                  updateStrikePips();
              }
              renderAll();
              showToast("Ability cancelled.");
              return;
          }
          addLogEntry(`🔥 <strong>${p.name}</strong> sacrificed <strong>${sacTarget.name}</strong>!`);
          sacTarget.currentHealth = 0;
          await checkDefeated(p, sacTarget);
          renderAll();
      }

      await executeEffect(ability.effect, card, contextData);
      if (contextData.cancelled) {
          if (costMana > 0) p.manaPool += costMana;
          if (costGold > 0) p.gold += costGold;
          card.isExhausted = prevCardExhausted;
          p.hero.isExhausted = prevHeroExhausted;
          card.usedThisTurn = prevUsedThisTurn;
          card.usesThisTurn = prevUsesThisTurn;
          if (ability.cost.sacrificeStrike) {
              gameState.strikesUsed = Math.max(0, gameState.strikesUsed - 1);
              updateStrikePips();
          }
          discardedCards.forEach(dc => {
              const dIdx = p.discard.lastIndexOf(dc);
              if (dIdx !== -1) p.discard.splice(dIdx, 1);
              p.hand.push(dc);
          });
          renderAll();
          showToast("Ability cancelled.");
          return;
      }

      addLogEntry(`<strong>${p.name}</strong> activated <strong>${card.name}'s</strong> ability!`);
      renderAll();
      if (onlineSession.active) broadcastOnlineState();
  }
};

function promptForBoardTarget(player, titleMsg, onSelectCallback, sourceCard, targetType = "targetCharacter", abilityTextOverride = null) {
    document.getElementById('targeting-text').innerHTML = `<strong>Targeting:</strong> ${titleMsg}`;
    const rawAbilityText = abilityTextOverride || (sourceCard && sourceCard.abilities) || "";
    document.getElementById('targeting-ability').innerHTML = rawAbilityText ? formatAbilityReminderItalics(rawAbilityText) : "";
    
    const wasJustDeployed = Boolean(sourceCard && sourceCard._justDeployed);
    if (sourceCard) sourceCard._justDeployed = false;
    const previewHTML = sourceCard ? createCardHTML(sourceCard, player.index, 'hand', 0) : "";
    if (sourceCard && wasJustDeployed) sourceCard._justDeployed = true;
    document.getElementById('targeting-card-preview').innerHTML = `<div class="card-slot" style="border:none; background:none; width:100%; height:100%; transform:none; pointer-events:none;">${previewHTML}</div>`;
    
    document.getElementById('targeting-banner').style.display = 'flex';
    gameState.targetingState = { player, callback: onSelectCallback, targetType };

    // Clear previous valid targets
    document.querySelectorAll('.card-slot').forEach(s => s.classList.remove('valid-target'));

    const opp = getPrimaryOpponentForPlayer(player.index);

    // Highlight only legal targets according to targetType (literal MTG-style wording)
    const isTargetProtectedFromOpponent = (u, pl) => {
        if (!u || !pl || isSameTeam(pl.index, player.index)) return false;
        return checkKeyword(u, pl, "protection") || checkKeyword(u, pl, "protectionFromEnemyAbilities");
    };

    const mark = (id, unit, pl) => {
        if (unit && pl && isTargetProtectedFromOpponent(unit, pl)) return;
        const el = document.getElementById(id);
        if (el) el.classList.add('valid-target');
    };
    const markAllies = (pl) => {
        if (!pl) return;
        const prx = getPlayerBoardZonePrefix(pl.index);
        pl.battleZone.forEach((u, i) => { if (u) mark(`${prx}-bz-${i}`, u, pl); });
        pl.bench.forEach((u, i) => { if (u) mark(`${prx}-bench-${i}`, u, pl); });
    };
    const markSkills = (pl) => {
        if (!pl) return;
        const prx = getPlayerDomPrefix(pl.index);
        pl.skills.forEach((s, i) => { if (s) mark(`${prx}-skill-${i}`, s, pl); });
    };

    const allBoards = isTeamsMode()
      ? gameState.players.filter(p => p && !p.isEliminated)
      : [player, opp].filter(Boolean);
    const enemyBoards = allBoards.filter(p => !isSameTeam(p.index, player.index));
    const friendlyBoards = allBoards.filter(p => isSameTeam(p.index, player.index));

    if (targetType === "targetEnemyAlly") {
        enemyBoards.forEach(pl => markAllies(pl));
    } else if (targetType === "targetFriendlyAlly") {
        friendlyBoards.forEach(pl => markAllies(pl));
    } else if (targetType === "targetAlly") {
        // "target ally" = any ally on the board, friendly or enemy
        allBoards.forEach(pl => markAllies(pl));
    } else if (targetType === "targetMeleeSkill") {
        allBoards.forEach(pl => {
            if (!pl) return;
            const prx = getPlayerDomPrefix(pl.index);
            pl.skills.forEach((s, i) => { if (s && s.attackType === "Melee") mark(`${prx}-skill-${i}`, s, pl); });
        });
    } else if (targetType === "targetSkill") {
        allBoards.forEach(pl => markSkills(pl));
    } else if (targetType === "targetAllyOrSkill") {
        allBoards.forEach(pl => { markAllies(pl); markSkills(pl); });
    } else {
        // targetCharacter: any Hero or Ally
        allBoards.forEach(pl => { const prx = getPlayerDomPrefix(pl.index); mark(`${prx}-hero-slot`, pl.hero, pl); markAllies(pl); });
    }

    if (typeof updateTutorialUI === 'function' && typeof tutorialState !== 'undefined' && tutorialState?.active) {
        setTimeout(updateTutorialUI, 30);
    }
}

function clearFlashSelectionHighlights() {
    document.querySelectorAll('.flash-ability-highlight').forEach(el => el.classList.remove('flash-ability-highlight'));
}

function getEligibleHandDiscardIndices(state) {
    if (!state || !state.player) return [];
    const hand = state.player.hand || [];
    const req = state.discardReq || {};
    const reqType = req.type;
    const needSameLevel = req.matchingAttribute === 'skillLevel' && state.requiredCount > 1;
    const firstIdx = state.selectedIndices.length > 0 ? state.selectedIndices[0] : -1;
    const requiredLevel = (needSameLevel && firstIdx !== -1 && hand[firstIdx]) ? (hand[firstIdx].skillLevel || 1) : null;

    const valid = [];
    hand.forEach((c, idx) => {
        if (!c || state.selectedIndices.includes(idx)) return;
        if (reqType && reqType !== 'Card' && c.type !== reqType) return;
        if (needSameLevel && requiredLevel !== null && (c.skillLevel || 1) !== requiredLevel) return;
        if (needSameLevel && requiredLevel === null) {
            const lvl = c.skillLevel || 1;
            const sameLvlCount = hand.filter(x => x && (!reqType || reqType === 'Card' || x.type === reqType) && (x.skillLevel || 1) === lvl).length;
            if (sameLvlCount < state.requiredCount) return;
        }
        valid.push(idx);
    });
    return valid;
}

function refreshHandDiscardHighlights() {
    clearFlashSelectionHighlights();
    const state = gameState.handDiscardSelectionState;
    if (!state) return;
    const validIndices = getEligibleHandDiscardIndices(state);
    validIndices.forEach(idx => {
        const handEl = document.getElementById(`p1-hand-card-${idx}`);
        if (handEl) handEl.classList.add('flash-ability-highlight');
    });

    const remaining = Math.max(0, state.requiredCount - state.selectedIndices.length);
    const typeLabel = (state.discardReq && state.discardReq.type && state.discardReq.type !== 'Card') ? state.discardReq.type : 'Card';
    const plural = remaining === 1 ? typeLabel : `${typeLabel}s`;
    const textEl = document.getElementById('targeting-text');
    if (textEl) textEl.innerText = `🃏 Select ${remaining} ${plural} to Discard (${state.selectedIndices.length}/${state.requiredCount})`;
    const abEl = document.getElementById('targeting-ability');
    if (abEl) abEl.innerText = `Click ${remaining} purple-outlined ${plural} in your hand to discard for ${state.sourceCard ? state.sourceCard.name : 'this ability'}, or click Cancel.`;
}

function promptHandDiscardSelection(p, discardReq, sourceCard) {
    const renderedHandIdx = (onlineSession.active) ? getLocalPlayerIndex() : getBottomPrimaryIndex();
    const temporarilyRenderedHand = (p.index !== renderedHandIdx);
    if (temporarilyRenderedHand) renderHand(p.index);

    return new Promise(resolve => {
        gameState.handDiscardSelectionState = {
            player: p,
            discardReq: discardReq || {},
            requiredCount: (discardReq && discardReq.count) ? discardReq.count : 1,
            selectedIndices: [],
            resolve,
            temporarilyRenderedHand,
            sourceCard
        };

        const previewEl = document.getElementById('targeting-card-preview');
        if (previewEl) {
            previewEl.innerHTML = `<div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; font-size:2rem; background:rgba(139,92,246,0.2); border:2px solid #a855f7; border-radius:8px; color:#e9d5ff;">🃏</div>`;
        }
        const banner = document.getElementById('targeting-banner');
        if (banner) banner.style.display = 'flex';

        refreshHandDiscardHighlights();
    });
}

window.executeHandDiscardChoice = function(idx) {
    const state = gameState.handDiscardSelectionState;
    if (!state) return;
    const validIndices = getEligibleHandDiscardIndices(state);
    if (!validIndices.includes(idx)) {
        const typeLabel = (state.discardReq && state.discardReq.type && state.discardReq.type !== 'Card') ? state.discardReq.type : 'card';
        showToast(state.selectedIndices.includes(idx)
            ? "Already selected! Choose a different card."
            : `Please select a highlighted ${typeLabel} to discard.`);
        return;
    }

    state.selectedIndices.push(idx);
    if (state.selectedIndices.length < state.requiredCount) {
        refreshHandDiscardHighlights();
        return;
    }

    const chosen = [...state.selectedIndices];
    gameState.handDiscardSelectionState = null;
    clearFlashSelectionHighlights();
    const banner = document.getElementById('targeting-banner');
    if (banner) banner.style.display = 'none';
    if (state.temporarilyRenderedHand) renderHand();
    if (typeof toggleMobileHandDrawer === 'function' && window.innerWidth <= 900) {
        toggleMobileHandDrawer(false);
    }
    if (state.resolve) state.resolve(chosen);
};

function cancelTargeting(isUserInitiated = false) {
    document.getElementById('targeting-banner').style.display = 'none';
    document.querySelectorAll('.card-slot').forEach(s => s.classList.remove('valid-target'));
    clearFlashSelectionHighlights();
    if (gameState.flashSelectionState) {
        const fs = gameState.flashSelectionState;
        gameState.flashSelectionState = null;
        if (fs.temporarilyRenderedHand) renderHand();
        if (isUserInitiated && fs.resolve) fs.resolve();
        return;
    }
    if (gameState.handDiscardSelectionState) {
        const ds = gameState.handDiscardSelectionState;
        gameState.handDiscardSelectionState = null;
        if (ds.temporarilyRenderedHand) renderHand();
        if (isUserInitiated && ds.resolve) ds.resolve(null);
        return;
    }
    if(isUserInitiated && gameState.targetingState && gameState.targetingState.callback) {
        gameState.targetingState.callback(null, null, null, null); 
    }
    gameState.targetingState = null;
    if (typeof updateTutorialUI === 'function' && typeof tutorialState !== 'undefined' && tutorialState?.active) {
        setTimeout(updateTutorialUI, 30);
    }
}

