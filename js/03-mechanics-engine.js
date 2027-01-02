/* =========================================================================
   ASYNC EVENT-DRIVEN HOOK ARCHITECTURE
   ========================================================================= */

async function dispatchGlobalHook(eventType, context) {
  const targetPlayers = (context && context.triggerPlayer) ? [context.triggerPlayer] : gameState.players;
  for (const p of targetPlayers) {
    if (!p) continue;
    const cards = [p.hero, ...p.battleZone, ...p.bench, ...p.skills, ...p.synergies];
    for (const card of cards) {
      if (card) {
          await executeHook(card, eventType, { ...context, triggerPlayer: p });
          if (card.equipment) {
              for (const eq of card.equipment) {
                  if (eq) await executeHook(eq, eventType, { ...context, triggerPlayer: p });
              }
          }
      }
    }
  }
}

const BOARD_TARGET_TYPES = ["targetCharacter", "targetAlly", "targetFriendlyAlly", "targetEnemyAlly", "targetAllyOrSkill", "targetSkill", "targetMeleeSkill"];
function isBoardTargetType(t) { return BOARD_TARGET_TYPES.includes(t); }

function hasValidBoardTarget(player, targetType) {
  if (!player || !gameState.players || gameState.players.length < 2) return false;
  const opp = getPrimaryOpponentForPlayer(player.index);
  if (!opp) return false;
  const isProtected = (u, pl) => checkKeyword(u, pl, "protection") || checkKeyword(u, pl, "protectionFromEnemyAbilities");
  const allEnemies = gameState.players.filter(p => p && !isSameTeam(player.index, p.index) && !p.isEliminated);
  const oppAllies = allEnemies.flatMap(ep => [...ep.battleZone, ...ep.bench].filter(u => u !== null && !isProtected(u, ep)));
  const friendlyAllies = [...player.battleZone, ...player.bench].filter(u => u !== null);
  const friendlySkills = (player.skills || []).filter(s => s !== null);
  const oppSkills = allEnemies.flatMap(ep => (ep.skills || []).filter(s => s !== null));

  if (targetType === "targetEnemyAlly") {
    return oppAllies.length > 0;
  }
  if (targetType === "targetFriendlyAlly") {
    return friendlyAllies.length > 0;
  }
  if (targetType === "targetAlly") {
    return (friendlyAllies.length + oppAllies.length) > 0;
  }
  if (targetType === "targetMeleeSkill") {
    return [...friendlySkills, ...oppSkills].some(s => s && s.attackType === "Melee");
  }

  if (targetType === "targetSkill") {
    return (friendlySkills.length + oppSkills.length) > 0;
  }
  if (targetType === "targetAllyOrSkill") {
    return (friendlyAllies.length + oppAllies.length + friendlySkills.length + oppSkills.length) > 0;
  }
  if (targetType === "targetCharacter") {
    const oppHeroTargetable = allEnemies.some(ep => ep.hero && !isProtected(ep.hero, ep));
    return Boolean(player.hero || oppHeroTargetable || friendlyAllies.length > 0 || oppAllies.length > 0);
  }
  return true;
}

function selectAITarget(aiPlayer, sourceCard, effect, targetType) {
  const opp = getPrimaryOpponentForPlayer(aiPlayer.index);
  const diff = gameState.aiDifficulty || "MEDIUM";
  const allEnemies = gameState.players.filter(p => p && !isSameTeam(aiPlayer.index, p.index) && !p.isEliminated);
  const hasEnemyProt = (u, ep = opp) => checkKeyword(u, ep, "protection") || checkKeyword(u, ep, "protectionFromEnemyAbilities");
  const friendlyAllies = [...aiPlayer.battleZone, ...aiPlayer.bench].filter(u => u !== null);
  const friendlySkills = aiPlayer.skills.filter(s => s !== null);
  const enemyAllies = allEnemies.flatMap(ep => [...ep.battleZone, ...ep.bench].filter(u => u !== null && !hasEnemyProt(u, ep)));
  const canTargetOppHero = opp.hero && !hasEnemyProt(opp.hero, opp);

  // Unwrap actual effect action if wrapped in chanceRoll or multipleEffects
  let primaryEffect = effect;
  if (effect && effect.action === "chanceRoll" && effect.successEffect) primaryEffect = effect.successEffect;
  else if (effect && effect.action === "multipleEffects" && effect.effects && effect.effects.length > 0) primaryEffect = effect.effects[0];
  const act = primaryEffect ? primaryEffect.action : "";

  // Literal targeting: "target ally" = ANY ally on the board. AI aims harmful effects at enemy allies,
  // beneficial effects at its own allies. "target ally you control" is always friendly.
  const isNegativeStat = act === "statBonus" && (
    (typeof primaryEffect.value === "number" && primaryEffect.value < 0) ||
    (primaryEffect.stats && Object.values(primaryEffect.stats).some(v => v < 0) && !Object.values(primaryEffect.stats).some(v => v > 0))
  );
  const isHarmful = act === "dealDamage" || act === "removeCharge" || isNegativeStat;
  if (targetType === "targetAlly" && isHarmful) targetType = "targetEnemyAlly";
  if (targetType === "targetFriendlyAlly") targetType = "targetAlly";

  if (targetType === "targetEnemyAlly") {
    if (enemyAllies.length === 0) return null;
    if (diff === "EASY") return enemyAllies[Math.floor(Math.random() * enemyAllies.length)];
    // Prioritize killable enemy allies or highest-threat/charged enemy allies
    const dmg = primaryEffect?.amount || 0;
    if (act === "dealDamage" && dmg > 0) {
      const killable = enemyAllies.filter(u => u.currentHealth <= dmg);
      if (killable.length > 0) {
        killable.sort((a, b) => ((b.charge || 0) + (b.health || 0)) - ((a.charge || 0) + (a.health || 0)));
        return killable[0];
      }
    }
    const sorted = [...enemyAllies].sort((a, b) => ((b.charge || 0) * 2 + (b.currentHealth || 0)) - ((a.charge || 0) * 2 + (a.currentHealth || 0)));
    return sorted[0];
  }

  if (targetType === "targetMeleeSkill") {
    const meleeSkills = [...friendlySkills, ...oppSkills].filter(s => s && s.attackType === "Melee");
    if (meleeSkills.length === 0) return null;
    const myMelee = friendlySkills.filter(s => s && s.attackType === "Melee");
    if (myMelee.length > 0) {
      myMelee.sort((a, b) => ((b.charge || 0) - (a.charge || 0)) || ((b.skillLevel || 1) - (a.skillLevel || 1)));
      return myMelee[0];
    }
    return meleeSkills[0];
  }

  if (targetType === "targetSkill") {
    if (friendlySkills.length === 0) return null;
    const uncharged = friendlySkills.filter(s => (s.charge || 0) < 1);
    if (uncharged.length > 0) {
      uncharged.sort((a, b) => (b.skillLevel || 1) - (a.skillLevel || 1));
      return uncharged[0];
    }
    return friendlySkills[0];
  }

  if (targetType === "targetAllyOrSkill") {
    if (act === "addCharge") {
      const candidates = [...aiPlayer.battleZone.filter(u => u !== null), ...friendlySkills, ...aiPlayer.bench.filter(u => u !== null)];
      const uncharged = candidates.filter(c => (c.charge || 0) < 1);
      if (uncharged.length > 0) {
        if (diff === "EASY") return uncharged[Math.floor(Math.random() * uncharged.length)];
        uncharged.sort((a, b) => (b.skillLevel || b.manaCost || 1) - (a.skillLevel || a.manaCost || 1));
        return uncharged[0];
      }
      return candidates[0] || null;
    }
  }

  if (targetType === "targetAlly") {
    if (friendlyAllies.length === 0) return null;
    if (diff === "EASY") return friendlyAllies[Math.floor(Math.random() * friendlyAllies.length)];
    if (act === "addCharge") {
      const uncharged = friendlyAllies.filter(u => (u.charge || 0) < 1);
      if (uncharged.length > 0) {
        uncharged.sort((a, b) => (b.manaCost || 1) - (a.manaCost || 1));
        return uncharged[0];
      }
    }
    // Prefer Vanguard or ready Battle Zone ally
    return aiPlayer.battleZone.find(u => u !== null) || friendlyAllies[0];
  }

  // Default: targetCharacter (can be any friendly or enemy Hero or Ally)
  if (act === "dealDamage" || act === "removeCharge") {
    if (act === "removeCharge") {
      const chargedEnemies = enemyAllies.filter(u => (u.charge || 0) > 0);
      if (chargedEnemies.length > 0) {
        chargedEnemies.sort((a, b) => (b.charge || 0) - (a.charge || 0));
        return chargedEnemies[0];
      }
      return enemyAllies[0] || (canTargetOppHero ? opp.hero : null);
    }
    const dmg = primaryEffect?.amount || 1;
    if (canTargetOppHero && opp.hero.currentHealth <= dmg) return opp.hero;
    const killable = enemyAllies.filter(u => u.currentHealth <= dmg);
    if (killable.length > 0 && diff !== "EASY") {
      killable.sort((a, b) => ((b.charge || 0) + (b.health || 0)) - ((a.charge || 0) + (a.health || 0)));
      return killable[0];
    }
    return enemyAllies[0] || (canTargetOppHero ? opp.hero : null);
  }

  if (act === "heal" || act === "buffHealth" || (sourceCard && (sourceCard.id === "favars_elixir" || sourceCard.id === "small_healing_potion"))) {
    // If an active defending target is designated on the Combat Stack (e.g. Flash Over-Heal Stack):
    if (gameState.combatDefendingTarget) {
      const isFriendlyTarget = (gameState.combatDefendingTarget === aiPlayer.hero || aiPlayer.battleZone.includes(gameState.combatDefendingTarget) || aiPlayer.bench.includes(gameState.combatDefendingTarget));
      if (isFriendlyTarget) return gameState.combatDefendingTarget;
    }
    // Check if Favar's Elixir prefers a Mage target on Medium/Hard
    if (sourceCard && sourceCard.id === "favars_elixir" && diff !== "EASY") {
      const friendlyChars = [aiPlayer.hero, ...friendlyAllies];
      const damagedMages = friendlyChars.filter(u => (u.heroClass === "Mage" || u.unitClass === "Mage") && u.currentHealth < (u.maxHealth || u.health));
      if (damagedMages.length > 0) return damagedMages[0];
      const anyMage = friendlyChars.find(u => u.heroClass === "Mage" || u.unitClass === "Mage");
      if (anyMage && aiPlayer.hero.currentHealth > 10) return anyMage;
    }
    const maxH = aiPlayer.hero.maxHealth || aiPlayer.hero.health;
    if (aiPlayer.hero.currentHealth < maxH) return aiPlayer.hero;
    const vanguard = aiPlayer.battleZone.find(u => u !== null);
    return vanguard || aiPlayer.hero;
  }

  if (act === "statBonus" || act === "grantKeyword") {
    // Reactive defensive buffs on the Combat Stack must protect the targeted defending unit (e.g. Nimble Retreat)
    if (gameState.combatDefendingTarget) {
      const defVal = primaryEffect?.value;
      const isDefensiveBuff = Boolean(
        defVal === "chanceForEvasion" || defVal === "evasion" || defVal === "protection" || defVal === "pierceProof" ||
        (primaryEffect?.stat === "defense" && (primaryEffect?.value || 0) > 0) ||
        (primaryEffect?.stats?.defense && primaryEffect.stats.defense > 0)
      );
      const isFriendlyDef = (
        gameState.combatDefendingTarget === aiPlayer.hero ||
        aiPlayer.battleZone.includes(gameState.combatDefendingTarget) ||
        aiPlayer.bench.includes(gameState.combatDefendingTarget)
      );
      if (isDefensiveBuff && isFriendlyDef) return gameState.combatDefendingTarget;
    }
    // Check if effect buffs Ranged or Melee/Power and pick a ready attacker of that type
    const wantsRanged = (primaryEffect?.stat === "rangedAttack" || primaryEffect?.stats?.rangedAttack);
    const readyBZ = aiPlayer.battleZone.filter(u => u && !u.isExhausted && (u.charge || 0) >= 1);
    if (wantsRanged) {
      const readyRangedAlly = readyBZ.find(u => u.attackType === "Ranged");
      if (readyRangedAlly) return readyRangedAlly;
      const hasReadyRangedSkill = !aiPlayer.hero.isExhausted && aiPlayer.skills.some(s => s && s.attackType === "Ranged" && (s.charge || 0) >= 1);
      if (hasReadyRangedSkill) return aiPlayer.hero;
    } else {
      const readyMeleeAlly = readyBZ.find(u => u.attackType === "Melee");
      if (readyMeleeAlly) return readyMeleeAlly;
      const hasReadyMeleeSkill = !aiPlayer.hero.isExhausted && aiPlayer.skills.some(s => s && s.attackType === "Melee" && (s.charge || 0) >= 1);
      if (hasReadyMeleeSkill) return aiPlayer.hero;
    }
    return readyBZ[0] || aiPlayer.battleZone.find(u => u !== null) || aiPlayer.hero;
  }

  return aiPlayer.hero;
}

