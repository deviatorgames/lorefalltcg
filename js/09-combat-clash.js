/* =========================================================================
   COMBAT & CLASH LOGIC
   ========================================================================= */

async function selectCombatAttacker(playerIndex, type, slot) {
  const myIdx = getLocalPlayerIndex();
  if (!isPlayerActiveTurn(playerIndex) || !isSameTeam(myIdx, playerIndex)) return;
  if (PHASES[gameState.currentPhaseIndex] !== "COMBAT") return;
  const p = gameState.players[playerIndex];
  if (!p || p.isEliminated) return;
  if (gameState.strikesUsed >= gameState.maxStrikes) { showToast("Strike limit reached!"); return; }
  if (gameState.irithMandatoryStrike && (type !== 'skill' || (gameState.selectedAttacker && Number(playerIndex) !== Number(gameState.selectedAttacker.playerIndex)))) {
    showToast("Irith Goldenthorn must strike next! Choose an enemy target for Irith.", true);
    highlightCombatTargets();
    return;
  }

  let attacker = (type === 'ally') ? p.battleZone[slot] : (type === 'bench_ally' ? p.bench[slot] : p.skills[slot]);
  let activeChar = (type === 'skill') ? p.hero : attacker; 

  if (!attacker || activeChar.isExhausted) return;
  const req = attacker.chargeReq || 1;
  if ((attacker.charge || 0) < req) { showToast(attacker.name + " needs " + req + " Charge!"); return; }

  let activeWeapons = [];
  if (activeChar.equipment && activeChar.equipment.length > 0) {
    for (const eq of activeChar.equipment) {
      const isWeapon = Boolean(eq.attack || (eq.rangedAttack !== undefined && Number(eq.rangedAttack) > 0) || eq.powerModifier || (eq.equipmentType && eq.equipmentType.includes("Weapon")));
      const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
      const matchesAttackType = !eqAtkType || eqAtkType === attacker.attackType;
      const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
      const isCharged = (eq.charge || 0) >= reqWCharge;
      if (isWeapon && matchesAttackType && isCharged) {
        let bonusDesc = "";
        if (eqAtkType === "Ranged" && eq.rangedAttack) bonusDesc = `+${eq.rangedAttack} Ranged Attack`;
        else if (eq.attack && eq.powerModifier) bonusDesc = `+${eq.attack} Attack Die & +${eq.powerModifier} Power`;
        else if (eq.attack) bonusDesc = `+${eq.attack} Attack Die`;
        else if (eq.powerModifier || eq.power) bonusDesc = `+${eq.powerModifier || eq.power} Power`;
        else bonusDesc = eq.abilities || "Weapon Bonus";

        const useBonus = await showModalAsync(
          "Weapon Charged",
          `<strong>${eq.name}</strong> is charged (${eq.charge}/${reqWCharge}⚡). Use Bonus?<br><div style="margin-top:8px; font-size:0.85rem; color:var(--mana);">Bonus: <strong>${bonusDesc}</strong></div>`,
          [
            { text: "Yes, Use Bonus", value: true, color: "#10b981" },
            { text: "No", value: false }
          ]
        );
        if (useBonus) {
          activeWeapons.push(eq);
          addLogEntry(`Using weapon bonus: <strong>${eq.name}</strong> (${bonusDesc}).`);
        }
      }
    }
  }

  gameState.selectedAttacker = { playerIndex, type, slot, card: attacker, activeWeapons };
  addLogEntry("Selected attacker: <strong>" + attacker.name + "</strong>."); highlightCombatTargets(); renderAll();
  if (typeof updateTutorialUI === 'function' && typeof tutorialState !== 'undefined' && tutorialState?.active) setTimeout(updateTutorialUI, 40);
}

function highlightCombatTargets() {
  const aInfo = gameState.selectedAttacker; if (!aInfo) return;
  document.querySelectorAll('.card-slot').forEach(s => s.classList.remove('targetable'));
  const atkP = gameState.players[aInfo.playerIndex];
  const opp = getPrimaryOpponentForPlayer(aInfo.playerIndex);
  if (!opp) return;
  const isRanged = (aInfo.card.attackType === "Ranged"); 
  const bzEmpty = opp.battleZone.every(s => s === null);
  let hasOverreach = checkKeyword(aInfo.card, atkP, "overreach") || (aInfo.type === 'skill' && checkKeyword(atkP.hero, atkP, "overreach"));
  const oppZonePrx = getPlayerBoardZonePrefix(opp.index);
  const oppHeroPrx = getPlayerDomPrefix(opp.index);

  const highlightEnemyHeroes = () => {
    const canTargetHero = (hPl) => hPl && !hPl.isEliminated && (!isRanged || !checkKeyword(hPl.hero, hPl, "protectionFromRanged"));
    if (canTargetHero(opp)) {
      const heroEl = document.getElementById(oppHeroPrx + "-hero-slot");
      if (heroEl) heroEl.classList.add('targetable');
    }
    if (isTeamsMode()) {
      const mateIdx = getTeammateIndex(opp.index);
      const mate = gameState.players[mateIdx];
      if (canTargetHero(mate)) {
        const matePrx = getPlayerDomPrefix(mateIdx);
        const mateHeroEl = document.getElementById(matePrx + "-hero-slot");
        if (mateHeroEl) mateHeroEl.classList.add('targetable');
      }
    }
  };

  if (!isRanged) {
    if (!bzEmpty) { 
        const vIdx = opp.battleZone.findIndex(s => s !== null); 
        const bzEl = document.getElementById(oppZonePrx + "-bz-" + vIdx);
        if (bzEl) bzEl.classList.add('targetable'); 
    }
    // Allow melee attackers with Overreach to target the Hero directly even if allies are present
    if (bzEmpty || hasOverreach) {
        highlightEnemyHeroes();
    }
  } else {
    opp.battleZone.forEach((u, i) => { 
      if (u && !checkKeyword(u, opp, "protectionFromRanged")) {
        const el = document.getElementById(oppZonePrx + "-bz-" + i);
        if (el) el.classList.add('targetable');
      }
    });
    opp.bench.forEach((u, i) => { 
      if (u && !checkKeyword(u, opp, "protectionFromRanged")) {
        const el = document.getElementById(oppZonePrx + "-bench-" + i);
        if (el) el.classList.add('targetable');
      }
    });
    if (bzEmpty || hasOverreach) {
        highlightEnemyHeroes();
    }
  }
}

let activeCombatDeclArrowCtx = null;

function getBoardCombatSlotElement(playerIndex, type, slot) {
  const domPrx = getPlayerDomPrefix(playerIndex);
  const bzPrx = getPlayerBoardZonePrefix(playerIndex);
  if (type === 'skill') {
    const skEl = document.getElementById(`${domPrx}-skill-${slot}`);
    if (skEl && skEl.getBoundingClientRect().width > 0) return skEl;
    return document.getElementById(`${domPrx}-hero-slot`);
  }
  if (type === 'hero') return document.getElementById(`${domPrx}-hero-slot`);
  if (type === 'bz' || type === 'ally') return document.getElementById(`${bzPrx}-bz-${slot}`);
  if (type === 'bench' || type === 'bench_ally') return document.getElementById(`${bzPrx}-bench-${slot}`);
  return null;
}

function clearCombatDeclarationOverlay() {
  activeCombatDeclArrowCtx = null;
  const overlay = document.getElementById('combat-decl-overlay');
  if (overlay) overlay.style.display = 'none';
  const svg = document.getElementById('combat-decl-arrow-svg');
  if (svg) svg.style.display = 'none';
  const ring = document.getElementById('combat-decl-target-ring');
  if (ring) ring.style.display = 'none';
  const acts = document.getElementById('combat-decl-actions');
  if (acts) acts.innerHTML = '';
  document.querySelectorAll('.opponent-action-target').forEach(el => el.classList.remove('opponent-action-target'));
}

function positionCombatDeclarationArrow(srcEl, targetEl) {
  const overlay = document.getElementById('combat-decl-overlay');
  const svg = document.getElementById('combat-decl-arrow-svg');
  const glowPath = document.getElementById('combat-decl-arrow-glow');
  const mainPath = document.getElementById('combat-decl-arrow-path');
  const originDot = document.getElementById('combat-decl-arrow-origin');
  const ring = document.getElementById('combat-decl-target-ring');
  document.querySelectorAll('.opponent-action-target').forEach(el => el.classList.remove('opponent-action-target'));

  if (!overlay || overlay.style.display !== 'flex' || !targetEl) {
    if (svg) svg.style.display = 'none';
    if (ring) ring.style.display = 'none';
    return;
  }

  const tRect = targetEl.getBoundingClientRect();
  if (!tRect || tRect.width <= 0 || tRect.height <= 0) {
    if (svg) svg.style.display = 'none';
    if (ring) ring.style.display = 'none';
    return;
  }

  targetEl.classList.add('opponent-action-target');
  if (ring) {
    const pad = 4;
    ring.style.left = `${Math.max(2, tRect.left - pad)}px`;
    ring.style.top = `${Math.max(2, tRect.top - pad)}px`;
    ring.style.width = `${tRect.width + pad * 2}px`;
    ring.style.height = `${tRect.height + pad * 2}px`;
    ring.style.display = 'block';
  }

  if (!svg || !glowPath || !mainPath || !originDot || !srcEl) {
    if (svg) svg.style.display = 'none';
    return;
  }
  const sRect = srcEl.getBoundingClientRect();
  if (!sRect || sRect.width <= 0 || sRect.height <= 0) {
    svg.style.display = 'none';
    return;
  }

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const sCx = sRect.left + sRect.width / 2;
  const sCy = sRect.top + sRect.height / 2;
  const tCx = tRect.left + tRect.width / 2;
  const tCy = tRect.top + tRect.height / 2;
  const dx = tCx - sCx;
  const dy = tCy - sCy;

  let sx = sCx, sy = sCy, ex = tCx, ey = tCy;
  if (Math.abs(dy) >= Math.abs(dx) * 0.5) {
    sx = sCx;
    sy = dy >= 0 ? (sRect.bottom + 2) : (sRect.top - 2);
    ex = tCx;
    ey = dy >= 0 ? (tRect.top - 8) : (tRect.bottom + 8);
  } else {
    sx = dx >= 0 ? (sRect.right + 2) : (sRect.left - 2);
    sy = sCy;
    ex = dx >= 0 ? (tRect.left - 8) : (tRect.right + 8);
    ey = tCy;
  }

  const dist = Math.hypot(ex - sx, ey - sy);
  if (dist < 16) {
    svg.style.display = 'none';
    return;
  }

  const mx = (sx + ex) / 2;
  const my = (sy + ey) / 2;
  const nx = -(ey - sy) / dist;
  const ny = (ex - sx) / dist;
  const curveSign = (sx < vw * 0.5) ? -1 : 1;
  const curveOffset = Math.min(85, Math.max(24, dist * 0.22)) * curveSign;
  const cx = Math.max(24, Math.min(vw - 24, mx + nx * curveOffset));
  const cy = Math.max(24, Math.min(vh - 24, my + ny * curveOffset));

  const dAttr = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  glowPath.setAttribute('d', dAttr);
  mainPath.setAttribute('d', dAttr);
  originDot.setAttribute('cx', sx.toFixed(1));
  originDot.setAttribute('cy', sy.toFixed(1));
  svg.style.display = 'block';
}

function showCombatDeclarationOverlay(aInfo, defenderPlayer, tType, tSlot, tUnit, headerText, subText) {
  const overlay = document.getElementById('combat-decl-overlay');
  if (!overlay) return;
  const hEl = document.getElementById('combat-decl-header');
  const sEl = document.getElementById('combat-decl-sub');
  if (hEl) hEl.innerText = headerText || `⚔️ STRIKE ${(gameState.strikesUsed || 0) + 1} • DECLARATION`;
  if (sEl) sEl.innerHTML = subText || '';
  overlay.style.display = 'flex';

  const srcEl = getBoardCombatSlotElement(aInfo.playerIndex, aInfo.type, aInfo.slot);
  const tgtEl = getBoardCombatSlotElement(defenderPlayer.index, tType, tSlot);
  activeCombatDeclArrowCtx = { aInfo, defenderPlayer, tType, tSlot, tUnit };
  requestAnimationFrame(() => positionCombatDeclarationArrow(srcEl, tgtEl));
}

window.addEventListener('resize', () => {
  if (activeCombatDeclArrowCtx) {
    const { aInfo, defenderPlayer, tType, tSlot } = activeCombatDeclArrowCtx;
    const srcEl = getBoardCombatSlotElement(aInfo.playerIndex, aInfo.type, aInfo.slot);
    const tgtEl = getBoardCombatSlotElement(defenderPlayer.index, tType, tSlot);
    positionCombatDeclarationArrow(srcEl, tgtEl);
  }
});

function openClashAttackerWaiting(aInfo, defenderPlayer, tType, tSlot, tUnit) {
  const atkName = aInfo?.card?.name || 'Attacker';
  const defName = tUnit?.name || 'Target';
  showCombatDeclarationOverlay(
    aInfo,
    defenderPlayer,
    tType,
    tSlot,
    tUnit,
    `⚔️ STRIKE ${(gameState.strikesUsed || 0) + 1} • TARGET DECLARED`,
    `<strong>${atkName}</strong> ➔ <strong>${defName}</strong>`
  );
  const acts = document.getElementById('combat-decl-actions');
  if (acts) {
    acts.innerHTML = `
      <div style="text-align:center; padding:6px 14px; color:#38bdf8; font-size:0.9rem; font-weight:bold;">
        <span style="display:inline-block; animation:spin 1s linear infinite; margin-right:6px;">⏳</span> Waiting on ${defenderPlayer.name}'s defense / counterstrike decision... (Board remains clickable)
      </div>
    `;
  }
}

function hasFreeCounterstrike(player) {
  if (!player || !player.hero) return false;
  return Boolean(
    player.hero.persistent_freeCounterstrike ||
    player.hero.temp_freeCounterstrike ||
    checkKeyword(player.hero, player, "freeCounterstrike") ||
    player.hero.mechanics?.staticModifiers?.some(m => m.effect?.action === "freeCounterstrike")
  );
}

function setupClashContext(aInfo, defenderPlayerIndex, tType, tSlot, isCounter, heroCounterAsset, defActiveWeapons, strikeNum) {
  const attackerPlayer = gameState.players[aInfo.playerIndex];
  const attacker = aInfo.card;
  const defenderPlayer = gameState.players[defenderPlayerIndex];
  const tUnit = (tType === 'hero') ? defenderPlayer.hero : (tType === 'bz' ? defenderPlayer.battleZone[tSlot] : defenderPlayer.bench[tSlot]);

  const defUnit = (tType === 'hero') ? defenderPlayer.hero : tUnit;
  let effectiveDef = getStat(defUnit, "defense", defenderPlayer) || 0;
  let isPierced = checkKeyword(attacker, attackerPlayer, "piercing") || (aInfo.type === 'skill' && checkKeyword(attackerPlayer.hero, attackerPlayer, "piercing"));
  let hasPierceProof = checkKeyword(defUnit, defenderPlayer, "pierceProof");
  if (isPierced && !hasPierceProof) effectiveDef = 0;
  else if (isPierced && hasPierceProof) isPierced = false;

  currentClash = {
    aInfo, defenderPlayer, tType, tSlot, tUnit, isCounter, heroCounterAsset,
    strikeNum: strikeNum || ((gameState.strikesUsed || 0) + 1),
    defActiveWeapons: defActiveWeapons || [],
    attackerPlayer, attacker, effectiveDef, isPierced,
    atkDamage: 0, defDamage: 0, atkHit: true, isCrit: false,
    evaded: false, finalDamage: 0, breakthrough: 0
  };
  return currentClash;
}

