/* =========================================================================
   ADVANCED ROLLERS & UTILITIES
   ========================================================================= */

function getPlayerProficiency(player) {
    if (!player || !player.skills) return 0;
    let highestSkillLevel = 0;
    let activeSkillCount = 0;
    for (let i = 0; i < player.skills.length; i++) {
        const s = player.skills[i];
        if (s) {
            activeSkillCount++;
            const lvl = parseInt(s.skillLevel) || (i + 1);
            if (lvl > highestSkillLevel) highestSkillLevel = lvl;
        }
    }
    return Math.max(highestSkillLevel, activeSkillCount);
}

function getAptitudeVal(card, player, secondaryCard = null) {
    if (!player) return 0;
    const hasApt = (card && checkKeyword(card, player, "aptitude")) || 
                   (secondaryCard && checkKeyword(secondaryCard, player, "aptitude"));
    if (hasApt) {
        return getPlayerProficiency(player);
    }
    return 0;
}

function getTutorialRiggedRoll(isD20, sides) {
    if (typeof tutorialState === 'undefined' || !tutorialState || !tutorialState.active || gameState?.gameMode !== "INDEPTH_TUTORIAL") return null;
    const steps = typeof getActiveTutorialSteps === 'function' ? getActiveTutorialSteps() : [];
    const step = steps[tutorialState.stepIndex];
    if (!step) return null;

    if (isD20) {
        if (step.id === 'id_sniper_roll_chance') return 14;
        return 15;
    } else {
        if (step.id === 'id_opp_turn1_combat') return 1; // Gladeweaver rolls 1 + 1 Power = 2 damage (Athran 30 -> 28 HP)
        if (step.id === 'id_turn2_clash_bastion') return 3; // Bastion rolls 3 + 0 Power = 3 damage (Favar 26 -> 23 HP)
        if (step.id === 'id_opp_turn2_trade') return 2; // Water Sprite rolls 2 + 1 Power = 3 dmg (Bastion 3 -> 0 HP); Bastion rolls 2 = 2 dmg (Sprite 2 -> 0 HP)
        if (step.id === 'id_opp_turn3_combat') return 2; // Frost deals 2 damage (Sniper 8 -> 6 HP)
        if (step.id === 'id_turn4_clash_bash') {
            if (!tutorialState.turn4BashRollDone) {
                tutorialState.turn4BashRollDone = true;
                return 5;
            } else {
                return 3;
            }
        }
        return null;
    }
}

function resolveAdvantageState(isAdv, isDisadv, isDoubleAdv, aptitudeVal = 0) {
    let adv = Boolean(isAdv);
    let disadv = Boolean(isDisadv);
    let dbl = Boolean(isDoubleAdv);
    let apt = Number(aptitudeVal) || 0;
    if (disadv) {
        if (apt > 0) {
            apt = Math.max(0, apt - 1);
            disadv = false;
        } else if (dbl) {
            dbl = false;
            adv = true;
            disadv = false;
        } else if (adv) {
            adv = false;
            disadv = false;
        }
    }
    return { isAdv: adv, isDisadv: disadv, isDoubleAdv: dbl, aptitudeVal: apt };
}