async function executeHook(card, eventType, context) {
          if (!card || !card.mechanics || !card.mechanics.passiveAbilities) return;
          if (/irith\s+goldenthorn/i.test(card.name || "")) {
            const ownerP = context && context.triggerPlayer;
            if (!ownerP || !isPlayerActiveTurn(ownerP.index) || context.isCounter) return;
          }
          
          // Pre-fetch target if needed so conditions can evaluate it properly
          let targetedUnit = context.targetUnit || null;
          if (!targetedUnit && context.targetInfo) {
              targetedUnit = resolveUnitFromTargetInfo(context.targetInfo);
              if (targetedUnit) context.targetUnit = targetedUnit;
          }
          if (!targetedUnit) {
              let requiresBoardTarget = false;
              let reqType = "targetCharacter";
              let matchingEffect = null;
              let matchingAbility = null;
              for (const ability of card.mechanics.passiveAbilities) {
                  if (ability.trigger === eventType) {
                      // Note: for targetClass / notTargetClass conditions, targetUnit is needed first, so check if ability requires a board target even before targetClass condition
                      const condType = ability.condition ? ability.condition.type : null;
                      const condOk = (condType === "targetClass" || condType === "notTargetClass") ? true : evaluateCondition(ability.condition, card, context);
                      if (!condOk) continue;
                      const req = ability.effect && (
                        isBoardTargetType(ability.effect.target) ||
                        (ability.effect.successEffect && isBoardTargetType(ability.effect.successEffect.target)) ||
                        (ability.effect.action === "multipleEffects" && ability.effect.effects?.some(e => isBoardTargetType(e.target)))
                      );
                      if (req) { 
                          requiresBoardTarget = true; 
                          matchingEffect = ability.effect;
                          matchingAbility = ability;
                          reqType = ability.effect.target || (ability.effect.successEffect && ability.effect.successEffect.target) || "targetCharacter"; 
                          if (ability.effect.action === "multipleEffects") {
                              const subE = ability.effect.effects.find(e => e.target && e.target.startsWith("target"));
                              if (subE) reqType = subE.target;
                          }
                          break; 
                      }
                  }
              }
              if (requiresBoardTarget) {
                  if (!hasValidBoardTarget(context.triggerPlayer, reqType)) {
                      addLogEntry(`<strong>${card.name}</strong> triggered, but there are no valid targets on the board.`);
                      return;
                  }
                  const specificAbilityText = (typeof getSpecificAbilityText === 'function' && matchingAbility)
                      ? getSpecificAbilityText(card, matchingAbility)
                      : null;
                  if (context.triggerPlayer.isAI) {
                      targetedUnit = selectAITarget(context.triggerPlayer, card, matchingEffect, reqType);
                      if (!targetedUnit) return;
                      context.targetUnit = targetedUnit;
                  } else if (onlineSession.active && context.triggerPlayer.index !== onlineSession.myPlayerIndex) {
                      if (onlineSession.role === 'HOST' && typeof requestRemoteBoardTarget === 'function') {
                          targetedUnit = await requestRemoteBoardTarget(context.triggerPlayer, card, reqType, specificAbilityText);
                          if (!targetedUnit) { context.cancelled = true; return; }
                          context.targetUnit = targetedUnit;
                      } else {
                          return;
                      }
                  } else if (gameState.gameMode === "INDEPTH_TUTORIAL" && card.name === "Bastion Defender") {
                      targetedUnit = context.triggerPlayer.hero;
                      context.targetUnit = targetedUnit;
                  } else {
                      targetedUnit = await new Promise(res => {
                          promptForBoardTarget(context.triggerPlayer, `Select a target on the board.`, (tP, tType, tSlot, tUnit) => res(tUnit), card, reqType, specificAbilityText);
                      });
                      if (!targetedUnit) { context.cancelled = true; return; } // Stop execution if cancelled
                      context.targetUnit = targetedUnit;
                  }
              }
          }

          for (const ability of card.mechanics.passiveAbilities) {
            if (ability.trigger === eventType && evaluateCondition(ability.condition, card, context)) {
                
                let triggerCount = 1;
                if (checkKeyword(card, context.triggerPlayer, "doublePassives")) triggerCount = 2;

                for (let i = 0; i < triggerCount; i++) {
                    // 1. Show the Trigger Popup first (skip if a board-targeted showcase with arrow will be shown)
                    const act = ability.effect.action;
                    const specificText = getSpecificAbilityText(card, ability);
                    const willShowTargetedShowcase = Boolean(targetedUnit && (context.triggerPlayer?.isAI || (onlineSession.active && typeof hasRemoteHumanOpponent === 'function' && hasRemoteHumanOpponent())));
                    if (!willShowTargetedShowcase && ["draw", "heal", "buffHealth", "dealDamage", "chanceRoll", "summonToken", "addCharge", "lookAndDraw", "lookAndDrawConditional", "scryLoot", "searchDeck", "returnToHand"].includes(act)) {
                        await showPassivePopup(card, specificText + (i > 0 ? " (2nd Trigger)" : ""));
                    }

                    // 2. We already pre-fetched the target if needed!
                    let currentTarget = targetedUnit;

                    // 3. Execute the effect
                    const effectCtx = context.abilityText ? context : { ...context, abilityText: specificText };
                    await executeEffect(ability.effect, card, effectCtx, currentTarget ? [currentTarget] : null);
                    if (effectCtx._showcaseShownWithTarget) context._showcaseShownWithTarget = true;
                    renderAll();
                }
            }
          }
}

function hasDaggerEquipped(unit) {
  if (!unit || !unit.equipment) return false;
  return unit.equipment.some(eq => eq && (
    /dagger/i.test(eq.subtype || "") ||
    /dagger/i.test(eq.subType || "") ||
    /dagger/i.test(eq.equipmentType || "")
  ));
}