async function promptDefenderDeclarationAsync(aInfo, defenderPlayer, tType, tSlot, tUnit) {
  const isCounterRangeValid = (defAttackType) => {
    const dType = defAttackType || "Melee";
    if (aInfo.card.attackType === "Ranged" && dType !== "Ranged") return false;
    return true;
  };

  if (defenderPlayer.isAI || gameState.gameMode === "TUTORIAL") { 
      const diff = (defenderPlayer && defenderPlayer.aiDifficultyOverride) ? defenderPlayer.aiDifficultyOverride : (gameState.aiDifficulty || "MEDIUM");
      let finalTargetType = tType;
      let finalTargetSlot = tSlot;
      let finalTargetUnit = tUnit;
      let isMelee = (aInfo.card.attackType === "Melee");
      let isVanguard = (tType === 'bz' && tSlot === defenderPlayer.battleZone.findIndex(s => s !== null));

      const attackerPlayer = gameState.players[aInfo.playerIndex];
      const attackerUnit = (aInfo.type === 'skill') ? attackerPlayer.hero : aInfo.card;
      const expectedAtkDmg = estimateCardExpectedDamage(aInfo.card, attackerPlayer);
      const isIncomingPiercing = checkKeyword(aInfo.card, attackerPlayer, "piercing") || (aInfo.type === 'skill' && checkKeyword(attackerPlayer.hero, attackerPlayer, "piercing"));
      const defStageInfo = getAIGameStage(defenderPlayer, attackerPlayer, diff);
      const defProfile = defStageInfo.profile;

      // 0. Hero Intervene Evaluation (The Intervention Decision)
      // Lorefall Beta Rules: When Vanguard is targeted by Melee, defender can choose to let the Hero intervene.
      // Vanguard takes 0 damage and remains fresh; Hero absorbs the damage directly.
      const heroRawDef = getStat(defenderPlayer.hero, 'defense', defenderPlayer) || 0;
      const heroDef = (isIncomingPiercing && !checkKeyword(defenderPlayer.hero, defenderPlayer, "pierceProof")) ? 0 : heroRawDef;
      const heroIncoming = Math.max(0, expectedAtkDmg - heroDef);
      const vanguardRawDef = getStat(tUnit, 'defense', defenderPlayer) || 0;
      const vanguardDef = (isIncomingPiercing && !checkKeyword(tUnit, defenderPlayer, "pierceProof")) ? 0 : vanguardRawDef;
      const vanguardIncoming = Math.max(0, expectedAtkDmg - vanguardDef);
      const vanguardWillDie = (tUnit.currentHealth <= vanguardIncoming);
      const vanguardInDanger = vanguardWillDie || (tUnit.currentHealth <= vanguardIncoming + 2) || (tUnit.currentHealth <= 4);
      const heroHealthy = defenderPlayer.hero.currentHealth > 10;
      const heroCanSafelyAbsorb = defenderPlayer.hero.currentHealth > (heroIncoming + 8);

      let shouldIntervene = false;

      if (isMelee && isVanguard && gameState.gameMode !== "TUTORIAL") {
          if (diff === "EASY") {
              if (tUnit.currentHealth <= 4 && defenderPlayer.hero.currentHealth > 12 && Math.random() < 0.35) {
                  shouldIntervene = true;
              }
          } else {
              const vanguardCanCounter = !tUnit.isExhausted && (tUnit.charge || 0) >= (tUnit.chargeReq || 1) && isCounterRangeValid(tUnit.attackType);
              const heroHasCounter = !defenderPlayer.hero.isExhausted && (
                  defenderPlayer.skills.some(s => s && (s.charge || 0) >= (s.chargeReq || 1) && isCounterRangeValid(s.attackType))
              );
              const heroLethalCounter = heroHasCounter && defenderPlayer.skills.some(s => s && (s.charge || 0) >= (s.chargeReq || 1) && isCounterRangeValid(s.attackType) && getEffectiveNetDamage(s, defenderPlayer, attackerUnit, attackerPlayer) >= attackerUnit.currentHealth);

              // TACTICAL INTERVENE SCENARIO 1: High-Defense Hero Tank (Zero / Negligible Damage)
              const isHeroTanking = (heroIncoming <= 1 && heroHealthy && vanguardInDanger);
              // TACTICAL INTERVENE SCENARIO 2: Saving Vanguard from Lethal Blow
              const isHeroSavingVanguard = (vanguardWillDie && heroCanSafelyAbsorb && heroIncoming <= 5);
              // TACTICAL INTERVENE SCENARIO 3: Hero Counterstrike Ambush
              const isHeroCounterTrap = (vanguardInDanger && heroHasCounter && !vanguardCanCounter && (heroCanSafelyAbsorb || heroLethalCounter));
              // TACTICAL INTERVENE SCENARIO 4: General Vanguard Protection
              const isVanguardValuable = Boolean(tUnit.mechanics?.activatedAbilities?.length || (tUnit.charge || 0) >= (tUnit.chargeReq || 1) || (tUnit.manaCost || 0) >= 3);
              const isGeneralProtection = (heroHealthy && vanguardInDanger && isVanguardValuable && !vanguardCanCounter && heroIncoming <= 3);

              if (defStageInfo.isSurvivalMode) {
                  // In Survival Mode, avoid taking direct Hero damage unless free tank or lethal counter
                  if ((heroIncoming <= 0 && vanguardWillDie) || (heroLethalCounter && defenderPlayer.hero.currentHealth > heroIncoming)) {
                      shouldIntervene = true;
                  }
              } else if (isHeroTanking || isHeroSavingVanguard || isHeroCounterTrap || isGeneralProtection) {
                  shouldIntervene = true;
              }
          }

          if (shouldIntervene) {
              finalTargetType = 'hero';
              finalTargetSlot = 0;
              finalTargetUnit = defenderPlayer.hero;
              addLogEntry(`<strong style="color:var(--gold);">${defenderPlayer.name}'s Hero intervened!</strong> (Hero absorbs attack with ${heroDef} Defense)`);
          }
      }

      const calcEffectiveDef = (u) => {
          const raw = getStat(u, 'defense', defenderPlayer) || 0;
          return (isIncomingPiercing && !checkKeyword(u, defenderPlayer, "pierceProof")) ? 0 : raw;
      };
      let defVal = calcEffectiveDef(finalTargetUnit);
      let estimatedIncoming = Math.max(0, expectedAtkDmg - defVal);
      let willDie = (finalTargetUnit.currentHealth <= estimatedIncoming);

      // 1. Reactive Defensive Flash Actions/Items & Combat Stack Evasion/Over-Heal
      let usedReactiveEvasion = false;
      if (diff !== "EASY" && gameState.gameMode !== "TUTORIAL") {
          // 1A. Reactive Evasion Flash Actions (e.g. Nimble Retreat) or defensive evasion abilities on lethal / heavy threats
          if ((willDie || estimatedIncoming >= 4 || (finalTargetType === 'hero' && estimatedIncoming >= 3)) && Math.random() < defProfile.useReactiveEvasion) {
              const evasionCandidates = defenderPlayer.hand
                  .map((c, idx) => ({ c, idx, cls: classifyFlashCard(c) }))
                  .filter(item => item.cls.isEvasion && canAIAffordFlash(defenderPlayer, item.c));
              if (evasionCandidates.length > 0 && !finalTargetUnit.temp_chanceForEvasion && !finalTargetUnit.temp_Evasion) {
                  const pick = evasionCandidates[0];
                  gameState.combatDefendingTarget = finalTargetUnit;
                  addLogEntry(`<strong style="color:var(--mana);">[AI FLASH EVASION STACK]</strong> ${defenderPlayer.name} responds with <strong>${pick.c.name}</strong> to protect ${finalTargetUnit.name}!`);
                  await playFlashCard(defenderPlayer, pick.idx);
                  delete gameState.combatDefendingTarget;
                  usedReactiveEvasion = true;
              } else if (defProfile.useGenericAbilities >= 0.75) {
                  // Try Combat-phase evasion Activated Ability (e.g. Elven Sharpshooter) if available & unafflicted
                  const abUnits = [defenderPlayer.hero, ...defenderPlayer.battleZone, ...defenderPlayer.bench, ...defenderPlayer.skills].filter(Boolean);
                  for (const abCard of abUnits) {
                      const abList = abCard.mechanics?.activatedAbilities || [];
                      const evAb = abList.find(ab => {
                          const reqP = (ab.cost?.phase || "").toLowerCase();
                          const phaseOk = !reqP || reqP === "any" || reqP === "anytime" || reqP === "combat" || reqP === "clash";
                          const isEv = ab.effect?.action === "grantKeyword" && (ab.effect.value === "chanceForEvasion" || ab.effect.value === "evasion");
                          return phaseOk && isEv && defenderPlayer.manaPool >= (ab.cost?.mana || 0) && defenderPlayer.gold >= (ab.cost?.gold || 0) &&
                              !(ab.cost?.exhaust && (abCard.isExhausted || (abCard.charge || 0) < (abCard.chargeReq || 1))) &&
                              !(ab.cost?.oncePerTurn && abCard.usedThisTurn);
                      });
                      if (evAb && !finalTargetUnit.temp_chanceForEvasion && !finalTargetUnit.temp_Evasion) {
                          defenderPlayer.manaPool -= (evAb.cost?.mana || 0);
                          defenderPlayer.gold -= (evAb.cost?.gold || 0);
                          if (evAb.cost?.exhaust) abCard.isExhausted = true;
                          if (evAb.cost?.oncePerTurn) abCard.usedThisTurn = true;
                          gameState.combatDefendingTarget = finalTargetUnit;
                          addLogEntry(`<strong style="color:var(--mana);">[AI COMBAT RESPONSE]</strong> ${defenderPlayer.name} activates <strong>${abCard.name}</strong> to grant Evasion to ${finalTargetUnit.name}!`);
                          await executeEffect(evAb.effect, abCard, { triggerPlayer: defenderPlayer, isActivatedAbility: true, abilityText: abCard.abilities || abCard.name });
                          delete gameState.combatDefendingTarget;
                          usedReactiveEvasion = true;
                          break;
                      }
                  }
              }
          }

          // 1B. Reactive Defensive Healing Flashes (Generic across all heal Flashes + Over-Heal Stack on Hard)
          const healCandidates = defenderPlayer.hand
              .map((c, idx) => ({ c, idx, cls: classifyFlashCard(c) }))
              .filter(item => item.cls.isHeal && canAIAffordFlash(defenderPlayer, item.c))
              .sort((a, b) => (a.cls.amount || 2) - (b.cls.amount || 2));

          if (healCandidates.length > 0 && (!usedReactiveEvasion || willDie)) {
              const maxAtkDmg = (typeof estimateCardMaxDamage === 'function') ? estimateCardMaxDamage(aInfo.card, attackerPlayer) : (expectedAtkDmg + 2);
              const maxIncoming = Math.max(0, maxAtkDmg - defVal);
              const maxUnitHP = finalTargetUnit.maxHealth || finalTargetUnit.health || finalTargetUnit.currentHealth;
              // Compute effective HP after heal (Allies cap at maxHealth unless heal explicitly overheals)
              const getPostHealHP = (h) => {
                  const canOverheal = Boolean(h.c.mechanics?.overheal || /overheal|above max/i.test(h.c.abilities || h.c.text || ""));
                  const rawSum = finalTargetUnit.currentHealth + (h.cls.amount || 2);
                  return (finalTargetType === 'hero' || canOverheal) ? rawSum : Math.min(maxUnitHP, rawSum);
              };

              // Only pick a heal that actually saves the target from expected damage (never waste a potion on a doomed unit!)
              const savingHeal = healCandidates.find(h => getPostHealHP(h) > estimatedIncoming);
              if (savingHeal) {
                  const postHealHP = getPostHealHP(savingHeal);
                  if (defProfile.useOverHealStack) {
                      const isHighValueAlly = (finalTargetUnit.manaCost || 0) >= 3 || (finalTargetUnit.charge || 0) >= (finalTargetUnit.chargeReq || 1) || Boolean(finalTargetUnit.mechanics?.activatedAbilities?.length);
                      const allyWorthSaving = (finalTargetType === 'bz' && willDie && isHighValueAlly && defenderPlayer.hero.currentHealth > 12 && postHealHP >= maxIncoming);
                      const shouldSurvivalHeroHeal = defStageInfo.isSurvivalMode && finalTargetType === 'hero' && estimatedIncoming >= 3 && (defenderPlayer.hero.currentHealth - estimatedIncoming) <= 8;
                      if (allyWorthSaving || (finalTargetType === 'hero' && (willDie || shouldSurvivalHeroHeal))) {
                          gameState.combatDefendingTarget = finalTargetUnit;
                          addLogEntry(`<strong style="color:var(--gold);">[AI FLASH OVER-HEAL STACK]</strong> ${defenderPlayer.name} responds on the Combat Stack with <strong>${savingHeal.c.name}</strong> to protect ${finalTargetUnit.name}!`);
                          await playFlashCard(defenderPlayer, savingHeal.idx);
                          delete gameState.combatDefendingTarget;
                          defVal = calcEffectiveDef(finalTargetUnit);
                          estimatedIncoming = Math.max(0, expectedAtkDmg - defVal);
                          willDie = (finalTargetUnit.currentHealth <= estimatedIncoming);
                      }
                  } else {
                      const heroLow = finalTargetType === 'hero' && defenderPlayer.hero.currentHealth <= 12 && estimatedIncoming >= 3;
                      const targetLow = (finalTargetType === 'hero' || (finalTargetUnit.manaCost || 0) >= 2) && finalTargetUnit.currentHealth <= 5 && willDie && postHealHP > estimatedIncoming;
                      if (heroLow || targetLow) {
                          gameState.combatDefendingTarget = finalTargetUnit;
                          addLogEntry(`<strong style="color:var(--gold);">${defenderPlayer.name} responds with <strong>${savingHeal.c.name}</strong>!</strong>`);
                          await playFlashCard(defenderPlayer, savingHeal.idx);
                          delete gameState.combatDefendingTarget;
                          defVal = calcEffectiveDef(finalTargetUnit);
                          estimatedIncoming = Math.max(0, expectedAtkDmg - defVal);
                          willDie = (finalTargetUnit.currentHealth <= estimatedIncoming);
                      }
                  }
              }
          }
      }

      // 2. Tactical Counterstrike Decision (Charge, Counter Compatibility & Charge Inheritance Economy)
      let rangeValid = isCounterRangeValid(finalTargetUnit.attackType);
      let isCounter = false;
      let heroCounterAsset = null;

      defVal = calcEffectiveDef(finalTargetUnit);
      estimatedIncoming = Math.max(0, expectedAtkDmg - defVal);
      willDie = (finalTargetUnit.currentHealth <= estimatedIncoming);
      const isFreeCounter = hasFreeCounterstrike(defenderPlayer);
      const attackerDef = getStat(attackerUnit, 'defense', attackerPlayer) || 0;

      if (gameState.gameMode === "TUTORIAL") {
          isCounter = (aInfo.card.attackType !== "Ranged" && rangeValid && (finalTargetUnit.charge || 0) >= 1);
      } else if (finalTargetType === 'hero') {
          let validCounters = [];
          if (!defenderPlayer.hero.isExhausted || isFreeCounter) {
              defenderPlayer.skills.forEach(s => {
                  if (s && (s.charge || 0) >= (s.chargeReq || 1) && isCounterRangeValid(s.attackType)) validCounters.push(s);
              });
          }

          if (validCounters.length > 0) {
              const analyzedCounters = validCounters.map(asset => {
                  const rawDmg = estimateCardExpectedDamage(asset, defenderPlayer);
                  const netDmg = getEffectiveNetDamage(asset, defenderPlayer, attackerUnit, attackerPlayer);
                  const isLethal = netDmg >= attackerUnit.currentHealth;
                  const chargeCost = asset.chargeReq || 1;
                  const isHighTierSkill = (asset.type === "Skill" && (asset.skillLevel || 1) >= 2 && chargeCost >= 2);
                  return { asset, rawDmg, netDmg, isLethal, chargeCost, isHighTierSkill };
              }).sort((a, b) => ((b.isLethal ? 1000 : 0) + b.netDmg * 10 - b.chargeCost * 8) - ((a.isLethal ? 1000 : 0) + a.netDmg * 10 - a.chargeCost * 8));

              if (diff === "EASY") {
                  const validEasyCounters = analyzedCounters.filter(c => c.netDmg > 0 && (!c.isHighTierSkill || c.isLethal));
                  if (validEasyCounters.length > 0 && Math.random() < 0.35) {
                      isCounter = true;
                      heroCounterAsset = validEasyCounters[0].asset;
                  }
              } else if (diff === "MEDIUM") {
                  const lethalChoice = analyzedCounters.find(c => c.isLethal);
                  const cheapWeaponChoice = analyzedCounters.find(c => !c.isHighTierSkill && c.netDmg >= 2);

                  if (isFreeCounter) {
                      isCounter = true;
                      heroCounterAsset = analyzedCounters[0].asset;
                  } else if (lethalChoice) {
                      isCounter = true;
                      heroCounterAsset = lethalChoice.asset;
                  } else if (cheapWeaponChoice && Math.random() < 0.50) {
                      isCounter = true;
                      heroCounterAsset = cheapWeaponChoice.asset;
                  } else {
                      isCounter = false;
                  }
              } else {
                  // HARD: Counterstrike Restraint, Threat Removal in Survival, & Charge Preservation
                  const isLowDamageIncoming = estimatedIncoming <= 3;
                  const lethalChoice = analyzedCounters.find(c => c.isLethal);
                  const efficientChoice = analyzedCounters.find(c => c.chargeCost <= 2 && c.netDmg >= 4 && !isLowDamageIncoming);

                  if (isFreeCounter) {
                      isCounter = true;
                      heroCounterAsset = analyzedCounters[0].asset;
                  } else if (lethalChoice) {
                      isCounter = true;
                      heroCounterAsset = lethalChoice.asset;
                  } else if ((defStageInfo.isSurvivalMode || defenderPlayer.hero.currentHealth <= 8) && analyzedCounters.some(c => c.netDmg >= 3)) {
                      isCounter = true;
                      heroCounterAsset = analyzedCounters[0].asset;
                  } else if (efficientChoice && Math.random() < 0.25) {
                      isCounter = true;
                      heroCounterAsset = efficientChoice.asset;
                  } else {
                      isCounter = false; // Tactically Hold the Line!
                  }
              }
          }
      } else {
          // Ally was attacked:
          if (rangeValid && (isFreeCounter || ((finalTargetUnit.charge || 0) >= (finalTargetUnit.chargeReq || 1) && !finalTargetUnit.isExhausted))) {
              const netCounterDmg = getEffectiveNetDamage(finalTargetUnit, defenderPlayer, attackerUnit, attackerPlayer);
              const isLethalOnAttacker = (netCounterDmg >= attackerUnit.currentHealth);
              const hasChargeHeir = (finalTargetType === 'bz') && defenderPlayer.bench.some(u => u && (u.charge || 0) < (u.chargeReq || 1));
              const protectInheritance = defProfile.protectChargeInheritance && !isLethalOnAttacker && netCounterDmg < 4 && (finalTargetUnit.charge || 0) >= 2 && hasChargeHeir;

              if (isFreeCounter) {
                  isCounter = true;
              } else if (netCounterDmg <= 0) {
                  isCounter = false;
              } else if (diff === "EASY") {
                  if (willDie && netCounterDmg > 0) isCounter = true;
                  else if (isLethalOnAttacker && Math.random() < 0.60) isCounter = true;
                  else isCounter = (Math.random() < 0.25);
              } else if (diff === "MEDIUM") {
                  if (willDie && netCounterDmg > 0) isCounter = true;
                  else if (isLethalOnAttacker) isCounter = true;
                  else if (netCounterDmg <= 1) isCounter = false;
                  else isCounter = (Math.random() < 0.15);
              } else {
                  // HARD:
                  // 1) Dying unit: Hold the Line if Charge Inheritance transfers >=2 Charge to an under-threshold Bench Ally!
                  //    Otherwise counter for last-gasp value.
                  // 2) Lethal counter: Always counter (removes attacker threat).
                  // 3) Survival threat: If defending Hero is in survival danger and counter deals >=4, weaken major attacker; otherwise Hold the Line!
                  if (willDie && netCounterDmg > 0 && !protectInheritance) {
                      isCounter = true;
                  } else if (isLethalOnAttacker) {
                      isCounter = true;
                  } else if (defStageInfo.isSurvivalMode && netCounterDmg >= 4 && !protectInheritance && (attackerUnit.charge || 0) >= 2) {
                      isCounter = true;
                  } else {
                      isCounter = false;
                  }
              }
          }
      }

      await executeStrikeResolution(aInfo, defenderPlayer, finalTargetType, finalTargetSlot, finalTargetUnit, isCounter, heroCounterAsset);
      return; 
  }

  const srcEl = getBoardCombatSlotElement(aInfo.playerIndex, aInfo.type, aInfo.slot);
  const origTgtEl = getBoardCombatSlotElement(defenderPlayer.index, tType, tSlot);
  const heroTgtEl = getBoardCombatSlotElement(defenderPlayer.index, 'hero', 0);

  let finalTargetType = tType;
  let finalTargetSlot = tSlot;
  let finalTargetUnit = tUnit;

  const updateDeclHudSub = () => {
    const sEl = document.getElementById('combat-decl-sub');
    if (sEl) {
      sEl.innerHTML = `<strong style="color:#38bdf8;">${aInfo.card.name}</strong> ➔ <strong style="color:${finalTargetType === 'hero' ? 'var(--gold)' : '#f43f5e'};">${finalTargetUnit.name}</strong> <span style="color:#94a3b8; font-size:0.76rem;">(Click any board card to inspect)</span>`;
    }
  };

  showCombatDeclarationOverlay(
    aInfo,
    defenderPlayer,
    tType,
    tSlot,
    tUnit,
    `⚔️ STRIKE ${(gameState.strikesUsed || 0) + 1} • DEFENDER DECLARATION`,
    ''
  );
  updateDeclHudSub();

  const c = document.getElementById('combat-decl-actions');
  const getClashChoice = (buttons) => {
      return new Promise(resolve => {
          c.innerHTML = "";
          buttons.forEach(btn => {
              const b = document.createElement('button');
              b.className = 'btn btn-primary'; b.innerText = btn.text;
              if(btn.bg) b.style.background = btn.bg;
              b.onclick = () => resolve(btn.value);
              if(btn.hoverHero) {
                  b.onmouseover = () => {
                    activeCombatDeclArrowCtx = { aInfo, defenderPlayer, tType: 'hero', tSlot: 0, tUnit: defenderPlayer.hero };
                    positionCombatDeclarationArrow(srcEl, heroTgtEl);
                  };
                  b.onmouseout = () => {
                    activeCombatDeclArrowCtx = { aInfo, defenderPlayer, tType: finalTargetType, tSlot: finalTargetSlot, tUnit: finalTargetUnit };
                    positionCombatDeclarationArrow(srcEl, getBoardCombatSlotElement(defenderPlayer.index, finalTargetType, finalTargetSlot));
                  };
              }
              c.appendChild(b);
          });
      });
  };

  let isMelee = (aInfo.card.attackType === "Melee");
  let isVanguard = (tType === 'bz' && tSlot === defenderPlayer.battleZone.findIndex(s => s !== null));
  gameState.pendingCombatDeclaration = { aInfo, defenderPlayer, tType, tSlot, tUnit };
  gameState.incomingStrikeCancelled = false;

  if (isMelee && isVanguard) {
      let step1Choice = await getClashChoice([
          { text: "Vanguard Block", value: "block" },
          { text: "Hero Intervene", value: "hero", hoverHero: true, bg: "#b45309" },
          { text: "⚡ Flash / Ability", value: "flash", bg: "#8b5cf6" }
      ]);
      
      if (step1Choice === "flash") {
          clearCombatDeclarationOverlay();
          await openFlashStackMenuAsync(defenderPlayer);
          if (gameState.incomingStrikeCancelled) {
              gameState.incomingStrikeCancelled = false;
              gameState.pendingCombatDeclaration = null;
              gameState.strikesUsed += 1; updateStrikePips();
              addLogEntry(`<strong style="color:#38bdf8;">Strike Cancelled:</strong> The incoming strike was cancelled — resolves without combat (Strike used).`);
              if (typeof showToast === 'function') showToast("Incoming strike cancelled!");
              renderAll();
              if (onlineSession.active) broadcastOnlineState();
              return;
          }
          if (!isStrikeAttackerAlive(aInfo)) {
              gameState.pendingCombatDeclaration = null;
              return await executeStrikeResolution(aInfo, defenderPlayer, tType, tSlot, tUnit, false, null, []);
          }
          return await promptDefenderDeclarationAsync(aInfo, defenderPlayer, tType, tSlot, tUnit);
      } else if (step1Choice === "hero") {
          finalTargetType = 'hero';
          finalTargetSlot = 0;
          finalTargetUnit = defenderPlayer.hero;
          activeCombatDeclArrowCtx = { aInfo, defenderPlayer, tType: 'hero', tSlot: 0, tUnit: defenderPlayer.hero };
          positionCombatDeclarationArrow(srcEl, heroTgtEl);
          updateDeclHudSub();
      } else {
          activeCombatDeclArrowCtx = { aInfo, defenderPlayer, tType: finalTargetType, tSlot: finalTargetSlot, tUnit: finalTargetUnit };
          positionCombatDeclarationArrow(srcEl, origTgtEl);
      }
  }

  let rangeValid = isCounterRangeValid(finalTargetUnit.attackType);
  let canCounter = false;
  let validCounters = [];
  const isFreeCounter = hasFreeCounterstrike(defenderPlayer);

  if (finalTargetType === 'hero') {
      if (!defenderPlayer.hero.isExhausted || isFreeCounter) {
          defenderPlayer.skills.forEach(s => {
              if (s && (s.charge || 0) >= (s.chargeReq || 1) && isCounterRangeValid(s.attackType)) validCounters.push({name: s.name, card: s});
          });
          if (validCounters.length > 0) canCounter = true;
      }
  } else {
      if (rangeValid && finalTargetUnit.charge >= (finalTargetUnit.chargeReq || 1) && !finalTargetUnit.isExhausted) {
          canCounter = true;
      }
  }

  let step2Buttons = [ { text: "Hold the Line", value: "hold" } ];
  if (canCounter) step2Buttons.push({ text: finalTargetType === 'hero' ? "Hero Counterstrike" : "Counterstrike", value: "counter", bg: "#10b981" });
  step2Buttons.push({ text: "⚡ Flash / Ability", value: "flash", bg: "#8b5cf6" });

  let step2Choice = await getClashChoice(step2Buttons);

  if (step2Choice === "flash") {
      clearCombatDeclarationOverlay();
      await openFlashStackMenuAsync(defenderPlayer);
      if (gameState.incomingStrikeCancelled) {
          gameState.incomingStrikeCancelled = false;
          gameState.pendingCombatDeclaration = null;
          gameState.strikesUsed += 1; updateStrikePips();
          addLogEntry(`<strong style="color:#38bdf8;">Strike Cancelled:</strong> The incoming strike was cancelled — resolves without combat (Strike used).`);
          if (typeof showToast === 'function') showToast("Incoming strike cancelled!");
          renderAll();
          if (onlineSession.active) broadcastOnlineState();
          return;
      }
      if (!isStrikeAttackerAlive(aInfo)) {
          gameState.pendingCombatDeclaration = null;
          return await executeStrikeResolution(aInfo, defenderPlayer, tType, tSlot, tUnit, false, null, []);
      }
      return await promptDefenderDeclarationAsync(aInfo, defenderPlayer, tType, tSlot, tUnit);
  }
  gameState.pendingCombatDeclaration = null;

  const promptDefenderCounterWeapons = async (defChar, counterAtkType) => {
      let chosenWeapons = [];
      if (defChar && defChar.equipment && defChar.equipment.length > 0) {
          for (const eq of defChar.equipment) {
              const isWeapon = Boolean(eq.attack || (eq.rangedAttack !== undefined && Number(eq.rangedAttack) > 0) || eq.powerModifier || (eq.equipmentType && eq.equipmentType.includes("Weapon")));
              const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
              const matchesAttackType = !eqAtkType || eqAtkType === counterAtkType;
              const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
              const isCharged = isFreeCounter || (eq.charge || 0) >= reqWCharge;
              if (isWeapon && matchesAttackType && isCharged) {
                  let bonusDesc = "";
                  if (eqAtkType === "Ranged" && eq.rangedAttack) bonusDesc = `+${eq.rangedAttack} Ranged Attack`;
                  else if (eq.attack && eq.powerModifier) bonusDesc = `+${eq.attack} Attack Die & +${eq.powerModifier} Power`;
                  else if (eq.attack) bonusDesc = `+${eq.attack} Attack Die`;
                  else if (eq.powerModifier || eq.power) bonusDesc = `+${eq.powerModifier || eq.power} Power`;
                  else bonusDesc = eq.abilities || "Weapon Bonus";

                  const chargeNote = isFreeCounter ? `FREE Counterstrike (0⚡ spent)` : `Spends ${reqWCharge}⚡`;
                  const useBonus = await showModalAsync(
                      isFreeCounter ? "Weapon Ready (Free Counterstrike)" : "Weapon Charged (Counterstrike)",
                      `<strong>${eq.name}</strong> (${eq.charge || 0}/${reqWCharge}⚡). Use Bonus on Counterstrike?<br><div style="margin-top:8px; font-size:0.85rem; color:var(--mana);">Bonus: <strong>${bonusDesc}</strong> (${chargeNote})</div>`,
                      [
                          { text: "Yes, Use Bonus", value: true, color: "#10b981" },
                          { text: "No", value: false }
                      ]
                  );
                  if (useBonus) {
                      chosenWeapons.push(eq);
                      addLogEntry(`Using weapon bonus on counterstrike: <strong>${eq.name}</strong> (${bonusDesc}).`);
                  }
              }
          }
      }
      return chosenWeapons;
  };

  if (step2Choice === "hold") {
      clearCombatDeclarationOverlay();
      if (onlineSession.active && onlineSession.role !== 'HOST') {
        sendOnlineBroadcast({
          type: 'CLIENT_ACTION',
          action: 'defenderDecision',
          playerIndex: onlineSession.myPlayerIndex,
          aInfo: aInfo,
          finalTargetType: finalTargetType,
          finalTargetSlot: finalTargetSlot,
          isCounter: false,
          heroCounterAsset: null,
          defActiveWeapons: []
        });
        return;
      }
      await executeStrikeResolution(aInfo, defenderPlayer, finalTargetType, finalTargetSlot, finalTargetUnit, false, null, []);
  } else if (step2Choice === "counter") {
      if (finalTargetType === 'hero') {
          clearCombatDeclarationOverlay();
          let assetOpts = validCounters.map(vc => ({ text: `Use ${vc.name}`, value: vc.card }));
          assetOpts.push({ text: "Cancel", value: null });
          let asset = await showModalAsync("Counter Asset", "Select skill to counterstrike with:", assetOpts);
          if (asset) {
              const defActiveWeapons = await promptDefenderCounterWeapons(defenderPlayer.hero, asset.attackType || "Melee");
              if (onlineSession.active && onlineSession.role !== 'HOST') {
                sendOnlineBroadcast({
                  type: 'CLIENT_ACTION',
                  action: 'defenderDecision',
                  playerIndex: onlineSession.myPlayerIndex,
                  aInfo: aInfo,
                  finalTargetType: finalTargetType,
                  finalTargetSlot: finalTargetSlot,
                  isCounter: true,
                  heroCounterAsset: asset,
                  defActiveWeapons: defActiveWeapons
                });
                return;
              }
              await executeStrikeResolution(aInfo, defenderPlayer, finalTargetType, finalTargetSlot, finalTargetUnit, true, asset, defActiveWeapons);
          } else {
              await promptDefenderDeclarationAsync(aInfo, defenderPlayer, tType, tSlot, tUnit);
          }
      } else {
          clearCombatDeclarationOverlay();
          const defActiveWeapons = await promptDefenderCounterWeapons(finalTargetUnit, finalTargetUnit.attackType || "Melee");
          if (onlineSession.active && onlineSession.role !== 'HOST') {
            sendOnlineBroadcast({
              type: 'CLIENT_ACTION',
              action: 'defenderDecision',
              playerIndex: onlineSession.myPlayerIndex,
              aInfo: aInfo,
              finalTargetType: finalTargetType,
              finalTargetSlot: finalTargetSlot,
              isCounter: true,
              heroCounterAsset: null,
              defActiveWeapons: defActiveWeapons
            });
            return;
          }
          await executeStrikeResolution(aInfo, defenderPlayer, finalTargetType, finalTargetSlot, finalTargetUnit, true, null, defActiveWeapons);
      }
  }
}

async function executeFlashSelectionChoice(matchingActs) {
  const fs = gameState.flashSelectionState;
  if (!fs) return;
  const { player, resolve, temporarilyRenderedHand } = fs;
  gameState.flashSelectionState = null;
  clearFlashSelectionHighlights();
  const banner = document.getElementById('targeting-banner');
  if (banner) banner.style.display = 'none';

  let chosen = matchingActs[0];
  if (matchingActs.length > 1) {
    const modalActs = matchingActs.map((a, i) => ({ text: a.text, value: i }));
    modalActs.push({ text: "Cancel", value: -1 });
    const picked = await showModalAsync("Select Ability", "Choose which ability to activate:", modalActs);
    if (picked === -1 || picked === undefined || picked === null) {
      if (temporarilyRenderedHand) renderHand();
      if (resolve) resolve();
      return;
    }
    chosen = matchingActs[picked];
  }

  try {
    if (chosen.actionType === 'flash') {
      await promptPlayFlash(player, chosen.idx);
    } else {
      await window.activateSpecificAbility(player.index, chosen.zone, chosen.slot, chosen.abIdx, chosen.eqIdx);
    }
  } finally {
    if (temporarilyRenderedHand) renderHand();
    if (resolve) resolve();
  }
}