function formatAdvText(isAdv, isDisadv, isDoubleAdv, aptitudeVal = 0) {
    const s = resolveAdvantageState(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
    if (s.aptitudeVal > 0) return ` <em style='color:#38bdf8;'>(Aptitude ${s.aptitudeVal}x Advantage: ${s.aptitudeVal + 1} Rolls)</em>`;
    if (s.isDoubleAdv) return " <em style='color:#38bdf8;'>(Double Advantage)</em>";
    if (s.isAdv) return " <em style='color:#38bdf8;'>(Advantage)</em>";
    if (s.isDisadv) return " <em style='color:#f43f5e;'>(Disadvantage)</em>";
    return "";
}

function rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal = 0) {
    const s = resolveAdvantageState(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
    isAdv = s.isAdv; isDisadv = s.isDisadv; isDoubleAdv = s.isDoubleAdv; aptitudeVal = s.aptitudeVal;
    const rigged = getTutorialRiggedRoll(true, 20);
    if (rigged !== null) {
        return { finalRoll: rigged, allRolls: [rigged], rollsCount: 1, isAdv, isDisadv, isDoubleAdv, aptitudeVal };
    }
    let rolls = 1;
    if (isAdv || isDisadv) rolls = 2;
    if (isDoubleAdv) rolls = 3;
    if (aptitudeVal > 0) rolls = Math.max(rolls, 1 + aptitudeVal);
    let results = [];
    for(let i = 0; i < rolls; i++) results.push(Math.floor(Math.random() * 20) + 1);
    const finalRoll = (isDisadv && !isAdv && !isDoubleAdv && aptitudeVal === 0) 
        ? Math.min(...results) 
        : Math.max(...results);
    return { finalRoll, allRolls: results, rollsCount: rolls, isAdv, isDisadv, isDoubleAdv, aptitudeVal };
}

function rollDieAdvDetailed(t, isAdv, isDisadv, isDoubleAdv, aptitudeVal = 0) {
    const s = resolveAdvantageState(isAdv, isDisadv, isDoubleAdv, aptitudeVal);
    isAdv = s.isAdv; isDisadv = s.isDisadv; isDoubleAdv = s.isDoubleAdv; aptitudeVal = s.aptitudeVal;
    let sides = parseInt(t.replace("D", "")) || 4;
    const rigged = getTutorialRiggedRoll(false, sides);
    if (rigged !== null) {
        const rVal = rigged;
        return { finalRoll: rVal, allRolls: [rVal], rollsCount: 1, isAdv, isDisadv, isDoubleAdv, aptitudeVal };
    }
    let rolls = 1;
    if (isAdv || isDisadv) rolls = 2;
    if (isDoubleAdv) rolls = 3;
    if (aptitudeVal > 0) rolls = Math.max(rolls, 1 + aptitudeVal);
    let results = [];
    for(let i = 0; i < rolls; i++) results.push(Math.floor(Math.random() * sides) + 1);
    const finalRoll = (isDisadv && !isAdv && !isDoubleAdv && aptitudeVal === 0) 
        ? Math.min(...results) 
        : Math.max(...results);
    return { finalRoll, allRolls: results, rollsCount: rolls, isAdv, isDisadv, isDoubleAdv, aptitudeVal };
}

function rollD20Adv(isAdv, isDisadv, isDoubleAdv, aptitudeVal = 0) {
    return rollD20AdvDetailed(isAdv, isDisadv, isDoubleAdv, aptitudeVal).finalRoll;
}

function rollDieAdv(t, isAdv, isDisadv, isDoubleAdv, aptitudeVal = 0) {
    return rollDieAdvDetailed(t, isAdv, isDisadv, isDoubleAdv, aptitudeVal).finalRoll;
}

function rollD20() { return rollD20Adv(false, false, false); }
function rollDie(t) { return rollDieAdv(t, false, false, false); }

function getSpecificAbilityText(card, ability) {
    if (ability && ability.text) return String(ability.text).trim();
    if (!card || !card.abilities) return "Passive ability activated.";
    const allLines = String(card.abilities).split(/\r?\n+/).map(c => c.trim()).filter(Boolean);
    if (allLines.length === 0) return "Passive ability activated.";

    const nonActLines = allLines.filter(c => typeof isActivatedAbilityChunk === 'function' ? !isActivatedAbilityChunk(c) : !c.match(/^(Pay|\[Mana|Exhaust|Discard|\[Gold)/i));
    const pool = nonActLines.length > 0 ? nonActLines : allLines;
    const nonReminderPool = pool.filter(c => typeof isKeywordReminderChunk === 'function' ? !isKeywordReminderChunk(c) : true);
    const candidates = nonReminderPool.length > 0 ? nonReminderPool : pool;

    if (candidates.length === 1) return candidates[0];

    let bestChunk = candidates[0];
    let bestScore = -1;
    const trig = ability ? ability.trigger : '';
    const cond = ability ? ability.condition : null;
    const eff = ability ? ability.effect : null;
    const effAct = eff ? eff.action : '';

    for (const chunk of candidates) {
        const lower = chunk.toLowerCase();
        let score = 0;
        if (cond && cond.type === 'strikeCount' && cond.value !== undefined) {
            if (new RegExp(`\\bstrike\\s*${cond.value}\\b`, 'i').test(lower)) score += 10;
        }
        if (cond && cond.type === 'proficiency' && cond.value !== undefined) {
            if (new RegExp(`\\bproficiency\\s*${cond.value}\\b`, 'i').test(lower)) score += 8;
        }
        if (trig === 'onPlay' && (lower.includes('comes into play') || lower.includes('is played') || lower.includes('when you play'))) score += 6;
        if (trig === 'onStrikeDeclared' && (lower.includes('strike') || lower.includes('attacks'))) score += 5;
        if (trig === 'onDrawCard' && lower.includes('draw')) score += 6;
        if (trig === 'onHeal' && (lower.includes('gain') || lower.includes('health') || lower.includes('heal'))) score += 6;
        if (trig === 'onDefeat' && (lower.includes('defeat') || lower.includes('destroyed') || lower.includes('dies'))) score += 6;
        if (trig === 'onDamageDealt' && lower.includes('damage')) score += 6;
        if (trig === 'onDamageReduced' && (lower.includes('prevent') || lower.includes('reduce'))) score += 6;
        if (trig === 'onTurnStart' && (lower.includes('start of your turn') || lower.includes('turn'))) score += 6;
        if (trig === 'onEndPhase' && (lower.includes('end of') || lower.includes('end phase'))) score += 6;
        if (trig === 'onCounterstrike' && lower.includes('counterstrike')) score += 7;
        if (trig === 'onChanceWin' && (lower.includes('chance') || lower.includes('roll'))) score += 5;

        if (effAct === 'dealDamage' && lower.includes('damage')) score += 3;
        if (effAct === 'heal' && (lower.includes('heal') || lower.includes('health'))) score += 3;
        if ((effAct === 'draw' || effAct === 'lookAndDraw' || effAct === 'lookAndDrawConditional') && lower.includes('draw')) score += 3;
        if (effAct === 'addCharge' && lower.includes('charge')) score += 3;
        if ((effAct === 'summonToken' || effAct === 'irithSummonCompanion') && (lower.includes('summon') || lower.includes('token') || lower.includes('elf companion'))) score += 4;

        if (score > bestScore) {
            bestScore = score;
            bestChunk = chunk;
        }
    }
    return bestChunk;
}

function getActivatedAbilityText(card, ability, abilityIdx) {
    if (ability && ability.text) return String(ability.text).trim();
    if (card && typeof buildAbilityLayout === 'function') {
        const layout = buildAbilityLayout(card);
        const match = layout.find(item => item.actIdx === abilityIdx);
        if (match && match.text) return String(match.text).trim();
    }
    if (card && typeof card.abilities === 'string' && card.abilities.trim()) {
        const lines = card.abilities.split(/\r?\n+/).map(c => c.trim()).filter(Boolean);
        const actLine = lines.find(c => typeof isActivatedAbilityChunk === 'function' && isActivatedAbilityChunk(c));
        if (actLine) return actLine;
        return lines[0];
    }
    return `${card ? card.name : 'Card'}'s ability`;
}

async function showPassivePopup(card, text, fromNetwork = false) {
    if (gameState.gameMode === "TUTORIAL" || gameState.gameMode === "INDEPTH_TUTORIAL") return;
    if (onlineSession.active && !fromNetwork) {
        sendOnlineBroadcast({
            type: 'UI_PASSIVE_POPUP',
            cardName: card?.name || 'Card',
            text: text
        });
    }
    const popup = document.createElement('div');
    popup.style.position = 'fixed';
    popup.style.top = '20%';
    popup.style.left = '50%';
    popup.style.transform = 'translate(-50%, -50%) scale(0.8)';
    popup.style.background = '#1e293b';
    popup.style.border = '2px solid var(--mana)';
    popup.style.padding = '24px 40px';
    popup.style.borderRadius = '12px';
    popup.style.color = '#fff';
    popup.style.zIndex = '1000';
    popup.style.boxShadow = '0 10px 40px rgba(0,0,0,0.9)';
    popup.style.textAlign = 'center';
    popup.style.transition = 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    popup.style.opacity = '0';
    popup.style.display = 'flex';
    popup.style.flexDirection = 'column';
    popup.style.alignItems = 'center';
    popup.style.gap = '16px';
    
    // Randomize an ID in case of rapid cascading popups
    const btnId = 'popup-ok-btn-' + Math.floor(Math.random() * 10000);
    
    popup.innerHTML = `
        <div>
            <h3 style="color:var(--mana); margin-bottom:12px; font-size:1.4rem;">${card.name} Triggered</h3>
            <p style="font-size:1.05rem; color:#cbd5e1; line-height:1.4;">${text.replace(/\n/g, '<br>')}</p>
        </div>
        <button id="${btnId}" class="btn btn-primary" style="padding: 10px 32px; font-size: 1rem;">OK</button>
    `;
    document.body.appendChild(popup);
    
    setTimeout(() => { popup.style.transform = 'translate(-50%, -50%) scale(1)'; popup.style.opacity = '1'; }, 10);
    
    return new Promise(resolve => {
        let timer = null;
        if (fromNetwork) {
            timer = setTimeout(() => {
                popup.style.transform = 'translate(-50%, -50%) scale(0.8)';
                popup.style.opacity = '0';
                setTimeout(() => { popup.remove(); resolve(); }, 300);
            }, 3000);
        }
        document.getElementById(btnId).onclick = () => {
            if (timer) clearTimeout(timer);
            popup.style.transform = 'translate(-50%, -50%) scale(0.8)'; 
            popup.style.opacity = '0';
            setTimeout(() => { popup.remove(); resolve(); }, 300);
        };
    });
}

let activeAbilityHighlights = null;
let abilityNarrationHideTimer = null;

function findCardBoardInfo(card) {
  if (!card || !gameState || !gameState.players) return null;
  for (let pIdx = 0; pIdx < gameState.players.length; pIdx++) {
    const p = gameState.players[pIdx];
    if (!p) continue;
    if (p.hero === card) return { playerIndex: pIdx, playerName: p.name, zone: 'hero', slot: 0, cardName: card.name };
    if (p.hero && p.hero.equipment) {
      const eqIdx = p.hero.equipment.indexOf(card);
      if (eqIdx !== -1) return { playerIndex: pIdx, playerName: p.name, zone: 'equip', slot: eqIdx, cardName: card.name };
    }
    if (p.battleZone) {
      const bzIdx = p.battleZone.indexOf(card);
      if (bzIdx !== -1) return { playerIndex: pIdx, playerName: p.name, zone: 'bz', slot: bzIdx, cardName: card.name };
      for (let i = 0; i < p.battleZone.length; i++) {
        const u = p.battleZone[i];
        if (u && u.equipment) {
          const eqIdx = u.equipment.indexOf(card);
          if (eqIdx !== -1) return { playerIndex: pIdx, playerName: p.name, zone: 'allyEquip', slot: i, equipIdx: eqIdx, cardName: card.name };
        }
      }
    }
    if (p.bench) {
      const bIdx = p.bench.indexOf(card);
      if (bIdx !== -1) return { playerIndex: pIdx, playerName: p.name, zone: 'bench', slot: bIdx, cardName: card.name };
    }
    if (p.skills) {
      const sIdx = p.skills.indexOf(card);
      if (sIdx !== -1) return { playerIndex: pIdx, playerName: p.name, zone: 'skill', slot: sIdx, cardName: card.name };
    }
    if (p.synergies) {
      const synIdx = p.synergies.indexOf(card);
      if (synIdx !== -1) return { playerIndex: pIdx, playerName: p.name, zone: 'synergy', slot: synIdx, cardName: card.name };
    }
  }
  return null;
}

function getSlotElementForCardInfo(info) {
  if (!info || info.playerIndex === undefined) return null;
  const pIdx = info.playerIndex;
  const z = info.zone || info.targetType;
  const slot = info.slot !== undefined ? info.slot : (info.targetSlot !== undefined ? info.targetSlot : 0);
  if (z === 'hero' || z === 'equip') return document.getElementById(`${getPlayerDomPrefix(pIdx)}-hero-slot`);
  if (z === 'bz' || z === 'allyEquip') return document.getElementById(`${getPlayerBoardZonePrefix(pIdx)}-bz-${slot}`);
  if (z === 'bench') return document.getElementById(`${getPlayerBoardZonePrefix(pIdx)}-bench-${slot}`);
  if (z === 'skill') return document.getElementById(`${getPlayerDomPrefix(pIdx)}-skill-${slot}`);
  if (z === 'synergy') return document.getElementById(`${getPlayerDomPrefix(pIdx)}-synergy-${slot}`);
  return null;
}

function clearAbilityBoardHighlights() {
  document.querySelectorAll('.ability-source-glow').forEach(el => el.classList.remove('ability-source-glow'));
  document.querySelectorAll('.ability-target-glow').forEach(el => el.classList.remove('ability-target-glow'));
  document.querySelectorAll('.ability-float-badge').forEach(el => el.remove());
}

function applyAbilityBoardHighlights() {
  clearAbilityBoardHighlights();
  if (!activeAbilityHighlights) return;
  if (Date.now() > activeAbilityHighlights.expiresAt) {
    activeAbilityHighlights = null;
    return;
  }
  const addBadge = (el, cls, text) => {
    if (!el) return;
    const badge = document.createElement('div');
    badge.className = `ability-float-badge ${cls}`;
    badge.textContent = text;
    el.appendChild(badge);
  };
  if (activeAbilityHighlights.sourceInfo) {
    const srcEl = getSlotElementForCardInfo(activeAbilityHighlights.sourceInfo);
    if (srcEl) {
      srcEl.classList.add('ability-source-glow');
      addBadge(srcEl, 'source', `⚡ ${activeAbilityHighlights.sourceName || 'Ability'}`);
    }
  }
  if (Array.isArray(activeAbilityHighlights.targetInfos)) {
    activeAbilityHighlights.targetInfos.forEach(tInfo => {
      const tgtEl = getSlotElementForCardInfo(tInfo);
      if (tgtEl) {
        tgtEl.classList.add('ability-target-glow');
        addBadge(tgtEl, 'target', `🎯 Targeted`);
      }
    });
  }
}

function showAbilityNarrationBanner({ actorName, sourceName, abilityText, targetInfos = [], sourceInfo = null }) {
  const banner = document.getElementById('ability-narration-banner');
  if (!banner) return;
  const myIdx = Number(getLocalPlayerIndex());
  const localTargeted = targetInfos.some(t => Number(t.playerIndex) === myIdx);

  let targetHTML = '';
  if (targetInfos.length > 0) {
    const targetNames = targetInfos.map(t => {
      const isMine = Number(t.playerIndex) === myIdx;
      return isMine
        ? `<strong style="color:#fda4af;">YOUR ${t.cardName}</strong>`
        : `<strong style="color:#fca5a5;">${t.playerName}'s ${t.cardName}</strong>`;
    }).join(', ');
    targetHTML = `<div style="margin-top:4px; font-size:0.86rem; color:#fecdd3; font-weight:700;">🎯 Targeting ${targetNames}</div>`;
  }

  const cleanAbility = abilityText ? String(abilityText).replace(/\n+/g, ' ').trim() : 'Activated ability';
  const truncatedAbility = cleanAbility.length > 140 ? cleanAbility.slice(0, 137) + '...' : cleanAbility;

  banner.classList.toggle('has-local-target', localTargeted);
  banner.innerHTML = `
    <div style="font-size:0.72rem; letter-spacing:1.2px; text-transform:uppercase; color:#38bdf8; font-weight:900;">
      ⚡ ${actorName || 'Player'} — ${sourceName || 'Card'}
    </div>
    <div style="font-size:0.86rem; color:#e2e8f0; margin-top:2px;">${truncatedAbility}</div>
    ${targetHTML}
  `;
  banner.classList.add('visible');

  if (abilityNarrationHideTimer) clearTimeout(abilityNarrationHideTimer);
  abilityNarrationHideTimer = setTimeout(() => {
    banner.classList.remove('visible');
    activeAbilityHighlights = null;
    clearAbilityBoardHighlights();
  }, 3600);
}

function narrateAbilityActivation({ sourceCard, sourcePlayer, abilityText = '', targets = [], fromNetwork = false }) {
  if (!sourceCard || gameState.gameMode === "TUTORIAL" || gameState.gameMode === "INDEPTH_TUTORIAL") return;
  const sourceInfo = findCardBoardInfo(sourceCard);
  const targetInfos = (Array.isArray(targets) ? targets : [])
    .map(t => findCardBoardInfo(t))
    .filter(Boolean);

  const actorName = sourcePlayer ? sourcePlayer.name : (sourceInfo ? sourceInfo.playerName : 'Player');
  const actorIndex = sourcePlayer ? sourcePlayer.index : (sourceInfo ? sourceInfo.playerIndex : 0);
  const sourceName = sourceCard.name || (sourceInfo ? sourceInfo.cardName : 'Card');
  const finalAbilityText = abilityText || (typeof sourceCard.abilities === 'string' ? sourceCard.abilities : '') || 'Ability activated';

  activeAbilityHighlights = {
    sourceInfo,
    targetInfos,
    sourceName,
    expiresAt: Date.now() + 3600
  };
  applyAbilityBoardHighlights();
  showAbilityNarrationBanner({
    actorName,
    sourceName,
    abilityText: finalAbilityText,
    targetInfos,
    sourceInfo
  });

  if (targetInfos.length > 0) {
    const tgtSummary = targetInfos.map(t => `${t.playerName}'s ${t.cardName}`).join(', ');
    addLogEntry(`<span style="color:#38bdf8;">⚡ <strong>${sourceName}</strong></span> targets <span style="color:#fb7185;">🎯 <strong>${tgtSummary}</strong></span> (${finalAbilityText}).`);
  }

  if (onlineSession.active && !fromNetwork) {
    sendOnlineBroadcast({
      type: 'UI_ABILITY_NARRATION',
      actorName,
      actorIndex,
      sourceName,
      abilityText: finalAbilityText,
      sourceInfo,
      targetInfos
    });
  }
}

function resolveUnitFromTargetInfo(info) {
  if (!info || !gameState || !gameState.players) return null;
  const p = gameState.players[info.playerIndex];
  if (!p) return null;
  if (info.targetType === 'hero') return p.hero;
  if (info.targetType === 'bz') return p.battleZone ? p.battleZone[info.targetSlot] : null;
  if (info.targetType === 'bench') return p.bench ? p.bench[info.targetSlot] : null;
  if (info.targetType === 'skill') return p.skills ? p.skills[info.targetSlot] : null;
  if (info.targetType === 'ally') return (p.battleZone && p.battleZone[info.targetSlot]) || (p.bench && p.bench[info.targetSlot]) || null;
  return null;
}