function evaluateCondition(condition, card, context) {
  if (!condition) return true;
  const p = context.triggerPlayer;
  if (!p) return false;
  if (condition.type === "hasDaggerEquipped") return hasDaggerEquipped(p.hero);

  if (condition.type === "isEquippedToHero") return p.hero.equipment && p.hero.equipment.includes(card);
  if (condition.type === "isEquippedToAlly") return [...p.battleZone, ...p.bench].some(u => u && u.equipment && u.equipment.includes(card));
  if (condition.type === "equippedBy") {
    const checkName = (u) => {
      if (!u || !u.name) return false;
      if (u.name.toLowerCase() === condition.name.toLowerCase()) return true;
      try {
        const regex = new RegExp(`\\b${condition.name}\\b`, 'i');
        return regex.test(u.name);
      } catch (e) {
        return u.name.toLowerCase().includes(condition.name.toLowerCase());
      }
    };
    if (p.hero && p.hero.equipment && p.hero.equipment.includes(card) && checkName(p.hero)) return true;
    for (let u of [...p.battleZone, ...p.bench]) {
      if (u && u.equipment && u.equipment.includes(card) && checkName(u)) return true;
    }
    return false;
  }

  // Allegiance condition
  if (condition.type === "allegiance") {
    const checkClass = condition.unitClass || card.unitClass || card.heroClass || card.race;
    if (countControlled(p, checkClass, card) > 0) return true;
    if (p && p.hero && p.hero !== card && checkClass) {
      const tStr = String(checkClass).trim().toLowerCase();
      if ((p.hero.unitClass && p.hero.unitClass.trim().toLowerCase() === tStr) ||
          (p.hero.heroClass && p.hero.heroClass.trim().toLowerCase() === tStr) ||
          (p.hero.race && p.hero.race.trim().toLowerCase() === tStr)) {
        return true;
      }
    }
    return false;
  }
  
  // Target class checks for targeted spells/items
  if (condition.type === "targetClass") {
    const tgt = context.targetUnit;
    return tgt && (tgt.heroClass === condition.unitClass || tgt.unitClass === condition.unitClass);
  }
  if (condition.type === "notTargetClass") {
    const tgt = context.targetUnit;
    return !tgt || (tgt.heroClass !== condition.unitClass && tgt.unitClass !== condition.unitClass);
  }

  if (condition.type === "turnDrawCount") {
    const owner = gameState.players.find(pl => [pl.hero, ...pl.battleZone, ...pl.bench, ...pl.skills, ...pl.synergies].includes(card));
    return owner && p === owner && p.cardsDrawnThisTurn === condition.value;
  }
  if (condition.type === "isFromAbility") return context.isFromAbility === true;
  if (condition.type === "isAttacker") {
    const curActor = context.aInfo || gameState.selectedAttacker;
    if (!curActor) return false;
    if (curActor.card === card || curActor.card?.name === card.name) return true;
    if (card.type === "Hero" && (curActor.type === "skill" || curActor.type === "hero") && curActor.playerIndex === p.index) return true;
    return false;
  }
  if (condition.type === "isCounterstriker") return context.counterstriker === card || (context.counterstriker && context.counterstriker.name === card.name);
  if (condition.type === "hasCounter") return (card[condition.counterType + "s"] || 0) >= (condition.value || 1);
  if (condition.type === "isSelfDefeated") return context.defeatedUnit === card;
  if (condition.type === "isFriendlyDefeated") return context.defeatedUnit && context.defeatedUnit !== card;
  if (condition.type === "isDamageReducedDefender") return context.defenderUnit === card && (context.damageReduced || 0) > 0;
  if (condition.type === "isFriendlyAllyDamageReduced") return context.defenderUnit && context.defenderUnit.type === "Ally" && (context.damageReduced || 0) > 0;
  if (condition.type === "isAnyFriendlyDamageReduced") return Boolean(context.defenderUnit && (context.damageReduced || 0) > 0);
  if (condition.type === "strikeCount") {
      if (condition.requireYourTurn && (!isPlayerActiveTurn(p.index) || context.isCounter)) return false;
      if (card && /irith\s+goldenthorn/i.test(card.name || "") && condition.value === 1 && (!isPlayerActiveTurn(p.index) || context.isCounter)) return false;
      const effectiveStrikeCount = context.strikeCount !== undefined ? context.strikeCount : ((gameState.strikesUsed || 0) + 1);
      if (effectiveStrikeCount !== condition.value) return false;
      const curAttacker = context.aInfo || gameState.selectedAttacker;
      if (!curAttacker) return false;
      if (curAttacker.card === card || curAttacker.card?.name === card.name) return true;
      if (card.type === "Hero" && (curAttacker.type === "skill" || curAttacker.type === "hero") && curAttacker.playerIndex === p.index) return true;
      return false;
  }
  if (condition.type === "isDamageSource") {
    if (context.damage <= 0) return false;
    if (context.damageSource === card) return true;
    if (card.type === "Hero" && context.damageSource && context.damageSource.type === "Skill" && p.skills.includes(context.damageSource)) return true;
    return false;
  }
  if (condition.type === "isDamageSourceWithDagger") {
    return context.damageSource === card && context.damage > 0 && hasDaggerEquipped(p.hero);
  }
  if (condition.type === "isDamageSourceToAlly") {
    if (condition.maxProficiency !== undefined && getPlayerProficiency(p) > condition.maxProficiency) return false;
    return context.damageSource === card && context.damage > 0 && context.damagedTarget && context.damagedTarget.type === "Ally";
  }
  if (condition.type === "proficiencyAndDamageSourceToAlly") {
    let prof = getPlayerProficiency(p);
    return prof >= condition.value && context.damageSource === card && context.damage > 0 && context.damagedTarget && context.damagedTarget.type === "Ally";
  }
  if (condition.type === "proficiencyAndDamageSource") {
    let prof = getPlayerProficiency(p);
    return prof >= condition.value && context.damageSource === card && context.damage > 0;
  }
  if (condition.type === "isHealedTarget") return context.healedTarget === card;
  if (condition.type === "hasCharge") return (card.charge || 0) >= condition.value;
  if (condition.type === "proficiency") {
    let prof = getPlayerProficiency(p);
    if (prof < condition.value) return false;
    if (context.strikeCount !== undefined) {
        const curActor = context.aInfo || gameState.selectedAttacker;
        return Boolean(curActor && (curActor.card === card || curActor.card?.name === card.name));
    }
    return true;
  }
  if (condition.type === "controlUnitType") {
    let found = countControlled(p, condition.unitClass, condition.excludeSelf ? card : null);
    if (condition.count) return found >= condition.count;
    return found > 0;
  }
  if (condition.type === "isVanguard") return p.battleZone[0] === card;
  if (condition.type === "enemyDefeatedThisTurn") return Boolean(p && p.defeatedEnemyAllyThisTurn);
  if (condition.type === "healthGainedThisTurn") return (gameState.healthGainedThisTurn || 0) > 0;
  if (condition.type === "friendlyHealed") return Boolean(p && context.triggerPlayer && isSameTeam(p.index, context.triggerPlayer.index));
  if (condition.type === "enemyTookNonCombatDamageThisTurn") return Boolean(gameState.enemyTookNonCombatDamageThisTurn);
  if (condition.type === "rollValue") return context.rollValue === condition.value;
  
  return true;
}

async function executeEffect(effect, sourceCard, context, preResolvedTargets = null) {
  const p = context.triggerPlayer;
  if (preResolvedTargets) {
      const preTgtType = effect.target ||
        (effect.action === "multipleEffects" && Array.isArray(effect.effects) ? effect.effects.find(e => e && isBoardTargetType(e.target))?.target : null) ||
        effect.successEffect?.target;
      const extTargets = isBoardTargetType(preTgtType) ? preResolvedTargets.filter(t => t && !t.hand) : [];
      narrateAbilityActivation({
        sourceCard,
        sourcePlayer: p,
        abilityText: context.abilityText || '',
        targets: extTargets
      });
      if (p && sourceCard && !context._showcaseShownWithTarget && (context.isActivatedAbility || extTargets.length > 0)) {
        const tgtInfo = extTargets.length > 0
          ? findCardBoardInfo(extTargets[0])
          : (findCardBoardInfo(sourceCard) || (preResolvedTargets[0] ? findCardBoardInfo(preResolvedTargets[0]) : null));
        const isFlashSrc = Boolean(context.isFlashCard || sourceCard.type === "Flash");
        const tag = isFlashSrc
          ? `${p.name.toUpperCase()} PLAYED FLASH`
          : (context.isActivatedAbility ? `${p.name.toUpperCase()} ACTIVATED ABILITY` : `${p.name.toUpperCase()} ABILITY TRIGGER`);
        const baseDesc = context.abilityText || (isFlashSrc ? `Activated ${sourceCard.name} (${sourceCard.subtype || 'Action'})` : `Activated ${sourceCard.name}'s ability`);
        const fullDesc = (extTargets.length > 0 && tgtInfo)
          ? `${baseDesc}\n🎯 Targeting ${tgtInfo.playerName}'s ${tgtInfo.cardName}`
          : baseDesc;
        context._showcaseShownWithTarget = true;
        await triggerCardPlayShowcase(p, sourceCard, tag, fullDesc, null, tgtInfo);
      }
      await applyEffectAction(effect, preResolvedTargets, sourceCard, context);
      return;
  }

  let targetType = effect.target;

  if (!targetType && effect.action === "multipleEffects" && Array.isArray(effect.effects)) {
    const subWithTgt = effect.effects.find(e => e && e.target);
    if (subWithTgt) targetType = subWithTgt.target;
  }
  if (!targetType && effect.successEffect) targetType = effect.successEffect.target;
  
  if (!targetType) {
    narrateAbilityActivation({
      sourceCard,
      sourcePlayer: p,
      abilityText: context.abilityText || '',
      targets: []
    });
    if (context.isActivatedAbility && p && sourceCard && !context._showcaseShownWithTarget) {
      const srcInfo = findCardBoardInfo(sourceCard);
      context._showcaseShownWithTarget = true;
      await triggerCardPlayShowcase(p, sourceCard, `${p.name.toUpperCase()} ACTIVATED ABILITY`, context.abilityText || `Activated ${sourceCard.name}'s ability`, null, srcInfo);
    }
    await applyEffectAction(effect, [sourceCard], sourceCard, context);
    return;
  }
  
  let targets = [];
  if (targetType === "self") targets = [sourceCard];
  else if (targetType === "selfPlayer" || targetType === "selfHero") targets = [p.hero];
  else if (targetType === "selfEquippedCharacter") {
      if (p.hero.equipment && p.hero.equipment.includes(sourceCard)) targets = [p.hero];
      else {
          for (let u of [...p.battleZone, ...p.bench]) {
              if (u && u.equipment && u.equipment.includes(sourceCard)) { targets = [u]; break; }
          }
      }
      if (targets.length === 0 && sourceCard.type === "Skill") targets = [p.hero];
  }
  else if (isBoardTargetType(targetType)) {
    if (context.targetUnit) {
      targets = [context.targetUnit];
    } else if (p.isAI || (onlineSession.active && p.index !== onlineSession.myPlayerIndex)) {
      const aiChosen = selectAITarget(p, sourceCard, effect, targetType);
      if (!aiChosen) return;
      targets = [aiChosen];
    } else {
      const specificAbilityText = context.abilityText || (context.ability && typeof getSpecificAbilityText === 'function' ? getSpecificAbilityText(sourceCard, context.ability) : null);
      let chosen = await new Promise(res => {
          promptForBoardTarget(p, `Select a target on the board.`, (tP, tType, tSlot, tUnit) => res(tUnit), sourceCard, targetType, specificAbilityText);
      });
      if (!chosen) { context.cancelled = true; return; }
      targets = [chosen];
    }
  }
  else if (targetType === "allFriendlySoldiers") targets = p.battleZone.filter(u => u && u.unitClass === "Soldier");
  else if (targetType === "damagedAllyController") {
    if (context.damagedTarget) {
      const ownerP = gameState.players.find(pl => pl && (pl.hero === context.damagedTarget || pl.battleZone.includes(context.damagedTarget) || pl.bench.includes(context.damagedTarget)));
      if (ownerP && ownerP.hero) targets = [ownerP.hero];
    }
  }
  else if (targetType === "allEnemies") {
    const seen = new Set();
    gameState.players.forEach(pl => {
      if (!pl || pl.isEliminated || isSameTeam(p.index, pl.index)) return;
      if (pl.hero && pl.hero.currentHealth > 0 && !seen.has(pl.hero)) {
        seen.add(pl.hero);
        targets.push(pl.hero);
      }
      [...pl.battleZone, ...pl.bench].forEach(u => {
        if (u && !seen.has(u)) { seen.add(u); targets.push(u); }
      });
    });
  }
  else if (targetType === "allAllies") {
    const seen = new Set();
    gameState.players.forEach(pl => {
      if (!pl || pl.isEliminated) return;
      [...pl.battleZone, ...pl.bench].forEach(u => {
        if (u && !seen.has(u)) { seen.add(u); targets.push(u); }
      });
    });
  }
  else if (targetType === "allFriendlyDefendingAllies") targets = p.battleZone.filter(u => u !== null);
  else if (targetType === "friendlyBoard") targets = [p];
  
  if (targets.length > 0) {
    const extTargets = isBoardTargetType(targetType) ? targets.filter(t => t && !t.hand) : [];
    narrateAbilityActivation({
      sourceCard,
      sourcePlayer: p,
      abilityText: context.abilityText || '',
      targets: extTargets
    });
    if (p && sourceCard && !context._showcaseShownWithTarget && (context.isActivatedAbility || extTargets.length > 0)) {
      const tgtInfo = extTargets.length > 0
        ? findCardBoardInfo(extTargets[0])
        : (findCardBoardInfo(sourceCard) || (targets[0] ? findCardBoardInfo(targets[0]) : null));
      const isFlashSrc = Boolean(context.isFlashCard || sourceCard.type === "Flash");
      const tag = isFlashSrc
        ? `${p.name.toUpperCase()} PLAYED FLASH`
        : (context.isActivatedAbility ? `${p.name.toUpperCase()} ACTIVATED ABILITY` : `${p.name.toUpperCase()} ABILITY TRIGGER`);
      const baseDesc = context.abilityText || (isFlashSrc ? `Activated ${sourceCard.name} (${sourceCard.subtype || 'Action'})` : `Activated ${sourceCard.name}'s ability`);
      const fullDesc = (extTargets.length > 0 && tgtInfo)
        ? `${baseDesc}\n🎯 Targeting ${tgtInfo.playerName}'s ${tgtInfo.cardName}`
        : baseDesc;
      context._showcaseShownWithTarget = true;
      await triggerCardPlayShowcase(p, sourceCard, tag, fullDesc, null, tgtInfo);
    }
    await applyEffectAction(effect, targets, sourceCard, context);
  }
}