async function openFlashStackMenuAsync(player) {
  if (player && player.index !== undefined && gameState.players && gameState.players[player.index]) {
      player = gameState.players[player.index];
  }
  let acts = [];
  (player.hand || []).forEach((c, idx) => {
      if (!c) return;
      const isFlash = c.type === "Flash" || String(c.id || "").startsWith("Flash_") || c.subtype === "Item" || c.subtype === "Event";
      if (!isFlash) return;
      const isItem = c.subtype === "Item" || (c.subtype !== "Event" && c.goldCost !== undefined);
      const isEvent = c.subtype === "Event" || (c.subtype !== "Item" && c.manaCost !== undefined && c.goldCost === undefined);
      const reqGold = Number(c.goldCost) || 0;
      const reqMana = Number(c.manaCost) || 0;
      const canAfford = isItem
          ? (player.gold >= reqGold)
          : (isEvent ? (player.manaPool >= reqMana) : (player.gold >= reqGold && player.manaPool >= reqMana));
      if (canAfford) {
          const costLabel = isItem ? ` (${reqGold}G)` : ` (${reqMana}M)`;
          acts.push({ text: "[Flash] " + c.name + costLabel, actionType: 'flash', idx: idx });
      }
  });

  const zones = [
      { name: 'hero', cards: [player.hero] }, 
      { name: 'bz', cards: player.battleZone },
      { name: 'bench', cards: player.bench }, 
      { name: 'skill', cards: player.skills || [] },
      { name: 'synergy', cards: player.synergies || [] },
      { name: 'equip', cards: player.hero.equipment || [] }
  ];

  player.battleZone.forEach((ally, bzSlot) => {
      if (ally && ally.equipment && ally.equipment.length > 0) {
          ally.equipment.forEach((eq, eqIdx) => {
              zones.push({ name: 'allyEquip', cards: [eq], parentSlot: bzSlot, eqIdx: eqIdx, parentAlly: ally });
          });
      }
  });

  zones.forEach(zone => {
      zone.cards.forEach((c, slotIdx) => {
          if (!c) return;
          if ((!c.mechanics || !c.mechanics.activatedAbilities || c.mechanics.activatedAbilities.length === 0) && typeof inferMechanicsFromCardData === 'function') {
              const inf = inferMechanicsFromCardData(c.type, c, null);
              if (inf && inf.activatedAbilities && inf.activatedAbilities.length > 0) {
                  if (!c.mechanics) c.mechanics = {};
                  c.mechanics.activatedAbilities = inf.activatedAbilities;
              }
          }
          if (c.mechanics && c.mechanics.activatedAbilities) {
              c.mechanics.activatedAbilities.forEach((ab, abIdx) => {
                  const cost = ab.cost || {};
                  let canAfford = true;
                  if (cost.mana && player.manaPool < cost.mana) canAfford = false;
                  if (cost.gold && player.gold < cost.gold) canAfford = false;
                  if (cost.exhaust && (c.type === "Hero" ? player.hero.isExhausted : c.isExhausted)) canAfford = false;
                  if (cost.exhaustHero && player.hero && player.hero.isExhausted) canAfford = false;
                  if (cost.oncePerTurn && c.usedThisTurn) canAfford = false;
                  if (cost.maxUsesPerTurn && (c.usesThisTurn || 0) >= cost.maxUsesPerTurn) canAfford = false;
                  if (cost.phase) {
                      const reqP = String(cost.phase).toLowerCase();
                      if (!reqP.includes("combat") && !reqP.includes("clash") && reqP !== "any" && reqP !== "anytime" && reqP !== "flash" && reqP !== "reaction") {
                          canAfford = false;
                      }
                  }
                  if (cost.exhaust && c.type !== "Hero" && c.chargeReq !== undefined && (c.charge || 0) < c.chargeReq) canAfford = false;
                  if (cost.requiresStrikesUsed && (gameState.strikesUsed || 0) < cost.requiresStrikesUsed) canAfford = false;
                  if (cost.sacrificeStrike && (gameState.strikesUsed || 0) >= gameState.maxStrikes) canAfford = false;
                  if (cost.maxSpend && player.manaPool < (cost.mana || 1)) canAfford = false;
                  if (cost.discard) {
                      const count = (player.hand || []).filter(h => h.type === cost.discard.type).length;
                      if (count < (cost.discard.count || 1)) canAfford = false;
                  }
                  
                  if (canAfford) {
                      let costStr = cost.mana ? `${cost.mana}M` : (cost.gold ? `${cost.gold}G` : (cost.exhaust ? `Exhaust` : `Free`));
                      acts.push({ 
                          text: `[Ability] ${c.name} (${costStr})`, 
                          actionType: 'ability', 
                          zone: zone.name, 
                          slot: zone.parentSlot !== undefined ? zone.parentSlot : slotIdx, 
                          abIdx: abIdx,
                          eqIdx: zone.eqIdx 
                      });
                  }
              });
          }
      });
  });

  if (acts.length === 0) { showToast("No playable Flash cards or Abilities."); return; }

  const renderedHandIdx = (onlineSession.active) ? getLocalPlayerIndex() : getBottomPrimaryIndex();
  const temporarilyRenderedHand = (player.index !== renderedHandIdx) && acts.some(a => a.actionType === 'flash');
  if (temporarilyRenderedHand) {
    renderHand(player.index);
  }

  return new Promise(resolve => {
    gameState.flashSelectionState = { player, acts, resolve, temporarilyRenderedHand };

    clearFlashSelectionHighlights();
    const previewEl = document.getElementById('targeting-card-preview');
    if (previewEl) {
      previewEl.innerHTML = `<div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; font-size:2rem; background:rgba(139,92,246,0.2); border:2px solid #a855f7; border-radius:8px; color:#e9d5ff;">⚡</div>`;
    }
    const textEl = document.getElementById('targeting-text');
    if (textEl) textEl.innerText = "⚡ Select a Card with an Ability or a Flash Card";
    const abEl = document.getElementById('targeting-ability');
    if (abEl) abEl.innerText = "Click any highlighted card on your board or Flash card in your hand, or click Cancel to return to the strike.";
    const banner = document.getElementById('targeting-banner');
    if (banner) banner.style.display = 'flex';

    const domPrx = getPlayerDomPrefix(player.index);
    const bzPrx = getPlayerBoardZonePrefix(player.index);

    acts.forEach(act => {
      if (act.actionType === 'flash') {
        const handEl = document.getElementById(`p1-hand-card-${act.idx}`);
        if (handEl) handEl.classList.add('flash-ability-highlight');
      } else {
        let slotId = null;
        if (act.zone === 'hero') slotId = `${domPrx}-hero-slot`;
        else if (act.zone === 'bz' || act.zone === 'allyEquip') slotId = `${bzPrx}-bz-${act.slot}`;
        else if (act.zone === 'bench') slotId = `${bzPrx}-bench-${act.slot}`;
        else if (act.zone === 'skill') slotId = `${domPrx}-skill-${act.slot}`;
        else if (act.zone === 'synergy') slotId = `${domPrx}-synergy-${act.slot}`;
        else if (act.zone === 'equip') slotId = `${domPrx}-equip-${act.slot}`;
        if (slotId) {
          const el = document.getElementById(slotId);
          if (el) el.classList.add('flash-ability-highlight');
        }
      }
    });
  });
}

function findLiveAttackerCard(aInfo) {
  if (!aInfo || !gameState || !gameState.players) return null;
  const p = gameState.players[aInfo.playerIndex];
  if (!p || p.isEliminated) return null;
  const orig = aInfo.card;
  const origId = orig && orig.instanceId;
  if (aInfo.type === 'hero') {
    return (p.hero && p.hero.currentHealth > 0) ? p.hero : null;
  }
  if (aInfo.type === 'skill') {
    if (!p.hero || p.hero.currentHealth <= 0 || !p.skills) return null;
    if (origId) {
      const byId = p.skills.find(s => s && s.instanceId === origId);
      if (byId) return byId;
    }
    if (orig && p.skills.includes(orig)) return orig;
    return (!orig && p.skills[aInfo.slot]) ? p.skills[aInfo.slot] : null;
  }
  const zoneArr = (aInfo.type === 'bench') ? p.bench : p.battleZone;
  if (!zoneArr) return null;
  if (origId) {
    const idx = zoneArr.findIndex(u => u && u.instanceId === origId);
    if (idx !== -1) {
      aInfo.slot = idx;
      return zoneArr[idx].currentHealth > 0 ? zoneArr[idx] : null;
    }
    return null;
  }
  if (orig) {
    const idx = zoneArr.indexOf(orig);
    if (idx !== -1) {
      aInfo.slot = idx;
      return orig.currentHealth > 0 ? orig : null;
    }
    return null;
  }
  const bySlot = zoneArr[aInfo.slot];
  return (bySlot && bySlot.currentHealth > 0) ? bySlot : null;
}

function isStrikeAttackerAlive(aInfo) {
  if (!aInfo || aInfo._attackerDefeated) return false;
  return Boolean(findLiveAttackerCard(aInfo));
}

function resolveLiveAttackerInfo(aInfo) {
  if (!aInfo || !gameState || !gameState.players) return aInfo;
  const liveCard = findLiveAttackerCard(aInfo);
  if (liveCard) {
    aInfo.card = liveCard;
    aInfo._attackerDefeated = false;
  } else {
    aInfo._attackerDefeated = true;
  }
  return aInfo;
}

async function executeStrikeResolution(aInfo, defenderPlayer, tType, tSlot, tUnit, isCounter, heroCounterAsset, defActiveWeapons = null) {
  clearCombatDeclarationOverlay();
  aInfo = resolveLiveAttackerInfo(aInfo);
  const attackerPlayer = gameState.players[aInfo.playerIndex];
  const attacker = aInfo.card;
  gameState.strikesUsed += 1; updateStrikePips();
  const strikeNum = gameState.strikesUsed;

  if (aInfo._attackerDefeated || !attacker || (attacker.currentHealth !== undefined && attacker.currentHealth <= 0)) {
    const attackerName = attacker ? attacker.name : 'Attacker';
    addLogEntry(`<strong style="color:#f59e0b;">Strike Fizzled:</strong> ${attackerName} was defeated before the clash — strike resolves without combat (Strike used).`);
    if (typeof showToast === 'function') showToast(`${attackerName} was defeated before striking!`);
    renderAll();
    if (onlineSession.active) broadcastOnlineState();
    return;
  }

  let interventionText = "";
  if (tType === 'hero' && attacker.attackType === 'Melee' && defenderPlayer.battleZone.some(s => s !== null)) {
      interventionText = " intervening and";
  }

  let msg = "";
  if (tType === 'hero') {
      msg = `${defenderPlayer.hero.name} is${interventionText} ${isCounter ? 'counterstriking!' : 'holding the line!'}`;
      addLogEntry(`<strong style="color:var(--gold);">${msg}</strong>`);
  } else {
      msg = `${tUnit.name} is ${isCounter ? 'counterstriking!' : 'holding the line!'}`;
      addLogEntry(`<strong style="color:var(--mana);">${msg}</strong>`);
  }

  const usedFreeCounterstrike = Boolean(isCounter && tType === 'hero' && hasFreeCounterstrike(defenderPlayer));
  let resolvedDefWeapons = defActiveWeapons;
  if (isCounter && !resolvedDefWeapons) {
    const counterActor = (tType === 'hero' && heroCounterAsset) ? heroCounterAsset : tUnit;
    const counterChar = (tType === 'hero') ? defenderPlayer.hero : tUnit;
    const counterAtkType = counterActor.attackType || "Melee";
    if (defenderPlayer.isAI) {
      resolvedDefWeapons = (counterChar.equipment || []).filter(eq => {
        const isWeapon = Boolean(eq.attack || (eq.rangedAttack !== undefined && Number(eq.rangedAttack) > 0) || eq.powerModifier || (eq.equipmentType && eq.equipmentType.includes("Weapon")));
        const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
        const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
        return isWeapon && (!eqAtkType || eqAtkType === counterAtkType) && (usedFreeCounterstrike || (eq.charge || 0) >= reqWCharge);
      });
    } else {
      resolvedDefWeapons = [];
    }
  }

  if (usedFreeCounterstrike && defenderPlayer.hero) {
    delete defenderPlayer.hero.persistent_freeCounterstrike;
    delete defenderPlayer.hero.temp_freeCounterstrike;
    addLogEntry(`<strong style="color:#a855f7;">Free Counterstrike!</strong> ${defenderPlayer.hero.name}'s counterstrike costs 0 Charge and does not exhaust!`);
  }

  currentClash = {
     aInfo, defenderPlayer, tType, tSlot, tUnit, isCounter, heroCounterAsset, strikeNum,
     defActiveWeapons: resolvedDefWeapons || [],
     usedFreeCounterstrike,
     attackerPlayer, attacker, effectiveDef: 0, isPierced: false,
     atkDamage: 0, defDamage: 0, atkHit: true, isCrit: false,
     evaded: false, finalDamage: 0, breakthrough: 0
  };

  // Force modal acknowledgment in online matches (skip redundant prompt for the Defender who just declared) or human vs AI
  if (onlineSession.active) {
      sendOnlineBroadcast({
        type: 'UI_DEFENDER_RESPONSE',
        msg: msg,
        aInfo: aInfo,
        defenderPlayerIndex: defenderPlayer.index,
        tType: tType,
        tSlot: tSlot,
        isCounter: isCounter,
        heroCounterAsset: heroCounterAsset,
        defActiveWeapons: resolvedDefWeapons,
        strikeNum: strikeNum
      });
      if (!isLocalPlayer(defenderPlayer.index)) {
        await showModalAsync("Defender Response", `<div style="text-align:center; font-size:1.2rem; padding: 10px;">${msg}</div>`, [{ text: "Enter Clash Arena", value: true }]);
      }
  } else if (defenderPlayer.isAI && !attackerPlayer.isAI) {
      if (gameState.gameMode === "TUTORIAL") {
          let tutDeclMsg = `
              <div style="text-align:left; font-size:0.95rem; line-height:1.5; padding: 6px 10px;">
                  <h4 style="color:var(--gold); margin:0 0 8px; font-size:1.15rem;">🛡️ The Declaration Lock & Defender Response</h4>
                  <p style="margin-bottom:8px;">When a Strike is declared, the defender enters <strong>The Declaration Lock</strong> and chooses their response before dice are rolled:</p>
                  <ul style="margin:0 0 10px 20px; font-size:0.9rem;">
                      <li><strong>Option A: Hold the Line (Defend Only)</strong> — Costs 0 Charge. The defender relies solely on their Defense stat and deals no damage, saving their Charge for future turns.</li>
                      <li><strong>Option B: Counterstrike (Optional!)</strong> — Retaliate simultaneously. <em>Counterstriking is never mandatory</em> — it is an active tactical choice!</li>
                  </ul>
                  <div style="background:rgba(255,255,255,0.07); border-left:3px solid var(--accent); padding:8px 12px; margin-bottom:10px; border-radius:4px; font-size:0.9rem;">
                      <strong style="color:var(--accent);">⚡ Golden Rule of Charge Depletion:</strong><br>
                      • <strong>Striking on your turn does NOT deplete Charge!</strong> (Bastion Defender keeps her 1 Charge⚡).<br>
                      • <strong>Counterstriking DOES deplete Charge!</strong> (Gladeweaver spends her 1 Charge⚡ to retaliate, dropping to 0⚡).
                  </div>
                  <p style="margin:0; font-weight:bold; color:var(--mana);">Enemy Gladeweaver has elected to Counterstrike!</p>
              </div>
          `;
          await showModalAsync("Defender Response — The Declaration Lock", tutDeclMsg, [{ text: "Enter Clash Arena", value: true }]);
      } else {
          await showModalAsync("Defender Response", `<div style="text-align:center; font-size:1.2rem; padding: 10px;">${msg}</div>`, [{ text: "Enter Clash Arena", value: true }]);
      }
  } else if (defenderPlayer.isAI && attackerPlayer.isAI) {
      showToast(msg);
  }

  await dispatchGlobalHook('onStrikeDeclared', { triggerPlayer: attackerPlayer, strikeCount: strikeNum, aInfo: aInfo });

  if (isCounter) {
      const counterActor = (tType === 'hero' && heroCounterAsset) ? heroCounterAsset : tUnit;
      const counterType = (tType === 'hero' && heroCounterAsset) ? (heroCounterAsset.type === 'Skill' ? 'skill' : 'equipment') : 'ally';
      const counterSlot = (tType === 'hero' && heroCounterAsset) ? defenderPlayer.skills.indexOf(heroCounterAsset) : tSlot;
      const counterAInfo = { card: counterActor, type: counterType, slot: counterSlot, playerIndex: defenderPlayer.index, isCounter: true };
      await dispatchGlobalHook('onStrikeDeclared', { triggerPlayer: defenderPlayer, strikeCount: strikeNum, aInfo: counterAInfo, isCounter: true });
  }

  if (gameState.irithTokenSpawned) {
      const token = gameState.irithTokenSpawned;
      delete gameState.irithTokenSpawned;

      const tokenSlot = attackerPlayer.battleZone.indexOf(token);
      const tokenAInfo = {
          playerIndex: attackerPlayer.index,
          zone: "battleZone",
          slot: tokenSlot !== -1 ? tokenSlot : 0,
          card: token,
          type: "ally"
      };

      // Store Irith's original attack for mandatory follow-up right after token clash resolves
      gameState.pendingIrithFollowUp = {
          originalAInfo: aInfo,
          defenderPlayer: defenderPlayer,
          tType: tType,
          tSlot: tSlot,
          tUnit: tUnit
      };

      // Swap attacker in clash to the newly summoned token!
      currentClash.aInfo = tokenAInfo;
      currentClash.attacker = token;
      addLogEntry(`<strong>${token.name}</strong> strikes first against ${tType === 'hero' ? defenderPlayer.hero.name : tUnit.name}! Irith must strike after.`);
  }

  const defUnit = (tType === 'hero') ? defenderPlayer.hero : tUnit;
  let effectiveDef = getStat(defUnit, "defense", defenderPlayer);

  let isPierced = checkKeyword(currentClash.attacker, attackerPlayer, "piercing") || (currentClash.aInfo.type === 'skill' && checkKeyword(attackerPlayer.hero, attackerPlayer, "piercing"));
  let hasPierceProof = checkKeyword(defUnit, defenderPlayer, "pierceProof");
  if (isPierced && !hasPierceProof) effectiveDef = 0;
  else if (isPierced && hasPierceProof) isPierced = false;

  currentClash.effectiveDef = effectiveDef;
  currentClash.isPierced = isPierced;

  if (!isStrikeAttackerAlive(currentClash.aInfo)) {
      const clashModal = document.getElementById('clash-modal');
      if (clashModal) clashModal.style.display = 'none';
      const attackerName = currentClash.attacker ? currentClash.attacker.name : 'Attacker';
      addLogEntry(`<strong style="color:#f59e0b;">Strike Fizzled:</strong> ${attackerName} was defeated before the clash — strike resolves without combat (Strike used).`);
      currentClash = null;
      renderAll();
      if (onlineSession.active) broadcastOnlineState();
      return;
  }

  renderClashScreen();
}

function updateClashHPBars() {
  if (!currentClash) return;
  const aUnit = currentClash.aInfo.type === 'skill' ? currentClash.attackerPlayer.hero : currentClash.attacker;
  const dUnit = currentClash.tUnit;
  const aMax = aUnit.maxHealth || aUnit.health; const dMax = dUnit.maxHealth || dUnit.health;
  
  const aEl = document.getElementById('clash-a-fill');
  if(aEl) { aEl.style.width = Math.max(0, (aUnit.currentHealth / aMax) * 100) + '%'; document.getElementById('clash-a-hp').innerText = `${aUnit.currentHealth} / ${aMax}`; }
  const dEl = document.getElementById('clash-d-fill');
  if(dEl) { dEl.style.width = Math.max(0, (dUnit.currentHealth / dMax) * 100) + '%'; document.getElementById('clash-d-hp').innerText = `${dUnit.currentHealth} / ${dMax}`; }
}

function renderClashScreen() {
  const modal = document.getElementById('clash-modal');
  document.getElementById('clash-strike-num').innerText = "STRIKE " + currentClash.strikeNum;
  const aUnit = currentClash.aInfo.type === 'skill' ? currentClash.attackerPlayer.hero : currentClash.attacker;
  const dUnit = currentClash.tUnit;

  const aCardHTML = `<div class="fc-container" style="width:325px; margin:0; padding:8px; box-shadow:0 8px 30px rgba(0,0,0,0.7);">${generateFullCardView(currentClash.attacker, currentClash.attackerPlayer, currentClash.aInfo.type, currentClash.aInfo.slot, false, "COMBAT", true)}</div>`;
  const dCardHTML = `<div class="fc-container" style="width:325px; margin:0; padding:8px; box-shadow:0 8px 30px rgba(0,0,0,0.7);">${generateFullCardView(dUnit, currentClash.defenderPlayer, currentClash.tType, currentClash.tSlot, false, "COMBAT", true)}</div>`;

  const formatEquipBanner = (weapons) => {
    if (!Array.isArray(weapons) || weapons.length === 0) return "";
    const labels = weapons.map(eq => {
      if (!eq) return null;
      const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
      if (eqAtkType === "Ranged" && eq.rangedAttack) return `${eq.name} (+${eq.rangedAttack} Ranged)`;
      if (eq.attack && eqAtkType !== "Ranged") return `${eq.name} (+${eq.temp_overrideAttackDie || eq.attack})`;
      const pMod = eq.powerModifier !== undefined ? eq.powerModifier : eq.power;
      if (pMod) return `${eq.name} (Bonus +${pMod} POW)`;
      return eq.name;
    }).filter(Boolean);
    return labels.length > 0 ? `<div class="clash-equip-bonus-banner">⚔️ Using Equipment Bonus: ${labels.join(' • ')}</div>` : "";
  };
  const aEquipBanner = formatEquipBanner(currentClash.aInfo.activeWeapons);
  const dEquipBanner = formatEquipBanner(currentClash.defActiveWeapons);

  document.getElementById('clash-attacker-col').innerHTML = `<h3 style="color:var(--mana);">${aUnit.name}</h3><div class="clash-card-wrapper">${aCardHTML}</div>${aEquipBanner}<div class="clash-hp-bar"><div class="clash-hp-fill" id="clash-a-fill"></div><div class="clash-hp-text" id="clash-a-hp"></div></div>`;
  document.getElementById('clash-defender-col').innerHTML = `<h3 style="color:var(--health);">${dUnit.name}</h3><div class="clash-card-wrapper">${dCardHTML}</div>${dEquipBanner}<div class="clash-hp-bar"><div class="clash-hp-fill" id="clash-d-fill"></div><div class="clash-hp-text" id="clash-d-hp"></div></div>`;

  updateClashHPBars();
  const clashLogEl = document.getElementById('clash-log');
  if (clashLogEl) {
    clashLogEl.innerHTML = (Array.isArray(currentClash._logChunks) && currentClash._logChunks.length > 0)
      ? currentClash._logChunks.join('')
      : "";
  }
  let atkDie = (currentClash.attacker.temp_overrideAttackValue !== undefined && currentClash.attacker.temp_overrideAttackValue !== null)
    ? String(currentClash.attacker.temp_overrideAttackValue)
    : (currentClash.attacker.temp_overrideAttackDie || currentClash.attacker.attack || "D4");
  if (currentClash.attacker.mechanics && currentClash.attacker.mechanics.staticModifiers) {
      for (let mod of currentClash.attacker.mechanics.staticModifiers) {
          if (mod.effect && mod.effect.action === "overrideAttackDie" && evaluateCondition(mod.condition, currentClash.attacker, { triggerPlayer: currentClash.attackerPlayer })) {
              atkDie = mod.effect.value;
          }
      }
  }
  if (currentClash.attacker.attackType === "Ranged") atkDie = "D20";
          
  const clashActsEl = document.getElementById('clash-actions');
  if (clashActsEl) clashActsEl.innerHTML = "";

  if (currentClash.attackerPlayer.isAI) {
    if (clashActsEl) {
      clashActsEl.innerHTML = `
        <div style="text-align:center; padding:12px; color:#38bdf8; font-size:1.05rem; font-weight:bold;">
          🎲 ${currentClash.attackerPlayer.name} is rolling...
        </div>
      `;
    }
    setTimeout(rollClashAttacker, 50);
  } else if (onlineSession.active && !isLocalPlayer(currentClash.attackerPlayer.index)) {
    document.getElementById('clash-actions').innerHTML = `
      <div style="text-align:center; padding:12px; color:#38bdf8; font-size:1.1rem; font-weight:bold; background:rgba(15,23,42,0.85); border:1px solid #38bdf8; border-radius:8px;">
        <span style="display:inline-block; animation:spin 1s linear infinite; margin-right:8px;">⏳</span> Waiting for ${currentClash.attackerPlayer.name} to roll attack...
      </div>
    `;
  } else { 
    document.getElementById('clash-actions').innerHTML = `
      <div style="display:flex; gap:10px; width:100%; justify-content:center; align-items:center;">
        <button class="btn btn-secondary" style="background:#8b5cf6; color:#fff; font-weight:bold; padding:12px 18px;" onclick="triggerAttackerClashFlash()">⚡ Flash / Ability</button>
        <button class="dice-btn" onclick="rollClashAttacker()">🎲 Roll Attack (${atkDie})</button>
      </div>
    `; 
  }
  modal.style.display = 'flex';
  if (currentClash._phaseState === 'post_attack') {
    updateClashPostAttackActions();
  } else if (currentClash._phaseState === 'post_counter') {
    const acts = document.getElementById('clash-actions');
    if (acts) {
      const isOnlineHostAI = Boolean(onlineSession.active && onlineSession.role === 'HOST' && currentClash.attackerPlayer?.isAI);
      if (onlineSession.active && !isLocalPlayer(currentClash.attackerPlayer.index) && !isOnlineHostAI) {
        acts.innerHTML = `<div style="text-align:center; padding:12px; color:#94a3b8; font-size:1.05rem; font-weight:bold;">Waiting for ${currentClash.attackerPlayer.name} to resolve strike...</div>`;
      } else if (isOnlineHostAI) {
        acts.innerHTML = `<div style="text-align:center; padding:12px; color:#38bdf8; font-size:1.05rem; font-weight:bold;">🤖 ${currentClash.attackerPlayer.name} is resolving strike...</div>`;
        setTimeout(() => { if (currentClash) resolveClashDamage(); }, 1100);
      } else {
        acts.innerHTML = `<button class="btn btn-primary" onclick="this.disabled=true; resolveClashDamage()">Resolve Strike</button>`;
      }
    }
  } else if (currentClash._phaseState === 'resolved') {
    renderClashResolvedActions();
  }
  if (typeof onTutorialAction === 'function') onTutorialAction('CLASH_OPENED', { currentClash });
}