async function spawnToken(player, tokenIdOrName, startReady = false, forcedZone = null, tokenInfo = null) {
    const rawStr = String(tokenIdOrName || "").trim();
    const cleanName = rawStr.replace(/^Token_/, "").trim();
    let tData = CARDS_DATA[rawStr] || 
                CARDS_DATA["Token_" + cleanName] || 
                CARDS_BY_NAME[cleanName] || 
                CARDS_BY_NAME[cleanName.toLowerCase()] ||
                CARDS_BY_NAME["Token_" + cleanName] ||
                CARDS_BY_NAME[("Token_" + cleanName).toLowerCase()] ||
                Object.values(CARDS_DATA).find(c => c && (c.name?.toLowerCase() === cleanName.toLowerCase() || c.id?.toLowerCase() === cleanName.toLowerCase()));
    if (!tData) {
        // Dynamically synthesize token if not yet registered in CARDS_DATA
        tData = registerCardInEngine("Token_" + cleanName, "Ally", {
            "Card Name": cleanName,
            "Token Type": "Ally",
            "Race": /Elf/i.test(cleanName) ? "Elf" : "Human",
            "Class": /Companion|Ranger/i.test(cleanName) ? "Ranger" : "Soldier",
            "Power": 1,
            "Attack": "D4",
            "Health": 3,
            "Dexterity": 1,
            "Attack Type": "Melee",
            "Strike Type": "Single",
            "Charge Requirement": 1,
            "Abilities": `Token ${cleanName} unit.`
        });
    }
    
    let token = JSON.parse(JSON.stringify(tData));
    token.instanceId = 'token_' + Math.random().toString(36).substr(2, 9);
    token.currentHealth = token.health;
    token.charge = startReady ? 1 : 0;
    token.ownerIndex = player.index;

    const openBz = player.battleZone.findIndex(s => s === null);
    const openBench = player.bench.findIndex(s => s === null);

    if (openBz === -1 && openBench === -1) {
        showToast("Board is completely full! Cannot spawn token.");
        return null;
    }

    let chosenZone = forcedZone;
    if (!chosenZone) {
        if (openBz !== -1 && openBench !== -1) {
            if (player.isAI) {
                chosenZone = "bz";
            } else {
                const countBadge = (tokenInfo && tokenInfo.total > 1) ? ` (${tokenInfo.index} of ${tokenInfo.total})` : "";
                const choice = await showModalAsync(
                    `Deploy ${token.name}${countBadge}`,
                    `Choose where to deploy <strong>${token.name}</strong>:`,
                    [
                        { text: "⚔️ Battle Zone", value: "bz" },
                        { text: "🛡️ Bench", value: "bench" }
                    ]
                );
                chosenZone = choice || "bz";
            }
        } else if (openBz !== -1) {
            chosenZone = "bz";
        } else {
            chosenZone = "bench";
        }
    }

    if (chosenZone === "bz" && openBz !== -1) {
        player.battleZone[openBz] = token;
        addLogEntry(`${player.name} spawned <strong>${token.name}</strong> in the Battle Zone.`);
        await executeHook(token, 'onPlay', { triggerPlayer: player });
        renderAll();
        if (onlineSession && onlineSession.active) broadcastOnlineState();
        return token;
    } else if (openBench !== -1) {
        token.benchLocked = false;
        player.bench[openBench] = token;
        addLogEntry(`${player.name} spawned <strong>${token.name}</strong> on the Bench.`);
        await executeHook(token, 'onPlay', { triggerPlayer: player });
        renderAll();
        if (onlineSession && onlineSession.active) broadcastOnlineState();
        return token;
    } else if (openBz !== -1) {
        player.battleZone[openBz] = token;
        addLogEntry(`${player.name} spawned <strong>${token.name}</strong> in the Battle Zone.`);
        await executeHook(token, 'onPlay', { triggerPlayer: player });
        renderAll();
        if (onlineSession && onlineSession.active) broadcastOnlineState();
        return token;
    } else {
        showToast("Board is full! Cannot spawn token.");
        return null;
    }
}

async function applyEffectAction(effect, targets, sourceCard, context) {
  if (!effect) return;
  if (effect.action === "multipleEffects") {
     for (const subEff of effect.effects) await applyEffectAction(subEff, targets, sourceCard, context);
     return;
  }
  
  if (effect.action === "chooseOne") {
     if (context.chosenChoiceIdx !== undefined && effect.choices[context.chosenChoiceIdx]) {
       const chosenEffect = effect.choices[context.chosenChoiceIdx];
       await executeEffect(chosenEffect, sourceCard, context, context.targetUnit ? [context.targetUnit] : null);
       return;
     }
     if (context.triggerPlayer.isAI || (onlineSession.active && context.triggerPlayer.index !== onlineSession.myPlayerIndex)) {
       const p = context.triggerPlayer;
       let chosenEffect = effect.choices[0];
       const unchargedTargets = [...p.battleZone.filter(u => u !== null), ...p.skills.filter(s => s !== null)]
         .filter(c => (c.charge || 0) < 1);
       const addChargeChoice = effect.choices.find(ch => ch.action === "addCharge");
       const manaGainChoice = effect.choices.find(ch => ch.action === "resourceGain" && ch.type === "mana");
       if (PHASES[gameState.currentPhaseIndex] === "COMBAT" && addChargeChoice && unchargedTargets.length > 0) {
         chosenEffect = addChargeChoice;
       } else if (manaGainChoice && p.hand.some(c => c.manaCost !== undefined && c.manaCost > p.manaPool && c.manaCost <= p.manaPool + (manaGainChoice.amount || 1))) {
         chosenEffect = manaGainChoice;
       } else if (addChargeChoice && unchargedTargets.length > 0) {
         chosenEffect = addChargeChoice;
       } else {
         const critChoice = effect.choices.find(ch =>
           ch.value === "autoCritical" ||
           (ch.action === "multipleEffects" && Array.isArray(ch.effects) && ch.effects.some(e => e.value === "autoCritical"))
         );
         if (critChoice && p.hero && p.hero.currentHealth > 8) {
           chosenEffect = critChoice;
         }
       }
       if (chosenEffect) {
         await executeEffect(chosenEffect, sourceCard, context);
       }
       return;
     }
     const describeChoice = (ch) => {
       if (!ch) return "Option";
       if (ch.label) return ch.label;
       if (ch.action === "resourceGain") return `Gain ${ch.amount} ${ch.type}`;
       if (ch.action === "addCharge") return `+${ch.amount} Charge to ${ch.target === 'targetSkill' ? 'Skill' : 'Ally'}`;
       if (ch.action === "searchDeck") return `Search Loot Deck`;
       if (ch.action === "dealDamage" && ch.target === "selfHero") return `Take ${ch.amount} damage`;
       if (ch.action === "grantKeyword" && ch.value === "autoCritical") return `Deal critical damage`;
       if (ch.action === "multipleEffects" && Array.isArray(ch.effects)) return ch.effects.map(describeChoice).join(' • ');
       return null;
     };
     const choices = effect.choices.map((choice, idx) => ({
         text: describeChoice(choice) || `Option ${idx + 1}`,
         value: choice
     }));
     const abilityText = sourceCard.abilities || "Choose an effect for this card.";
     let chosenEffect = await showModalAsync(`Activating: ${sourceCard.name}`, `<strong>Ability:</strong> <i>${abilityText}</i><br><br>Choose an option:`, choices);
     if (chosenEffect) {
         await executeEffect(chosenEffect, sourceCard, context);
     }
     return;
  }

  for (const target of targets) {
    if (effect.action === "customAbility") {
       const summary = effect.text ? effect.text.trim() : (sourceCard.abilities || "Custom Ability");
       addLogEntry(`<strong>${context.triggerPlayer.name}</strong> activated <strong>${sourceCard.name}</strong>: <em>${summary}</em>`);
       if (target && target !== sourceCard && target !== context.triggerPlayer.hero) {
         addLogEntry(`Target: <strong>${target.name || 'Chosen Target'}</strong>`);
       }
       showToast(`Activated: ${sourceCard.name}`);
    }
    else if (effect.action === "draw") {
       for(let i=0; i<effect.amount; i++) await drawCard(context.triggerPlayer, true);
    }
    else if (effect.action === "heal") {
       let amount = effect.amount === "attackRollValue"
           ? (context.attackRollValue !== undefined ? context.attackRollValue : (context.damage || 0))
           : (effect.amount === "damageDealt"
               ? (context.damage || 0)
               : (effect.amount === "damageReduced" ? (context.damageReduced || 0) : (effect.amount === "healAmount" ? (context.healAmount || context.amount || 0) : effect.amount)));
       if (amount > 0) await healCharacter(context.triggerPlayer, target, amount);
    }
    else if (effect.action === "buffHealth") {
       let amount = effect.amount === "damageReduced"
           ? (context.damageReduced || 0)
           : (effect.amount === "attackRollValue"
               ? (context.attackRollValue !== undefined ? context.attackRollValue : (context.damage || 0))
               : (effect.amount === "damageDealt"
                   ? (context.damage || 0)
                   : (effect.amount === "healAmount" ? (context.healAmount || context.amount || 0) : effect.amount)));
       if (amount > 0) {
           const ownerP = gameState.players.find(pl => pl && (pl.hero === target || pl.battleZone.includes(target) || pl.bench.includes(target))) || context.triggerPlayer;
           const healMult = typeof getFriendlyAllyHealMultiplier === 'function' ? getFriendlyAllyHealMultiplier(ownerP, target) : 1;
           const finalAmt = amount * healMult;
           target.currentHealth += finalAmt; 
           addLogEntry(`${target.name} gained +${finalAmt} health this turn${healMult > 1 ? ` (doubled x${healMult}!)` : ''}.`);
           gameState.healthGainedThisTurn = (gameState.healthGainedThisTurn || 0) + finalAmt;
           if (typeof _healHookDepth === 'undefined' || _healHookDepth < 3) {
             if (typeof _healHookDepth !== 'undefined') _healHookDepth++;
             try {
               await dispatchGlobalHook('onHeal', { triggerPlayer: ownerP, healedTarget: target, amount: finalAmt });
             } finally {
               if (typeof _healHookDepth !== 'undefined') _healHookDepth = Math.max(0, _healHookDepth - 1);
             }
           }
       }
    }
    else if (effect.action === "dealDamage") {
       let dmgAmt = effect.amount === "damageReduced" ? (context.damageReduced || 0) : effect.amount;
       const ownerPlayer = gameState.players.find(pl => pl && (pl.hero === target || pl.battleZone.includes(target) || pl.bench.includes(target))) || getPrimaryOpponentForPlayer(context.triggerPlayer.index);
       const dmgTargetInfo = findCardBoardInfo(target);
       target.currentHealth -= dmgAmt;
       if (ownerPlayer !== context.triggerPlayer) {
           gameState.enemyTookNonCombatDamageThisTurn = true;
       }
       addLogEntry(`${effect.type === 'nonCombat' ? 'Non-Combat ' : ''}Damage: ${target.name} takes ${dmgAmt} damage.`);
       if (dmgAmt > 0 && dmgTargetInfo) {
           const slashInfo = { ...dmgTargetInfo, label: `-${dmgAmt}` };
           renderAll();
           playBoardSlashAnimation(slashInfo);
           if (onlineSession.active) {
               sendOnlineBroadcast({ type: 'UI_BOARD_SLASH', targetInfo: slashInfo });
           }
           await new Promise(r => setTimeout(r, 520));
       }
       if (target.currentHealth <= 0 && target.type !== "Hero") {
           await checkDefeated(ownerPlayer, target);
       } else if (target.currentHealth <= 0 && target.type === "Hero") {
           if (ownerPlayer) handlePlayerElimination(ownerPlayer);
           checkGameOver();
       }
    }
    else if (effect.action === "addCharge" && target.type !== "Hero") {
       let chgAmt = effect.amount === "damageReduced" ? (context.damageReduced || 0) : effect.amount;
       if (chgAmt > 0) {
           target.charge = (target.charge || 0) + chgAmt;
           addLogEntry(`${target.name} gained +${chgAmt} Charge.`);
       }
    }
    else if (effect.action === "removeCharge" && target.type !== "Hero") {
       target.charge = Math.max(0, (target.charge || 0) - effect.amount);
       addLogEntry(`${target.name} lost ${effect.amount} Charge.`);
    }
    else if (effect.action === "returnToHand") {
       const p = context.triggerPlayer;
       const cardToBounce = sourceCard || target;
       if (p && cardToBounce) {
         const matchesCard = (c) => c && (c === cardToBounce || (cardToBounce.instanceId && c.instanceId === cardToBounce.instanceId));
         let removed = false;
         [p.battleZone, p.bench, p.synergies, p.skills].forEach(arr => {
           if (!Array.isArray(arr)) return;
           for (let i = 0; i < arr.length; i++) {
             if (matchesCard(arr[i])) { arr[i] = null; removed = true; }
           }
         });
         if (!removed && p.hero && Array.isArray(p.hero.equipment)) {
           const eqIdx = p.hero.equipment.findIndex(matchesCard);
           if (eqIdx !== -1) { p.hero.equipment.splice(eqIdx, 1); removed = true; }
         }
         if (!removed) {
           [...p.battleZone, ...p.bench].forEach(u => {
             if (u && Array.isArray(u.equipment)) {
               const eqIdx = u.equipment.findIndex(matchesCard);
               if (eqIdx !== -1) { u.equipment.splice(eqIdx, 1); removed = true; }
             }
           });
         }
         if (removed) {
           cardToBounce.isExhausted = false;
           cardToBounce.usedThisTurn = false;
           cardToBounce.usesThisTurn = 0;
           cardToBounce.charge = 0;
           cardToBounce.tempPower = 0;
           if (cardToBounce.health !== undefined) cardToBounce.currentHealth = cardToBounce.health;
           p.hand.push(cardToBounce);
           addLogEntry(`${p.name} returned ${cardToBounce.name} to their hand.`);
           renderAll();
         }
       }
    }
    else if (effect.action === "resourceGain") {
       let resAmt = effect.amount === "damageReduced" ? (context.damageReduced || 0) : effect.amount;
       if(effect.type === "mana") context.triggerPlayer.manaPool += resAmt;
       if(effect.type === "gold") context.triggerPlayer.gold += resAmt;
       addLogEntry(`${context.triggerPlayer.name} gained ${resAmt} ${effect.type}.`);
    }
    else if (effect.action === "overrideAttackDieTemp" || effect.action === "overrideAttackDie") {
       target.temp_overrideAttackDie = effect.value;
       addLogEntry(`${target.name}'s attack die becomes ${effect.value} this turn!`);
    }
    else if (effect.action === "overrideAttack") {
       if (typeof effect.value === "number") {
           target.temp_overrideAttackValue = effect.value;
           addLogEntry(`${target.name}'s attack becomes ${effect.value}${effect.insteadOf ? ` instead of ${effect.insteadOf}` : ''} this turn!`);
       } else {
           target.temp_overrideAttackDie = effect.value;
           addLogEntry(`${target.name}'s attack die becomes ${effect.value}${effect.insteadOf ? ` instead of ${effect.insteadOf}` : ''} this turn!`);
       }
    }
    else if (effect.action === "payHealthForAttackDie") {
       const hpCost = effect.healthCost || 1;
       if (target.currentHealth > hpCost) {
           let doPay = true;
           if (!context.triggerPlayer.isAI) {
               doPay = await showModalAsync(sourceCard.name, `Pay ${hpCost} health so <strong>${sourceCard.name}</strong>'s attack becomes <strong>${effect.dieValue}</strong> this turn?`, [
                   { text: `Pay ${hpCost} HP (${effect.dieValue})`, value: true, color: "#10b981" },
                   { text: "Decline", value: false }
               ]);
           }
           if (doPay) {
               target.currentHealth -= hpCost;
               target.temp_overrideAttackDie = effect.dieValue;
               addLogEntry(`${target.name} paid ${hpCost} health: attack is ${effect.dieValue} this turn!`);
           }
       }
    }
    else if (effect.action === "tithewardenTax") {
       const opp = getPrimaryOpponentForPlayer(context.triggerPlayer.index);
       const mCost = effect.manaCost || 2;
       const gCost = effect.goldCost || 2;
       const hpLoss = effect.healthLoss || 2;
       const canMana = opp.manaPool >= mCost;
       const canGold = opp.gold >= gCost;
        if (!canMana && !canGold) {
            opp.hero.currentHealth -= hpLoss;
            gameState.enemyTookNonCombatDamageThisTurn = true;
            addLogEntry(`${opp.name} could not pay ${sourceCard.name}'s tax and lost ${hpLoss} health!`);
            const taxHeroInfo = opp.hero ? findCardBoardInfo(opp.hero) : null;
            if (hpLoss > 0 && taxHeroInfo) {
                const slashInfo = { ...taxHeroInfo, label: `-${hpLoss}` };
                renderAll();
                playBoardSlashAnimation(slashInfo);
                if (onlineSession.active) sendOnlineBroadcast({ type: 'UI_BOARD_SLASH', targetInfo: slashInfo });
                await new Promise(r => setTimeout(r, 520));
            }
            if (opp.hero.currentHealth <= 0) handlePlayerElimination(opp);
            checkGameOver();
       } else if (opp.isAI) {
           if (canMana) { opp.manaPool -= mCost; addLogEntry(`${opp.name} paid ${mCost} Mana for ${sourceCard.name}.`); }
           else { opp.gold -= gCost; addLogEntry(`${opp.name} paid ${gCost} Gold for ${sourceCard.name}.`); }
       } else {
           const opts = [];
           if (canMana) opts.push({ text: `Pay ${mCost} Mana`, value: "mana" });
           if (canGold) opts.push({ text: `Pay ${gCost} Gold`, value: "gold" });
           const choice = await showModalAsync(sourceCard.name, `Choose how to pay <strong>${sourceCard.name}</strong>'s tax:`, opts);
           if (choice === "mana") { opp.manaPool -= mCost; addLogEntry(`${opp.name} paid ${mCost} Mana.`); }
           else { opp.gold -= gCost; addLogEntry(`${opp.name} paid ${gCost} Gold.`); }
       }
    }
    else if (effect.action === "buffNextAlly") {
       context.triggerPlayer.nextAllyBonusDex = (context.triggerPlayer.nextAllyBonusDex || 0) + (effect.amount || 2);
       addLogEntry(`${context.triggerPlayer.name}'s next Ally played to the Battle Zone this turn gets +${effect.amount || 2} Dexterity!`);
    }
    else if (effect.action === "reviveAlly") {
       const p = context.triggerPlayer;
       const deadAllies = p.discard.filter(c => c && c.type === "Ally");
       if (deadAllies.length === 0) {
           if (!p.isAI) showToast("No Allies in discard pile to revive.");
           continue;
       }
       const openBz = p.battleZone.findIndex(s => s === null);
       const openBench = p.bench.findIndex(s => s === null);
       if (openBz === -1 && openBench === -1) {
           if (!p.isAI) showToast("No open board slots to revive an Ally.");
           continue;
       }
       let chosenAlly = deadAllies[deadAllies.length - 1];
       if (!p.isAI && deadAllies.length > 1) {
           const opts = deadAllies.map(a => ({ text: `Revive ${a.name}`, value: a }));
           chosenAlly = await showModalAsync(sourceCard.name, "Choose an Ally from your discard pile to revive:", opts);
       }
       if (chosenAlly) {
           const dIdx = p.discard.indexOf(chosenAlly);
           if (dIdx !== -1) p.discard.splice(dIdx, 1);
           chosenAlly.currentHealth = chosenAlly.health || 4;
           chosenAlly.charge = 0;
           chosenAlly.isExhausted = false;
           chosenAlly.ownerIndex = p.index;
           if (effect.discardNextTurn) chosenAlly.discardAtTurnStart = true;
           if (openBz !== -1) p.battleZone[openBz] = chosenAlly;
           else { chosenAlly.benchLocked = false; p.bench[openBench] = chosenAlly; }
           addLogEntry(`${p.name} revived <strong>${chosenAlly.name}</strong>!`);
           await executeHook(chosenAlly, 'onPlay', { triggerPlayer: p });
       }
    }
    else if (effect.action === "vampiricRelay") {
       const p = context.triggerPlayer;
       const healAmt = context.amount || 0;
       const friendlyAllies = [...p.battleZone, ...p.bench].filter(u => u !== null);
       if (healAmt > 0 && context.healedTarget === p.hero && friendlyAllies.length > 0 && !context.vampiricRelayHandled) {
           let redirectTarget = null;
           if (p.isAI) {
               if (p.hero.currentHealth > 14 && p.battleZone[0]) redirectTarget = p.battleZone[0];
           } else {
               const opts = friendlyAllies.map(a => ({ text: `Grant +${healAmt} HP to ${a.name}`, value: a }));
               opts.push({ text: "Keep Heal on Hero", value: null });
               redirectTarget = await showModalAsync("Vampiric Relay", `Redirect ${healAmt} health gained to a friendly Ally as +${healAmt} health this turn?`, opts);
           }
           if (redirectTarget) {
               context.vampiricRelayHandled = true;
               p.hero.currentHealth = Math.max(1, p.hero.currentHealth - healAmt);
               redirectTarget.currentHealth += healAmt;
               addLogEntry(`Vampiric Relay granted +${healAmt} health to ${redirectTarget.name} this turn!`);
           }
       }
    }
    else if (effect.action === "irithSummonCompanion") {
       const p = context.triggerPlayer;
       const token = await spawnToken(p, effect.unit || "Elf Companion", true, "bz");
       if (token) {
           gameState.irithTokenSpawned = token;
           addLogEntry(`<strong>${token.name}</strong> was summoned ready to strike first! Irith must strike after.`);
       }
    }
    else if (effect.action === "etherGougeDrain") {
       const p = context.triggerPlayer;
       const opp = (currentClash && currentClash.defenderPlayer) ? currentClash.defenderPlayer : getPrimaryOpponentForPlayer(p.index);
       const damagedUnit = context.damagedTarget || (currentClash ? currentClash.tUnit : null);
       if (damagedUnit) {
           if (damagedUnit.type === "Hero") {
               const chargedSkills = opp.skills.filter(s => s && (s.charge || 0) > 0);
               if (chargedSkills.length > 0) {
                   let pick = chargedSkills[0];
                   if (!p.isAI && chargedSkills.length > 1) {
                       const opts = chargedSkills.map(s => ({ text: `${s.name} (Charge: ${s.charge})`, value: s }));
                       pick = await showModalAsync("Ether Gouge", "Choose an enemy Skill to drain 1 Charge from:", opts) || chargedSkills[0];
                   }
                   pick.charge = Math.max(0, pick.charge - 1);
                   p.manaPool += 1;
                   addLogEntry(`Ether Gouge drained 1 Charge from ${pick.name} into ${p.name}'s Mana Pool!`);
               }
           } else if ((damagedUnit.charge || 0) > 0) {
               damagedUnit.charge = Math.max(0, damagedUnit.charge - 1);
               p.manaPool += 1;
               addLogEntry(`Ether Gouge drained 1 Charge from ${damagedUnit.name} into ${p.name}'s Mana Pool!`);
           }
       }
    }
    else if (effect.action === "soporificDebuff") {
       const damagedUnit = context.damagedTarget || (currentClash ? currentClash.tUnit : null);
       if (damagedUnit && damagedUnit.currentHealth > 0) {
           damagedUnit.soporificPowerDebuff = (damagedUnit.soporificPowerDebuff || 0) + (effect.amount || -2);
           addLogEntry(`${damagedUnit.name} gets ${effect.amount || -2} Power until ${context.triggerPlayer.name}'s next turn!`);
       }
    }
    else if (effect.action === "curseHero") {
       const damagedUnit = context.damagedTarget || (currentClash ? currentClash.tUnit : null);
       if (damagedUnit && damagedUnit.type === "Hero") {
           const opp = gameState.players.find(pl => pl && pl.hero === damagedUnit) || getPrimaryOpponentForPlayer(context.triggerPlayer.index);
           opp.isCursed = true;
           addLogEntry(`<strong style="color:#a855f7;">CURSED!</strong> ${opp.name}'s Hero and Allies have Disadvantage until Curse is removed!`);
       }
    }
    else if (effect.action === "poisonDefender") {
       const damagedUnit = context.damagedTarget || (currentClash ? currentClash.tUnit : null);
       if (damagedUnit && damagedUnit.type === "Ally" && damagedUnit.currentHealth > 0) {
           damagedUnit.isPoisoned = true;
           addLogEntry(`<strong style="color:#10b981;">POISONED!</strong> ${damagedUnit.name} is poisoned!`);
       }
    }
    else if (effect.action === "statBonus") {
       let isStrike = effect.duration === "thisStrike";
       let resolvedVal = effect.value === "damageReduced"
           ? (context.damageReduced || 0)
           : (effect.value === "attackRollValue"
               ? (context.attackRollValue !== undefined ? context.attackRollValue : (context.damage || 0))
               : (effect.value === "damageDealt" ? (context.damage || 0) : effect.value));
       if (effect.stats) {
          if (effect.stats.dexterity) target[isStrike ? 'strikeTempDex' : 'tempDex'] = (target[isStrike ? 'strikeTempDex' : 'tempDex'] || 0) + effect.stats.dexterity;
          if (effect.stats.rangedAttack) target[isStrike ? 'strikeTempRanged' : 'tempRanged'] = (target[isStrike ? 'strikeTempRanged' : 'tempRanged'] || 0) + effect.stats.rangedAttack;
          if (effect.stats.power) target[isStrike ? 'strikeTempPower' : 'tempPower'] = (target[isStrike ? 'strikeTempPower' : 'tempPower'] || 0) + effect.stats.power;
          if (effect.stats.maxHealth) target.maxHealth = (target.maxHealth || target.health) + effect.stats.maxHealth;
       } else {
          if (effect.stat === "maxHealth") {
              target.maxHealth = (target.maxHealth || target.health) + resolvedVal;
          } else if (effect.stat === "defenseDieRollModifier") {
              const dieKey = isStrike ? 'strikeTempDefenseDice' : (effect.duration === 'permanent' ? 'persistentDefenseDice' : 'tempDefenseDice');
              if (!Array.isArray(target[dieKey])) target[dieKey] = [];
              target[dieKey].push(String(resolvedVal).toUpperCase());
          } else {
              let tempKey = (isStrike ? 'strikeTemp_' : 'temp') + effect.stat.charAt(0).toUpperCase() + effect.stat.slice(1);
              target[tempKey] = (target[tempKey] || 0) + resolvedVal;
          }
       }
       addLogEntry(`${target.name} gained stats from ability.`);
    }
    else if (effect.action === "grantKeyword") {
       if (effect.duration === "thisStrike") target["strikeTemp_" + effect.value] = true;
       else if (effect.duration === "untilUsed") target["persistent_" + effect.value] = true;
       else if (effect.duration === "untilNextTurn") {
         target["untilNextTurn_" + effect.value] = true;
         target["untilNextTurnOwner_" + effect.value] = context.triggerPlayer ? context.triggerPlayer.index : gameState.activePlayerIndex;
       } else target["temp_" + effect.value] = true;
       addLogEntry(`${target.name} gains ${effect.value}!`);
    }
    else if (effect.action === "grantNoExhaustNextStrike") {
       target.noExhaustNextStrike = true;
       addLogEntry(`${target.name} will not exhaust on their next strike!`);
    }
    else if (effect.action === "cancelIncomingStrike") {
       const decl = gameState.pendingCombatDeclaration;
       const incomingCard = decl?.aInfo?.card || currentClash?.attacker;
       if (!incomingCard) {
         if (typeof showToast === 'function') showToast(`${sourceCard.name} can only be used in response to an incoming strike!`);
         context.cancelled = true;
         return;
       }
       const incomingType = incomingCard.attackType || "Melee";
       if (effect.strikeType === "Ranged" && incomingType !== "Ranged") {
         if (typeof showToast === 'function') showToast(`${sourceCard.name} can only cancel a Ranged strike!`);
         context.cancelled = true;
         return;
       }
       gameState.incomingStrikeCancelled = true;
       addLogEntry(`<strong style="color:#38bdf8;">${sourceCard.name}:</strong> Cancelled the incoming ${incomingType} strike!`);
    }
    else if (effect.action === "forceChanceWin") {
       target.temp_autoChanceWin = true;
       addLogEntry(`${target.name} is guaranteed to succeed their next Chance roll this turn!`);
    }
    else if (effect.action === "addCounter") {
       target[effect.type + "s"] = (target[effect.type + "s"] || 0) + effect.amount;
       addLogEntry(`${target.name} gained a ${effect.type}.`);
    }
    else if (effect.action === "searchDeck") {
       let validCards = context.triggerPlayer.deck.filter(c => {
           if (effect.targetCardName) {
               const want = effect.targetCardName.trim().toLowerCase().replace(/[’‘]/g, "'");
               const cNameNorm = (c.name || "").trim().toLowerCase().replace(/[’‘]/g, "'");
               const cIdNorm = (c.id || "").trim().toLowerCase().replace(/[’‘]/g, "'");
               const isPiousAlias = (want === "pious' armor" && cNameNorm === "pious' chestplate");
               if (!isPiousAlias && cNameNorm !== want && cIdNorm !== want && !cNameNorm.includes(want)) return false;
           }
           if (effect.targetType && c.type !== effect.targetType) return false;
           if (effect.targetLevel) {
               let reqLevel = effect.targetLevel === "discardedLevelPlusOne" ? (context.discardedLevel || 0) + 1 : effect.targetLevel;
               if (c.skillLevel !== reqLevel) return false;
           }
           return true;
       });
       
       if (validCards.length > 0) {
           let chosen = null;
           if (context.triggerPlayer.isAI) {
               chosen = validCards.find(vc => !context.triggerPlayer.skills.some(s => s && s.name === vc.name)) || validCards[0];
           } else {
               const acts = validCards.map(c => ({ text: `Take ${c.name}`, value: c }));
               acts.push({ text: "Cancel", value: null });
               const promptDesc = effect.targetCardName
                   ? `Found <strong>${effect.targetCardName}</strong> in your Loot! Put it in your hand:`
                   : "Choose a card to add to your hand:";
               chosen = await showModalAsync("Search Loot Deck", promptDesc, acts);
           }
           if (chosen) {
               context.triggerPlayer.deck = context.triggerPlayer.deck.filter(c => c.instanceId !== chosen.instanceId);
               if (effect.destination === "hand") context.triggerPlayer.hand.push(chosen);
               addLogEntry(`${context.triggerPlayer.name} searched their Loot for <strong>${chosen.name}</strong>, put it in their hand, and shuffled their Loot.`);
           }
       } else if (!context.triggerPlayer.isAI) {
           showToast(effect.targetCardName ? `No copy of ${effect.targetCardName} found in your Loot.` : "No valid targets found in deck.");
       }
       shuffleDeck(context.triggerPlayer.deck);
    }
    else if (effect.action === "lookAndDraw" || effect.action === "lookAndDrawConditional") {
       if(context.triggerPlayer.deck.length > 0) {
          const count = Math.min(effect.amount, context.triggerPlayer.deck.length);
          const lookCards = context.triggerPlayer.deck.splice(-count, count).reverse();
          let validOptions = lookCards;
          if (effect.action === "lookAndDrawConditional") validOptions = lookCards.filter(c => c.type === effect.cardType);
          
          if (validOptions.length > 0) {
            let chosen = null;
            if (context.triggerPlayer.isAI) {
              const p = context.triggerPlayer;
              if (effect.penalty === "loseHeal" && (p.hero.currentHealth - (context.amount || 0) <= 8 || p.hand.length >= 9)) {
                chosen = null;
              } else {
                chosen = validOptions[0];
              }
            } else {
              const actions = validOptions.map(c => ({ text: `Take ${c.name}`, value: c }));
              actions.push({ text: "Take None", value: null });
              chosen = await showModalAsync(`Activating: ${sourceCard.name}`, `<strong>Ability:</strong> <i>${sourceCard.abilities}</i><br><br>Choose a card to keep:`, actions);
            }
            
            if (chosen) {
              context.triggerPlayer.hand.push(chosen);
              if (effect.penalty === "loseHeal") target.currentHealth -= context.amount;
              lookCards.forEach(lc => { if(lc.instanceId !== chosen.instanceId) context.triggerPlayer.deck.unshift(lc); });
              addLogEntry(`${context.triggerPlayer.name} grabbed ${chosen.name}!`);
              context.triggerPlayer.cardsDrawnThisTurn += 1;
              await dispatchGlobalHook('onDrawCard', { triggerPlayer: context.triggerPlayer, isFromAbility: true });
            } else {
                lookCards.forEach(lc => context.triggerPlayer.deck.unshift(lc));
            }
          } else {
            lookCards.forEach(lc => context.triggerPlayer.deck.unshift(lc));
            if (!context.triggerPlayer.isAI) showToast(`No valid cards found in top ${count}.`);
          }
       }
    }
    else if (effect.action === "scryLoot") {
       const p = context.triggerPlayer;
       if (!p || !p.deck || p.deck.length === 0) {
         if (p && !p.isAI) showToast("Your Loot deck is empty.");
       } else {
         const count = Math.min(effect.amount || 2, p.deck.length);
         const lookCards = p.deck.splice(-count, count).reverse();
         let remaining = [...lookCards];

         if (p.isAI) {
           if (effect.putHand > 0 && remaining.length > 0) {
             const handPick = remaining.shift();
             p.hand.push(handPick);
             addLogEntry(`${p.name} looked at the top ${count} cards of their Loot and put 1 into hand.`);
             p.cardsDrawnThisTurn = (p.cardsDrawnThisTurn || 0) + 1;
             await dispatchGlobalHook('onDrawCard', { triggerPlayer: p, isFromAbility: true });
           }
           if (remaining.length > 1) {
             const topPick = remaining.shift();
             p.deck.push(topPick);
             remaining.forEach(c => p.deck.unshift(c));
           } else if (remaining.length === 1) {
             if (effect.putBottom > 0 && effect.putTop === 0) p.deck.unshift(remaining[0]);
             else p.deck.push(remaining[0]);
           }
           addLogEntry(`${p.name} arranged the top ${count} cards of their Loot.`);
         } else {
           const cardChoicesHtml = (cards) => cards.map((c, idx) =>
             `<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;margin-bottom:4px;background:rgba(15,23,42,0.6);border:1px solid rgba(148,163,184,0.25);border-radius:6px;text-align:left;">
               <span style="font-weight:700;color:#fbbf24;">${idx + 1}.</span>
               <div>
                 <div style="font-weight:700;color:#f8fafc;">${c.name} <span style="font-size:0.75em;color:#94a3b8;">(${c.type}${c.manaCost !== undefined ? ` • ${c.manaCost} Mana` : ''})</span></div>
                 ${c.abilities ? `<div style="font-size:0.75em;color:#cbd5e1;">${c.abilities}</div>` : ''}
               </div>
             </div>`
           ).join('');

           if (effect.putHand > 0 && remaining.length > 0) {
             const actions = remaining.map(c => ({ text: `✋ Take ${c.name}`, value: c.instanceId }));
             const chosenId = await showModalAsync(
               `${sourceCard.name}: Top ${count} of Loot`,
               `Choose <strong>1 card</strong> to put into your <strong>Hand</strong>:<br><br>${cardChoicesHtml(remaining)}`,
               actions
             );
             const chosenIdx = remaining.findIndex(c => c.instanceId === chosenId);
             const picked = remaining.splice(chosenIdx !== -1 ? chosenIdx : 0, 1)[0];
             p.hand.push(picked);
             addLogEntry(`${p.name} put ${picked.name} into their hand from the top of their Loot.`);
             p.cardsDrawnThisTurn = (p.cardsDrawnThisTurn || 0) + 1;
             await dispatchGlobalHook('onDrawCard', { triggerPlayer: p, isFromAbility: true });
           }

           if (remaining.length > 1) {
             const actions = remaining.map(c => ({ text: `⬆️ Top: ${c.name}`, value: c.instanceId }));
             const topId = await showModalAsync(
               `${sourceCard.name}: Arrange Remaining`,
               `Choose <strong>1 card</strong> to put back on the <strong>TOP</strong> of your Loot (the rest go on the <strong>BOTTOM</strong>):<br><br>${cardChoicesHtml(remaining)}`,
               actions
             );
             const topIdx = remaining.findIndex(c => c.instanceId === topId);
             const topCard = remaining.splice(topIdx !== -1 ? topIdx : 0, 1)[0];
             p.deck.push(topCard);
             remaining.forEach(c => p.deck.unshift(c));
           } else if (remaining.length === 1) {
             if (effect.putBottom > 0 && effect.putTop === 0) p.deck.unshift(remaining[0]);
             else p.deck.push(remaining[0]);
           }
           addLogEntry(`${p.name} looked at the top ${count} cards of their Loot and arranged them.`);
           renderHand();
         }
       }
    }
    else if (effect.action === "chanceRoll") {
       let isAdv = checkKeyword(sourceCard, context.triggerPlayer, "advantage") || checkKeyword(context.triggerPlayer.hero, context.triggerPlayer, "advantage");
       let isDisadv = checkKeyword(sourceCard, context.triggerPlayer, "disadvantage") || checkKeyword(context.triggerPlayer.hero, context.triggerPlayer, "disadvantage");
       let isDoubleAdv = checkKeyword(sourceCard, context.triggerPlayer, "doubleAdvantage") || checkKeyword(context.triggerPlayer.hero, context.triggerPlayer, "doubleAdvantage");
       let aptitudeVal = getAptitudeVal(sourceCard, context.triggerPlayer, context.triggerPlayer.hero);

       let forceWin = false;
       if (sourceCard.temp_autoChanceWin) { forceWin = true; delete sourceCard.temp_autoChanceWin; }
       if (context.triggerPlayer.hero.temp_autoChanceWin) { forceWin = true; delete context.triggerPlayer.hero.temp_autoChanceWin; }
       if (gameState.gameMode === "INDEPTH_TUTORIAL" && sourceCard?.name === "Windrider Sniper") { forceWin = true; }

       let advText = formatAdvText(isAdv, isDisadv, isDoubleAdv, aptitudeVal);

       let dexVal = getStat(sourceCard.type === "Hero" || sourceCard.type === "Ally" ? sourceCard : context.triggerPlayer.hero, 'dexterity', context.triggerPlayer);
       let roll = 0;
       let rollObj = null;
       if (!forceWin) {
           rollObj = rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
           roll = rollObj.finalRoll;
       }
       
       const trigIdx = context.triggerPlayer ? context.triggerPlayer.index : null;
       if (!forceWin) {
           await performAnimatedRoll(
               `Chance Roll`,
               `<strong>${sourceCard.name}</strong> is rolling for chance!${advText}<br>Target: <strong>11 or higher</strong> (D20 + Dex).`,
               roll, dexVal, 11, forceWin, rollObj, trigIdx
           );
       } else {
           await performAnimatedRoll(`Chance Roll`, `<strong>${sourceCard.name}</strong> is rolling for chance!`, roll, dexVal, 11, forceWin, null, trigIdx);
       }

       let total = forceWin ? 99 : roll + dexVal;
       addLogEntry(`${sourceCard.name} Chance Roll: ` + (forceWin ? "AUTO-SUCCESS" : `${roll} + ${dexVal} = ${total}`));

       if (total >= 11) {
           await dispatchGlobalHook('onChanceWin', { triggerPlayer: context.triggerPlayer, sourceCard });
           await applyEffectAction(effect.successEffect, targets, sourceCard, context);
           if (gameState.gameMode === "INDEPTH_TUTORIAL" && sourceCard?.name === "Windrider Sniper") {
               setTimeout(() => {
                   setTutorialStepById("id_turn2_sniper_garrison_callout");
                   updateTutorialUI();
               }, 400);
           }
       } else {
           addLogEntry("Chance missed.");
       }
    }
    else if (effect.action === "summonToken") {
       const totalTokens = effect.amount || 1;
       for (let i = 0; i < totalTokens; i++) {
           await spawnToken(context.triggerPlayer, effect.unit, false, null, { index: i + 1, total: totalTokens });
       }
    }
  }
}