async function triggerAttackerClashFlash() {
  if (!currentClash) return;
  const modal = document.getElementById('clash-modal');
  if (modal) modal.style.display = 'none';
  await openFlashStackMenuAsync(currentClash.attackerPlayer);
  if (modal) modal.style.display = 'flex';
  if (!isStrikeAttackerAlive(currentClash.aInfo)) {
      const clashModal = document.getElementById('clash-modal');
      if (clashModal) clashModal.style.display = 'none';
      const attackerName = currentClash.attacker ? currentClash.attacker.name : 'Attacker';
      addLogEntry(`<strong style="color:#f59e0b;">Strike Fizzled:</strong> ${attackerName} was defeated before the clash — strike resolves without combat (Strike used).`);
      currentClash = null;
      renderAll();
      if (onlineSession.active) broadcastOnlineState();
      return;
  }

  renderClashScreen();
}
function checkKeyword(card, player, keyword) {
   if (!card) return false;
   const kw = keyword.toLowerCase();
   const isProt = (kw === "protection" || kw === "protectionfromenemyabilities" || kw === "cannotbethetargetof" || kw === "cannot be the target of");
   const isProtRanged = (kw === "protectionfromranged");
   if (card["temp_" + keyword] || card["temp_" + kw] || card["strikeTemp_" + keyword] || card["strikeTemp_" + kw] || card["persistent_" + keyword] || card["persistent_" + kw] || card["untilNextTurn_" + keyword] || card["untilNextTurn_" + kw]) return true;
   if ((isProt || isProtRanged) && (card.untilNextTurn_protectionFromRangedOrAbility || card.temp_protectionFromRangedOrAbility || card.persistent_protectionFromRangedOrAbility)) return true;
   if (isProt && (card.protection || card.protectionFromEnemyAbilities || card.temp_protection || card.temp_protectionFromEnemyAbilities)) return true;
   if (player && player.isCursed && kw === "disadvantage") return true;

   const matchesKw = (val) => {
       if (!val) return false;
       const v = String(val).toLowerCase();
       if (v === kw) return true;
       if ((isProt || isProtRanged) && v === "protectionfromrangedorability") return true;
       if (isProt && (v === "protection" || v === "protectionfromenemyabilities" || v.includes("protection") || v.includes("cannot be the target of"))) return true;
       return false;
   };

   let hasKw = false;
   if (card.mechanics && card.mechanics.staticModifiers) {
       card.mechanics.staticModifiers.forEach(mod => {
           if (mod.effect && mod.effect.action === "grantKeyword" && matchesKw(mod.effect.value)) {
               if (evaluateCondition(mod.condition, card, { triggerPlayer: player })) {
                   if (!mod.effect.target || mod.effect.target === "self" || mod.effect.target === "selfEquippedCharacter") {
                       hasKw = true;
                   }
               }
           }
       });
   }
   if (hasKw) return true;

   if (kw === "overreach" && card.mechanics && card.mechanics.passiveAbilities) {
       card.mechanics.passiveAbilities.forEach(ab => {
           if (ab && ab.trigger === "onStrikeDeclared" && ab.effect && ab.effect.action === "grantKeyword" && matchesKw(ab.effect.value)) {
               if (evaluateCondition(ab.condition, card, { triggerPlayer: player })) {
                   if (!ab.effect.target || ab.effect.target === "self" || ab.effect.target === "selfEquippedCharacter") {
                       hasKw = true;
                   }
               }
           }
       });
       if (hasKw) return true;
   }

   if (card.type === "Hero") {
       player.skills.forEach(sk => {
           if (sk && sk.mechanics && sk.mechanics.staticModifiers) {
               const isUsingThisSkill = Boolean(
                   currentClash && (
                       (currentClash.aInfo && currentClash.aInfo.type === 'skill' && currentClash.attacker === sk && currentClash.attackerPlayer === player) ||
                       (currentClash.isCounter && currentClash.heroCounterAsset === sk && currentClash.defenderPlayer === player)
                   )
               );
               if (isUsingThisSkill) {
                   sk.mechanics.staticModifiers.forEach(mod => {
                       if (mod.effect && mod.effect.action === "grantKeyword" && matchesKw(mod.effect.value) && (mod.effect.target === "selfEquippedCharacter" || mod.effect.target === "self")) {
                           if (evaluateCondition(mod.condition, sk, { triggerPlayer: player })) hasKw = true;
                       }
                   });
               }
           }
       });
       player.synergies.forEach(syn => {
           if (syn && syn.mechanics && syn.mechanics.staticModifiers) {
               syn.mechanics.staticModifiers.forEach(mod => {
                   if (mod.effect && mod.effect.action === "grantKeyword" && matchesKw(mod.effect.value) && (mod.effect.target === "hero" || mod.effect.target === "selfHero" || mod.effect.target === "selfEquippedCharacter")) {
                       if (evaluateCondition(mod.condition, syn, { triggerPlayer: player })) hasKw = true;
                   }
               });
           }
       });
   }

   if (card.equipment) {
       const inClashAsAttacker = currentClash && currentClash.aInfo && currentClash.attackerPlayer === player && Array.isArray(currentClash.aInfo.activeWeapons);
       const inClashAsDefender = currentClash && currentClash.isCounter && currentClash.defenderPlayer === player && Array.isArray(currentClash.defActiveWeapons);
       card.equipment.forEach(eq => {
           if (!eq) return;
           const isWeapon = Boolean(eq.attack || (eq.rangedAttack !== undefined && Number(eq.rangedAttack) > 0) || eq.powerModifier || (eq.equipmentType && eq.equipmentType.includes("Weapon")));
           const reqWCharge = isWeapon
               ? ((eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1)
               : eq.chargeReq;
           const meetsCharge = reqWCharge === undefined || (eq.charge || 0) >= reqWCharge;
           let weaponApproved = true;
           if (isWeapon && inClashAsAttacker) weaponApproved = currentClash.aInfo.activeWeapons.includes(eq);
           else if (isWeapon && inClashAsDefender) weaponApproved = currentClash.defActiveWeapons.includes(eq);
           if (meetsCharge && weaponApproved && eq.mechanics && eq.mechanics.staticModifiers) {
               eq.mechanics.staticModifiers.forEach(mod => {
                   if (mod.effect && mod.effect.action === "grantKeyword" && matchesKw(mod.effect.value) && (!mod.effect.target || mod.effect.target === "selfEquippedCharacter" || mod.effect.target === "self")) {
                       if (evaluateCondition(mod.condition, eq, { triggerPlayer: player })) hasKw = true;
                   }
               });
           }
       });
   }

   const targetClass = (card.unitClass || card.heroClass || "").trim().toLowerCase();
   const targetRace = (card.race || "").trim().toLowerCase();
   const checkSameClassAura = (mod, sourceChar, condCard) => {
       if (!mod || !mod.effect || mod.effect.action !== "grantKeyword" || !matchesKw(mod.effect.value)) return false;
       if (mod.effect.target !== "allFriendlySameClass") return false;
       const uClass = (sourceChar.unitClass || sourceChar.heroClass || "").trim().toLowerCase();
       const uRace = (sourceChar.race || "").trim().toLowerCase();
       const matchesClass = Boolean(
           (targetClass && uClass && targetClass === uClass) ||
           (!uClass && targetRace && uRace && targetRace === uRace)
       );
       if (!matchesClass) return false;
       return evaluateCondition(mod.condition, condCard || sourceChar, { triggerPlayer: player });
   };

   const auraCharacters = [player.hero, ...(player.battleZone || []), ...(player.bench || [])];
   auraCharacters.forEach(u => {
       if (!u || u === card) return;
       if (kw === "advantage") {
           const uClass = (u.unitClass || u.heroClass || "").trim().toLowerCase();
           const uRace = (u.race || "").trim().toLowerCase();
           const matchesClass = Boolean(
               (targetClass && uClass && targetClass === uClass) ||
               (!uClass && targetRace && uRace && targetRace === uRace)
           );
           if (matchesClass && checkKeyword(u, player, "allegiance")) {
               hasKw = true;
           }
       }
       if (u.mechanics && u.mechanics.staticModifiers) {
           u.mechanics.staticModifiers.forEach(mod => {
               if (checkSameClassAura(mod, u, u)) hasKw = true;
           });
       }
       if (u.equipment && Array.isArray(u.equipment)) {
           u.equipment.forEach(eq => {
               if (!eq || !eq.mechanics || !eq.mechanics.staticModifiers) return;
               const meetsCharge = eq.chargeReq === undefined || (eq.charge || 0) >= eq.chargeReq;
               if (!meetsCharge) return;
               eq.mechanics.staticModifiers.forEach(mod => {
                   if (checkSameClassAura(mod, u, u)) hasKw = true;
               });
           });
       }
   });
   (player.synergies || []).forEach(syn => {
       if (!syn || syn === card || !syn.mechanics || !syn.mechanics.staticModifiers) return;
       syn.mechanics.staticModifiers.forEach(mod => {
           if (checkSameClassAura(mod, syn, syn)) hasKw = true;
       });
   });
   return hasKw;
}
async function rollClashAttacker() {
  if (!currentClash || !currentClash.aInfo) return;
  document.getElementById('clash-actions').innerHTML = ""; // Hide button while rolling
  let logMsg = "";
  
  let aUnit = currentClash.aInfo.type === 'skill' ? currentClash.attackerPlayer.hero : currentClash.attacker;
  
  let isAdv = checkKeyword(aUnit, currentClash.attackerPlayer, "advantage") || checkKeyword(currentClash.attacker, currentClash.attackerPlayer, "advantage");
  let isDoubleAdv = checkKeyword(aUnit, currentClash.attackerPlayer, "doubleAdvantage") || checkKeyword(currentClash.attacker, currentClash.attackerPlayer, "doubleAdvantage");
  let isDisadv = checkKeyword(aUnit, currentClash.attackerPlayer, "disadvantage") || checkKeyword(currentClash.attacker, currentClash.attackerPlayer, "disadvantage");
  let hasCritChance = checkKeyword(aUnit, currentClash.attackerPlayer, "chanceForCritical") || checkKeyword(currentClash.attacker, currentClash.attackerPlayer, "chanceForCritical");
  let hasAutoCrit = checkKeyword(aUnit, currentClash.attackerPlayer, "autoCritical") || checkKeyword(currentClash.attacker, currentClash.attackerPlayer, "autoCritical");
  let aptitudeVal = getAptitudeVal(currentClash.attacker, currentClash.attackerPlayer, aUnit);

  let advText = formatAdvText(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
  
  let baseDex = aUnit.dexterity || 0;
  let dex = getStat(aUnit, 'dexterity', currentClash.attackerPlayer);
  let accMod = getStat(aUnit, 'accuracy', currentClash.attackerPlayer) + (aUnit !== currentClash.attacker ? getStat(currentClash.attacker, 'accuracy', currentClash.attackerPlayer) : 0);
  let isCrit = hasAutoCrit;

  const volleyMod = currentClash.attacker.mechanics?.staticModifiers?.find(m => m.effect?.action === "volleyOfArrows");
  const hasVolley = Boolean(volleyMod || currentClash.attacker.mechanics?.volleyOfArrowsMaxHits);
  const maxArrows = (volleyMod && volleyMod.effect?.maxHits) || currentClash.attacker.mechanics?.volleyOfArrowsMaxHits || 5;

  if (currentClash.attacker.attackType === "Ranged") {
      if (hasVolley) {
          let hits = 0;
          let baseRng = getStat(currentClash.attacker, 'rangedAttack', currentClash.attackerPlayer);
          let charBonusRng = (aUnit !== currentClash.attacker) ? (getStat(aUnit, 'rangedAttack', currentClash.attackerPlayer) || 0) : 0;
          let weaponBonusRng = 0;
          let weaponNames = [];
          for (let eq of (currentClash.aInfo.activeWeapons || [])) {
              const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
              if (eq.rangedAttack && (eq.charge || 0) >= reqWCharge) {
                  weaponBonusRng += Number(eq.rangedAttack);
                  weaponNames.push(`${eq.name} +${eq.rangedAttack}`);
              }
          }
          for (let arrow = 1; arrow <= maxArrows; arrow++) {
              let accRoll = rollD20Adv(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
              let totalAcc = accRoll + dex + accMod;
              await performAnimatedRoll(`Volley Arrow #${arrow}`, `<strong>${aUnit.name}</strong> fires Arrow #${arrow}!`, accRoll, dex + accMod, 11, false, null, currentClash.attackerPlayer.index);
              if (accRoll === 20 || totalAcc >= 11) {
                  hits++;
                  logMsg += `Arrow #${arrow}: ${totalAcc} <span style="color:#10b981; font-weight:bold;">(HIT)</span><br>`;
                  await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.attackerPlayer, rollerUnit: aUnit });
              } else {
                  logMsg += `Arrow #${arrow}: ${totalAcc} <span style="color:#f43f5e; font-weight:bold;">(MISS)</span><br>`;
                  break;
              }
          }
          currentClash.atkHit = hits > 0;
          currentClash.atkDamage = hits > 0 ? (hits * baseRng + charBonusRng + weaponBonusRng) : 0;
          gameState.strikesUsed = gameState.maxStrikes; updateStrikePips();
          if (hits > 0) {
              if (charBonusRng > 0 && aUnit !== currentClash.attacker) {
                  logMsg += `<span style="color:var(--mana);">Hero Ranged Bonus (${aUnit.name}): +${charBonusRng}</span><br>`;
              }
              if (weaponBonusRng > 0) {
                  logMsg += `<span style="color:var(--gold);">Weapon Bonus (${weaponNames.join(', ')}): +${weaponBonusRng}</span><br>`;
              }
          }
          logMsg += `Volley Total Hits: <strong>${hits}</strong> &rarr; Damage: <strong style="color:#10b981; font-size:1.1rem;">${currentClash.atkDamage}</strong>`;
      } else {
          let accRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal); 
          let accRoll = accRollObj.finalRoll;
          let totalAcc = accRoll + dex + accMod; 
          let forceWin = currentClash.attackerPlayer.hero.temp_autoChanceWin || currentClash.attacker.temp_autoChanceWin || (gameState.gameMode === "TUTORIAL");
          if (currentClash.attackerPlayer.hero.temp_autoChanceWin) delete currentClash.attackerPlayer.hero.temp_autoChanceWin;
          if (currentClash.attacker.temp_autoChanceWin) delete currentClash.attacker.temp_autoChanceWin;
          
          await performAnimatedRoll("Accuracy Roll", `<strong>${aUnit.name}</strong> is rolling Accuracy!${advText}`, accRoll, dex + accMod, 11, forceWin, accRollObj, currentClash.attackerPlayer.index);
          if (!currentClash || !currentClash.aInfo) return;
          if (forceWin) totalAcc = 99;

          if (accRoll === 20 || totalAcc >= 11) {
              currentClash.atkHit = true;
              await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.attackerPlayer, rollerUnit: aUnit });
          } else {
              currentClash.atkHit = false;
          }
          
          if (currentClash.atkHit && !isCrit && hasCritChance) {
              let confirmRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
              let confirmRoll = confirmRollObj.finalRoll;
              let confirmTotal = confirmRoll + dex;
              if (forceWin) confirmTotal = 99;
              await performAnimatedRoll("Crit Confirm", `<strong>${aUnit.name}</strong> is confirming the Critical Hit!${advText}`, confirmRoll, dex, 11, forceWin, confirmRollObj, currentClash.attackerPlayer.index);
              if (!currentClash || !currentClash.aInfo) return;
              if (confirmTotal >= 11) {
                  isCrit = true;
                  await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.attackerPlayer, rollerUnit: aUnit });
              }
              logMsg += `<span style="color:#f59e0b; font-size:0.8rem;">Ranged Crit Confirm: ${confirmRoll} + Dex:${dex} = ${confirmTotal} ${isCrit?'(SUCCESS)':'(FAIL)'}</span><br>`;
          }

          if (currentClash.atkHit) {
              let baseRng = getStat(currentClash.attacker, 'rangedAttack', currentClash.attackerPlayer);
              let charBonusRng = (aUnit !== currentClash.attacker) ? (getStat(aUnit, 'rangedAttack', currentClash.attackerPlayer) || 0) : 0;
              let weaponBonusRng = 0;
              let weaponNames = [];
              const activeWeapons = currentClash.aInfo.activeWeapons || [];
              for (let eq of activeWeapons) {
                  const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
                  if (eq.rangedAttack && (eq.charge || 0) >= reqWCharge) {
                      weaponBonusRng += Number(eq.rangedAttack);
                      weaponNames.push(`${eq.name} +${eq.rangedAttack}`);
                  }
              }
              let totalRng = baseRng + charBonusRng + weaponBonusRng;
              currentClash.atkDamage = totalRng * (isCrit ? 2 : 1);
              if (gameState.gameMode === "TUTORIAL" || gameState.gameMode === "INDEPTH_TUTORIAL") {
                  currentClash.atkHit = true;
                  currentClash.atkDamage = 6;
              }
              logMsg += `Accuracy: ${totalAcc} ${advText} <span style="color:#10b981; font-weight:bold;">(HIT)</span><br>`;
              const bonusParts = [];
              if (charBonusRng > 0 && aUnit !== currentClash.attacker) {
                  bonusParts.push(`Hero: +${charBonusRng}`);
                  logMsg += `<span style="color:var(--mana);">Hero Ranged Bonus (${aUnit.name}): +${charBonusRng}</span><br>`;
              }
              if (weaponBonusRng > 0) {
                  bonusParts.push(`Weapon: +${weaponBonusRng}`);
                  logMsg += `<span style="color:var(--gold);">Weapon Bonus (${weaponNames.join(', ')}): +${weaponBonusRng}</span><br>`;
              }
              const bonusDetailStr = bonusParts.length > 0 ? ` (${bonusParts.join(', ')})` : '';
              logMsg += `Damage: <strong style="color:#10b981; font-size:1.1rem;">${currentClash.atkDamage}</strong> (Base: ${baseRng}, Bonus: ${totalRng - baseRng}${bonusDetailStr})`;
              if(isCrit) logMsg += " <span class='log-crit'>(CRIT!)</span>";
          } else { 
              logMsg += `Accuracy: ${totalAcc} ${advText} <span style="color:#f43f5e; font-weight:bold;">(MISS)</span>`; 
          }
      }
  } else {
      // Backstab Opposed Chance Roll
      const hasBackstab = Boolean(
        currentClash.attacker.mechanics?.backstabClash ||
        currentClash.attacker.mechanics?.staticModifiers?.some(m => m.effect?.action === "backstabOpposedChance") ||
        /Both\s+attacker\s+and\s+defender\s+roll\s+for\s+chance/i.test(currentClash.attacker.abilities || "")
      );
      if (hasBackstab) {
          let atkRoll = rollD20Adv(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
          let atkTotal = atkRoll + dex;
          let defDex = getStat(currentClash.tUnit, 'dexterity', currentClash.defenderPlayer);
          let defRoll = rollD20Adv(false, false, false, 0);
          let defTotal = defRoll + defDex;
          await performAnimatedRoll("Backstab Chance", `<strong>${aUnit.name}</strong> rolls Backstab vs ${currentClash.tUnit.name} (${defTotal})!`, atkRoll, dex, defTotal, false, null, currentClash.attackerPlayer.index);
          if (atkTotal >= defTotal) {
              isCrit = true;
              logMsg += `<span style="color:#10b981; font-size:0.85rem;">Backstab Won (${atkTotal} vs ${defTotal})! Automatic Critical Hit!</span><br>`;
              await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.attackerPlayer, rollerUnit: aUnit });
          } else {
              let selfDmg = rollDie("D4");
              aUnit.currentHealth -= selfDmg;
              updateClashHPBars();
              logMsg += `<span style="color:#f43f5e; font-size:0.85rem;">Backstab Lost (${atkTotal} vs ${defTotal})! ${aUnit.name} takes ${selfDmg} non-combat damage!</span><br>`;
          }
      }

      if (hasCritChance && !isCrit) {
          let critRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal); 
          let critRoll = critRollObj.finalRoll;
          let critTotal = critRoll + dex;
          let forceWin = currentClash.attackerPlayer.hero.temp_autoChanceWin || currentClash.attacker.temp_autoChanceWin;
          if (currentClash.attackerPlayer.hero.temp_autoChanceWin) delete currentClash.attackerPlayer.hero.temp_autoChanceWin;
          if (currentClash.attacker.temp_autoChanceWin) delete currentClash.attacker.temp_autoChanceWin;
          await performAnimatedRoll("Crit Chance", `<strong>${aUnit.name}</strong> is rolling for a Critical Hit!${advText}`, critRoll, dex, 11, forceWin, critRollObj, currentClash.attackerPlayer.index);
          if (forceWin) critTotal = 99;
          if (critTotal >= 11) {
              isCrit = true;
              await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.attackerPlayer, rollerUnit: aUnit });
          }
          let critDisp = (critRollObj && critRollObj.allRolls && critRollObj.allRolls.length > 1) ? `[${critRollObj.allRolls.join(', ')}] &rarr; ${critRoll}` : `${critRoll}`;
          logMsg += `<span style="color:#f59e0b; font-size:0.8rem;">Crit Chance Roll: ${critDisp} + Dex:${dex} = ${critTotal} ${isCrit?'(SUCCESS)':'(FAIL)'}</span><br>`;
      }

      let dieType = currentClash.attacker.temp_overrideAttackDie || currentClash.attacker.attack || "D4";
      if (currentClash.attacker.mechanics && currentClash.attacker.mechanics.staticModifiers) {
        for (let mod of currentClash.attacker.mechanics.staticModifiers) {
          if (mod.effect && mod.effect.action === "overrideAttackDie" && evaluateCondition(mod.condition, currentClash.attacker, { triggerPlayer: currentClash.attackerPlayer })) {
            dieType = mod.effect.value;
          }
        }
      }

      // Lucky Strike Chance Roll to upgrade D4 -> D6 (or D8 at Proficiency 2)
      const hasLuckyStrike = Boolean(
        currentClash.attacker.mechanics?.luckyStrikeBase ||
        currentClash.attacker.mechanics?.luckyStrikeProf ||
        currentClash.attacker.mechanics?.staticModifiers?.some(m => m.effect?.action === "luckyStrike") ||
        /Roll\s+for\s+chance\s+to\s+deal\s+D\d+\s+(?:attack\s+)?damage\s+instead\s+of\s+D\d+/i.test(currentClash.attacker.abilities || "")
      );
      if (hasLuckyStrike) {
          let lsRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
          let lsRoll = lsRollObj.finalRoll;
          let lsTotal = lsRoll + dex;
          await performAnimatedRoll("Lucky Strike Chance", `<strong>${aUnit.name}</strong> rolls for Lucky Strike!`, lsRoll, dex, 11, false, lsRollObj, currentClash.attackerPlayer.index);
          if (lsTotal >= 11) {
              const hasProf2 = evaluateCondition({ type: "proficiency", value: 2 }, currentClash.attacker, { triggerPlayer: currentClash.attackerPlayer });
              dieType = hasProf2 ? "D8" : "D6";
              logMsg += `<span style="color:#10b981; font-size:0.85rem;">Lucky Strike Success (${lsTotal})! Attack upgraded to ${dieType}!</span><br>`;
              await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.attackerPlayer, rollerUnit: aUnit });
          } else {
              logMsg += `<span style="color:#94a3b8; font-size:0.8rem;">Lucky Strike Chance Failed (${lsTotal}).</span><br>`;
          }
      }

      // Slice and Dice flat damage override or active flat attack override (e.g. Purity Strike)
      const sliceMod = currentClash.attacker.mechanics?.staticModifiers?.find(m => m.effect?.action === "flatDamageOverride" && evaluateCondition(m.condition, currentClash.attacker, { triggerPlayer: currentClash.attackerPlayer }));
      const sliceFallbackVal = (!sliceMod && currentClash.attacker.mechanics?.sliceAndDiceFlatDmg && hasDaggerEquipped(currentClash.attackerPlayer?.hero))
        ? currentClash.attacker.mechanics.sliceAndDiceFlatDmg
        : null;
      let totalDieRoll = 0;

      const flatOverride = currentClash.attacker.temp_overrideAttackValue || aUnit.temp_overrideAttackValue;
      if (flatOverride) {
          totalDieRoll = flatOverride * (isCrit ? 2 : 1);
          logMsg += `Attack Override: <strong>${flatOverride}</strong> flat attack ${isCrit ? "<span class='log-crit'>(CRIT! -> " + totalDieRoll + ")</span>" : ""}<br>`;
      } else if (sliceMod || sliceFallbackVal !== null) {
          const baseFlat = sliceMod ? sliceMod.effect.value : sliceFallbackVal;
          totalDieRoll = baseFlat * (isCrit ? 2 : 1);
          logMsg += `Slice and Dice (Dagger Equipped): <strong>${totalDieRoll}</strong> flat damage ${isCrit ? "<span class='log-crit'>(CRIT!)</span>" : ""}<br>`;
      } else {
          const activeWeaponsPre = currentClash.aInfo.activeWeapons || [];
          const hasMainAdv = (isAdv || isDisadv || isDoubleAdv || aptitudeVal > 0);
          const meleeFlatBonuses = [];
          const simultaneousBonusDice = [];
          const bundledWeaponSet = new Set();
          let bundledStaticMods = false;

          for (let eq of activeWeaponsPre) {
              const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
              if (eq.attack && eqAtkType !== "Ranged") {
                  let wDie = eq.temp_overrideAttackDie || eq.attack;
                  let eqAdv = checkKeyword(eq, currentClash.attackerPlayer, "advantage");
                  let eqDisadv = checkKeyword(eq, currentClash.attackerPlayer, "disadvantage");
                  let eqDouble = checkKeyword(eq, currentClash.attackerPlayer, "doubleAdvantage");
                  let eqApt = getAptitudeVal(eq, currentClash.attackerPlayer);
                  if (!hasMainAdv && !eqAdv && !eqDisadv && !eqDouble && eqApt === 0) {
                      let rObj = rollDieAdvDetailed(wDie, false, false, false, 0);
                      simultaneousBonusDice.push({ label: eq.name, dieType: wDie, rollVal: rObj.finalRoll });
                      bundledWeaponSet.add(eq);
                  }
              } else if (eqAtkType !== "Ranged" && (eq.powerModifier || eq.power)) {
                  const pMod = eq.powerModifier !== undefined ? eq.powerModifier : eq.power;
                  meleeFlatBonuses.push({ name: eq.name, amount: pMod });
              }
          }
          if (!hasMainAdv && aUnit.mechanics && aUnit.mechanics.staticModifiers) {
              for (let mod of aUnit.mechanics.staticModifiers) {
                  if (mod.effect && mod.effect.action === "bonusAttackDie") {
                      if (evaluateCondition(mod.condition, aUnit, { triggerPlayer: currentClash.attackerPlayer })) {
                          let mult = 1;
                          if (mod.effect.multiplier === "LeviathanCounter") mult = aUnit.LeviathanCounters || 0;
                          for (let i = 0; i < mult; i++) {
                              let rObj = rollDieAdvDetailed(mod.effect.value, false, false, false, 0);
                              simultaneousBonusDice.push({ label: "Bonus Die", dieType: mod.effect.value, rollVal: rObj.finalRoll });
                          }
                          bundledStaticMods = true;
                      }
                  }
              }
          }

          const equipCallout = activeWeaponsPre.length > 0
              ? `<div style="color:#fbbf24; font-weight:700; margin-top:4px;">⚔️ Using Equipment Bonus: ${activeWeaponsPre.map(w => w.name).join(', ')}</div>`
              : "";

          let critRollObj = isCrit ? rollDieAdvDetailed(dieType, isAdv, isDisadv, isDoubleAdv, aptitudeVal) : null;
          if (critRollObj) {
              simultaneousBonusDice.unshift({ label: "Critical Hit", dieType: dieType, rollVal: critRollObj.finalRoll, isCritDie: true });
          }

          let rollObj = rollDieAdvDetailed(dieType, isAdv, isDisadv, isDoubleAdv, aptitudeVal);
          if (simultaneousBonusDice.length > 0) rollObj.bonusDice = simultaneousBonusDice;
          if (meleeFlatBonuses.length > 0) rollObj.flatBonuses = meleeFlatBonuses;
          let dieRoll1 = rollObj.finalRoll;
          const critCallout = isCrit ? ` <span style="color:#f43f5e; font-weight:800;">(CRITICAL HIT! 2x ${dieType})</span>` : "";
          await performAnimatedRoll(isCrit ? "Critical Melee Attack" : "Melee Attack", `<strong>${aUnit.name}</strong> is rolling their attack! (${dieType})${critCallout}${advText}${equipCallout}`, dieRoll1, 0, null, false, rollObj, currentClash.attackerPlayer.index);
          if (!currentClash || !currentClash.aInfo) return;

          const rerollAbility = currentClash.attacker.mechanics?.passiveAbilities?.find(a => a.trigger === "onDieRoll" && a.condition?.value === 1 && a.effect?.action === "rerollDie");
          if (dieRoll1 === 1 && rerollAbility) {
            let rerollObj = rollDieAdvDetailed(dieType, isAdv, isDisadv, isDoubleAdv, aptitudeVal);
            let reroll = rerollObj.finalRoll;
            await performAnimatedRoll("Ability Re-roll", `<strong>${aUnit.name}</strong> re-rolls their 1! (${dieType})${advText}`, reroll, 0, null, false, rerollObj, currentClash.attackerPlayer.index);
            logMsg += `<span style="color:#f59e0b; font-size:0.85rem;">Rolled a 1! Ability Re-roll: ${reroll}</span><br>`;
            dieRoll1 = reroll;
            rollObj = rerollObj;
          }
          totalDieRoll = dieRoll1;

          let rollDisp = (rollObj && rollObj.allRolls && rollObj.allRolls.length > 1)
              ? `[${rollObj.allRolls.join(', ')}] &rarr; Highest: ${dieRoll1}`
              : `${dieRoll1}`;

          if (isCrit && critRollObj) {
              let dieRoll2 = critRollObj.finalRoll;
              totalDieRoll += dieRoll2;
              let critRollDisp = (critRollObj && critRollObj.allRolls && critRollObj.allRolls.length > 1)
                  ? `[${critRollObj.allRolls.join(', ')}] &rarr; Highest: ${dieRoll2}`
                  : `${dieRoll2}`;
              logMsg += `<span class='log-crit'>CRITICAL! Melee Dice: ${rollDisp} + ${critRollDisp} = ${totalDieRoll}</span> ${advText}<br>`;
          } else {
              logMsg += `Melee Dice: ${rollDisp} ${advText}<br>`;
          }
          currentClash._bundledWeaponSet = bundledWeaponSet;
          currentClash._bundledStaticMods = bundledStaticMods;
          currentClash._simultaneousBonusDice = simultaneousBonusDice;
      }

      currentClash.atkSkillDieRoll = totalDieRoll;
      let extraDiceTotal = 0;
      const activeWeapons = currentClash.aInfo.activeWeapons || [];
      const bundledWeaponSet = currentClash._bundledWeaponSet || new Set();
      const bundledStaticMods = !!currentClash._bundledStaticMods;
      const simultaneousBonusDice = currentClash._simultaneousBonusDice || [];
      delete currentClash._bundledWeaponSet;
      delete currentClash._bundledStaticMods;
      delete currentClash._simultaneousBonusDice;

      if (simultaneousBonusDice.length > 0) {
          for (let bd of simultaneousBonusDice) {
              if (bd.isCritDie) continue;
              extraDiceTotal += bd.rollVal;
              logMsg += `${bd.label === "Bonus Die" ? "Bonus Die" : `Equipment Die (${bd.label} - ${bd.dieType})`}: ${bd.rollVal}<br>`;
          }
      }

      for (let eq of activeWeapons) {
          const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
          if (eq.attack && eqAtkType !== "Ranged") {
              if (bundledWeaponSet.has(eq)) continue;
              let wDie = eq.temp_overrideAttackDie || eq.attack;
              let eqAdv = checkKeyword(eq, currentClash.attackerPlayer, "advantage");
              let eqDisadv = checkKeyword(eq, currentClash.attackerPlayer, "disadvantage");
              let eqDouble = checkKeyword(eq, currentClash.attackerPlayer, "doubleAdvantage");
              let eqApt = getAptitudeVal(eq, currentClash.attackerPlayer);
              
              let eqAdvText = "";
              if (eqApt > 0) eqAdvText = ` <em style='color:#38bdf8;'>(Aptitude ${eqApt}x Advantage: ${eqApt + 1} Rolls)</em>`;
              else if (eqDouble) eqAdvText = " <em style='color:#38bdf8;'>(Double Advantage)</em>";
              else if (eqAdv) eqAdvText = " <em style='color:#38bdf8;'>(Advantage)</em>";
              else if (eqDisadv) eqAdvText = " <em style='color:#f43f5e;'>(Disadvantage)</em>";

              let rObj = rollDieAdvDetailed(wDie, eqAdv, eqDisadv, eqDouble, eqApt);
              let r = rObj.finalRoll;
              await performAnimatedRoll("Equipment Attack", `<strong>${aUnit.name}</strong> rolls for ${eq.name}! (${wDie})${eqAdvText}`, r, 0, null, false, rObj, currentClash.attackerPlayer.index);
              extraDiceTotal += r;
              let eqRollDisp = (rObj && rObj.allRolls && rObj.allRolls.length > 1) ? `[${rObj.allRolls.join(', ')}] &rarr; Highest: ${r}` : `${r}`;
              logMsg += `Equipment Die (${eq.name} - ${wDie}): ${eqRollDisp} ${eqAdvText}<br>`;
          } else if (eq.powerModifier || eq.power) {
              const pMod = eq.powerModifier !== undefined ? eq.powerModifier : eq.power;
              logMsg += `<span style="color:var(--gold);">Weapon Power (${eq.name}): +${pMod}</span><br>`;
          }
      }
      
      if (!bundledStaticMods && aUnit.mechanics && aUnit.mechanics.staticModifiers) {
          for (let mod of aUnit.mechanics.staticModifiers) {
              if (mod.effect && mod.effect.action === "bonusAttackDie") {
                  if (evaluateCondition(mod.condition, aUnit, { triggerPlayer: currentClash.attackerPlayer })) {
                      let mult = 1;
                      if (mod.effect.multiplier === "LeviathanCounter") mult = aUnit.LeviathanCounters || 0;
                      for (let i = 0; i < mult; i++) {
                          let rObj = rollDieAdvDetailed(mod.effect.value, isAdv, isDisadv, isDoubleAdv, aptitudeVal);
                          let r = rObj.finalRoll;
                          await performAnimatedRoll("Bonus Die", `<strong>${aUnit.name}</strong> rolls a bonus die! (${mod.effect.value})${advText}`, r, 0, null, false, rObj, currentClash.attackerPlayer.index);
                          extraDiceTotal += r;
                          let bRollDisp = (rObj && rObj.allRolls && rObj.allRolls.length > 1) ? `[${rObj.allRolls.join(', ')}] &rarr; Highest: ${r}` : `${r}`;
                          logMsg += `Bonus Die (${mod.effect.value}): ${bRollDisp} ${advText}<br>`;
                      }
                  }
              }
          }
      }
      totalDieRoll += extraDiceTotal;

      let power = getStat(aUnit, 'power', currentClash.attackerPlayer);
      let weaponPowBonus = 0;
      for (let eq of activeWeapons) {
          if (eq && (eq.powerModifier || eq.power)) {
              weaponPowBonus += (eq.powerModifier || eq.power);
          }
      }
      let bonusPow = (aUnit.tempPower || 0) + (aUnit.strikeTemp_Power || 0) + (aUnit.strikeTempPower || 0) + (aUnit.soporificPowerDebuff || 0) + weaponPowBonus;
      let basePow = power - bonusPow;

      currentClash.atkDamage = totalDieRoll + power;
      if (gameState.gameMode === "TUTORIAL" && currentClash.tUnit?.name === "Gladeweaver") {
          currentClash.atkHit = true;
          currentClash.atkDamage = Math.max(4, currentClash.atkDamage);
      }
      if (gameState.gameMode === "INDEPTH_TUTORIAL") {
          if (currentClash.attacker?.name === "Gladeweaver") {
              currentClash.atkHit = true;
              currentClash.atkDamage = 2;
          } else if (currentClash.attacker?.name === "Indignant Water Sprite") {
              currentClash.atkHit = true;
              currentClash.atkDamage = 2;
          } else if (currentClash.tType === 'hero' && gameState.turnNumber === 2) {
              currentClash.atkHit = true;
              totalDieRoll = 2;
              currentClash.atkDamage = 2 + power;
          } else if (currentClash.attacker?.name === "Stonekeep Sentry") {
              currentClash.atkHit = true;
              currentClash.atkDamage = 2;
          } else if (currentClash.attacker?.name === "Neophyte Seeress" && currentClash.tType === 'hero') {
              currentClash.atkHit = true;
              currentClash.atkDamage = 5;
          } else if (currentClash.tType === 'hero' && (gameState.turnNumber === 3 || gameState.turnNumber === 5) && currentClash.attacker?.name === "Windrider Sniper") {
              currentClash.atkHit = true;
              currentClash.atkDamage = 6;
          } else if (currentClash.tType === 'hero' && gameState.turnNumber === 5 && aUnit.type === 'Hero') {
              currentClash.atkHit = true;
              currentClash.atkDamage = Math.max(12, currentClash.atkDamage);
          }
      }
      logMsg += `Gross Damage: <strong style="color:#10b981; font-size:1.1rem;">${currentClash.atkDamage}</strong> <br>(Dice: ${totalDieRoll} + Power: ${basePow} + Bonus: ${bonusPow})`;
  }
  
  currentClash.isCrit = isCrit;
  document.getElementById('clash-log').innerHTML += `<div style="margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid #334155;"><strong>Attacker Roll:</strong><br>${logMsg}</div>`;

  if (onlineSession.active) {
    sendOnlineBroadcast({
      type: 'UI_ATTACK_ROLL_DONE',
      atkDamage: currentClash.atkDamage,
      atkHit: currentClash.atkHit,
      isCrit: currentClash.isCrit,
      logMsg: logMsg,
      strikesUsed: gameState.strikesUsed
    });
  }

  updateClashPostAttackActions();
}