function getFriendlyAllyHealMultiplier(ownerPlayer, target) {
  if (!ownerPlayer || !target || target.type === "Hero") return 1;
  let mult = 1;
  const sources = [...(ownerPlayer.synergies || []), ...(ownerPlayer.battleZone || []), ...(ownerPlayer.bench || [])];
  sources.forEach(src => {
    if (!src || !src.mechanics || !src.mechanics.staticModifiers) return;
    src.mechanics.staticModifiers.forEach(mod => {
      if (mod && mod.effect && mod.effect.action === "doubleFriendlyAllyHeal") {
        if (evaluateCondition(mod.condition, src, { triggerPlayer: ownerPlayer })) {
          mult *= 2;
        }
      }
    });
  });
  return mult;
}

function syncFriendlyHealthAuras() {
  if (!gameState || !Array.isArray(gameState.players)) return;
  gameState.players.forEach(p => {
    if (!p || p.isEliminated) return;
    const auraMods = [];
    (p.synergies || []).forEach(syn => {
      if (!syn || !syn.mechanics || !syn.mechanics.staticModifiers) return;
      syn.mechanics.staticModifiers.forEach(mod => {
        if (mod && mod.effect && mod.effect.action === "buffHealthAura" && mod.effect.target === "allFriendlyAllies") {
          if (evaluateCondition(mod.condition, syn, { triggerPlayer: p })) auraMods.push(mod.effect);
        }
      });
    });
    [...(p.battleZone || []), ...(p.bench || [])].forEach(ally => {
      if (!ally) return;
      let newBonus = 0;
      const baseH = ally.health || 0;
      auraMods.forEach(eff => {
        if (eff.maxBaseHealth === undefined || baseH <= eff.maxBaseHealth) {
          newBonus += (eff.amount || 0);
        }
      });
      const oldBonus = ally._beaconHealthBonus || 0;
      const delta = newBonus - oldBonus;
      if (delta !== 0) {
        ally.maxHealth = Math.max(1, (ally.maxHealth || ally.health) + delta);
        ally.currentHealth = Math.max(1, (ally.currentHealth || ally.health) + delta);
        ally._beaconHealthBonus = newBonus;
      }
    });
  });
}