function updateClashPostAttackActions() {
  const acts = document.getElementById('clash-actions');
  if (!acts || !currentClash) return;
  const isBotVsBot = Boolean(currentClash.attackerPlayer?.isAI && currentClash.defenderPlayer?.isAI);
  if (currentClash.isCounter) {
    if (currentClash.defenderPlayer.isAI || gameState.gameMode === "TUTORIAL") {
      acts.innerHTML = `<p style="color:#cbd5e1; font-style:italic;">Opponent counterstrikes...</p>`;
      setTimeout(rollClashDefender, 1200);
    } else if (onlineSession.active && !isLocalPlayer(currentClash.defenderPlayer.index)) {
      acts.innerHTML = `
        <div style="text-align:center; padding:12px; color:#38bdf8; font-size:1.1rem; font-weight:bold; background:rgba(15,23,42,0.85); border:1px solid #38bdf8; border-radius:8px;">
          <span style="display:inline-block; animation:spin 1s linear infinite; margin-right:8px;">⏳</span> Waiting for ${currentClash.defenderPlayer.name} to roll counterstrike...
        </div>
      `;
    } else {
      acts.innerHTML = `<button class="dice-btn dice-btn-counter" onclick="rollClashDefender()">🎲 Roll Counter</button>`;
    }
  } else {
    const isOnlineHostAI = Boolean(onlineSession.active && onlineSession.role === 'HOST' && currentClash.attackerPlayer?.isAI);
    if (onlineSession.active && !isLocalPlayer(currentClash.attackerPlayer.index) && !isOnlineHostAI) {
      acts.innerHTML = `
        <div style="text-align:center; padding:12px; color:#94a3b8; font-size:1.05rem; font-weight:bold;">
          Waiting for ${currentClash.attackerPlayer.name} to resolve strike...
        </div>
      `;
    } else if (isBotVsBot || isOnlineHostAI) {
      acts.innerHTML = `<div style="text-align:center; padding:12px; color:#38bdf8; font-size:1.05rem; font-weight:bold;">🤖 ${currentClash.attackerPlayer.name} is resolving strike...</div>`;
      setTimeout(() => { if (currentClash) resolveClashDamage(); }, 1100);
    } else {
      acts.innerHTML = `<button class="btn btn-primary" onclick="this.disabled=true; resolveClashDamage()">Resolve Strike</button>`;
    }
  }
  if (typeof dockTutorialHUDTopAfterClashRoll === 'function') dockTutorialHUDTopAfterClashRoll();
}