function countControlled(player, unitClassOrRace, excludeCard) {
  if (!player || !unitClassOrRace) return 0;
  let count = 0;
  const targetStr = String(unitClassOrRace).toLowerCase();
  [...player.battleZone, ...player.bench].forEach(u => {
    if (u && u !== excludeCard) {
      if ((u.unitClass && u.unitClass.toLowerCase() === targetStr) || (u.race && u.race.toLowerCase() === targetStr)) {
        count++;
      }
    }
  });
  return count;
}

function getStat(card, statName, player) {
  if (!card) return 0;
  let base = card[statName] || 0;
  if (card.type === "Hero" && statName === "rangedAttack") {
    base = 0;
    card.rangedAttack = 0;
  }

  // Check for Proficiency rangedAttack override (e.g. Piercing Shot: "Proficiency 2: Piercing Shot's ranged attack is 4.")
  if (statName === 'rangedAttack' && card.mechanics && card.mechanics.staticModifiers && player) {
    card.mechanics.staticModifiers.forEach(mod => {
      if (mod.effect && mod.effect.action === "overrideRangedAttack" && evaluateCondition(mod.condition, card, { triggerPlayer: player })) {
        base = mod.effect.value;
      }
    });
  }

  let tempKey = 'temp' + statName.charAt(0).toUpperCase() + statName.slice(1);
  let strikeTempKey = 'strikeTemp_' + statName.charAt(0).toUpperCase() + statName.slice(1);
  base += (card[tempKey] || 0);
  base += (card[strikeTempKey] || 0);

  if (statName === 'dexterity') base += (card.tempDex || 0) + (card.strikeTempDex || 0);
  if (statName === 'power') base += (card.strikeTempPower || 0) + (card.soporificPowerDebuff || 0);
  if (statName === 'rangedAttack') base += (card.tempRanged || 0) + (card.strikeTempRanged || 0);

  if (card.equipment) {
      card.equipment.forEach(eq => {
          if (!eq) return;
          const isWeapon = Boolean(eq.attack || (eq.rangedAttack !== undefined && Number(eq.rangedAttack) > 0) || eq.powerModifier || (eq.equipmentType && eq.equipmentType.includes("Weapon")));
          const hasChargeNeed = isWeapon || eq.chargeReq !== undefined;
          let meetsCharge = true;
          if (hasChargeNeed && (eq.charge || 0) < 1) {
              meetsCharge = false;
          }
          if (isWeapon && eq.isExhausted) {
              meetsCharge = false;
          }
          // If currently resolving a clash where this unit is attacking/counterstriking and the player explicitly declined a weapon bonus, do not add its weapon modifier
          if (isWeapon && currentClash) {
              if (currentClash.aInfo && currentClash.attackerPlayer === player) {
                  const aUnit = currentClash.aInfo.type === 'skill' ? currentClash.attackerPlayer.hero : currentClash.attacker;
                  if (aUnit === card && currentClash.aInfo.activeWeapons && !currentClash.aInfo.activeWeapons.includes(eq)) {
                      meetsCharge = false;
                  }
              }
              if (currentClash.isCounter && currentClash.defenderPlayer === player) {
                  const dUnit = currentClash.tType === 'hero' ? currentClash.defenderPlayer.hero : currentClash.tUnit;
                  if (dUnit === card && currentClash.defActiveWeapons) {
                      if (!currentClash.defActiveWeapons.includes(eq)) {
                          meetsCharge = false;
                      } else if (currentClash.usedFreeCounterstrike) {
                          meetsCharge = true;
                      }
                  }
              }
          }
          if (meetsCharge) {
              if (statName === 'defense' && eq.defenseModifier) base += eq.defenseModifier;
              if (statName === 'power' && (eq.powerModifier || eq.power)) base += (eq.powerModifier || eq.power);
              if (statName === 'dexterity' && eq.dexterity) base += eq.dexterity;
              if (eq.mechanics && eq.mechanics.staticModifiers) {
                  eq.mechanics.staticModifiers.forEach(mod => {
                      if (mod.effect && mod.effect.action === "statBonus" && mod.effect.target === "selfEquippedCharacter") {
                          if (statName === 'defense' && eq.defenseModifier && !mod.condition && (mod.effect.stat === 'defense' || (mod.effect.stats && mod.effect.stats.defense))) return;
                          if (statName === 'power' && (eq.powerModifier || eq.power) && !mod.condition && (mod.effect.stat === 'power' || (mod.effect.stats && mod.effect.stats.power))) return;
                          if (statName === 'dexterity' && eq.dexterity && !mod.condition && (mod.effect.stat === 'dexterity' || (mod.effect.stats && mod.effect.stats.dexterity))) return;
                          if (statName === 'rangedAttack' && eq.rangedAttack !== undefined && !mod.condition && (mod.effect.stat === 'rangedAttack' || (mod.effect.stats && mod.effect.stats.rangedAttack))) return;
                          const sVal = mod.effect.stat === statName ? mod.effect.value : (mod.effect.stats ? mod.effect.stats[statName] : 0);
                          if (sVal && evaluateCondition(mod.condition, eq, { triggerPlayer: player })) {
                              base += sVal;
                          }
                      }
                  });
              }
          }
      });
  }

  // Hero skills granting static stat bonuses to the Hero when using that specific skill in combat (plus Overcharge preview on Hero outside clash)
  if (card.type === "Hero" && player && player.skills) {
      player.skills.forEach(sk => {
          if (!sk) return;
          const isUsingThisSkill = Boolean(
              currentClash && (
                  (currentClash.aInfo && currentClash.aInfo.type === 'skill' && currentClash.attacker === sk && currentClash.attackerPlayer === player) ||
                  (currentClash.isCounter && currentClash.heroCounterAsset === sk && currentClash.defenderPlayer === player)
              )
          );
          const showOverchargeOutsideClash = Boolean(
              !currentClash &&
              (!gameState || !gameState.selectedAttacker || (gameState.selectedAttacker.type === 'skill' && gameState.selectedAttacker.card === sk))
          );
          if (statName === 'power' && (sk.charge || 0) > 0 && checkKeyword(sk, player, "overcharge") && (isUsingThisSkill || showOverchargeOutsideClash)) {
              base += (sk.charge || 0);
          }
          if (isUsingThisSkill && sk.mechanics && sk.mechanics.staticModifiers) {
              sk.mechanics.staticModifiers.forEach(mod => {
                  if (mod.effect && mod.effect.action === "statBonus" && mod.effect.target === "selfEquippedCharacter") {
                      const sVal = mod.effect.stat === statName ? mod.effect.value : (mod.effect.stats ? mod.effect.stats[statName] : 0);
                      if (sVal && evaluateCondition(mod.condition, sk, { triggerPlayer: player })) {
                          base += sVal;
                      }
                  }
              });
          }
      });
  }

  if (card.mechanics && card.mechanics.staticModifiers) {
    card.mechanics.staticModifiers.forEach(mod => {
      if (!mod.effect) return;
      if (mod.effect.action === "statBonus" && (!mod.effect.target || mod.effect.target === "self") && (mod.effect.stat === statName || (mod.effect.stats && mod.effect.stats[statName]))) {
        if (evaluateCondition(mod.condition, card, { triggerPlayer: player })) {
          let val = mod.effect.value || mod.effect.stats[statName];
          if (mod.effect.multiplier === "controlledSoldiers") val *= countControlled(player, "Soldier", mod.condition?.excludeSelf ? card : null);
          if (mod.effect.multiplier === "currentCharge") val *= (card.charge || 0);
          if (mod.effect.multiplier === "healthGainedThisTurn") val *= Math.floor((gameState.healthGainedThisTurn || 0) / (mod.effect.perAmount || 1));
          if (mod.effect.multiplier === "discardCount" && player) {
            val *= (player.discard || []).filter(c => c && (c.type === "Ally" || c.type === "Skill" || c.type === "Synergy")).length;
          }
          base += val;
        }
      }
    });
  }

  // Overcharge keyword: +1 power for every charge on this character
  if (statName === 'power' && (card.charge || 0) > 0 && checkKeyword(card, player, "overcharge")) {
    base += (card.charge || 0);
  }

  // Board-wide friendly aura modifiers (e.g. Inspiring Commander "+1 power to Soldiers", Sylvanglade Bowmaster "Other elves you control get +2 ranged attack")
  if (player && (card.type === "Ally" || card.type === "Hero")) {
    const appliedAuras = new Set();
    [...player.battleZone, ...player.bench].forEach(u => {
      if (!u || !u.mechanics || !u.mechanics.staticModifiers) return;
      const uKey = u.instanceId || u.id || u.name;
      u.mechanics.staticModifiers.forEach((mod, mIdx) => {
        if (!mod.effect || mod.effect.action !== "statBonus") return;
        const sVal = mod.effect.stat === statName ? mod.effect.value : (mod.effect.stats ? mod.effect.stats[statName] : 0);
        if (!sVal) return;
        if (mod.effect.target === "allFriendlySoldiers" && card.unitClass === "Soldier") {
          const auraKey = `${uKey}_soldier_${statName}`;
          if (appliedAuras.has(auraKey)) return;
          if (evaluateCondition(mod.condition, u, { triggerPlayer: player })) {
            base += sVal;
            appliedAuras.add(auraKey);
          }
        } else if (mod.effect.target === "allFriendlyMatchingGroup") {
          if (mod.effect.excludeSelf && u === card) return;
          const g = (mod.effect.groupName || "").toLowerCase();
          const matchesGroup = (
            (card.race && (card.race.toLowerCase() === g || card.race.toLowerCase().includes(g))) ||
            (card.unitClass && (card.unitClass.toLowerCase() === g || card.unitClass.toLowerCase().includes(g))) ||
            (card.heroClass && (card.heroClass.toLowerCase() === g || card.heroClass.toLowerCase().includes(g)))
          );
          if (matchesGroup) {
            const auraKey = `${uKey}_group_${g}_${statName}`;
            if (appliedAuras.has(auraKey)) return;
            if (evaluateCondition(mod.condition, u, { triggerPlayer: player })) {
              base += sVal;
              appliedAuras.add(auraKey);
            }
          }
        }
      });
    });
  }

  return base;
}

/** Returns equipped Shield/Equipment & temporary/static Defense Die Roll Modifiers on `card`. */
function getEquippedDefenseDieItems(card, player) {
  if (!card) return [];
  const items = [];
  if (Array.isArray(card.equipment)) {
    card.equipment.forEach(eq => {
      if (!eq) return;
      const meetsCharge = (eq.chargeReq === undefined || (eq.charge || 0) >= 1);
      if (!meetsCharge) return;
      if (eq.defenseDieRollModifier) {
        items.push({ name: eq.name, defenseDieRollModifier: eq.defenseDieRollModifier, eqRef: eq });
      }
      if (eq.mechanics && Array.isArray(eq.mechanics.staticModifiers)) {
        eq.mechanics.staticModifiers.forEach(mod => {
          if (mod.effect && mod.effect.action === "statBonus" && mod.effect.stat === "defenseDieRollModifier" && mod.effect.target === "selfEquippedCharacter") {
            if (evaluateCondition(mod.condition, eq, { triggerPlayer: player })) {
              items.push({ name: eq.name, defenseDieRollModifier: String(mod.effect.value).toUpperCase() });
            }
          }
        });
      }
    });
  }
  ['tempDefenseDice', 'strikeTempDefenseDice', 'persistentDefenseDice'].forEach(key => {
    if (Array.isArray(card[key])) {
      card[key].forEach(die => items.push({ name: card.name, defenseDieRollModifier: String(die).toUpperCase() }));
    }
  });
  return items;
}