async function rollClashDefender() {
  document.getElementById('clash-actions').innerHTML = ""; // Hide button
  
  const isHeroCounter = (currentClash.tType === 'hero' && currentClash.heroCounterAsset);
  const counterActor = isHeroCounter ? currentClash.heroCounterAsset : currentClash.tUnit;
  const charWithStats = isHeroCounter ? currentClash.defenderPlayer.hero : currentClash.tUnit;
  const charName = isHeroCounter ? `${currentClash.defenderPlayer.hero.name} (${counterActor.name})` : counterActor.name;
  
  let isAdv = checkKeyword(charWithStats, currentClash.defenderPlayer, "advantage") || checkKeyword(counterActor, currentClash.defenderPlayer, "advantage");
  let isDoubleAdv = checkKeyword(charWithStats, currentClash.defenderPlayer, "doubleAdvantage") || checkKeyword(counterActor, currentClash.defenderPlayer, "doubleAdvantage");
  let isDisadv = checkKeyword(charWithStats, currentClash.defenderPlayer, "disadvantage") || checkKeyword(counterActor, currentClash.defenderPlayer, "disadvantage");
  let hasCritChance = checkKeyword(charWithStats, currentClash.defenderPlayer, "chanceForCritical") || checkKeyword(counterActor, currentClash.defenderPlayer, "chanceForCritical");
  let hasAutoCrit = checkKeyword(charWithStats, currentClash.defenderPlayer, "autoCritical") || checkKeyword(counterActor, currentClash.defenderPlayer, "autoCritical");
  let aptitudeVal = getAptitudeVal(counterActor, currentClash.defenderPlayer, charWithStats);

  let advText = formatAdvText(isAdv, isDisadv, isDoubleAdv, aptitudeVal);

  let logMsg = "";
  let baseDex = charWithStats.dexterity || 0;
  let dex = getStat(charWithStats, 'dexterity', currentClash.defenderPlayer);
  let accMod = getStat(charWithStats, 'accuracy', currentClash.defenderPlayer) + (charWithStats !== counterActor ? getStat(counterActor, 'accuracy', currentClash.defenderPlayer) : 0);
  let isCrit = hasAutoCrit;

  // Deduct counterstrike charge unless THIS clash consumed a freeCounterstrike (Malacai)
  const isFreeCounter = Boolean(currentClash.usedFreeCounterstrike);
  if (!isFreeCounter) {
      counterActor.charge = Math.max(0, (counterActor.charge || 0) - (counterActor.chargeReq || 1));
  }

  const isRanged = (counterActor.attackType === "Ranged");
  const counterVolleyMod = counterActor.mechanics?.staticModifiers?.find(m => m.effect?.action === "volleyOfArrows");
  const hasCounterVolley = Boolean(counterVolleyMod || counterActor.mechanics?.volleyOfArrowsMaxHits);
  const maxCounterArrows = (counterVolleyMod && counterVolleyMod.effect?.maxHits) || counterActor.mechanics?.volleyOfArrowsMaxHits || 5;

  if (isRanged) {
      if (hasCounterVolley) {
          let hits = 0;
          let baseRng = getStat(counterActor, 'rangedAttack', currentClash.defenderPlayer);
          let bonusRng = (charWithStats !== counterActor) ? (getStat(charWithStats, 'rangedAttack', currentClash.defenderPlayer) || 0) : 0;
          let weaponBonusRng = 0;
          let weaponNames = [];
          const defActiveWeapons = currentClash.defActiveWeapons || [];
          for (let eq of defActiveWeapons) {
              const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
              const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
              if (eq !== counterActor && eqAtkType === "Ranged" && eq.rangedAttack && (isFreeCounter || (eq.charge || 0) >= reqWCharge)) {
                  weaponBonusRng += Number(eq.rangedAttack);
                  weaponNames.push(`${eq.name} +${eq.rangedAttack}`);
                  if (!isFreeCounter) eq.charge = Math.max(0, (eq.charge || 0) - reqWCharge);
              }
          }
          for (let arrow = 1; arrow <= maxCounterArrows; arrow++) {
              let accRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
              let accRoll = accRollObj.finalRoll;
              let totalAcc = accRoll + dex + accMod;
              await performAnimatedRoll(`Counter Volley Arrow #${arrow}`, `<strong>${charName}</strong> fires Arrow #${arrow}!${advText}`, accRoll, dex + accMod, 11, false, accRollObj, currentClash.defenderPlayer.index);
              if (accRoll === 20 || totalAcc >= 11) {
                  hits++;
                  logMsg += `Counter Arrow #${arrow}: ${totalAcc} <span style="color:#10b981; font-weight:bold;">(HIT)</span><br>`;
                  await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.defenderPlayer, rollerUnit: charWithStats });
              } else {
                  logMsg += `Counter Arrow #${arrow}: ${totalAcc} <span style="color:#f43f5e; font-weight:bold;">(MISS)</span><br>`;
                  break;
              }
          }
          currentClash.defDamage = hits > 0 ? (hits * baseRng + bonusRng + weaponBonusRng) : 0;
          if (hits > 0) {
              if (bonusRng > 0 && charWithStats !== counterActor) {
                  logMsg += `<span style="color:var(--mana);">Hero Counter Bonus (${charWithStats.name}): +${bonusRng}</span><br>`;
              }
              if (weaponBonusRng > 0) {
                  logMsg += `<span style="color:var(--gold);">Counter Weapon Bonus (${weaponNames.join(', ')}): +${weaponBonusRng}</span><br>`;
              }
          }
          logMsg += `Counter Volley Total Hits: <strong>${hits}</strong> &rarr; Damage: <strong style="color:#10b981; font-size:1.1rem;">${currentClash.defDamage}</strong>`;
      } else {
          let accRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
          let accRoll = accRollObj.finalRoll;
          let totalAcc = accRoll + dex + accMod;
          let forceWin = charWithStats.temp_autoChanceWin || counterActor.temp_autoChanceWin;
          if (charWithStats.temp_autoChanceWin) delete charWithStats.temp_autoChanceWin;
          if (counterActor.temp_autoChanceWin) delete counterActor.temp_autoChanceWin;
          
          await performAnimatedRoll("Counter Accuracy", `<strong>${charName}</strong> is rolling Accuracy!${advText}`, accRoll, dex + accMod, 11, forceWin, accRollObj, currentClash.defenderPlayer.index);
          if (forceWin) totalAcc = 99;

          let counterHit = (accRoll === 20 || totalAcc >= 11);
          if (counterHit) {
              await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.defenderPlayer, rollerUnit: charWithStats });
          }

          if (counterHit && !isCrit && hasCritChance) {
              let confirmRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
              let confirmRoll = confirmRollObj.finalRoll;
              let confirmTotal = confirmRoll + dex;
              if (forceWin) confirmTotal = 99;
              await performAnimatedRoll("Counter Crit Confirm", `<strong>${charName}</strong> is confirming the Critical Hit!${advText}`, confirmRoll, dex, 11, forceWin, confirmRollObj, currentClash.defenderPlayer.index);
              if (confirmTotal >= 11) {
                  isCrit = true;
                  await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.defenderPlayer, rollerUnit: charWithStats });
              }
              logMsg += `<span style="color:#f59e0b; font-size:0.8rem;">Counter Ranged Crit Confirm: ${confirmRoll} + Dex:${dex} = ${confirmTotal} ${isCrit?'(SUCCESS)':'(FAIL)'}</span><br>`;
          }

          if (counterHit) {
              let baseRng = getStat(counterActor, 'rangedAttack', currentClash.defenderPlayer);
              let bonusRng = (charWithStats !== counterActor) ? (getStat(charWithStats, 'rangedAttack', currentClash.defenderPlayer) || 0) : 0;
              let weaponBonusRng = 0;
              let weaponNames = [];
              const defActiveWeapons = currentClash.defActiveWeapons || [];
              for (let eq of defActiveWeapons) {
                  const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
                  const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
                  if (eq !== counterActor && eqAtkType === "Ranged" && eq.rangedAttack && (isFreeCounter || (eq.charge || 0) >= reqWCharge)) {
                      weaponBonusRng += Number(eq.rangedAttack);
                      weaponNames.push(`${eq.name} +${eq.rangedAttack}`);
                      if (!isFreeCounter) eq.charge = Math.max(0, (eq.charge || 0) - reqWCharge);
                  }
              }
              let totalRng = baseRng + bonusRng + weaponBonusRng;
              currentClash.defDamage = totalRng * (isCrit ? 2 : 1);
              logMsg += `Counter Accuracy: ${totalAcc} ${advText} <span style="color:#10b981; font-weight:bold;">(HIT)</span><br>`;
              const bonusParts = [];
              if (bonusRng > 0 && charWithStats !== counterActor) {
                  bonusParts.push(`Hero: +${bonusRng}`);
                  logMsg += `<span style="color:var(--mana);">Hero Counter Bonus (${charWithStats.name}): +${bonusRng}</span><br>`;
              }
              if (weaponBonusRng > 0) {
                  bonusParts.push(`Weapon: +${weaponBonusRng}`);
                  logMsg += `<span style="color:var(--gold);">Counter Weapon Bonus (${weaponNames.join(', ')}): +${weaponBonusRng}</span><br>`;
              }
              const bonusDetailStr = bonusParts.length > 0 ? ` (${bonusParts.join(', ')})` : '';
              logMsg += `Damage: <strong style="color:#10b981; font-size:1.1rem;">${currentClash.defDamage}</strong> (Base: ${baseRng}, Bonus: ${totalRng - baseRng}${bonusDetailStr})`;
              if (isCrit) logMsg += " <span class='log-crit'>(CRIT!)</span>";
          } else {
              currentClash.defDamage = 0;
              logMsg += `Counter Accuracy: ${totalAcc} ${advText} <span style="color:#f43f5e; font-weight:bold;">(MISS)</span>`;
          }
      }
  } else {
      // Melee Counterstrike
      if (hasCritChance && !isCrit) {
          let critRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal); 
          let critRoll = critRollObj.finalRoll;
          let critTotal = critRoll + dex;
          let forceWin = charWithStats.temp_autoChanceWin || counterActor.temp_autoChanceWin;
          if (charWithStats.temp_autoChanceWin) delete charWithStats.temp_autoChanceWin;
          if (counterActor.temp_autoChanceWin) delete counterActor.temp_autoChanceWin;
          await performAnimatedRoll("Counter Crit Chance", `<strong>${charName}</strong> is rolling for a Critical Hit!${advText}`, critRoll, dex, 11, forceWin, critRollObj, currentClash.defenderPlayer.index);
          if (forceWin) critTotal = 99;
          if (critTotal >= 11) {
              isCrit = true;
              await dispatchGlobalHook('onChanceWin', { triggerPlayer: currentClash.defenderPlayer, rollerUnit: charWithStats });
          }
          let critDisp = (critRollObj && critRollObj.allRolls && critRollObj.allRolls.length > 1) ? `[${critRollObj.allRolls.join(', ')}] &rarr; ${critRoll}` : `${critRoll}`;
          logMsg += `<span style="color:#f59e0b; font-size:0.8rem;">Counter Crit Chance Roll: ${critDisp} + Dex:${dex} = ${critTotal} ${isCrit?'(SUCCESS)':'(FAIL)'}</span><br>`;
      }

      let totalDieRoll = 0;
      const defActiveWeapons = currentClash.defActiveWeapons || [];
      const hasCounterAdv = (isAdv || isDisadv || isDoubleAdv || aptitudeVal > 0);
      const counterFlatBonuses = [];
      const simultaneousCounterBonusDice = [];
      const bundledCounterWeaponSet = new Set();
      let bundledCounterStaticMods = false;
      const eligibleDefWeapons = [];

      for (let eq of defActiveWeapons) {
          const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
          const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
          if (eq !== counterActor && eqAtkType === "Melee" && (isFreeCounter || (eq.charge || 0) >= reqWCharge)) {
              eligibleDefWeapons.push(eq);
              if (eq.attack) {
                  let wDie = eq.temp_overrideAttackDie || eq.attack;
                  let eqAdv = checkKeyword(eq, currentClash.defenderPlayer, "advantage");
                  let eqDisadv = checkKeyword(eq, currentClash.defenderPlayer, "disadvantage");
                  let eqDouble = checkKeyword(eq, currentClash.defenderPlayer, "doubleAdvantage");
                  let eqApt = getAptitudeVal(eq, currentClash.defenderPlayer);
                  if (counterActor.attack && !hasCounterAdv && !eqAdv && !eqDisadv && !eqDouble && eqApt === 0) {
                      let rObj = rollDieAdvDetailed(wDie, false, false, false, 0);
                      simultaneousCounterBonusDice.push({ label: eq.name, dieType: wDie, rollVal: rObj.finalRoll });
                      bundledCounterWeaponSet.add(eq);
                  }
              } else if (eq.powerModifier || eq.power) {
                  const pMod = eq.powerModifier !== undefined ? eq.powerModifier : eq.power;
                  counterFlatBonuses.push({ name: eq.name, amount: pMod });
              }
          }
      }
      if (counterActor.attack && !hasCounterAdv && charWithStats.mechanics && charWithStats.mechanics.staticModifiers) {
          for (let mod of charWithStats.mechanics.staticModifiers) {
              if (mod.effect && mod.effect.action === "bonusAttackDie") {
                  if (evaluateCondition(mod.condition, charWithStats, { triggerPlayer: currentClash.defenderPlayer })) {
                      let mult = 1;
                      if (mod.effect.multiplier === "LeviathanCounter") mult = charWithStats.LeviathanCounters || 0;
                      for (let i = 0; i < mult; i++) {
                          let rObj = rollDieAdvDetailed(mod.effect.value, false, false, false, 0);
                          simultaneousCounterBonusDice.push({ label: "Bonus Die", dieType: mod.effect.value, rollVal: rObj.finalRoll });
                      }
                      bundledCounterStaticMods = true;
                  }
              }
          }
      }

      if (counterActor.temp_overrideAttackValue !== undefined && counterActor.temp_overrideAttackValue !== null) {
          totalDieRoll = counterActor.temp_overrideAttackValue * (isCrit ? 2 : 1);
          logMsg += `Attack Override: <strong>${counterActor.temp_overrideAttackValue}</strong> flat attack ${isCrit ? "<span class='log-crit'>(CRIT! -> " + totalDieRoll + ")</span>" : ""}<br>`;
      } else if (counterActor.attack) {
          const cDie = getEffectiveAttackDie(counterActor, currentClash.defenderPlayer) || counterActor.attack || "D4"; 
          const counterEquipCallout = eligibleDefWeapons.length > 0
              ? `<div style="color:#fbbf24; font-weight:700; margin-top:4px;">⚔️ Using Equipment Bonus: ${eligibleDefWeapons.map(w => w.name).join(', ')}</div>`
              : "";
          let critRollObj = isCrit ? rollDieAdvDetailed(cDie, isAdv, isDisadv, isDoubleAdv, aptitudeVal) : null;
          if (critRollObj) {
              simultaneousCounterBonusDice.unshift({ label: "Critical Hit", dieType: cDie, rollVal: critRollObj.finalRoll, isCritDie: true });
          }

          let rollObj = rollDieAdvDetailed(cDie, isAdv, isDisadv, isDoubleAdv, aptitudeVal);
          if (simultaneousCounterBonusDice.length > 0) rollObj.bonusDice = simultaneousCounterBonusDice;
          if (counterFlatBonuses.length > 0) rollObj.flatBonuses = counterFlatBonuses;
          let dieRoll1 = rollObj.finalRoll;
          const critCallout = isCrit ? ` <span style="color:#f43f5e; font-weight:800;">(CRITICAL HIT! 2x ${cDie})</span>` : "";
          await performAnimatedRoll(isCrit ? "Critical Counterstrike Roll" : "Counterstrike Roll", `<strong>${charName}</strong> rolls Counterstrike! (${cDie})${critCallout}${advText}${counterEquipCallout}`, dieRoll1, 0, null, false, rollObj, currentClash.defenderPlayer.index);
          totalDieRoll = dieRoll1;
          
          const rerollAbility = counterActor.mechanics?.passiveAbilities?.find(a => a.trigger === "onDieRoll" && a.condition?.value === 1 && a.effect?.action === "rerollDie");
          if (dieRoll1 === 1 && rerollAbility) {
            let rerollObj = rollDieAdvDetailed(cDie, isAdv, isDisadv, isDoubleAdv, aptitudeVal);
            let reroll = rerollObj.finalRoll;
            await performAnimatedRoll("Ability Re-roll", `<strong>${charName}</strong> re-rolls their 1! (${cDie})${advText}`, reroll, 0, null, false, rerollObj, currentClash.defenderPlayer.index);
            logMsg += `<span style="color:#f59e0b; font-size:0.85rem;">Rolled a 1! Ability Re-roll: ${reroll}</span><br>`;
            dieRoll1 = reroll;
            totalDieRoll = dieRoll1;
          }

          let rollDisp = (rollObj && rollObj.allRolls && rollObj.allRolls.length > 1) 
              ? `[${rollObj.allRolls.join(', ')}] &rarr; Highest: ${dieRoll1}` 
              : `${dieRoll1}`;

          if (isCrit && critRollObj) {
              let dieRoll2 = critRollObj.finalRoll;
              totalDieRoll += dieRoll2;
              let critRollDisp = (critRollObj && critRollObj.allRolls && critRollObj.allRolls.length > 1)
                  ? `[${critRollObj.allRolls.join(', ')}] &rarr; Highest: ${dieRoll2}`
                  : `${dieRoll2}`;
              logMsg += `<span class='log-crit'>CRITICAL! Counter Dice: ${rollDisp} + ${critRollDisp} = ${totalDieRoll}</span> ${advText}<br>`;
          } else {
              logMsg += `Counter Dice: ${rollDisp} ${advText}<br>`;
          }
      }

      currentClash.defSkillDieRoll = totalDieRoll;
      let extraDiceTotal = 0;
      let counterWeaponPow = 0;
      if (simultaneousCounterBonusDice.length > 0) {
          for (let bd of simultaneousCounterBonusDice) {
              if (bd.isCritDie) continue;
              extraDiceTotal += bd.rollVal;
              logMsg += `${bd.label === "Bonus Die" ? "Bonus Die" : `Equipment Die (${bd.label} - ${bd.dieType})`}: ${bd.rollVal}<br>`;
          }
      }
      for (let eq of defActiveWeapons) {
          const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
          const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
          if (eq !== counterActor && eqAtkType === "Melee" && (isFreeCounter || (eq.charge || 0) >= reqWCharge)) {
              if (eq.attack) {
                  if (!bundledCounterWeaponSet.has(eq)) {
                      let wDie = eq.temp_overrideAttackDie || eq.attack;
                      let eqAdv = checkKeyword(eq, currentClash.defenderPlayer, "advantage");
                      let eqDisadv = checkKeyword(eq, currentClash.defenderPlayer, "disadvantage");
                      let eqDouble = checkKeyword(eq, currentClash.defenderPlayer, "doubleAdvantage");
                      let eqApt = getAptitudeVal(eq, currentClash.defenderPlayer);
                              
                      let eqAdvText = "";
                      if (eqApt > 0) eqAdvText = ` <em style='color:#38bdf8;'>(Aptitude ${eqApt}x Advantage: ${eqApt + 1} Rolls)</em>`;
                      else if (eqDouble) eqAdvText = " <em style='color:#38bdf8;'>(Double Advantage)</em>";
                      else if (eqAdv) eqAdvText = " <em style='color:#38bdf8;'>(Advantage)</em>";
                      else if (eqDisadv) eqAdvText = " <em style='color:#f43f5e;'>(Disadvantage)</em>";

                      let rObj = rollDieAdvDetailed(wDie, eqAdv, eqDisadv, eqDouble, eqApt);
                      let r = rObj.finalRoll;
                      await performAnimatedRoll("Equipment Counter Roll", `<strong>${charName}</strong> rolls for ${eq.name}! (${wDie})${eqAdvText}`, r, 0, null, false, rObj, currentClash.defenderPlayer.index);
                      extraDiceTotal += r;
                      let eqRollDisp = (rObj && rObj.allRolls && rObj.allRolls.length > 1) ? `[${rObj.allRolls.join(', ')}] &rarr; Highest: ${r}` : `${r}`;
                      logMsg += `Equipment Die (${wDie}): ${eqRollDisp} ${eqAdvText}<br>`;
                  }
              } else if (eq.powerModifier || eq.power) {
                  const pMod = eq.powerModifier !== undefined ? eq.powerModifier : eq.power;
                  counterWeaponPow += pMod;
                  logMsg += `<span style="color:var(--gold);">Counter Weapon Power (${eq.name}): +${pMod}</span><br>`;
              }
              if (!isFreeCounter) eq.charge = Math.max(0, (eq.charge || 0) - reqWCharge);
          }
      }

      if (!bundledCounterStaticMods && charWithStats.mechanics && charWithStats.mechanics.staticModifiers) {
          for (let mod of charWithStats.mechanics.staticModifiers) {
              if (mod.effect && mod.effect.action === "bonusAttackDie") {
                  if (evaluateCondition(mod.condition, charWithStats, { triggerPlayer: currentClash.defenderPlayer })) {
                      let mult = 1;
                      if (mod.effect.multiplier === "LeviathanCounter") mult = charWithStats.LeviathanCounters || 0;
                      for (let i = 0; i < mult; i++) {
                          let rObj = rollDieAdvDetailed(mod.effect.value, isAdv, isDisadv, isDoubleAdv, aptitudeVal);
                          let r = rObj.finalRoll;
                          await performAnimatedRoll("Bonus Die Counter", `<strong>${charName}</strong> rolls a bonus die! (${mod.effect.value})${advText}`, r, 0, null, false, rObj, currentClash.defenderPlayer.index);
                          extraDiceTotal += r;
                          let bRollDisp = (rObj && rObj.allRolls && rObj.allRolls.length > 1) ? `[${rObj.allRolls.join(', ')}] &rarr; Highest: ${r}` : `${r}`;
                          logMsg += `Bonus Die (${mod.effect.value}): ${bRollDisp} ${advText}<br>`;
                      }
                  }
              }
          }
      }
      totalDieRoll += extraDiceTotal;

      let power = getStat(charWithStats, 'power', currentClash.defenderPlayer);
      let bonusPow = (charWithStats.tempPower || 0) + (charWithStats.strikeTemp_Power || 0) + (charWithStats.strikeTempPower || 0) + (charWithStats.soporificPowerDebuff || 0);
      let basePow = power - bonusPow;
      currentClash.defDamage = totalDieRoll + power;
      if (gameState.gameMode === "TUTORIAL" && currentClash.attacker?.name === "Bastion Defender") {
          currentClash.defDamage = Math.max(3, currentClash.defDamage);
      }
      if (gameState.gameMode === "INDEPTH_TUTORIAL") {
          if (currentClash.attacker?.name === "Gladeweaver") {
              currentClash.defDamage = 2;
          } else if (currentClash.attacker?.name === "Indignant Water Sprite") {
              currentClash.defDamage = 2;
          }
      }
      
      logMsg += `Power: ${basePow} + Bonus: ${bonusPow}<br>`;
  }

  document.getElementById('clash-log').innerHTML += `<div style="margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid #334155;"><strong>Defender Roll:</strong><br>${logMsg}<br>Counter Damage Output: <strong style="color:#10b981; font-size:1.1rem;">${currentClash.defDamage}</strong></div>`;

  if (onlineSession.active) {
    sendOnlineBroadcast({
      type: 'UI_DEFENDER_ROLL_DONE',
      defDamage: currentClash.defDamage,
      logMsg: logMsg
    });
  }

  const acts = document.getElementById('clash-actions');
  const isOnlineHostAI = Boolean(onlineSession.active && onlineSession.role === 'HOST' && currentClash.attackerPlayer?.isAI);
  const isBotVsBot = Boolean(currentClash.attackerPlayer?.isAI && currentClash.defenderPlayer?.isAI);
  if (onlineSession.active && !isLocalPlayer(currentClash.attackerPlayer.index) && !isOnlineHostAI) {
    acts.innerHTML = `<div style="text-align:center; padding:12px; color:#94a3b8; font-size:1.05rem; font-weight:bold;">Waiting for ${currentClash.attackerPlayer.name} to resolve strike...</div>`;
  } else if (isBotVsBot || isOnlineHostAI) {
    acts.innerHTML = `<div style="text-align:center; padding:12px; color:#38bdf8; font-size:1.05rem; font-weight:bold;">🤖 ${currentClash.attackerPlayer.name} is resolving strike...</div>`;
    setTimeout(() => { if (currentClash) resolveClashDamage(); }, 1100);
  } else {
    acts.innerHTML = `<button class="btn btn-primary" onclick="this.disabled=true; resolveClashDamage()">Resolve Strike</button>`;
  }
  if (typeof dockTutorialHUDTopAfterClashRoll === 'function') dockTutorialHUDTopAfterClashRoll();
}

const SLASH_ATTACK_BASE_URLS = [
  'Animations/SlashAttack/',
  'SlashAttack/',
  'https://raw.githubusercontent.com/deviatorgames/lorefalltcg/main/Animations/SlashAttack/',
  'https://raw.githubusercontent.com/deviatorgames/Lorefall-Card-Art/main/Animations/SlashAttack/',
  'https://raw.githubusercontent.com/deviatorgames/lorefalltcg/main/SlashAttack/',
  'https://raw.githubusercontent.com/deviatorgames/Lorefall-Card-Art/main/SlashAttack/',
  '',
  'https://raw.githubusercontent.com/deviatorgames/lorefalltcg/main/',
  'https://raw.githubusercontent.com/deviatorgames/Lorefall-Card-Art/main/'
];

function buildSlashFrameUrls(baseUrl) {
  return Array.from({ length: 21 }, (_, i) =>
    `${baseUrl}slash-attack-hit_${String(i).padStart(4, '0')}.png`
  );
}

let SLASH_ATTACK_FRAMES = buildSlashFrameUrls(SLASH_ATTACK_BASE_URLS[0]);
let _preloadedSlashImages = [];

function preloadSlashFrames(frames) {
  SLASH_ATTACK_FRAMES = frames;
  _preloadedSlashImages = frames.map(src => {
    const img = new Image();
    img.src = src;
    return img;
  });
}

(function resolveSlashAttackBaseUrl() {
  let idx = 0;
  function tryNext() {
    if (idx >= SLASH_ATTACK_BASE_URLS.length) {
      preloadSlashFrames(buildSlashFrameUrls(SLASH_ATTACK_BASE_URLS[0]));
      return;
    }
    const baseUrl = SLASH_ATTACK_BASE_URLS[idx++];
    const probe = new Image();
    probe.onload = () => preloadSlashFrames(buildSlashFrameUrls(baseUrl));
    probe.onerror = tryNext;
    probe.src = `${baseUrl}slash-attack-hit_0000.png`;
  }
  tryNext();
})();

function playSlashAnimationOnContainer(containerEl, hitClass) {
  if (!containerEl) return;

  containerEl.querySelectorAll('.clash-slash-overlay').forEach(el => el.remove());
  containerEl.classList.remove(hitClass);
  void containerEl.offsetWidth;
  containerEl.classList.add(hitClass);

  const overlay = document.createElement('img');
  overlay.className = 'clash-slash-overlay';
  overlay.alt = '';
  overlay.src = SLASH_ATTACK_FRAMES[0];
  containerEl.appendChild(overlay);

  const frameDurationMs = 26;
  const startTime = performance.now();
  let lastFrame = 0;

  function step(now) {
    if (!overlay.isConnected) return;
    const frameIdx = Math.floor((now - startTime) / frameDurationMs);
    if (frameIdx >= SLASH_ATTACK_FRAMES.length) {
      overlay.remove();
      containerEl.classList.remove(hitClass);
      return;
    }
    if (frameIdx !== lastFrame) {
      lastFrame = frameIdx;
      overlay.src = SLASH_ATTACK_FRAMES[frameIdx];
    }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function playClashSlashAnimation(colId) {
  const wrapper = document.querySelector(`#${colId} .clash-card-wrapper`);
  playSlashAnimationOnContainer(wrapper, 'clash-card-hit-anim');
}

function playBoardSlashAnimation(targetInfo, soundType = 'slash1') {
  window._boardSlashHoldUntil = Math.max(window._boardSlashHoldUntil || 0, Date.now() + 950);
  const slotEl = getSlotElementForCardInfo(targetInfo);
  playSlashAnimationOnContainer(slotEl, 'board-card-hit-anim');
  if (slotEl && targetInfo && targetInfo.label) {
    slotEl.querySelectorAll('.board-breakthrough-dmg').forEach(el => el.remove());
    const dmgEl = document.createElement('div');
    dmgEl.className = 'board-breakthrough-dmg';
    dmgEl.textContent = targetInfo.label;
    slotEl.appendChild(dmgEl);
    setTimeout(() => { if (dmgEl.isConnected) dmgEl.remove(); }, 1200);
  }
  if (typeof AudioManager !== 'undefined') {
    if (soundType === 'slash2' && AudioManager.playSlash2) AudioManager.playSlash2();
    else if (AudioManager.playSlash1) AudioManager.playSlash1();
  }
}

async function resolveClashDamage() {
  if (!currentClash || currentClash._resolving || currentClash._resolved || currentClash._closing) return;
  if (onlineSession.active && onlineSession.role !== 'HOST') {
    currentClash._resolving = true;
    sendOnlineBroadcast({
      type: 'CLIENT_ACTION',
      action: 'resolveClashDamage',
      playerIndex: getLocalPlayerIndex()
    });
    return;
  }
  currentClash._resolving = true;
  document.getElementById('clash-actions').innerHTML = ""; // Hide button
  let dUnit = currentClash.tUnit;
  let dPlayer = currentClash.defenderPlayer;
  
  let hasEvasion = Boolean(dUnit.temp_Evasion || dUnit.persistent_Evasion || checkKeyword(dUnit, dPlayer, "evasion"));
  let chanceForEvasion = Boolean(dUnit.temp_chanceForEvasion || dUnit.persistent_chanceForEvasion || checkKeyword(dUnit, dPlayer, "chanceForEvasion"));
  const hadUnitEvasionBuff = Boolean(dUnit.temp_Evasion || dUnit.persistent_Evasion || dUnit.temp_chanceForEvasion || dUnit.persistent_chanceForEvasion);
  
  let aUnit = currentClash.aInfo.type === 'skill' ? currentClash.attackerPlayer.hero : currentClash.attacker;
  let attackerIsBlind = checkKeyword(aUnit, currentClash.attackerPlayer, "blind") || 
                        checkKeyword(currentClash.attacker, currentClash.attackerPlayer, "blind") || 
                        (currentClash.attackerPlayer.hero && checkKeyword(currentClash.attackerPlayer.hero, currentClash.attackerPlayer, "blind")) ||
                        aUnit.isBlinded || currentClash.attacker.isBlinded || false;
  if (attackerIsBlind) {
      chanceForEvasion = true;
  }
  let aptitudeVal = getAptitudeVal(dUnit, dPlayer, dPlayer.hero);

  let evaded = hasEvasion;
  let logHTML = `<div style="margin-top:12px; background:rgba(0,0,0,0.5); padding:8px; border-radius:6px;">`;

  if (!evaded && chanceForEvasion && currentClash.atkHit) {
      let dex = getStat(dUnit, 'dexterity', dPlayer);
      let isAdv = checkKeyword(dUnit, dPlayer, "advantage");
      let isDisadv = checkKeyword(dUnit, dPlayer, "disadvantage");
      let isDoubleAdv = checkKeyword(dUnit, dPlayer, "doubleAdvantage");

      let evadeRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
      let evadeRoll = evadeRollObj.finalRoll;
      let total = evadeRoll + dex;
      let forceWin = dUnit.temp_autoChanceWin || (dUnit === dPlayer.hero && dPlayer.hero.temp_autoChanceWin);
      if (dUnit.temp_autoChanceWin) delete dUnit.temp_autoChanceWin;
      if (dUnit === dPlayer.hero && dPlayer.hero.temp_autoChanceWin) delete dPlayer.hero.temp_autoChanceWin;
      
      let advText = formatAdvText(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
      
      let blindTag = attackerIsBlind ? " <em style='color:#a855f7;'>(Attacker is Blinded!)</em>" : "";
      await performAnimatedRoll("Evasion Roll", `<strong>${dUnit.name}</strong> is rolling to Evade!${advText}${blindTag}`, evadeRoll, dex, 11, forceWin, evadeRollObj, dPlayer.index);
      if (forceWin) total = 99;

      if (total >= 11) {
          evaded = true;
          logHTML += `<div style="color:#38bdf8; font-weight:bold;">Evasion Roll Success (${evadeRoll}+${dex}=${total})! Attack Dodged!</div>`;
          await dispatchGlobalHook('onChanceWin', { triggerPlayer: dPlayer, rollerUnit: dUnit });
      } else {
          logHTML += `<div style="color:#94a3b8; font-size:0.8rem;">Evasion Roll Failed (${evadeRoll}+${dex}=${total}).</div>`;
      }
      if (hadUnitEvasionBuff) {
          delete dUnit.temp_chanceForEvasion;
          delete dUnit.persistent_chanceForEvasion;
          delete dUnit.temp_Evasion;
          delete dUnit.persistent_Evasion;
      }
  } else if (evaded && currentClash.atkHit) {
       logHTML += `<div style="color:#38bdf8; font-weight:bold;">Attack Evaded!</div>`;
       if (hadUnitEvasionBuff) {
           delete dUnit.temp_Evasion;
           delete dUnit.persistent_Evasion;
       }
  }

  let finalDamage = 0;
  let breakthrough = 0;
  currentClash.targetDamageReduced = 0;
  currentClash.heroBreakthroughDamageReduced = 0;

  if (!evaded && currentClash.atkHit) {
      if (!currentClash.isPierced && currentClash.effectiveDef > 0 && currentClash.atkDamage > 0) {
          currentClash.targetDamageReduced = Math.min(currentClash.atkDamage, currentClash.effectiveDef);
      }
      finalDamage = Math.max(0, currentClash.atkDamage - currentClash.effectiveDef);
      if (currentClash.tType === 'bz' && currentClash.tSlot === dPlayer.battleZone.findIndex(s => s !== null)) {
          if (finalDamage > dUnit.currentHealth) {
              let rawBreakthrough = finalDamage - dUnit.currentHealth;
              // Official Teams Rule: Breakthrough damage from a defeated Vanguard hits the Hero of the player who controlled the Vanguard
              let btOwnerIdx = (dUnit.ownerIndex !== undefined) ? dUnit.ownerIndex : dPlayer.index;
              let btHeroPlayer = gameState.players[btOwnerIdx] || dPlayer;
              if (isTeamsMode() && btHeroPlayer.isEliminated) {
                  const mateIdx = getTeammateIndex(btHeroPlayer.index);
                  if (gameState.players[mateIdx] && !gameState.players[mateIdx].isEliminated) {
                      btHeroPlayer = gameState.players[mateIdx];
                  }
              }
              currentClash.breakthroughHeroPlayer = btHeroPlayer;
              let heroHasPierceProof = checkKeyword(btHeroPlayer.hero, btHeroPlayer, "pierceProof");
              let heroDef = (currentClash.isPierced && !heroHasPierceProof) ? 0 : getStat(btHeroPlayer.hero, "defense", btHeroPlayer);
              breakthrough = Math.max(0, rawBreakthrough - heroDef);
              currentClash.heroDef = heroDef;
              currentClash.rawBreakthrough = rawBreakthrough;
              if (rawBreakthrough > 0 && heroDef > 0) {
                  currentClash.heroBreakthroughDamageReduced = Math.min(rawBreakthrough, heroDef);
              }
          }
      }

      if (currentClash.isPierced) {
          logHTML += `<div style="color:#f43f5e; font-weight:bold;">Piercing Strike! (Defense Ignored)</div>`;
      } else if (currentClash.effectiveDef > 0) {
          logHTML += `<div style="color:#94a3b8; font-size:0.85rem;">Defense Mitigation: -${currentClash.effectiveDef} Damage</div>`;
      }
      logHTML += `<div>${dUnit.name} takes <strong style="color:#f43f5e; font-size:1.1rem;">${finalDamage}</strong> damage! (Gross: ${currentClash.atkDamage} - Def: ${currentClash.effectiveDef})</div>`;
  } else if (!currentClash.atkHit) {
       logHTML += `<div>Attack missed entirely!</div>`;
  }
  
  aUnit = currentClash.aInfo.type === 'skill' ? currentClash.attackerPlayer.hero : currentClash.attacker;
  let counterBreakthrough = 0;
  let rawCounterBreakthrough = 0;
  let counterHeroDef = 0;

  if (currentClash.defDamage > 0) {
      logHTML += `<div>${aUnit.name} takes <strong style="color:#f43f5e; font-size:1.1rem;">${currentClash.defDamage}</strong> counter damage!</div>`;
      
      // Breakthrough on Counterstrike against Attacking Vanguard
      const isAttackerVanguard = ((currentClash.aInfo.type === 'bz' || currentClash.aInfo.type === 'ally') && currentClash.aInfo.slot === currentClash.attackerPlayer.battleZone.findIndex(s => s !== null));
      if (isAttackerVanguard && currentClash.defDamage > aUnit.currentHealth) {
          rawCounterBreakthrough = currentClash.defDamage - aUnit.currentHealth;
          const aHero = currentClash.attackerPlayer.hero;
          const aHeroHasPierceProof = checkKeyword(aHero, currentClash.attackerPlayer, "pierceProof");
          const counterActor = (currentClash.tType === 'hero' && currentClash.heroCounterAsset) ? currentClash.heroCounterAsset : currentClash.tUnit;
          const isCounterPierced = checkKeyword(counterActor, currentClash.defenderPlayer, "piercing");
          counterHeroDef = (isCounterPierced && !aHeroHasPierceProof) ? 0 : getStat(aHero, "defense", currentClash.attackerPlayer);
          counterBreakthrough = Math.max(0, rawCounterBreakthrough - counterHeroDef);
          currentClash.counterBreakthrough = counterBreakthrough;
          currentClash.counterRawBreakthrough = rawCounterBreakthrough;
          currentClash.counterHeroDef = counterHeroDef;
          if (rawCounterBreakthrough > 0 && counterHeroDef > 0) {
              currentClash.counterHeroBreakthroughDamageReduced = Math.min(rawCounterBreakthrough, counterHeroDef);
          }
      }

      if (currentClash.defDamage >= aUnit.currentHealth) {
          logHTML += `<div style="color:#f43f5e; font-weight:bold; font-size:1.15rem; margin-top:6px;">💥 ${aUnit.name} was defeated by counterstrike! 💥</div>`;
          if (rawCounterBreakthrough > 0) {
              if (counterBreakthrough > 0) {
                  logHTML += `<div style="color:#f43f5e; font-weight:bold; font-size:1.1rem;">COUNTER BREAKTHROUGH: ${counterBreakthrough} damage hitting ${currentClash.attackerPlayer.hero.name}! (Overkill: ${rawCounterBreakthrough} - Hero Def: ${counterHeroDef})</div>`;
              } else {
                  logHTML += `<div style="color:#38bdf8; font-weight:bold; font-size:1.0rem;">COUNTER BREAKTHROUGH BLOCKED! Hero Defense absorbed all ${rawCounterBreakthrough} spillover damage.</div>`;
              }
          }
      }
  }

  if (finalDamage >= dUnit.currentHealth && !evaded && currentClash.atkHit) {
      logHTML += `<div style="color:#f43f5e; font-weight:bold; font-size:1.2rem; margin-top:8px;">💥 ${dUnit.name} was defeated! 💥</div>`;
      if (currentClash.rawBreakthrough > 0) {
          if (breakthrough > 0) {
              logHTML += `<div style="color:#f43f5e; font-weight:bold; font-size:1.1rem;">BREAKTHROUGH: ${breakthrough} damage hitting Hero! (Overkill: ${currentClash.rawBreakthrough} - Hero Def: ${currentClash.heroDef || 0})</div>`;
          } else {
              logHTML += `<div style="color:#38bdf8; font-weight:bold; font-size:1.0rem;">BREAKTHROUGH BLOCKED! Hero Defense absorbed all ${currentClash.rawBreakthrough} spillover damage.</div>`;
          }
      }
  }
  
  logHTML += `</div>`;
  
  currentClash.finalDamage = finalDamage;
  currentClash.breakthrough = breakthrough;
  currentClash.evaded = evaded;

  document.getElementById('clash-log').innerHTML += logHTML;

  if (!evaded && currentClash.atkHit) {
      let newDHP = Math.max(0, dUnit.currentHealth - finalDamage);
      let dMax = dUnit.maxHealth || dUnit.health;
      document.getElementById('clash-d-fill').style.width = Math.max(0, (newDHP / dMax) * 100) + '%';
      document.getElementById('clash-d-hp').innerText = `${newDHP} / ${dMax}`;
      playClashSlashAnimation('clash-defender-col');
      const defAllyDied = Boolean(currentClash.tType !== 'hero' && finalDamage >= dUnit.currentHealth);
      if (defAllyDied) dUnit._defeatSlashPlayed = true;
      if (typeof AudioManager !== 'undefined') {
          if (defAllyDied && AudioManager.playSlash2) AudioManager.playSlash2();
          else if (AudioManager.playSlash1) AudioManager.playSlash1();
      }
  }

  if (currentClash.defDamage > 0) {
      let newAHP = Math.max(0, aUnit.currentHealth - currentClash.defDamage);
      let aMax = aUnit.maxHealth || aUnit.health;
      document.getElementById('clash-a-fill').style.width = Math.max(0, (newAHP / aMax) * 100) + '%';
      document.getElementById('clash-a-hp').innerText = `${newAHP} / ${aMax}`;
      playClashSlashAnimation('clash-attacker-col');
      const atkAllyDied = Boolean(aUnit && aUnit.type !== 'Hero' && currentClash.defDamage >= aUnit.currentHealth);
      if (atkAllyDied) aUnit._defeatSlashPlayed = true;
      if (typeof AudioManager !== 'undefined') {
          if (atkAllyDied && AudioManager.playSlash2) AudioManager.playSlash2();
          else if (AudioManager.playSlash1) AudioManager.playSlash1();
      }
  }

  currentClash._resolved = true;
  currentClash._resolving = false;
  currentClash._phaseState = 'resolved';
  currentClash._completeReadySet = new Set();
  currentClash._readyPlayers = [];
  currentClash._localCompleteClicked = false;
  renderClashResolvedActions();
  if (onlineSession.active) {
    sendOnlineBroadcast({
      type: 'UI_CLASH_RESOLVED',
      logHTML: logHTML,
      currentClash: {
        atkHit: currentClash.atkHit,
        finalDamage: currentClash.finalDamage,
        defDamage: currentClash.defDamage,
        evaded: currentClash.evaded,
        breakthrough: currentClash.breakthrough,
        targetDamageReduced: currentClash.targetDamageReduced,
        heroBreakthroughDamageReduced: currentClash.heroBreakthroughDamageReduced,
        counterBreakthrough: currentClash.counterBreakthrough
      }
    });
  }
  if (currentClash.attackerPlayer?.isAI && currentClash.defenderPlayer?.isAI) {
    setTimeout(() => { if (currentClash) closeClashAndApply(true); }, 1200);
  }
  if (typeof dockTutorialHUDTopAfterClashRoll === 'function') dockTutorialHUDTopAfterClashRoll();
}

function renderClashResolvedActions() {
  const acts = document.getElementById('clash-actions');
  if (!acts || !currentClash) return;
  if (onlineSession.active) {
    const myIdx = Number(getLocalPlayerIndex());
    const readyList = Array.isArray(currentClash._readyPlayers) ? currentClash._readyPlayers.map(Number) : [];
    const localReady = Boolean(currentClash._localCompleteClicked || readyList.includes(myIdx));
    const oppReady = readyList.some(idx => idx !== myIdx);
    if (localReady) {
      acts.innerHTML = `<div style="text-align:center; padding:12px; color:#94a3b8; font-size:1.05rem; font-weight:bold;">⏳ Waiting on opponent to complete strike...</div>`;
      return;
    }
    const hintHTML = oppReady
      ? `<div style="text-align:center; font-size:0.85rem; color:#38bdf8; margin-bottom:8px; font-weight:bold;">✓ Opponent is ready — click Complete Strike when you're done reviewing</div>`
      : '';
    acts.innerHTML = `${hintHTML}<button class="btn btn-primary" onclick="this.disabled=true; closeClashAndApply()">Complete Strike</button>`;
    return;
  }
  acts.innerHTML = `<button class="btn btn-primary" onclick="this.disabled=true; closeClashAndApply()">Complete Strike</button>`;
}

async function handleOnlineCompleteStrikeReady(playerIndex) {
  if (!currentClash || currentClash._closing) return;
  if (!onlineSession.active || onlineSession.role !== 'HOST') return;
  if (!currentClash._completeReadySet) currentClash._completeReadySet = new Set();
  currentClash._completeReadySet.add(Number(playerIndex));
  const readyPlayers = Array.from(currentClash._completeReadySet);
  currentClash._readyPlayers = readyPlayers;

  const involvedIndices = new Set();
  if (currentClash.attackerPlayer && !currentClash.attackerPlayer.isAI && !currentClash.attackerPlayer.isEliminated) {
    involvedIndices.add(Number(currentClash.attackerPlayer.index));
  }
  if (currentClash.defenderPlayer && !currentClash.defenderPlayer.isAI && !currentClash.defenderPlayer.isEliminated) {
    involvedIndices.add(Number(currentClash.defenderPlayer.index));
  }
  const requiredHumans = Array.from(involvedIndices);

  const allReady = requiredHumans.length <= 1 || requiredHumans.every(idx => currentClash._completeReadySet.has(idx));
  if (!allReady) {
    sendOnlineBroadcast({
      type: 'UI_CLASH_COMPLETE_STATUS',
      readyPlayers,
      requiredCount: requiredHumans.length
    });
    if (currentClash._phaseState === 'resolved') {
      renderClashResolvedActions();
    }
    return;
  }
  await closeClashAndApply(true);
}

async function closeClashAndApply(forceClose = false) {
  if (!currentClash || currentClash._closing) return;
  if (onlineSession.active && !forceClose) {
    if (currentClash._localCompleteClicked) return;
    currentClash._localCompleteClicked = true;
    renderClashResolvedActions();
    if (onlineSession.role !== 'HOST') {
      sendOnlineBroadcast({
        type: 'CLIENT_ACTION',
        action: 'completeStrikeReady',
        playerIndex: getLocalPlayerIndex()
      });
      return;
    }
    await handleOnlineCompleteStrikeReady(getLocalPlayerIndex());
    return;
  }
  currentClash._closing = true;
  document.getElementById('clash-modal').style.display = 'none';
  if (onlineSession.active && onlineSession.role === 'HOST') {
    sendOnlineBroadcast({ type: 'UI_CLASH_MODAL_HIDE' });
  }
  const clash = currentClash;
  const attackerPlayer = gameState.players[clash.aInfo.playerIndex];
  const attacker = clash.aInfo.card;
  const tUnit = clash.tUnit;
  let aUnit = clash.aInfo.type === 'skill' ? attackerPlayer.hero : attacker;
  try {

  if (!currentClash.evaded && currentClash.atkHit) {
      if (currentClash.tType === 'hero') {
          tUnit.currentHealth -= currentClash.finalDamage;
      } else {
        tUnit.currentHealth -= currentClash.finalDamage;
        if (tUnit.currentHealth <= 0) {
          if (currentClash.tType === 'bz' && currentClash.tSlot === currentClash.defenderPlayer.battleZone.findIndex(s => s !== null) && currentClash.breakthrough > 0) {
            const btHeroPlayer = currentClash.breakthroughHeroPlayer || gameState.players[tUnit.ownerIndex ?? currentClash.defenderPlayer.index] || currentClash.defenderPlayer;
            btHeroPlayer.hero.currentHealth -= currentClash.breakthrough;
            addLogEntry(`<strong style="color:var(--crimson);">Breakthrough:</strong> ${btHeroPlayer.hero.name} took ${currentClash.breakthrough} excess damage!`);
          }
          await checkDefeated(currentClash.defenderPlayer, tUnit);
        }
      }

      // KNOCKBACK LOGIC
      if (checkKeyword(aUnit, attackerPlayer, "knockback") || checkKeyword(attacker, attackerPlayer, "knockback")) {
          addLogEntry(`<strong style="color:var(--mana);">Knockback</strong> triggered!`);
          if (currentClash.tType === 'hero') {
              let validSkills = currentClash.defenderPlayer.skills.map((s, i) => ({ s, i })).filter(item => item.s && (item.s.charge || 0) > 0);
              if (validSkills.length > 0) {
                  if (attackerPlayer.isAI) {
                      let pick = validSkills[Math.floor(Math.random() * validSkills.length)].s;
                      pick.charge = Math.max(0, pick.charge - 2);
                      addLogEntry(`${pick.name} lost 2 charge from Knockback!`);
                  } else {
                      let opts = validSkills.map(item => ({ text: `${item.s.name} (Charge: ${item.s.charge})`, value: item.s }));
                      let chosen = await showModalAsync("Knockback", "Choose an enemy skill to lose 2 Charge:", opts);
                      if (chosen) {
                          chosen.charge = Math.max(0, chosen.charge - 2);
                          addLogEntry(`${chosen.name} lost 2 charge from Knockback!`);
                      }
                  }
              }
          } else {
              tUnit.charge = Math.max(0, (tUnit.charge || 0) - 2);
              addLogEntry(`${tUnit.name} lost 2 charge from Knockback!`);
          }
      }

      // FREEZE LOGIC
      if (checkKeyword(aUnit, attackerPlayer, "freeze") || checkKeyword(attacker, attackerPlayer, "freeze")) {
          addLogEntry(`<strong style="color:var(--mana);">Freeze</strong> triggered!`);
          let dex = getStat(aUnit, 'dexterity', attackerPlayer);
          let isAdv = checkKeyword(aUnit, attackerPlayer, "advantage") || checkKeyword(attacker, attackerPlayer, "advantage");
          let isDoubleAdv = checkKeyword(aUnit, attackerPlayer, "doubleAdvantage") || checkKeyword(attacker, attackerPlayer, "doubleAdvantage");
          let isDisadv = checkKeyword(aUnit, attackerPlayer, "disadvantage") || checkKeyword(attacker, attackerPlayer, "disadvantage");
          let aptitudeVal = getAptitudeVal(attacker, attackerPlayer, aUnit);
          
          let freezeRollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
          let freezeRoll = freezeRollObj.finalRoll;
          let total = freezeRoll + dex;
          let forceWin = aUnit.temp_autoChanceWin || attacker.temp_autoChanceWin;
          if (aUnit.temp_autoChanceWin) delete aUnit.temp_autoChanceWin;
          if (attacker.temp_autoChanceWin) delete attacker.temp_autoChanceWin;
                  
          let advText = formatAdvText(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
          
          await performAnimatedRoll("Freeze Chance", `<strong>${aUnit.name}</strong> is rolling to Freeze!${advText}`, freezeRoll, dex, 11, forceWin, freezeRollObj, attackerPlayer.index);
          if (forceWin) total = 99;
          
          if (total >= 11) {
              tUnit.isExhausted = true;
              tUnit.isFrozen = true;
              addLogEntry(`<strong style="color:#38bdf8;">Freeze Successful!</strong> ${tUnit.name} is exhausted.`);
              await dispatchGlobalHook('onChanceWin', { triggerPlayer: attackerPlayer, rollerUnit: aUnit });
          } else {
              addLogEntry(`<span style="color:#94a3b8;">Freeze Chance Failed.</span>`);
          }
      }

      // LEACH LOGIC
      if (currentClash.finalDamage > 0 && (checkKeyword(aUnit, attackerPlayer, "leach") || checkKeyword(attacker, attackerPlayer, "leach"))) {
          const maxH = aUnit.maxHealth || aUnit.health;
          if (aUnit.currentHealth < maxH) {
              aUnit.currentHealth = Math.min(maxH, aUnit.currentHealth + 1);
              addLogEntry(`<strong style="color:#10b981;">Leach:</strong> ${aUnit.name} gained 1 Health!`);
              gameState.healthGainedThisTurn = (gameState.healthGainedThisTurn || 0) + 1;
              await dispatchGlobalHook('onHeal', { triggerPlayer: attackerPlayer, healedTarget: aUnit, amount: 1, healAmount: 1 });
          }
      }
  }

  if (currentClash.defDamage > 0) {
    if (currentClash.counterBreakthrough > 0) {
      const aBtOwner = gameState.players[aUnit.ownerIndex ?? attackerPlayer.index] || attackerPlayer;
      aBtOwner.hero.currentHealth -= currentClash.counterBreakthrough;
      addLogEntry(`<strong style="color:var(--crimson);">Counter Breakthrough:</strong> ${aBtOwner.hero.name} took ${currentClash.counterBreakthrough} spillover damage from counterstrike!`);
    }
    if (currentClash.counterHeroBreakthroughDamageReduced > 0) {
      await dispatchGlobalHook('onDamageReduced', {
        triggerPlayer: attackerPlayer,
        defenderUnit: attackerPlayer.hero,
        damageReduced: currentClash.counterHeroBreakthroughDamageReduced
      });
    }
    aUnit.currentHealth -= currentClash.defDamage;
    if (currentClash.aInfo.type !== 'skill' && aUnit.currentHealth <= 0) await checkDefeated(attackerPlayer, aUnit);
    const counterDmgSource = (currentClash.tType === 'hero' && currentClash.heroCounterAsset) ? currentClash.heroCounterAsset : tUnit;
    await dispatchGlobalHook('onDamageDealt', { triggerPlayer: currentClash.defenderPlayer, damageSource: counterDmgSource, damagedTarget: aUnit, damage: currentClash.defDamage, attackRollValue: currentClash.defSkillDieRoll || 0 });
  }

  const hasMultiStrike = attacker.strikeType === "Multi" || checkKeyword(attacker, attackerPlayer, "multiStrike") || checkKeyword(aUnit, attackerPlayer, "multiStrike");
  const hasNoExhaustNext = Boolean(aUnit?.noExhaustNextStrike || attacker?.noExhaustNextStrike);
  if (hasNoExhaustNext) {
    if (aUnit?.noExhaustNextStrike) delete aUnit.noExhaustNextStrike;
    if (attacker?.noExhaustNextStrike) delete attacker.noExhaustNextStrike;
    addLogEntry(`<strong style="color:#38bdf8;">${aUnit.name}</strong> did not exhaust on their strike!`);
  } else if (!hasMultiStrike) {
    if (currentClash.aInfo.type === 'skill') attackerPlayer.hero.isExhausted = true;
    else {
      attacker.isExhausted = true;
      if (aUnit && aUnit !== attacker) aUnit.isExhausted = true;
    }
  }

  if (currentClash.isCounter) {
    let counterAsset = currentClash.tType === 'hero' ? currentClash.heroCounterAsset : currentClash.tUnit;
    const isFreeCounter = Boolean(currentClash.usedFreeCounterstrike);
    if (!isFreeCounter && counterAsset && counterAsset.strikeType !== "Multi" && !checkKeyword(counterAsset, currentClash.defenderPlayer, "multiStrike")) {
        if (currentClash.tType === 'hero') currentClash.defenderPlayer.hero.isExhausted = true;
        else currentClash.tUnit.isExhausted = true;
    }
  }

  if (!currentClash.evaded && currentClash.atkHit) {
      if (currentClash.targetDamageReduced > 0) {
          await dispatchGlobalHook('onDamageReduced', {
              triggerPlayer: currentClash.defenderPlayer,
              defenderUnit: tUnit,
              damageReduced: currentClash.targetDamageReduced
          });
      }
      if (currentClash.heroBreakthroughDamageReduced > 0 && tUnit !== currentClash.defenderPlayer.hero) {
          await dispatchGlobalHook('onDamageReduced', {
              triggerPlayer: currentClash.defenderPlayer,
              defenderUnit: currentClash.defenderPlayer.hero,
              damageReduced: currentClash.heroBreakthroughDamageReduced
          });
      }
      await dispatchGlobalHook('onDamageDealt', { triggerPlayer: attackerPlayer, damageSource: attacker, damagedTarget: tUnit, damage: currentClash.finalDamage, attackRollValue: currentClash.atkSkillDieRoll || 0 });
      await dispatchGlobalHook('onStrikeResolution', { triggerPlayer: attackerPlayer, attackRollValue: currentClash.atkSkillDieRoll || currentClash.finalDamage });
  }

  if (clash.isCounter && !gameState.gameOver) {
      const counterActor = (clash.tType === 'hero' && clash.heroCounterAsset) ? clash.heroCounterAsset : clash.tUnit;
      await dispatchGlobalHook('onCounterstrike', { triggerPlayer: clash.defenderPlayer, counterstriker: counterActor, counterstrikerPlayer: clash.defenderPlayer, originalAttackerPlayer: attackerPlayer, strikeCount: clash.strikeNum, aInfo: clash.aInfo });
  }

  if (attacker?.mechanics?.strikeEndsCombatPhase || currentClash?.attacker?.mechanics?.strikeEndsCombatPhase || currentClash?.aInfo?.card?.mechanics?.strikeEndsCombatPhase) {
      gameState.strikesUsed = gameState.maxStrikes;
      updateStrikePips();
      addLogEntry(`<strong style="color:var(--crimson);">Striking with ${attacker.name} ends your combat phase.</strong>`);
  }

  gameState.selectedAttacker = null; document.querySelectorAll('.card-slot').forEach(s => s.classList.remove('targetable'));
      
  // CLEANUP STRIKE-SPECIFIC BUFFS
  gameState.players.forEach(p => {
      [p.hero, ...p.battleZone, ...p.bench, ...p.skills].forEach(u => {
          if (u) {
              Object.keys(u).forEach(k => { if(k.startsWith("strikeTemp")) delete u[k]; });
          }
      });
  });

  const breakthroughHeroTargets = [];
  if (!currentClash.evaded && currentClash.atkHit && currentClash.breakthrough > 0 && currentClash.tType === 'bz') {
    const btHeroPlayer = currentClash.breakthroughHeroPlayer || gameState.players[tUnit.ownerIndex ?? currentClash.defenderPlayer.index] || currentClash.defenderPlayer;
    if (btHeroPlayer) breakthroughHeroTargets.push({ playerIndex: btHeroPlayer.index, zone: 'hero', slot: 0 });
  }
  if (currentClash.defDamage > 0 && currentClash.counterBreakthrough > 0) {
    const aBtOwner = gameState.players[aUnit.ownerIndex ?? attackerPlayer.index] || attackerPlayer;
    if (aBtOwner) breakthroughHeroTargets.push({ playerIndex: aBtOwner.index, zone: 'hero', slot: 0 });
  }

  if (typeof onTutorialAction === 'function') onTutorialAction('CLASH_CLOSED', { currentClash });
  } catch (err) {
    console.error("Error in closeClashAndApply:", err);
  }
  const breakthroughHeroTargetsSafe = [];
  if (clash && !clash.evaded && clash.atkHit && clash.breakthrough > 0 && clash.tType === 'bz') {
    const btHeroPlayer = clash.breakthroughHeroPlayer || gameState.players[tUnit.ownerIndex ?? clash.defenderPlayer.index] || clash.defenderPlayer;
    if (btHeroPlayer) breakthroughHeroTargetsSafe.push({ playerIndex: btHeroPlayer.index, zone: 'hero', slot: 0, label: `${clash.breakthrough} Breakthrough` });
  }
  if (clash && clash.defDamage > 0 && clash.counterBreakthrough > 0) {
    const aBtOwner = gameState.players[aUnit.ownerIndex ?? attackerPlayer.index] || attackerPlayer;
    if (aBtOwner) breakthroughHeroTargetsSafe.push({ playerIndex: aBtOwner.index, zone: 'hero', slot: 0, label: `${clash.counterBreakthrough} Breakthrough` });
  }
  if (breakthroughHeroTargetsSafe.length > 0) {
    window._boardSlashHoldUntil = Date.now() + 1000;
  }
  currentClash = null;
  checkGameOver(); renderAll();
  if (onlineSession.active) {
    sendOnlineBroadcast({ type: 'UI_CLASH_END', hasBreakthrough: breakthroughHeroTargetsSafe.length > 0 });
    if (onlineSession.role === 'HOST') broadcastOnlineState();
  }

  for (const btInfo of breakthroughHeroTargetsSafe) {
    playBoardSlashAnimation(btInfo);
    if (onlineSession.active) {
      sendOnlineBroadcast({ type: 'UI_BOARD_SLASH', targetInfo: btInfo });
    }
  }

  const pendingIrith = gameState.pendingIrithFollowUp;
  gameState.pendingIrithFollowUp = null;

  if (pendingIrith && !gameState.gameOver) {
      const hero = attackerPlayer.hero;
      if (hero && hero.currentHealth > 0) {
          // Check if original target is still valid and alive
          let targetAlive = false;
          let targetUnit = pendingIrith.tUnit;
          if (pendingIrith.tType === 'hero') {
              targetAlive = pendingIrith.defenderPlayer.hero.currentHealth > 0;
              targetUnit = pendingIrith.defenderPlayer.hero;
          } else if (pendingIrith.tType === 'bz' || pendingIrith.tType === 'ally') {
              targetAlive = pendingIrith.defenderPlayer.battleZone.includes(pendingIrith.tUnit) && pendingIrith.tUnit.currentHealth > 0;
          } else if (pendingIrith.tType === 'bench') {
              targetAlive = pendingIrith.defenderPlayer.bench.includes(pendingIrith.tUnit) && pendingIrith.tUnit.currentHealth > 0;
          }

          addLogEntry(`<strong>${hero.name}</strong> must strike after if able!`);

          if (!attackerPlayer.isAI) {
              gameState.selectedAttacker = pendingIrith.originalAInfo;
              gameState.irithMandatoryStrike = true;
              highlightCombatTargets();
              renderAll();
              showToast(`${hero.name} must strike after! Choose any valid enemy target.`, false);
              return;
          }

          if (targetAlive) {
              await promptDefenderDeclarationAsync(pendingIrith.originalAInfo, pendingIrith.defenderPlayer, pendingIrith.tType, pendingIrith.tSlot, targetUnit);
              return;
          } else {
              const opp = pendingIrith.defenderPlayer;
              const hasBzAllies = opp.battleZone.some(s => s !== null);
              const isRanged = pendingIrith.originalAInfo.card.attackType === "Ranged" || pendingIrith.originalAInfo.type === "skill";

              if (!hasBzAllies || isRanged) {
                  await promptDefenderDeclarationAsync(pendingIrith.originalAInfo, opp, 'hero', 0, opp.hero);
                  return;
              } else {
                  const firstValidAlly = opp.battleZone.find(s => s !== null);
                  const validAllySlot = opp.battleZone.indexOf(firstValidAlly);
                  await promptDefenderDeclarationAsync(pendingIrith.originalAInfo, opp, 'bz', validAllySlot, firstValidAlly);
                  return;
              }
          }
      }
  }

  if (PHASES[gameState.currentPhaseIndex] === "COMBAT" && gameState.players[gameState.activePlayerIndex].isAI) setTimeout(checkAIAction, window.LOREFALL_SIM_FAST ? 10 : 1000);
}

async function checkDefeated(player, unit) {
  if (unit && unit._defeatSlashPlayed) {
    delete unit._defeatSlashPlayed;
  } else if (typeof AudioManager !== 'undefined' && AudioManager.playSlash2) {
    AudioManager.playSlash2();
    if (onlineSession.active && onlineSession.role === 'HOST') {
      sendOnlineBroadcast({ type: 'UI_SOUND', sound: 'slash2' });
    }
  }
  // Visual death animation on the board before removal
  const prx = getPlayerBoardZonePrefix(player.index);
  let slotEl = null;
  for (let i = 0; i < 3; i++) {
    if (player.battleZone[i] === unit || (player.battleZone[i]?.instanceId && player.battleZone[i].instanceId === unit.instanceId)) {
      slotEl = document.getElementById(`${prx}-bz-${i}`);
      break;
    }
    if (player.bench[i] === unit || (player.bench[i]?.instanceId && player.bench[i].instanceId === unit.instanceId)) {
      slotEl = document.getElementById(`${prx}-bench-${i}`);
      break;
    }
  }
  if (slotEl) {
    const cardMiniEl = slotEl.querySelector('.card-mini');
    if (cardMiniEl) {
      cardMiniEl.classList.add('anim-card-die');
      await new Promise(r => setTimeout(r, 450));
      cardMiniEl.classList.remove('anim-card-die');
    }
    slotEl.classList.remove('anim-card-die');
    slotEl._currentCardHTML = null;
    slotEl.innerHTML = '';
  }

  addLogEntry("<strong>" + unit.name + "</strong> was defeated!");
  gameState.enemiesDefeatedThisTurn = true;
  if (gameState && Array.isArray(gameState.players) && player) {
    gameState.players.forEach(pl => {
      if (pl && !isSameTeam(pl.index, player.index)) {
        pl.defeatedEnemyAllyThisTurn = true;
      }
    });
  }
  await dispatchGlobalHook('onDefeat', { triggerPlayer: player, defeatedUnit: unit });
  
  const wasInBattleZone = player.battleZone.some(u => u && (u === unit || (u.instanceId && unit.instanceId && u.instanceId === unit.instanceId)));
  const leftoverCharge = unit.charge || 0;

  for (let i = 0; i < player.battleZone.length; i++) {
    const u = player.battleZone[i];
    if (u && (u === unit || (u.instanceId && unit.instanceId && u.instanceId === unit.instanceId))) {
      player.battleZone[i] = null;
    }
  }
  for (let i = 0; i < player.bench.length; i++) {
    const u = player.bench[i];
    if (u && (u === unit || (u.instanceId && unit.instanceId && u.instanceId === unit.instanceId))) {
      player.bench[i] = null;
    }
  }
  shiftSlotsLeft(player);
  ensureTeamSharedZones(player.index);

  // Official Lorefall Rule: Charge Inheritance
  if (wasInBattleZone && leftoverCharge > 0) {
    const eligibleBenchAllies = player.bench.filter(u => u && (u.charge || 0) < (u.chargeReq || 1));
    if (eligibleBenchAllies.length > 0) {
      let chosenHeir = null;
      if (player.isAI) {
        eligibleBenchAllies.sort((a, b) => {
          const aNeed = Math.max(1, (a.chargeReq || 1) - (a.charge || 0));
          const bNeed = Math.max(1, (b.chargeReq || 1) - (b.charge || 0));
          const aCompletes = leftoverCharge >= aNeed ? 1 : 0;
          const bCompletes = leftoverCharge >= bNeed ? 1 : 0;
          if (aCompletes !== bCompletes) return bCompletes - aCompletes;
          const aVal = estimateCardExpectedDamage(a, player) + (a.manaCost || 1) * 2;
          const bVal = estimateCardExpectedDamage(b, player) + (b.manaCost || 1) * 2;
          if (aVal !== bVal) return bVal - aVal;
          return aNeed - bNeed;
        });
        chosenHeir = eligibleBenchAllies[0];
      } else {
        if (eligibleBenchAllies.length === 1) {
          chosenHeir = eligibleBenchAllies[0];
        } else {
          const options = eligibleBenchAllies.map(ally => ({
            text: `${ally.name} (${ally.charge || 0}/${ally.chargeReq || 1} Charge)`,
            value: ally
          }));
          chosenHeir = await showModalAsync("Charge Inheritance", `<strong>${unit.name}</strong> was defeated with ${leftoverCharge} Charge!<br>Choose a Benched Ally to inherit the Charge:`, options);
          if (!chosenHeir) chosenHeir = eligibleBenchAllies[0];
        }
      }
      if (chosenHeir) {
        const prevCh = chosenHeir.charge || 0;
        chosenHeir.charge = Math.min(chosenHeir.chargeReq || 1, prevCh + leftoverCharge);
        const gained = chosenHeir.charge - prevCh;
        addLogEntry(`<strong style="color:#a855f7;">Charge Inheritance:</strong> <strong>${chosenHeir.name}</strong> on the Bench inherited <strong>+${gained} Charge</strong> from <strong>${unit.name}</strong> (${chosenHeir.charge}/${chosenHeir.chargeReq})!`);
      }
    } else {
      addLogEntry(`<span style="color:#94a3b8;">Charge Inheritance: No eligible Benched Allies under their Charge threshold to inherit ${leftoverCharge} Charge.</span>`);
    }
  }
  if (unit.equipment && unit.equipment.length > 0) {
    const pDiff = (player && player.aiDifficultyOverride) ? player.aiDifficultyOverride : (gameState.aiDifficulty || "MEDIUM");
    const aiProfile = player.isAI ? getAIDifficultyProfile(pDiff) : null;
    unit.equipment.forEach(eq => {
      const eqOwner = gameState.players[eq.ownerIndex ?? player.index] || player;
      const eqCost = Number(eq.goldCost) || 0;
      let reEquipped = false;
      if (player.isAI && eqOwner === player && aiProfile && aiProfile.useReEquip && (player.gold || 0) >= eqCost) {
        const isHighValueEq = Boolean((eq.defenseModifier || 0) >= 2 || eq.attack || (eq.rangedAttack || 0) >= 2 || (eq.powerModifier || 0) >= 2);
        const hasHealFlash = player.hand.some(h => h && h.type === "Flash" && classifyFlashCard(h).isHeal);
        const keepBuffer = (hasHealFlash && !isHighValueEq) ? 1 : 0;
        if ((player.gold || 0) - eqCost >= keepBuffer) {
          const reTargets = [player.hero, ...player.battleZone.filter(u => u && u !== unit && u.currentHealth > 0), ...player.bench.filter(u => u && u.currentHealth > 0)].filter(u => canUnitEquipCard(u, eq));
          if (reTargets.length > 0) {
            const newHost = reTargets[0];
            player.gold -= eqCost;
            eq.charge = 0;
            eq.chargeAddedThisTurn = 0;
            if (!newHost.equipment) newHost.equipment = [];
            newHost.equipment.push(eq);
            reEquipped = true;
            addLogEntry(`<strong style="color:var(--gold);">Re-Equip:</strong> ${player.name} paid ${eqCost} Gold to re-attach <strong>${eq.name}</strong> to <strong>${newHost.name}</strong>!`);
          }
        }
      }
      if (!reEquipped) {
        eqOwner.discard.push(eq);
        addLogEntry(`Equipment <strong>${eq.name}</strong> was discarded.`);
      }
    });
    unit.equipment = [];
  }
  const unitOwner = gameState.players[unit.ownerIndex ?? player.index] || player;
  unitOwner.discard.push(unit);
  renderAll();
}

function shiftSlotsLeft(player) {
  const newBz = player.battleZone.filter(u => u !== null); while(newBz.length < 3) newBz.push(null); player.battleZone = newBz;
  const newB = player.bench.filter(u => u !== null); while(newB.length < 3) newB.push(null); player.bench = newB;
  ensureTeamSharedZones(player.index);
  const prx = getPlayerBoardZonePrefix(player.index);
  for (let s = 0; s < 3; s++) {
    const bzEl = document.getElementById(`${prx}-bz-${s}`);
    if (bzEl) {
      bzEl._currentCardHTML = null;
      bzEl.classList.remove('anim-card-die');
      bzEl.style.opacity = '1';
      const m = bzEl.querySelector('.card-mini');
      if (m) {
        m.classList.remove('anim-card-die');
        m.style.opacity = '';
        m.style.filter = '';
        m.style.transform = '';
      }
    }
    const benchEl = document.getElementById(`${prx}-bench-${s}`);
    if (benchEl) {
      benchEl._currentCardHTML = null;
      benchEl.classList.remove('anim-card-die');
      benchEl.style.opacity = '1';
      const m = benchEl.querySelector('.card-mini');
      if (m) {
        m.classList.remove('anim-card-die');
        m.style.opacity = '';
        m.style.filter = '';
        m.style.transform = '';
      }
    }
  }
}

function handlePlayerElimination(player) {
  if (!player || player.isEliminated) return;
  player.isEliminated = true;
  player.hero.currentHealth = 0;
  player.manaPool = 0;
  addLogEntry(`<strong style="color:#ef4444;">💀 ${player.name} (${player.hero.name}) has been defeated!</strong>`);

  if (!player._defeatSlashShown) {
    player._defeatSlashShown = true;
    const heroTargetInfo = { playerIndex: player.index, zone: 'hero', slot: 0, label: 'DEFEATED!' };
    playBoardSlashAnimation(heroTargetInfo, 'slash2');
    if (onlineSession.active && onlineSession.role === 'HOST') {
      sendOnlineBroadcast({ type: 'UI_BOARD_SLASH', targetInfo: heroTargetInfo, sound: 'slash2' });
    }
  }

  // Official Teams Rule: When a player's Hero reaches 0 HP, that player is eliminated,
  // all Allies and Equipment they controlled on the field are immediately removed from play,
  // and their Hero no longer generates Mana.
  if (isTeamsMode()) {
    for (let i = 0; i < player.battleZone.length; i++) {
      const u = player.battleZone[i];
      if (u && (u.ownerIndex ?? player.index) === player.index) {
        if (u.equipment && u.equipment.length > 0) {
          u.equipment.forEach(eq => {
            const eqOwner = gameState.players[eq.ownerIndex ?? player.index] || player;
            eqOwner.discard.push(eq);
          });
          u.equipment = [];
        }
        player.discard.push(u);
        player.battleZone[i] = null;
      }
    }
    for (let i = 0; i < player.bench.length; i++) {
      const u = player.bench[i];
      if (u && (u.ownerIndex ?? player.index) === player.index) {
        if (u.equipment && u.equipment.length > 0) {
          u.equipment.forEach(eq => {
            const eqOwner = gameState.players[eq.ownerIndex ?? player.index] || player;
            eqOwner.discard.push(eq);
          });
          u.equipment = [];
        }
        player.discard.push(u);
        player.bench[i] = null;
      }
    }
    // Also remove any equipment owned by the eliminated player that was attached to a teammate's units/Hero
    gameState.players.forEach(pl => {
      if (!pl) return;
      [pl.hero, ...pl.battleZone, ...pl.bench].forEach(u => {
        if (u && u.equipment && u.equipment.length > 0) {
          const keptEq = [];
          u.equipment.forEach(eq => {
            if ((eq.ownerIndex ?? pl.index) === player.index) {
              player.discard.push(eq);
            } else {
              keptEq.push(eq);
            }
          });
          u.equipment = keptEq;
        }
      });
    });
    shiftSlotsLeft(player);
    ensureTeamSharedZones(player.index);
    addLogEntry(`<span style="color:#f43f5e;">All Allies and Equipment controlled by ${player.name} were removed from play!</span>`);
  }

  // If the viewed opponent in FFA was eliminated, switch view to a surviving opponent if available
  if (isFFAMode() && gameState.viewedOpponentIndex === player.index) {
    const nextLivingOpp = gameState.players.find(p => p && p.index !== getLocalPlayerIndex() && !p.isEliminated);
    if (nextLivingOpp) gameState.viewedOpponentIndex = nextLivingOpp.index;
  }
}

function presentVictoryHeroShowcase(title, headlineHTML, winningPlayer, fromNetwork = false) {
  const hero = winningPlayer?.hero || null;
  let heroVisualHTML = '';
  if (hero) {
    if (typeof hasCardArt === 'function' && hasCardArt(hero)) {
      const artUrl = getCardArtUrl(hero);
      const safeName = (hero.name || '').replace(/'/g, "\\'");
      heroVisualHTML = `
        <div style="display:flex; justify-content:center; margin:6px 0 12px;">
          <div style="width:min(220px, 56vw); border-radius:12px; overflow:hidden; border:2px solid var(--gold); box-shadow:0 16px 40px rgba(0,0,0,0.92), 0 0 28px rgba(250,204,21,0.45); background:#0f172a;">
            <img src="${artUrl}" alt="${safeName}" style="width:100%; height:auto; display:block;" onerror="handleCardArtError('${safeName}', this)">
          </div>
        </div>
      `;
    } else if (typeof generateClassicFullCardView === 'function') {
      heroVisualHTML = `<div style="width:min(240px, 60vw); margin:6px auto 12px;">${generateClassicFullCardView(hero, winningPlayer, 'hero', 0, false, 'END', true)}</div>`;
    }
  }

  const subLine = winningPlayer
    ? `<div style="text-align:center; font-size:0.9rem; color:#cbd5e1; margin-top:4px;">Victor: <strong style="color:#38bdf8;">${winningPlayer.name}</strong>${hero ? ` • <strong>${hero.name}</strong> (${Math.max(0, hero.currentHealth || 0)} HP remaining)` : ''}</div>`
    : '';

  if (onlineSession.active && onlineSession.role === 'HOST' && !fromNetwork) {
    sendOnlineBroadcast({
      type: 'UI_GAME_OVER',
      title,
      headlineHTML,
      winnerIndex: winningPlayer ? winningPlayer.index : null
    });
  }

  const returnAction = () => {
    if (onlineSession.active && typeof exitOnlineSession === 'function') exitOnlineSession(true);
    else location.reload();
  };

  showModal(
    title,
    `${heroVisualHTML}${headlineHTML}${subLine}`,
    [{ text: "Return to Menu", action: returnAction }]
  );
}

async function resolveSimultaneousDefeatRollOff(tiedPlayers, modeLabel = '1V1') {
  const candidates = (tiedPlayers || []).filter(p => p && p.hero);
  if (candidates.length === 0) {
    presentVictoryHeroShowcase("GAME OVER", `<h2 style='color:var(--gold); text-align:center;'>TIE GAME!</h2>`, null);
    return;
  }
  if (candidates.length === 1) {
    const solo = candidates[0];
    presentVictoryHeroShowcase("VICTORY!", `<h2 style='color:var(--gold); text-align:center; margin:0;'>🏆 ${solo.name} IS THE VICTOR!</h2>`, solo);
    return;
  }

  addLogEntry(`<strong style="color:var(--gold);">Simultaneous Defeat!</strong> Heroes roll Chance (D20 + Dexterity) to determine the Victor!`);

  let pool = [...candidates];
  let round = 1;
  let winner = null;
  let lastSummary = [];

  while (!winner) {
    const results = [];
    for (const p of pool) {
      const hero = p.hero;
      const dex = (typeof getStat === 'function' ? getStat(hero, 'dexterity', p) : hero.dexterity) || 0;
      const isAdv = typeof checkKeyword === 'function' ? checkKeyword(hero, p, "advantage") : false;
      const isDisadv = typeof checkKeyword === 'function' ? checkKeyword(hero, p, "disadvantage") : false;
      const isDoubleAdv = typeof checkKeyword === 'function' ? checkKeyword(hero, p, "doubleAdvantage") : false;
      const aptVal = typeof getAptitudeVal === 'function' ? getAptitudeVal(hero, p) : 0;

      const rollObj = (typeof rollD20AdvDetailed === 'function')
        ? rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptVal)
        : { finalRoll: Math.floor(Math.random() * 20) + 1, allRolls: null };
      const dieRoll = rollObj.finalRoll;
      const total = dieRoll + dex;
      const title = round > 1 ? `Sudden Death Tiebreaker #${round}` : "Simultaneous Defeat Chance Roll";

      await performAnimatedRoll(
        title,
        `<strong>${hero.name}</strong> (${p.name}) rolls D20 + Dexterity (${dex}) for Victory!`,
        dieRoll,
        dex,
        null,
        false,
        rollObj,
        p.index
      );
      addLogEntry(`<strong>${hero.name}</strong> (${p.name}) rolled ${dieRoll} + Dex ${dex} = <strong style="color:var(--gold);">${total}</strong>`);
      results.push({ player: p, total, dieRoll, dex });
    }

    lastSummary = results.map(r => `${r.player.hero.name}: ${r.total}`);
    const maxTotal = Math.max(...results.map(r => r.total));
    const top = results.filter(r => r.total === maxTotal);
    if (top.length === 1) {
      winner = top[0].player;
    } else {
      pool = top.map(t => t.player);
      round++;
      addLogEntry(`<strong style="color:#f59e0b;">Roll-off tied at ${maxTotal}! Re-rolling...</strong>`);
    }
  }

  let modalTitle = "VICTORY!";
  let headlineHTML = `<h2 style='color:var(--gold); text-align:center; margin:0;'>🏆 ${winner.name} IS THE VICTOR!</h2>`;
  if (modeLabel === 'TEAMS') {
    const teamNum = winner.index < 2 ? 1 : 2;
    const tPlayers = teamNum === 1 ? [gameState.players[0], gameState.players[1]] : [gameState.players[2], gameState.players[3]];
    const teamText = `TEAM ${teamNum} (${tPlayers[0]?.name.split(' (')[0]} & ${tPlayers[1]?.name.split(' (')[0]})`;
    modalTitle = "GAME OVER — TEAMS (2v2)";
    headlineHTML = `<h2 style='color:var(--gold); text-align:center; margin:0;'>🏆 ${teamText} — VICTORY!</h2>`;
  } else if (modeLabel === 'FFA') {
    modalTitle = "GAME OVER — FREE FOR ALL";
    headlineHTML = `<h2 style='color:var(--gold); text-align:center; margin:0;'>👑 ${winner.name} IS THE VICTOR!</h2>`;
  }
  headlineHTML += `<div style="text-align:center; font-size:0.85rem; color:#fbbf24; margin-top:6px;">Won Simultaneous Defeat Chance Roll (${lastSummary.join(' vs ')})</div>`;

  presentVictoryHeroShowcase(modalTitle, headlineHTML, winner);
}

function checkGameOver() {
  if (gameState.gameOver) return;
  let hadElimination = false;
  const newlyEliminated = [];
  gameState.players.forEach(p => {
    if (p && p.hero && p.hero.currentHealth <= 0 && !p.isEliminated) {
      hadElimination = true;
      newlyEliminated.push(p);
      handlePlayerElimination(p);
    }
  });

  const delayMs = window.LOREFALL_SIM_FAST ? 10 : (hadElimination ? 2000 : 0);

  if (isTeamsMode()) {
    const team1Alive = (gameState.players[0] && !gameState.players[0].isEliminated) || (gameState.players[1] && !gameState.players[1].isEliminated);
    const team2Alive = (gameState.players[2] && !gameState.players[2].isEliminated) || (gameState.players[3] && !gameState.players[3].isEliminated);
    if (!team1Alive || !team2Alive) {
      gameState.gameOver = true;
      if (!team1Alive && !team2Alive) {
        const t1HeroP = newlyEliminated.find(p => p.index < 2) || gameState.players[0];
        const t2HeroP = newlyEliminated.find(p => p.index >= 2) || gameState.players[2];
        setTimeout(() => resolveSimultaneousDefeatRollOff([t1HeroP, t2HeroP], 'TEAMS'), delayMs);
        return;
      }
      const winningPlayer = (team1Alive && !team2Alive)
        ? (gameState.players.find((p, i) => i < 2 && p && !p.isEliminated) || gameState.players[0])
        : (gameState.players.find((p, i) => i >= 2 && p && !p.isEliminated) || gameState.players[2]);
      const winnerText = (team1Alive && !team2Alive)
        ? `TEAM 1 (${gameState.players[0]?.name.split(' (')[0]} & ${gameState.players[1]?.name.split(' (')[0]})`
        : `TEAM 2 (${gameState.players[2]?.name.split(' (')[0]} & ${gameState.players[3]?.name.split(' (')[0]})`;
      setTimeout(() => {
        presentVictoryHeroShowcase("GAME OVER — TEAMS (2v2)", `<h2 style='color:var(--gold); text-align:center;'>🏆 ${winnerText} — VICTORY!</h2>`, winningPlayer);
      }, delayMs);
    }
    return;
  }

  if (isFFAMode()) {
    const livingPlayers = gameState.players.filter(p => p && !p.isEliminated && p.hero.currentHealth > 0);
    if (livingPlayers.length <= 1) {
      gameState.gameOver = true;
      if (livingPlayers.length === 0) {
        const tied = newlyEliminated.length >= 2 ? newlyEliminated : gameState.players.filter(p => p && p.hero);
        setTimeout(() => resolveSimultaneousDefeatRollOff(tied, 'FFA'), delayMs);
        return;
      }
      const winningPlayer = livingPlayers[0];
      setTimeout(() => {
        presentVictoryHeroShowcase("GAME OVER — FREE FOR ALL", `<h2 style='color:var(--gold); text-align:center;'>👑 ${winningPlayer.name} IS THE VICTOR!</h2>`, winningPlayer);
      }, delayMs);
    }
    return;
  }

  const p1Alive = !gameState.players[0].isEliminated && gameState.players[0].hero.currentHealth > 0;
  const p2Alive = !gameState.players[1].isEliminated && gameState.players[1].hero.currentHealth > 0;
  if (!p1Alive || !p2Alive) {
    gameState.gameOver = true;
    if (gameState.gameMode === "TUTORIAL") {
      setTimeout(() => showTutorialVictoryModal(), delayMs);
      return;
    }
    if (gameState.gameMode === "INDEPTH_TUTORIAL") {
      setTimeout(() => showInDepthVictoryModal(), delayMs);
      return;
    }
    if (!p1Alive && !p2Alive) {
      setTimeout(() => resolveSimultaneousDefeatRollOff([gameState.players[0], gameState.players[1]], '1V1'), delayMs);
      return;
    }
    const winningPlayer = (p1Alive && !p2Alive) ? gameState.players[0] : gameState.players[1];
    const headlineHTML = `<h2 style='color:var(--gold); text-align:center; margin:0;'>🏆 ${winningPlayer.name} IS THE VICTOR!</h2>`;
    setTimeout(() => {
      presentVictoryHeroShowcase("VICTORY!", headlineHTML, winningPlayer);
    }, delayMs);
  }
}

