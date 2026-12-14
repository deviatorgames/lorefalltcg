const AI_DIFFICULTY_PROFILE = {
  HARD: {
    scoutMaxPasses: 2,
    useBenchGarrison: true,
    useBenchRetreat: true,
    skipPassiveChargeWaste: true,
    skillTierStrictness: 1.0,
    multiBeforeSingleSkill: 1.0,
    avoidSuicidalStrikes: 1.0,
    avoidZeroDmgStrikes: 1.0,
    schemeChance: 1.0,
    use3StrikeLethal: true,
    useReactiveEvasion: 1.0,
    useOverHealStack: true,
    protectChargeInheritance: true,
    overchargeMultiTank: true,
    preCombatNonCombatOrder: true,
    useReEquip: true,
    smartTradingProtection: true,
    survivalHPThreshold: 10,
    dynamicManaBank: true,
    useGenericFlashOffense: 1.0,
    useGenericAbilities: 1.0
  },
  MEDIUM: {
    scoutMaxPasses: 1,
    useBenchGarrison: true,
    useBenchRetreat: false,
    skipPassiveChargeWaste: true,
    skillTierStrictness: 0.85,
    multiBeforeSingleSkill: 0.8,
    avoidSuicidalStrikes: 0.7,
    avoidZeroDmgStrikes: 0.85,
    schemeChance: 0.75,
    use3StrikeLethal: true,
    useReactiveEvasion: 0.5,
    useOverHealStack: false,
    protectChargeInheritance: false,
    overchargeMultiTank: false,
    preCombatNonCombatOrder: true,
    useReEquip: true,
    smartTradingProtection: true,
    survivalHPThreshold: 7,
    dynamicManaBank: false,
    useGenericFlashOffense: 0.6,
    useGenericAbilities: 0.75
  },
  EASY: {
    scoutMaxPasses: 0,
    useBenchGarrison: false,
    useBenchRetreat: false,
    skipPassiveChargeWaste: false,
    skillTierStrictness: 0.4,
    multiBeforeSingleSkill: 0.35,
    avoidSuicidalStrikes: 0.0,
    avoidZeroDmgStrikes: 0.3,
    schemeChance: 0.35,
    use3StrikeLethal: false,
    useReactiveEvasion: 0.0,
    useOverHealStack: false,
    protectChargeInheritance: false,
    overchargeMultiTank: false,
    preCombatNonCombatOrder: false,
    useReEquip: false,
    smartTradingProtection: false,
    survivalHPThreshold: 0,
    dynamicManaBank: false,
    useGenericFlashOffense: 0.25,
    useGenericAbilities: 0.25
  }
};

function getAIDifficultyProfile(diff) {
  const key = (diff || gameState?.aiDifficulty || "MEDIUM").toUpperCase();
  return AI_DIFFICULTY_PROFILE[key] || AI_DIFFICULTY_PROFILE.MEDIUM;
}

function estimateCardExpectedDamage(card, player) {
  if (!card) return 0;
  const isSkill = card.type === "Skill";
  const charUnit = (isSkill && player) ? player.hero : card;
  const hasAutoCrit = checkKeyword(card, player, "autoCritical") || (charUnit && checkKeyword(charUnit, player, "autoCritical"));
  const hasCritChance = checkKeyword(card, player, "chanceForCritical") || (charUnit && checkKeyword(charUnit, player, "chanceForCritical"));

  if (card.attackType === "Ranged") {
    let baseRng = getStat(card, 'rangedAttack', player) || 0;
    let bonusRng = (charUnit && charUnit !== card) ? (getStat(charUnit, 'rangedAttack', player) || 0) : 0;
    if (charUnit && charUnit.equipment) {
      charUnit.equipment.forEach(eq => {
        const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
        const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
        if (eqAtkType === "Ranged" && eq.rangedAttack && (eq.charge || 0) >= reqWCharge) {
          bonusRng += Number(eq.rangedAttack) || 0;
        }
      });
    }
    let total = baseRng + bonusRng;
    if (hasAutoCrit) total *= 2;
    else if (hasCritChance) total *= 1.35;
    return total;
  } else {
    const flatOverride = card.temp_overrideAttackValue || (charUnit && charUnit.temp_overrideAttackValue);
    const sliceMod = card.mechanics?.staticModifiers?.find(m => m.effect?.action === "flatDamageOverride" && (!player || evaluateCondition(m.condition, card, { triggerPlayer: player })));
    const sliceFallback = (!sliceMod && card.mechanics?.sliceAndDiceFlatDmg && player?.hero && hasDaggerEquipped(player.hero))
      ? card.mechanics.sliceAndDiceFlatDmg
      : null;

    let avgDie = 0;
    if (flatOverride) {
      avgDie = Number(flatOverride) || 4;
    } else if (sliceMod || sliceFallback !== null) {
      avgDie = sliceMod ? (Number(sliceMod.effect.value) || 4) : (Number(sliceFallback) || 4);
    } else {
      const dieStr = getEffectiveAttackDie(card, player) || card.attack || "D4";
      const dieMax = parseInt(String(dieStr).replace(/\D/g, "")) || 4;
      const advState = resolveAdvantageState(
        checkKeyword(card, player, "advantage") || (charUnit && checkKeyword(charUnit, player, "advantage")),
        checkKeyword(card, player, "disadvantage") || (charUnit && checkKeyword(charUnit, player, "disadvantage")),
        checkKeyword(card, player, "doubleAdvantage") || (charUnit && checkKeyword(charUnit, player, "doubleAdvantage")),
        getAptitudeVal(card, player, charUnit)
      );
      if (advState.aptitudeVal >= 2 || advState.isDoubleAdv) avgDie = dieMax * 0.75 + 0.25;
      else if (advState.isAdv || advState.aptitudeVal === 1) avgDie = (2 * dieMax + 1) / 3;
      else if (advState.isDisadv) avgDie = (dieMax + 2) / 3;
      else avgDie = (dieMax + 1) / 2;
    }

    let pow = charUnit ? (getStat(charUnit, 'power', player) || 0) : (card.power || 0);
    if (isSkill && card.mechanics && card.mechanics.staticModifiers && player) {
      card.mechanics.staticModifiers.forEach(mod => {
        if (mod.effect && mod.effect.action === "statBonus" && mod.effect.stat === "power" && evaluateCondition(mod.condition, card, { triggerPlayer: player })) {
          pow += (mod.effect.value || 0);
        }
      });
    }
    if (charUnit && charUnit.equipment) {
      charUnit.equipment.forEach(eq => {
        const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
        const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
        if (eqAtkType === "Melee" && (eq.charge || 0) >= reqWCharge) {
          if (eq.attack) {
            const eqMax = parseInt(String(eq.attack).replace(/\D/g, "")) || 4;
            avgDie += (eqMax + 1) / 2;
          } else if (eq.powerModifier || eq.power) {
            pow += Number(eq.powerModifier || eq.power) || 0;
          }
        }
      });
    }
    if (hasAutoCrit) avgDie *= 2;
    else if (hasCritChance) avgDie *= 1.35;
    return avgDie + pow;
  }
}

function getEffectiveNetDamage(card, atkPlayer, defUnit, defPlayer) {
  if (!card || !defUnit) return 0;
  let raw = estimateCardExpectedDamage(card, atkPlayer);
  if (card.attackType === "Ranged") {
    raw *= calculateAccuracyProbability(card, atkPlayer);
  }
  const isPiercing = checkKeyword(card, atkPlayer, "piercing") || (card.type === "Skill" && atkPlayer?.hero && checkKeyword(atkPlayer.hero, atkPlayer, "piercing"));
  const hasPierceProof = checkKeyword(defUnit, defPlayer, "pierceProof");
  const defVal = (isPiercing && !hasPierceProof) ? 0 : (getStat(defUnit, 'defense', defPlayer) || 0);
  return Math.max(0, raw - defVal);
}

function estimateCardMaxDamage(card, player) {
  if (!card) return 0;
  const isSkill = card.type === "Skill";
  const charUnit = (isSkill && player) ? player.hero : card;
  const hasAutoCrit = checkKeyword(card, player, "autoCritical") || (charUnit && checkKeyword(charUnit, player, "autoCritical"));

  if (card.attackType === "Ranged") {
    let baseRng = getStat(card, 'rangedAttack', player) || 0;
    let bonusRng = (charUnit && charUnit !== card) ? (getStat(charUnit, 'rangedAttack', player) || 0) : 0;
    if (charUnit && charUnit.equipment) {
      charUnit.equipment.forEach(eq => {
        const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
        const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
        if (eqAtkType === "Ranged" && eq.rangedAttack && (eq.charge || 0) >= reqWCharge) {
          bonusRng += Number(eq.rangedAttack) || 0;
        }
      });
    }
    let total = baseRng + bonusRng;
    if (hasAutoCrit) total *= 2;
    return total;
  } else {
    const flatOverride = card.temp_overrideAttackValue || (charUnit && charUnit.temp_overrideAttackValue);
    const sliceMod = card.mechanics?.staticModifiers?.find(m => m.effect?.action === "flatDamageOverride" && (!player || evaluateCondition(m.condition, card, { triggerPlayer: player })));
    const sliceFallback = (!sliceMod && card.mechanics?.sliceAndDiceFlatDmg && player?.hero && hasDaggerEquipped(player.hero))
      ? card.mechanics.sliceAndDiceFlatDmg
      : null;

    let maxDie = 0;
    if (flatOverride) {
      maxDie = Number(flatOverride) || 4;
    } else if (sliceMod || sliceFallback !== null) {
      maxDie = sliceMod ? (Number(sliceMod.effect.value) || 4) : (Number(sliceFallback) || 4);
    } else {
      const dieStr = getEffectiveAttackDie(card, player) || card.attack || "D4";
      maxDie = parseInt(String(dieStr).replace(/\D/g, "")) || 4;
    }

    let pow = getStat(card, 'power', player) || 0;
    if (isSkill && player && player.hero) {
      pow += (getStat(player.hero, 'power', player) || 0);
    }
    if (charUnit && charUnit.equipment) {
      charUnit.equipment.forEach(eq => {
        const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
        const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
        if (eqAtkType === "Melee" && eq.attack && (eq.charge || 0) >= reqWCharge) {
          const eqDieMax = parseInt(String(eq.attack).replace(/\D/g, "")) || 0;
          maxDie += eqDieMax;
        }
      });
    }
    if (hasAutoCrit) maxDie *= 2;
    return maxDie + pow;
  }
}

function getAIUnitCounterThreat(defUnit, defPlayer, atkCard, atkPlayer, useMaxRoll = false) {
  if (!defUnit || !defPlayer || !atkCard) return 0;
  const atkUnit = (atkCard.type === "Skill" && atkPlayer) ? atkPlayer.hero : atkCard;
  const atkDef = atkUnit ? (getStat(atkUnit, 'defense', atkPlayer) || 0) : 0;
  const isFreeCounter = hasFreeCounterstrike(defPlayer);
  const canRangeMatch = (cAtkType) => !(atkCard.attackType === "Ranged" && (cAtkType || "Melee") !== "Ranged");

  if (defUnit.type === "Hero") {
    if (defPlayer.hero.isExhausted && !isFreeCounter) return 0;
    const validSkills = (defPlayer.skills || []).filter(s => s && (isFreeCounter || (s.charge || 0) >= (s.chargeReq || 1)) && canRangeMatch(s.attackType));
    if (validSkills.length === 0) return 0;
    let bestThreat = 0;
    for (const s of validSkills) {
      let dmg = useMaxRoll ? estimateCardMaxDamage(s, defPlayer) : estimateCardExpectedDamage(s, defPlayer);
      if (!useMaxRoll && s.attackType === "Ranged") dmg *= calculateAccuracyProbability(s, defPlayer);
      const isPiercing = checkKeyword(s, defPlayer, "piercing") || checkKeyword(defPlayer.hero, defPlayer, "piercing");
      const hasPierceProof = atkUnit && checkKeyword(atkUnit, atkPlayer, "pierceProof");
      const net = Math.max(0, dmg - ((isPiercing && !hasPierceProof) ? 0 : atkDef));
      if (net > bestThreat) bestThreat = net;
    }
    return bestThreat;
  }

  if (defUnit.isExhausted || (!isFreeCounter && (defUnit.charge || 0) < (defUnit.chargeReq || 1))) return 0;
  if (!canRangeMatch(defUnit.attackType)) return 0;
  let dmg = useMaxRoll ? estimateCardMaxDamage(defUnit, defPlayer) : estimateCardExpectedDamage(defUnit, defPlayer);
  if (!useMaxRoll && defUnit.attackType === "Ranged") dmg *= calculateAccuracyProbability(defUnit, defPlayer);
  const isPiercing = checkKeyword(defUnit, defPlayer, "piercing");
  const hasPierceProof = atkUnit && checkKeyword(atkUnit, atkPlayer, "pierceProof");
  return Math.max(0, dmg - ((isPiercing && !hasPierceProof) ? 0 : atkDef));
}

function canAIAffordFlash(player, card) {
  if (!player || !card || card.type !== "Flash") return false;
  const isEvent = card.subtype === "Event" || card.subtype === "Action" || (card.subtype !== "Item" && card.manaCost !== undefined && card.goldCost === undefined);
  if (isEvent) return (player.manaPool || 0) >= (Number(card.manaCost) || 0);
  return (player.gold || 0) >= (Number(card.goldCost) || 0);
}

function classifyFlashCard(card) {
  const res = { isHeal: false, isEvasion: false, isMana: false, isCharge: false, isDamage: false, isNonCombatDamage: false, isBuff: false, isDraw: false, amount: 0, maxDmg: 0 };
  if (!card) return res;
  const checkEff = (eff) => {
    if (!eff) return;
    if (eff.action === "heal" || eff.action === "buffHealth") {
      res.isHeal = true;
      res.amount = Math.max(res.amount, Number(eff.amount) || 2);
    } else if (eff.action === "grantKeyword") {
      if (eff.value === "chanceForEvasion" || eff.value === "evasion") res.isEvasion = true;
      else res.isBuff = true;
    } else if (eff.action === "statBonus") {
      if (eff.stat === "defense" || eff.stats?.defense) res.isBuff = true;
      if ((eff.value || 0) > 0 || eff.stats?.power || eff.stats?.rangedAttack || eff.stats?.attack) res.isBuff = true;
      if ((eff.value || 0) < 0) res.isDamage = true;
    } else if (eff.action === "resourceGain") {
      if (eff.type === "mana") res.isMana = true;
    } else if (eff.action === "addCharge") {
      res.isCharge = true;
    } else if (eff.action === "dealDamage") {
      res.isDamage = true;
      res.isNonCombatDamage = true;
      res.maxDmg = Math.max(res.maxDmg, Number(eff.amount) || 1);
    } else if (eff.action === "draw") {
      res.isDraw = true;
    } else if (eff.action === "multipleEffects" && Array.isArray(eff.effects)) {
      eff.effects.forEach(checkEff);
    } else if (eff.action === "chanceRoll" && eff.successEffect) {
      checkEff(eff.successEffect);
    } else if (eff.action === "chooseOne" && Array.isArray(eff.choices)) {
      eff.choices.forEach(checkEff);
    }
  };
  (card.mechanics?.passiveAbilities || []).forEach(pa => checkEff(pa.effect));
  const txt = (card.abilities || card.text || "").toLowerCase();
  if (/chance\s+for\s+evasion|\bevasion\b|evade/i.test(txt)) res.isEvasion = true;
  if (/gain\s+\d+\s+health|heal/i.test(txt)) res.isHeal = true;
  if (/gain\s+\d+\s+mana/i.test(txt)) res.isMana = true;
  if (/gain\s+\d+\s+charge/i.test(txt)) res.isCharge = true;
  if (/deal\s+\d+\s+(?:non-?combat\s+)?damage/i.test(txt)) {
    res.isDamage = true;
    res.isNonCombatDamage = true;
    const m = txt.match(/deal\s+(\d+)/i);
    if (m) res.maxDmg = Math.max(res.maxDmg, parseInt(m[1]));
  }
  return res;
}

function scoreAISkillValue(skill, player, opp) {
  if (!skill) return -1;
  let baseDmg = estimateCardExpectedDamage(skill, player);
  if (skill.attackType === "Ranged") baseDmg *= calculateAccuracyProbability(skill, player);
  const isMulti = skill.strikeType === "Multi" || checkKeyword(skill, player, "multiStrike");
  const isTsunami = (skill.name === "Tsunami" || skill.id === "Skill_Tsunami" || skill.id === "skill_tsunami");
  const isPiercing = checkKeyword(skill, player, "piercing") || checkKeyword(player?.hero, player, "piercing");
  const hasOverreach = checkKeyword(skill, player, "overreach") || checkKeyword(player?.hero, player, "overreach");
  const lvl = skill.skillLevel || 1;
  let score = baseDmg * (isMulti ? 2.15 : 1.0) + lvl * 22;
  if (isTsunami) score += 45;
  if (isMulti) score += 28;
  if (isPiercing) score += 12;
  if (hasOverreach) score += 15;
  if (opp && opp.hero) {
    const netHero = getEffectiveNetDamage(skill, player, opp.hero, opp);
    if (netHero >= opp.hero.currentHealth) score += 150;
  }
  return score;
}

function getAIGameStage(aiP, opp, diff) {
  const profile = getAIDifficultyProfile(diff);
  const turn = gameState?.turnNumber || 1;
  const stage = turn <= 3 ? "EARLY" : (turn <= 6 ? "MID" : "LATE");
  const heroHP = aiP?.hero?.currentHealth ?? 30;
  const isSurvivalMode = heroHP <= (profile.survivalHPThreshold || 0);

  let isLethalMode = false;
  if (profile.use3StrikeLethal && aiP && opp && opp.hero) {
    const strikesRem = Math.max(0, (gameState?.maxStrikes || 3) - (gameState?.strikesUsed || 0));
    if (strikesRem > 0) {
      const oppBzHP = (opp.battleZone || []).filter(Boolean).reduce((s, u) => s + (u.currentHealth || 0) + (getStat(u, 'defense', opp) || 0), 0);
      const heroDef = getStat(opp.hero, 'defense', opp) || 0;
      const readyAllies = (aiP.battleZone || []).filter(u => u && !u.isExhausted && (u.charge || 0) >= (u.chargeReq || 1));
      const readySkills = !aiP.hero?.isExhausted ? (aiP.skills || []).filter(s => s && (s.charge || 0) >= (s.chargeReq || 1)) : [];
      const strikeValues = [];

      readyAllies.forEach(u => {
        const d = getEffectiveNetDamage(u, aiP, opp.hero, opp);
        const isMulti = u.strikeType === "Multi" || checkKeyword(u, aiP, "multiStrike");
        const count = isMulti ? strikesRem : 1;
        for (let k = 0; k < count; k++) strikeValues.push({ d, overreach: checkKeyword(u, aiP, "overreach") || u.attackType === "Ranged", raw: estimateCardExpectedDamage(u, aiP) });
      });

      let bestSingleSkillVal = 0;
      let multiSkillList = [];
      readySkills.forEach(s => {
        const d = getEffectiveNetDamage(s, aiP, opp.hero, opp);
        const isMulti = s.strikeType === "Multi" || checkKeyword(s, aiP, "multiStrike");
        const maxRepeats = (s.name === "Tsunami" || s.id === "Skill_Tsunami" || s.id === "skill_tsunami")
          ? Math.min(strikesRem, Math.max(1, (s.charge || 0) - (s.chargeReq || 4) + 1))
          : (isMulti ? strikesRem : 1);
        const entry = { d, overreach: checkKeyword(s, aiP, "overreach") || s.attackType === "Ranged", raw: estimateCardExpectedDamage(s, aiP) };
        if (isMulti) {
          for (let k = 0; k < maxRepeats; k++) multiSkillList.push(entry);
        } else if (d > bestSingleSkillVal) {
          bestSingleSkillVal = d;
        }
      });
      if (multiSkillList.length > 0) multiSkillList.forEach(x => strikeValues.push(x));
      if (bestSingleSkillVal > 0) strikeValues.push({ d: bestSingleSkillVal, overreach: false, raw: bestSingleSkillVal + heroDef });

      strikeValues.sort((a, b) => b.d - a.d);
      const topDirectHero = strikeValues.filter(v => v.overreach || oppBzHP === 0).slice(0, strikesRem).reduce((s, v) => s + v.d, 0);
      const topTotalAll = strikeValues.slice(0, strikesRem).reduce((s, v) => s + v.raw, 0) - oppBzHP;
      const estimatedFace = Math.max(topDirectHero, topTotalAll);
      if (estimatedFace >= opp.hero.currentHealth) isLethalMode = true;
    }
  }
  return { stage, turn, isSurvivalMode, isLethalMode, profile };
}

function calculateAccuracyProbability(card, player) {
  if (!card) return 0.5;
  const isSkill = card.type === "Skill";
  const charUnit = isSkill ? player.hero : card;
  let dex = getStat(charUnit, 'dexterity', player) || 0;
  let accBonus = 0;
  if (card.mechanics && card.mechanics.staticModifiers) {
    card.mechanics.staticModifiers.forEach(mod => {
      if (mod.effect && mod.effect.action === "statBonus" && mod.effect.stat === "accuracy" && evaluateCondition(mod.condition, card, { triggerPlayer: player })) {
        accBonus += (mod.effect.value || 0);
      }
    });
  }
  const advState = resolveAdvantageState(
    checkKeyword(charUnit, player, "advantage") || checkKeyword(card, player, "advantage"),
    checkKeyword(charUnit, player, "disadvantage") || checkKeyword(card, player, "disadvantage"),
    checkKeyword(charUnit, player, "doubleAdvantage") || checkKeyword(card, player, "doubleAdvantage"),
    0
  );
  const isAdv = advState.isAdv;
  const isDoubleAdv = advState.isDoubleAdv;
  const isDisadv = advState.isDisadv;
  const effectiveDex = dex + accBonus;
  // Rulebook Accuracy: D20 + Dexterity >= 11
  const neededD20 = Math.max(1, Math.min(20, 11 - effectiveDex));
  let baseP = (21 - neededD20) / 20;
  if (isDoubleAdv) baseP = 1 - Math.pow(1 - baseP, 3);
  else if (isAdv) baseP = 1 - Math.pow(1 - baseP, 2);
  else if (isDisadv) baseP = Math.pow(baseP, 2);
  return baseP;
}

function getUnitOptimalChargeTarget(card, player, diff = null) {
  if (!card || card.chargeReq === undefined) return 0;
  const baseReq = card.chargeReq || 1;
  const profile = getAIDifficultyProfile(diff);
  const isMulti = card.strikeType === "Multi" || checkKeyword(card, player, "multiStrike");
  const isTsunami = (card.name === "Tsunami" || card.id === "Skill_Tsunami" || card.id === "skill_tsunami");
  const depletesChargeOnStrike = isTsunami ||
    (card.text || card.abilities || "").toLowerCase().includes("deplete 1 charge") ||
    Boolean(card.mechanics?.passiveAbilities?.some(p => p.effect?.action === "removeCharge" && p.trigger === "onStrikeDeclared"));

  if (isMulti && depletesChargeOnStrike) {
    const extraStrikes = Math.max(0, (gameState.maxStrikes || 3) - 1);
    return baseReq + extraStrikes;
  }
  if (isMulti && profile.overchargeMultiTank && player && player.battleZone && player.battleZone[0] === card && (card.health || 0) >= 5 && baseReq <= 2) {
    const opp = getPrimaryOpponentForPlayer(player.index);
    const enemyThreatCount = opp ? opp.battleZone.filter(u => u && (u.charge || 0) >= (u.chargeReq || 1)).length : 0;
    if (enemyThreatCount >= 2) {
      return baseReq * 2;
    }
  }
  return baseReq;
}

async function aiTryActivateAbilities(activeP, phaseName, diff, options = {}) {
  const profile = getAIDifficultyProfile(diff);
  if ((profile.useGenericAbilities || 0) <= 0) return;
  const opp = getPrimaryOpponentForPlayer(activeP.index);
  if (!opp) return;
  const onlyNonCombatDamage = Boolean(options && options.onlyNonCombatDamage);
  const stageInfo = getAIGameStage(activeP, opp, diff);

  const boardCards = [
    ...activeP.synergies.filter(c => c !== null),
    ...activeP.bench.filter(c => c !== null),
    ...activeP.battleZone.filter(c => c !== null),
    activeP.hero,
    ...(activeP.hero.equipment || [])
  ];

  // Calculate reactive Gold to avoid draining accidentally on Hard unless essential
  const reactiveFlashes = (activeP.hand || []).filter(c => {
    if (c.type !== "Flash") return false;
    const cls = classifyFlashCard(c);
    return cls.isHeal || cls.isEvasion;
  });
  const minReactiveGold = (reactiveFlashes.length > 0 && diff === "HARD" && !stageInfo.isLethalMode)
    ? Math.min(...reactiveFlashes.map(f => Number(f.goldCost) || 0))
    : 0;

  for (const card of boardCards) {
    if (!card || !card.mechanics || !card.mechanics.activatedAbilities) continue;
    for (let abilityIdx = 0; abilityIdx < card.mechanics.activatedAbilities.length; abilityIdx++) {
      const ability = card.mechanics.activatedAbilities[abilityIdx];
      if (!ability || !ability.cost || !ability.effect) continue;
      const rawPhase = ability.cost.phase ? String(ability.cost.phase).toUpperCase() : "COMMAND";
      // Save Clash-only abilities for defender prompt
      if (rawPhase === "CLASH") continue;
      const phaseMatches = (rawPhase === phaseName) || (rawPhase === "ANY") || (rawPhase === "ANYTIME");
      if (!phaseMatches) continue;

      if (ability.cost.oncePerTurn && card.usedThisTurn) continue;
      if (ability.cost.maxUsesPerTurn && (card.usesThisTurn || 0) >= ability.cost.maxUsesPerTurn) continue;
      if (ability.cost.requiresStrikesUsed && (gameState.strikesUsed || 0) < ability.cost.requiresStrikesUsed) continue;
      if (ability.cost.sacrificeStrike && (gameState.strikesUsed || 0) >= (gameState.maxStrikes || 3)) continue;

      const eff = ability.effect;
      const effAction = eff.action || "";
      const isNonCombatDmgEffect = (effAction === "dealDamage" || effAction === "damageAllEnemies" || effAction === "damageAllEnemyUnits" || effAction === "damageTarget" || effAction === "damageUnit" || effAction === "nonCombatDamage");
      if (onlyNonCombatDamage && !isNonCombatDmgEffect) continue;

      // Never burn defensive Combat-phase evasion abilities proactively on AI's own turn
      if (effAction === "grantKeyword" && /evasion/i.test(eff.keyword || "")) continue;

      // Variable mana spend abilities (e.g. Essence Wellspring)
      if (ability.cost.maxSpend) {
        if (onlyNonCombatDamage) continue;
        const costPerPt = ability.cost.mana || 1;
        const maxHeroH = activeP.hero.maxHealth || activeP.hero.health;
        const missingH = maxHeroH - activeP.hero.currentHealth;
        const maxCanAfford = Math.floor(activeP.manaPool / costPerPt);
        const spend = Math.min(ability.cost.maxSpend, maxCanAfford, missingH);
        if (spend >= 1) {
          if (Math.random() > profile.useGenericAbilities) continue;
          activeP.manaPool -= spend * costPerPt;
          card.usedThisTurn = true;
          if (ability.cost.maxUsesPerTurn) card.usesThisTurn = (card.usesThisTurn || 0) + 1;
          let clonedEffect = JSON.parse(JSON.stringify(ability.effect));
          if (typeof clonedEffect.amount === "number") clonedEffect.amount *= spend;
          addLogEntry(`<strong>${activeP.name}</strong> spent ${spend * costPerPt} Mana on <strong>${card.name}</strong>!`);
          await executeEffect(clonedEffect, card, {
            triggerPlayer: activeP,
            isActivatedAbility: true,
            abilityText: `Spent ${spend * costPerPt} Mana: ${getActivatedAbilityText(card, ability, abilityIdx)}`
          });
          renderAll();
        }
        continue;
      }

      const costMana = ability.cost.mana || 0;
      const costGold = ability.cost.gold || 0;
      const reqExhaust = Boolean(ability.cost.exhaust);
      const reqExhaustHero = Boolean(ability.cost.exhaustHero);
      const discardReq = ability.cost.discard || null;

      if (activeP.manaPool < costMana || activeP.gold < costGold) continue;
      if (costGold > 0 && minReactiveGold > 0 && (activeP.gold - costGold) < minReactiveGold && effAction !== "heal" && !isNonCombatDmgEffect) {
        continue;
      }
      if ((reqExhaust || reqExhaustHero) && card.type !== "Hero" && card.chargeReq !== undefined && (card.charge || 0) < card.chargeReq) continue;
      if (reqExhaust && card.isExhausted) continue;
      if (reqExhaustHero && activeP.hero && activeP.hero.isExhausted) continue;

      // Avoid wasting Hero action on an optional Hero-exhaust ability while Hero still has an unexhausted strong Skill
      if (reqExhaustHero && phaseName === "COMMAND") {
        const hasReadySkill = activeP.skills.some(s => s && !s.isExhausted && (s.charge || 0) >= (s.chargeReq || 1));
        if (hasReadySkill && !isNonCombatDmgEffect) continue;
      }

      // If sacrificing a strike (e.g. Stone Pulse Meditation), skip if AI still has a strong or lethal 3rd strike available
      if (ability.cost.sacrificeStrike) {
        const readyBzAtk = activeP.battleZone.filter(u => u && !u.isExhausted && (u.charge || 0) >= (u.chargeReq || 1));
        const readyBenchAtk = activeP.bench.filter(u => u && !u.isExhausted && checkKeyword(u, activeP, "canStrikeFromBench") && (u.charge || 0) >= (u.chargeReq || 1));
        const readySkills = !activeP.hero.isExhausted ? activeP.skills.filter(s => s && !s.isExhausted && (s.charge || 0) >= (s.chargeReq || 1)) : [];
        const oppVan = opp.battleZone[0] || opp.hero;
        const max3rdDmg = Math.max(0, ...[...readyBzAtk, ...readyBenchAtk, ...readySkills].map(a => getEffectiveNetDamage(a, activeP, oppVan, opp)));
        if (oppVan.currentHealth <= max3rdDmg || max3rdDmg >= 4) continue;
        const needsCharge = [...activeP.skills, ...activeP.battleZone, ...activeP.bench].some(u => u && (u.charge || 0) < getUnitOptimalChargeTarget(u, activeP, diff));
        if (!needsCharge) continue;
      }

      // Generic & smart value evaluation (especially before exhausting a BZ attacker)
      const isInBZ = activeP.battleZone.includes(card);
      const isFromBenchWithoutBenchStrike = activeP.bench.includes(card) && !checkKeyword(card, activeP, "canStrikeFromBench");
      const bzOppTarget = opp.battleZone[0] || opp.hero;
      const expectedAtkDmg = isInBZ ? getEffectiveNetDamage(card, activeP, bzOppTarget, opp) : 0;

      if (card.id === "comrades_call") {
        const hasSpace = activeP.battleZone.includes(null) || activeP.bench.includes(null);
        if (!hasSpace) continue;
      } else if (card.id === "scroll_bound_peddler" && discardReq) {
        const redundantSkillIdx = activeP.hand.findIndex(c =>
          c.type === "Skill" &&
          (activeP.skills[(c.skillLevel || 1) - 1] !== null || activeP.hand.filter(h => h.type === "Skill" && h.skillLevel === c.skillLevel).length > 1)
        );
        if (redundantSkillIdx === -1) continue;
      } else if (card.id === "astute_cleric") {
        const maxH = activeP.hero.maxHealth || activeP.hero.health;
        const anyDamaged = activeP.hero.currentHealth <= maxH - 2 || [...activeP.battleZone, ...activeP.bench].some(u => u && u.currentHealth < (u.maxHealth || u.health));
        if (!anyDamaged) continue;
      } else if (card.id === "tsunami") {
        const enemyAllies = [...opp.battleZone, ...opp.bench].filter(u => u !== null);
        const friendlyAllies = [...activeP.battleZone, ...activeP.bench].filter(u => u !== null);
        const enemyKills = enemyAllies.filter(u => u.currentHealth <= 1).length;
        if (enemyAllies.length === 0 || (enemyKills === 0 && enemyAllies.length <= friendlyAllies.length)) continue;
      } else if (card.id === "indignant_water_sprite") {
        const hasChargedEnemy = [...opp.battleZone, ...opp.bench].some(u => u && (u.charge || 0) > 0);
        if (!hasChargedEnemy) continue;
      } else {
        // Generic evaluation by effect.action
        if (isNonCombatDmgEffect) {
          const allEnemies = [...opp.battleZone, ...opp.bench].filter(u => u !== null);
          const pingAmt = Number(eff.amount) || 1;
          const hasReaverOrGhoul = [...activeP.battleZone, ...activeP.bench].some(u =>
            u && !u.isExhausted && (u.id === "hemophage_reaver" || u.id === "fester_spit_ghoul" || /non-combat damage/i.test(u.abilities || u.text || ""))
          );
          const enablesNonCombatBuff = hasReaverOrGhoul && !gameState.enemyTookNonCombatDamageThisTurn;
          const canKillUnit = allEnemies.some(u => u.currentHealth <= pingAmt);
          const canKillHero = eff.target !== "enemyAlly" && opp.hero.currentHealth <= pingAmt;
          if (allEnemies.length === 0 && eff.target === "enemyAlly") continue;
          if (reqExhaust && isInBZ && !isFromBenchWithoutBenchStrike) {
            if (!canKillHero && !canKillUnit && !enablesNonCombatBuff && pingAmt < expectedAtkDmg) continue;
          }
        } else if (effAction === "heal" || effAction === "healTarget") {
          const maxH = activeP.hero.maxHealth || activeP.hero.health;
          const missingH = maxH - activeP.hero.currentHealth;
          const anyUnitHurt = [...activeP.battleZone, ...activeP.bench].some(u => u && u.currentHealth < (u.maxHealth || u.health));
          if (missingH <= 1 && !anyUnitHurt) continue;
          if (reqExhaust && isInBZ && missingH < 3 && expectedAtkDmg >= 2) continue;
        } else if (effAction === "draw") {
          if (reqExhaust && isInBZ && expectedAtkDmg > 2.5 && activeP.hand.length >= 4) continue;
        } else if (effAction === "addCharge") {
          const anyNeedCharge = [...activeP.skills, ...activeP.battleZone, ...activeP.bench].some(u => u && (u.charge || 0) < getUnitOptimalChargeTarget(u, activeP, diff));
          if (!anyNeedCharge) continue;
          if (reqExhaust && isInBZ && expectedAtkDmg >= 3.5) continue;
        } else if (effAction === "removeCharge") {
          const hasCharged = [...opp.battleZone, ...opp.bench, ...opp.skills].some(u => u && (u.charge || 0) > 0);
          if (!hasCharged) continue;
        } else if (effAction === "spawnToken" || effAction === "summonToken") {
          if (!activeP.battleZone.includes(null) && !activeP.bench.includes(null)) continue;
        } else if (reqExhaust && isInBZ && expectedAtkDmg >= 2.5) {
          // Don't exhaust a solid Battle Zone attacker for an unrecognized utility effect
          continue;
        }
      }

      if (Math.random() > profile.useGenericAbilities && !onlyNonCombatDamage) continue;

      let contextData = {
        triggerPlayer: activeP,
        isActivatedAbility: true,
        abilityText: getActivatedAbilityText(card, ability, abilityIdx)
      };
      if (discardReq) {
        const validDiscards = activeP.hand.filter(c => !discardReq.type || c.type === discardReq.type);
        if (validDiscards.length < discardReq.count) continue;
        let discardedLevel = 0;
        for (let i = 0; i < discardReq.count; i++) {
          let idx = activeP.hand.findIndex(c => (!discardReq.type || c.type === discardReq.type) && (c.type !== "Skill" || activeP.skills[(c.skillLevel || 1) - 1] !== null));
          if (idx === -1) idx = activeP.hand.findIndex(c => !discardReq.type || c.type === discardReq.type);
          if (idx !== -1) {
            if (activeP.hand[idx].skillLevel) discardedLevel = activeP.hand[idx].skillLevel;
            activeP.discard.push(activeP.hand[idx]);
            activeP.hand.splice(idx, 1);
          }
        }
        contextData.discardedLevel = discardedLevel;
      }

      activeP.manaPool -= costMana;
      activeP.gold -= costGold;
      if (reqExhaust) card.isExhausted = true;
      if (reqExhaustHero && activeP.hero) activeP.hero.isExhausted = true;
      if (ability.cost.oncePerTurn) card.usedThisTurn = true;
      if (ability.cost.maxUsesPerTurn) card.usesThisTurn = (card.usesThisTurn || 0) + 1;
      if (ability.cost.sacrificeStrike) {
        gameState.strikesUsed = (gameState.strikesUsed || 0) + 1;
        updateStrikePips();
      }

      addLogEntry(`<strong>${activeP.name}</strong> activated <strong>${card.name}'s</strong> ability!`);
      await executeEffect(ability.effect, card, contextData);
      renderAll();
    }
  }
}

function getUnitVanguardScore(unit, player, opp = null) {
  if (!unit) return -999;
  const enemy = opp || (player ? getPrimaryOpponentForPlayer(player.index) : null);
  let score = (unit.currentHealth || 1) * 2;
  const def = getStat(unit, 'defense', player) || 0;
  score += def * 3;
  // Inspiring Commander has a powerful Vanguard aura when healthy enough to survive
  if (unit.id === 'inspiring_commander' && (unit.currentHealth || 1) >= 3) score += 15;
  // Specific defensive / vanguard keywords
  if (unit.text && /vanguard|taunt|shield|armor|block|guard/i.test(unit.text)) score += 6;
  if ((unit.health || 0) >= 6) score += 3;
  // Multi-Strike healthy tanks hold Vanguard and soak / punish multiple trades
  if ((unit.strikeType === "Multi" || checkKeyword(unit, player, "multiStrike")) && (unit.currentHealth || 1) >= 4) score += 5;
  // Pierce Proof is a premier Vanguard anchor, especially against Piercing foes
  if (checkKeyword(unit, player, "pierceProof")) {
    const oppHasPierce = enemy && (
      enemy.battleZone.some(u => u && checkKeyword(u, enemy, "piercing")) ||
      enemy.skills.some(s => s && checkKeyword(s, enemy, "piercing"))
    );
    score += oppHasPierce ? 10 : 6;
  }
  // Bench strikers should stay off the Vanguard front line
  if (checkKeyword(unit, player, "canStrikeFromBench")) score -= 15;
  // Uncharged units prefer Flank/Rear/Bench rather than taking Vanguard punishment first
  if ((unit.charge || 0) < (unit.chargeReq || 1)) score -= 4;
  // Heavy penalty for low current health (fragile units in Vanguard become Breakthrough damage ramps)
  if (unit.currentHealth <= 2) score -= 12;
  else if (unit.currentHealth <= 3) score -= 5;
  // Penalty for Ranged glass cannons who should stay safe in Flank or Rear
  if (unit.attackType === 'Ranged') score -= 6;
  return score;
}

async function manageAIFormation(pIdx, diff, stage = 'initial') {
  try {
    const p = gameState.players[pIdx];
    const opp = getPrimaryOpponentForPlayer(pIdx);
    if (!p || !p.isAI || !opp) return;
    const profile = getAIDifficultyProfile(diff);
    const stageInfo = getAIGameStage(p, opp, diff);

  const oppHeroClass = opp.hero?.heroClass || opp.hero?.class;
  const oppHeroPower = getStat(opp.hero, 'power', opp) || 0;
  const isOppBerserker = (oppHeroClass === "Berserker" || oppHeroClass === "Warrior");
  const isOppHighPower = oppHeroPower >= 3 || opp.battleZone.some(u => u && (getStat(u, 'power', opp) || 0) >= 2);
  const isAntiBreakthroughThreat = isOppBerserker || isOppHighPower;
  const oppThreatDmg = opp.battleZone.reduce((sum, u) => sum + ((u && !u.isExhausted && (u.charge || 0) >= (u.chargeReq || 1)) ? estimateCardExpectedDamage(u, opp) : 0), 0)
    + opp.skills.reduce((maxD, s) => Math.max(maxD, (s && !s.isExhausted && (s.charge || 0) >= (s.chargeReq || 1)) ? estimateCardExpectedDamage(s, opp) : 0), 0);

  // -------------------------------------------------------------
  // A. BENCH & ROTATION MANAGEMENT (Stage: 'initial' or 'post_charge')
  // -------------------------------------------------------------
  if (stage === 'initial' || stage === 'post_charge') {
    // 1. Advance Bench units to open Battle Zone slots
    for (let bIdx = 0; bIdx < p.bench.length; bIdx++) {
      const bUnit = p.bench[bIdx];
      if (!bUnit) continue;

      const openBz = p.battleZone.findIndex(s => s === null);
      if (openBz === -1) break;

      const canStrikeFromBench = checkKeyword(bUnit, p, "canStrikeFromBench");
      const canStrikeNow = (bUnit.charge || 0) >= (bUnit.chargeReq || 1) && !bUnit.isExhausted;
      const bzCount = p.battleZone.filter(Boolean).length;
      const isFragileToken = (bUnit.isToken || bUnit.currentHealth <= 1);

      if (diff !== "EASY" && isAntiBreakthroughThreat && openBz === 0 && isFragileToken && !stageInfo.isSurvivalMode) {
        // Anti-Breakthrough: Fragile 1-HP tokens avoid Vanguard against Berserker / high-Power enemies
        continue;
      }

      if (profile.useBenchGarrison) {
        // Keep Bench Strikers safe on the Bench unless BZ is empty and Hero is under immediate lethal pressure
        if (canStrikeFromBench) {
          if (!(bzCount === 0 && p.hero.currentHealth <= Math.max(8, oppThreatDmg + 2))) continue;
        }
        // In Bench Garrison mode, uncharged Bench Allies stay on Bench to soak passive Charge unless:
        // (a) charged and ready to fight (and won't lose Charge Advantage unnecessarily at End Phase),
        // (b) Battle Zone is completely empty and we need a sturdy tank/Vanguard buffer (or Survival Mode),
        // (c) Inspiring Commander buffing active BZ attackers.
        if (!canStrikeNow) {
          const isSturdyEmergencyTank = (bzCount === 0 && !isFragileToken && (bUnit.currentHealth >= 4 || stageInfo.isSurvivalMode));
          const isAuraSupport = (bUnit.id === 'inspiring_commander' && bzCount >= 1 && (bUnit.currentHealth || 1) >= 3);
          if (!isSturdyEmergencyTank && !isAuraSupport) {
            continue;
          }
        }
      }

      await swapPlayerSlots(pIdx, 'bench', bIdx, 'bz', openBz, true);
    }

    // 2. Swapping charged or sturdy Bench units with uncharged/weak Battle Zone units
    if (diff !== "EASY") {
      for (let bIdx = 0; bIdx < p.bench.length; bIdx++) {
        const bUnit = p.bench[bIdx];
        if (!bUnit) continue;
        if (profile.useBenchGarrison && checkKeyword(bUnit, p, "canStrikeFromBench")) continue;

        const canStrike = (bUnit.charge || 0) >= (bUnit.chargeReq || 1) && !bUnit.isExhausted;
        const isSturdyBench = bUnit.currentHealth >= 5 || (getStat(bUnit, 'defense', p) || 0) >= 2;

        const weakBzIdx = p.battleZone.findIndex(u => {
          if (!u) return false;
          if (canStrike && ((u.charge || 0) < (u.chargeReq || 1) || u.isExhausted)) return true;
          if (diff === "HARD" && isSturdyBench && u.currentHealth <= 2 && (bUnit.charge || 0) >= (u.charge || 0)) return true;
          return false;
        });

        if (weakBzIdx !== -1) {
          await swapPlayerSlots(pIdx, 'bench', bIdx, 'bz', weakBzIdx, true);
        }
      }
    }

    // 3. Tactical Retreat to Bench (Anti-Breakthrough, Charge Inheritance & Garrison Economy)
    // Rulebook: "During your Command Phase, you may freely move an Ally from the Battle Zone to an open slot on the Bench"
    if (diff !== "EASY") {
      const openBenchSlot = p.bench.findIndex(s => s === null);
      if (openBenchSlot !== -1) {
        const bzUnits = p.battleZone.filter(Boolean);
        const retreatIdx = p.battleZone.findIndex((u, idx) => {
          if (!u) return false;
          const cannotStrike = (u.charge || 0) < (u.chargeReq || 1) || u.isExhausted;
          // Severely wounded ally (1 HP) who cannot strike retreats ONLY if another BZ ally remains to protect the Hero
          if (u.currentHealth === 1 && cannotStrike && bzUnits.length > 1) return true;
          if (profile.useBenchRetreat && stage === 'post_charge') {
            // Retreat non-Vanguard uncharged allies or Bench Strikers so they safely generate +1 Garrison Charge on Bench, keeping >=2 BZ defenders against heavy threats
            const minBzKeep = (oppThreatDmg >= 4) ? 3 : 2;
            if (checkKeyword(u, p, "canStrikeFromBench") && idx > 0 && bzUnits.length >= minBzKeep) return true;
            if (idx > 0 && bzUnits.length >= minBzKeep && (u.charge || 0) < (u.chargeReq || 1) && u.id !== 'inspiring_commander') return true;
            // Protect valuable >=2 Charge carriers that cannot fight cleanly from dying on front line (if another BZ defender stays)
            if (idx > 0 && bzUnits.length >= 2 && (u.charge || 0) >= 2 && u.currentHealth <= 2 && cannotStrike) return true;
          }
          return false;
        });

        if (retreatIdx !== -1) {
          await swapPlayerSlots(pIdx, 'bz', retreatIdx, 'bench', openBenchSlot, true);
        }
      }
    }
  }

  // -------------------------------------------------------------
  // B. INTRA-BATTLE ZONE SLOT REARRANGING (Form Up)
  // Rearrange Slots 0, 1, 2 to optimize Vanguard, Flank, and Rear
  // -------------------------------------------------------------
  if (diff !== "EASY") {
    const occupiedBzIndices = [];
    for (let i = 0; i < p.battleZone.length; i++) {
      if (p.battleZone[i]) occupiedBzIndices.push(i);
    }

    if (occupiedBzIndices.length >= 2) {
      // 1. Optimize Vanguard (Slot 0): Find unit with highest Vanguard Score
      let bestVanguardIdx = 0;
      let bestScore = getUnitVanguardScore(p.battleZone[0], p, opp);

      for (let i = 1; i < occupiedBzIndices.length; i++) {
        const idx = occupiedBzIndices[i];
        const score = getUnitVanguardScore(p.battleZone[idx], p, opp);
        if (score > bestScore) {
          bestScore = score;
          bestVanguardIdx = idx;
        }
      }

      if (bestVanguardIdx !== 0 && p.battleZone[bestVanguardIdx]) {
        await swapPlayerSlots(pIdx, 'bz', bestVanguardIdx, 'bz', 0, true);
      }

      // 2. Optimize Flank (Slot 1) vs Rear (Slot 2) if 3 units are present
      if (p.battleZone[1] && p.battleZone[2]) {
        const u1 = p.battleZone[1];
        const u2 = p.battleZone[2];
        const u1Def = getStat(u1, 'defense', p) || 0;
        const u2Def = getStat(u2, 'defense', p) || 0;
        const u1Durability = u1.currentHealth + u1Def * 2;
        const u2Durability = u2.currentHealth + u2Def * 2;

        const u1IsRangedGlass = u1.attackType === 'Ranged' && u1Durability < u2Durability;
        const u1MuchWeaker = u2Durability >= u1Durability + 3;

        if (u1IsRangedGlass || u1MuchWeaker) {
          await swapPlayerSlots(pIdx, 'bz', 2, 'bz', 1, true);
        }
      }
    }
  }
  } catch (err) {
    console.error("Error in manageAIFormation:", err);
  }
}

async function runAITeammateCommandPhase(aiP) {
  if (!aiP || !aiP.isAI || aiP.isEliminated) return;
  const diff = (aiP && aiP.aiDifficultyOverride) ? aiP.aiDifficultyOverride : (gameState.aiDifficulty || "MEDIUM");
  const prx = getPlayerDomPrefix(aiP.index);
  const bzPrx = getPlayerBoardZonePrefix(aiP.index);

  // 1. Play Synergies
  for (let i = aiP.hand.length - 1; i >= 0; i--) {
    const c = aiP.hand[i];
    if (c && c.type === "Synergy" && aiP.manaPool >= c.manaCost) {
      const s = aiP.synergies.findIndex(x => x === null);
      if (s !== -1) {
        await showActionShowcase({
          card: c,
          actionTag: `${aiP.name.toUpperCase()} PLAYED SYNERGY`,
          title: c.name,
          description: `Activated Synergy: ${c.name}`,
          targetSlotId: `${prx}-synergy-${s}`,
          duration: 1200
        });
        aiP.manaPool -= c.manaCost;
        aiP.hand.splice(i, 1);
        c._justDeployed = true;
        c.ownerIndex = aiP.index;
        aiP.synergies[s] = c;
        addLogEntry(`${aiP.name} played Synergy: <strong>${c.name}</strong>`);
        await executeHook(c, 'onPlay', { triggerPlayer: aiP });
        renderAll();
      }
    }
  }

  // 2. Learn Skill
  if (!aiP.skillLearnedThisTurn) {
    const learnable = aiP.hand
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => {
        if (c.type !== "Skill" || aiP.manaPool < c.manaCost) return false;
        const lvl = c.skillLevel || 1;
        const slotIdx = lvl - 1;
        return !aiP.skills[slotIdx] && (lvl === 1 || Boolean(aiP.skills[slotIdx - 1]));
      });
    if (learnable.length > 0) {
      learnable.sort((a, b) => (b.c.skillLevel || 1) - (a.c.skillLevel || 1));
      const pick = learnable[0];
      await showActionShowcase({
        card: pick.c,
        actionTag: `${aiP.name.toUpperCase()} LEARNED SKILL`,
        title: pick.c.name,
        description: `Learned Level ${pick.c.skillLevel || 1} Skill: ${pick.c.name}`,
        targetSlotId: `${prx}-skill-${(pick.c.skillLevel || 1) - 1}`,
        duration: 1300
      });
      aiP.manaPool -= pick.c.manaCost;
      aiP.hand.splice(pick.idx, 1);
      pick.c.charge = 0;
      pick.c._justDeployed = true;
      pick.c.ownerIndex = aiP.index;
      aiP.skills[(pick.c.skillLevel || 1) - 1] = pick.c;
      aiP.skillLearnedThisTurn = true;
      addLogEntry(`${aiP.name} learned <strong>${pick.c.name}</strong>`);
      renderAll();
    }
  }

  // 3. Deploy Allies to shared Battle Zone / Bench
  for (let i = aiP.hand.length - 1; i >= 0; i--) {
    const c = aiP.hand[i];
    if (c && c.type === "Ally" && aiP.manaPool >= c.manaCost) {
      const bzSlot = aiP.battleZone.findIndex(x => x === null);
      const benchSlot = aiP.bench.findIndex(x => x === null);
      if (bzSlot === -1 && benchSlot === -1) break;
      const useBench = (bzSlot === -1);
      const targetSlot = useBench ? benchSlot : bzSlot;
      await showActionShowcase({
        card: c,
        actionTag: `${aiP.name.toUpperCase()} DEPLOYED ALLY`,
        title: c.name,
        description: `Summoned ${c.name} (${c.manaCost} Mana)`,
        targetSlotId: `${bzPrx}-${useBench ? 'bench' : 'bz'}-${targetSlot}`,
        duration: 1300
      });
      aiP.manaPool -= c.manaCost;
      aiP.hand.splice(i, 1);
      c.currentHealth = c.health;
      c.charge = 0;
      c.benchLocked = false;
      c.ownerIndex = aiP.index;
      c._justDeployed = true;
      if (useBench) aiP.bench[targetSlot] = c;
      else aiP.battleZone[targetSlot] = c;
      ensureTeamSharedZones(aiP.index);
      addLogEntry(`${aiP.name} deployed <strong>${c.name}</strong> to the ${useBench ? 'Bench' : 'Battle Zone'}.`);
      await executeHook(c, 'onPlay', { triggerPlayer: aiP });
      renderAll();
    }
  }

  // 4. Equip Equipment
  for (let i = aiP.hand.length - 1; i >= 0; i--) {
    const c = aiP.hand[i];
    if (c && c.type === "Equipment" && aiP.gold >= c.goldCost) {
      const validUnits = [aiP.hero, ...aiP.battleZone.filter(Boolean)].filter(u => canUnitEquipCard(u, c));
      if (validUnits.length === 0) continue;
      const equipTarget = validUnits[0];
      aiP.gold -= c.goldCost;
      aiP.hand.splice(i, 1);
      c.charge = 0;
      c.ownerIndex = aiP.index;
      if (!equipTarget.equipment) equipTarget.equipment = [];
      equipTarget.equipment.push(c);
      addLogEntry(`${aiP.name} equipped <strong>${c.name}</strong> to <strong>${equipTarget.name}</strong>`);
      renderAll();
    }
  }

  // 5. Spend leftover Mana charging shared Battle Zone allies & own/teammate Skills
  const mateIdx = getTeammateIndex(aiP.index);
  const mate = mateIdx !== null ? gameState.players[mateIdx] : null;
  while (aiP.manaPool > 0) {
    const chargeables = [
      ...aiP.battleZone,
      ...aiP.skills,
      ...(mate && !mate.isEliminated ? mate.skills : []),
      ...aiP.bench
    ].filter(u => u && u.chargeReq !== undefined && (u.charge || 0) < getUnitOptimalChargeTarget(u, aiP));
    if (chargeables.length === 0) break;
    chargeables[0].charge = (chargeables[0].charge || 0) + 1;
    aiP.manaPool -= 1;
  }
  await aiTryActivateAbilities(aiP, "COMMAND", diff);
  renderAll();
}

function checkAIAction() {
  const activeP = gameState.players[gameState.activePlayerIndex]; if (!activeP || !activeP.isAI || gameState.gameMode === "TEST") return;
  if (gameState.gameMode === "INDEPTH_TUTORIAL") return;
  if (onlineSession.active && onlineSession.role !== 'HOST') return;
  const diff = (activeP && activeP.aiDifficultyOverride) ? activeP.aiDifficultyOverride : (gameState.aiDifficulty || "MEDIUM");
  const opp = getPrimaryOpponentForPlayer(activeP.index);
  if (!opp) return;
  const profile = getAIDifficultyProfile(diff);
  const stageInfo = getAIGameStage(activeP, opp, diff);
  const oppHeroClass = opp.hero?.heroClass || opp.hero?.class;
  const oppHeroPower = getStat(opp.hero, 'power', opp) || 0;
  const isOppBerserker = (oppHeroClass === "Berserker" || oppHeroClass === "Warrior");
  const isOppHighPower = oppHeroPower >= 3 || opp.battleZone.some(u => u && (getStat(u, 'power', opp) || 0) >= 2);
  const isAntiBreakthroughThreat = isOppBerserker || isOppHighPower;
  const isFirstTurnSkipCombat = (gameState.turnNumber === 1 && gameState.activePlayerIndex === gameState.firstPlayerIndex);

  const reactiveFlashes = (activeP.hand || []).filter(c => {
    if (!c || c.type !== "Flash") return false;
    const cls = classifyFlashCard(c);
    return cls.isHeal || cls.isEvasion;
  });
  const minReactiveGold = (reactiveFlashes.length > 0 && diff === "HARD" && !stageInfo.isLethalMode)
    ? Math.min(...reactiveFlashes.map(f => Number(f.goldCost) || 0))
    : 0;

  const aiDomPrx = getPlayerDomPrefix(activeP.index);
  const aiBzPrx = getPlayerBoardZonePrefix(activeP.index);

  setTimeout(async () => {
    try {
      if (PHASES[gameState.currentPhaseIndex] === "COMMAND") {
      // 0. Use Mana / Charge Flashes in Command Phase when needed
      if ((profile.useGenericFlashOffense || 0) > 0) {
        for (let i = activeP.hand.length - 1; i >= 0; i--) {
          const c = activeP.hand[i];
          if (!c || c.type !== "Flash" || !canAIAffordFlash(activeP, c)) continue;
          const cls = classifyFlashCard(c);
          if (!(cls.isMana || cls.isCharge) || cls.isDamage || cls.isEvasion || cls.isHeal) continue;
          const gCost = Number(c.goldCost) || 0;
          if (gCost > 0 && minReactiveGold > 0 && (activeP.gold - gCost) < minReactiveGold && !stageInfo.isLethalMode) continue;
          const needsManaForHand = activeP.hand.some(h => h !== c && h.manaCost !== undefined && h.manaCost > activeP.manaPool && h.manaCost <= activeP.manaPool + 2);
          const hasUncharged = [...activeP.battleZone, ...activeP.skills].some(u => u && (u.charge || 0) < (u.chargeReq || 1));
          if ((needsManaForHand || (hasUncharged && !isFirstTurnSkipCombat)) && Math.random() < (diff === "EASY" ? 0.5 : 1.0)) {
            await showActionShowcase({
              card: c,
              actionTag: `${activeP.name.toUpperCase()} CAST FLASH`,
              title: c.name,
              description: `Using ${c.name} to boost Mana / Charge`,
              duration: 1500
            });
            await playFlashCard(activeP, i);
          }
        }
      }

      // 1. Command Phase Formation Management: Rearrange slots, advance/rotate Bench units (with Bench Lock constraint), and tactical retreat
      await manageAIFormation(gameState.activePlayerIndex, diff, 'initial');

      // Helper function to deploy an affordable ally with stage, curve, and Bench Garrison awareness
      const tryDeployOneAlly = async () => {
        const alreadyLearnedForCurve = isTeamsMode() ? activeP.skillLearnedThisTurn : gameState.skillLearnedThisTurn;
        let affordable = [];
        activeP.hand.forEach((c, idx) => {
          if (c && c.type === "Ally" && activeP.manaPool >= c.manaCost) {
            let deployScore = (c.manaCost || 0) * 3 + estimateCardExpectedDamage(c, activeP) * 2 + (c.health || 1) * 1.5;
            if (stageInfo.stage === "EARLY" && (c.manaCost || 0) <= 3) deployScore += 5;
            if (stageInfo.isSurvivalMode && ((c.health || 0) >= 5 || (c.defense || 0) >= 1)) deployScore += 8;
            if (c.strikeType === "Multi" || checkKeyword(c, activeP, "multiStrike")) deployScore += 6;
            if (!alreadyLearnedForCurve) {
              const remMana = activeP.manaPool - (c.manaCost || 0);
              const keepsSkillPlayable = activeP.hand.some(h => {
                if (!h || h.type !== "Skill" || (h.manaCost || 0) > remMana) return false;
                const lvl = h.skillLevel || 1;
                return !activeP.skills[lvl - 1] && (lvl === 1 || Boolean(activeP.skills[lvl - 2]));
              });
              if (keepsSkillPlayable) deployScore += 10;
            }
            if (diff === "EASY") deployScore += Math.random() * 12;
            affordable.push({ card: c, originalIndex: idx, deployScore });
          }
        });
        if (affordable.length === 0) return false;
        affordable.sort((a, b) => b.deployScore - a.deployScore);

        const pick = affordable[0];
        const c = pick.card;
        const currentIdx = activeP.hand.indexOf(c);
        if (currentIdx === -1 || activeP.manaPool < c.manaCost) return false;

        let bzSlot = activeP.battleZone.findIndex(x => x === null);
        let benchSlot = activeP.bench.findIndex(x => x === null);
        if (bzSlot === -1 && benchSlot === -1) return false;

        const isFragileToken = (c.isToken || (c.health || 1) <= 1);
        const remManaAfterDeploy = activeP.manaPool - (c.manaCost || 0);
        const canChargeThisTurn = remManaAfterDeploy >= (c.chargeReq || 1);
        const bzOccupied = activeP.battleZone.filter(Boolean).length;

        let useBench = false;
        if (bzSlot === -1 && benchSlot !== -1) {
          useBench = true; // Battle Zone is full
        } else if (benchSlot !== -1) {
          if (diff !== "EASY" && bzSlot === 0 && isFragileToken && isAntiBreakthroughThreat && !stageInfo.isSurvivalMode) {
            // Fragile 1-HP token avoids Vanguard against Berserker / high-Power enemies
            useBench = true;
          } else if (profile.useBenchGarrison && bzOccupied >= 1) {
            const isBenchStriker = checkKeyword(c, activeP, "canStrikeFromBench");
            const isFragileRangedUncharged = (c.attackType === "Ranged" && (c.health || 1) <= 3 && !stageInfo.isSurvivalMode && !canChargeThisTurn);
            if (isBenchStriker || isFirstTurnSkipCombat || (!canChargeThisTurn && !stageInfo.isSurvivalMode && (c.chargeReq || 1) >= 1) || isFragileRangedUncharged) {
              useBench = true;
            }
          }
        }

        const targetSlot = useBench ? benchSlot : bzSlot;
        if (targetSlot === -1) return false;

        await showActionShowcase({
          card: c,
          actionTag: useBench ? `${activeP.name.toUpperCase()} DEPLOYED TO BENCH` : `${activeP.name.toUpperCase()} DEPLOYED TO BATTLE ZONE`,
          title: c.name,
          description: `Summoned ${c.name} (${c.manaCost} Mana)`,
          targetSlotId: useBench ? `${aiBzPrx}-bench-${targetSlot}` : `${aiBzPrx}-bz-${targetSlot}`,
          duration: 1600
        });
        activeP.manaPool -= c.manaCost;
        activeP.hand.splice(currentIdx, 1);
        c.currentHealth = c.health;
        c.charge = 0;
        c.benchLocked = false;
        c.ownerIndex = activeP.index;
        c._justDeployed = true;
        if (useBench) activeP.bench[targetSlot] = c;
        else activeP.battleZone[targetSlot] = c;
        ensureTeamSharedZones(activeP.index);
        addLogEntry(`${activeP.name} deployed <strong>${c.name}</strong> to the ${useBench ? 'Bench' : 'Battle Zone'}.`);
        await executeHook(c, 'onPlay', { triggerPlayer: activeP });
        renderAll();
        return true;
      };

      // 2. Play Synergies first if affordable
      for (let i = activeP.hand.length - 1; i >= 0; i--) {
        const c = activeP.hand[i];
        if (c && c.type === "Synergy" && activeP.manaPool >= c.manaCost) {
          const s = activeP.synergies.findIndex(x => x === null);
          if (s !== -1) {
            await showActionShowcase({
              card: c,
              actionTag: `${activeP.name.toUpperCase()} PLAYED SYNERGY`,
              title: c.name,
              description: `Activated Synergy: ${c.name}`,
              targetSlotId: `${aiDomPrx}-synergy-${s}`,
              duration: 1500
            });
            activeP.manaPool -= c.manaCost;
            activeP.hand.splice(i, 1);
            c._justDeployed = true;
            c.ownerIndex = activeP.index;
            activeP.synergies[s] = c;
            addLogEntry(`${activeP.name} played Synergy: <strong>${c.name}</strong>`);
            await executeHook(c, 'onPlay', { triggerPlayer: activeP });
            renderAll();
          }
        }
      }

      // 3. Board Presence Check: If Battle Zone is empty, deploy an Ally FIRST unless chasing an immediate lethal Skill!
      const alreadyLearnedSkill = isTeamsMode() ? activeP.skillLearnedThisTurn : gameState.skillLearnedThisTurn;
      const hasImmediateLethalSkill = !alreadyLearnedSkill && (stageInfo.isLethalMode || opp.hero.currentHealth <= 8) && activeP.hand.some(c => {
        if (!c || c.type !== "Skill" || activeP.manaPool < c.manaCost) return false;
        const lvl = c.skillLevel || 1;
        return !activeP.skills[lvl - 1] && (lvl === 1 || Boolean(activeP.skills[lvl - 2])) && getEffectiveNetDamage(c, activeP, opp.hero, opp) >= Math.min(8, opp.hero.currentHealth);
      });
      const bzCountInitial = activeP.battleZone.filter(Boolean).length;
      if (bzCountInitial === 0 && !hasImmediateLethalSkill) {
        await tryDeployOneAlly();
      }

      // 4. Learn Skill (1 per turn, scored by scoreAISkillValue & scaled by skillTierStrictness)
      if (!alreadyLearnedSkill) {
        const learnableSkills = activeP.hand
          .map((c, idx) => ({ c, idx }))
          .filter(({ c }) => {
            if (c.type !== "Skill" || activeP.manaPool < c.manaCost) return false;
            const lvl = c.skillLevel || 1;
            const slotIdx = lvl - 1;
            return !activeP.skills[slotIdx] && (lvl === 1 || Boolean(activeP.skills[slotIdx - 1]));
          })
          .map(item => ({
            ...item,
            score: scoreAISkillValue(item.c, activeP, opp) + (Math.random() - 0.5) * 40 * (1 - (profile.skillTierStrictness || 1))
          }));
        if (learnableSkills.length > 0) {
          learnableSkills.sort((a, b) => b.score - a.score);
          const pick = learnableSkills[0];
          await showActionShowcase({
            card: pick.c,
            actionTag: `${activeP.name.toUpperCase()} LEARNED SKILL`,
            title: pick.c.name,
            description: `Learned Level ${pick.c.skillLevel || 1} Skill: ${pick.c.name}`,
            targetSlotId: `${aiDomPrx}-skill-${(pick.c.skillLevel || 1) - 1}`,
            duration: 1600
          });
          activeP.manaPool -= pick.c.manaCost;
          activeP.hand.splice(pick.idx, 1);
          pick.c.charge = 0;
          pick.c._justDeployed = true;
          pick.c.ownerIndex = activeP.index;
          activeP.skills[(pick.c.skillLevel || 1) - 1] = pick.c;
          if (isTeamsMode()) activeP.skillLearnedThisTurn = true;
          else gameState.skillLearnedThisTurn = true;
          addLogEntry(`${activeP.name} learned <strong>${pick.c.name}</strong>`);
          renderAll();
        }
      }

      // 5. Deploy additional Allies if mana allows
      while (activeP.manaPool > 0) {
        const deployed = await tryDeployOneAlly();
        if (!deployed) break;
      }

      // Post-Deployment Formation Optimization: Re-evaluate Battle Zone slots so newly deployed units are placed optimally (Vanguard/Flank/Rear)
      if (diff !== "EASY") {
        await manageAIFormation(gameState.activePlayerIndex, diff, 'post_deploy');
      }

      // 5. Equip Equipment (Dagger->Slice&Dice Hero check via subtype only, Armor preference, reactive Gold guard)
      const heroHasSliceAndDice = [...(activeP.skills || []), ...(activeP.hand || [])].some(s =>
        s && s.type === "Skill" && (s.mechanics?.sliceAndDiceFlatDmg || s.mechanics?.staticModifiers?.some(m => m.effect?.action === "flatDamageOverride"))
      );
      for (let i = activeP.hand.length - 1; i >= 0; i--) {
        const c = activeP.hand[i];
        if (c && c.type === "Equipment" && activeP.gold >= c.goldCost) {
          const validUnits = [activeP.hero, ...activeP.battleZone.filter(u => u !== null), ...activeP.bench.filter(u => u !== null)].filter(u => canUnitEquipCard(u, c));
          if (validUnits.length === 0) continue;
          const isDefensiveEquip = Boolean((c.defenseModifier || 0) > 0 || (c.defense || 0) > 0 || /armor|shield/i.test(c.equipmentType || c.subtype || c.subType || ""));
          if (diff === "HARD" && activeP.hero.currentHealth <= 14 && minReactiveGold > 0 && (activeP.gold - (c.goldCost || 0)) < minReactiveGold && !isDefensiveEquip && !stageInfo.isLethalMode) {
            continue;
          }
          let equipTarget = validUnits[0];
          if (diff !== "EASY") {
            const wantsAlly = c.mechanics?.staticModifiers?.some(m => m.condition?.type === "isEquippedToAlly");
            const isDagger = [c.subtype, c.subType, c.equipmentType].some(v => v && String(v).toLowerCase().includes("dagger"));
            const isWeapon = Boolean(c.attack || c.rangedAttack || c.powerModifier || (c.equipmentType && c.equipmentType.includes("Weapon")) || isDagger);
            if (isDagger && heroHasSliceAndDice && validUnits.includes(activeP.hero)) {
              equipTarget = activeP.hero;
            } else if (wantsAlly) {
              const bestAlly = validUnits.find(u => u !== activeP.hero);
              if (bestAlly) equipTarget = bestAlly;
            } else if (isDefensiveEquip) {
              if (activeP.hero.currentHealth <= 14 && validUnits.includes(activeP.hero)) {
                equipTarget = activeP.hero;
              } else {
                const van = activeP.battleZone[0];
                if (van && validUnits.includes(van)) equipTarget = van;
              }
            } else if (isWeapon && c.id !== "favars_scepter") {
              const heroHasMatchingSkill = activeP.skills.some(s => s && s.attackType === c.attackType);
              if (!heroHasMatchingSkill || !validUnits.includes(activeP.hero)) {
                const matchingAlly = validUnits.find(u => u !== activeP.hero && u.attackType === c.attackType);
                if (matchingAlly) equipTarget = matchingAlly;
              }
            }
          }
          let targetSlotId = `${aiDomPrx}-hero-slot`;
          if (equipTarget !== activeP.hero) {
            const bzIdx = activeP.battleZone.indexOf(equipTarget);
            const benchIdx = activeP.bench.indexOf(equipTarget);
            targetSlotId = bzIdx !== -1 ? `${aiBzPrx}-bz-${bzIdx}` : `${aiBzPrx}-bench-${Math.max(0, benchIdx)}`;
          }
          await showActionShowcase({
            card: c,
            actionTag: `${activeP.name.toUpperCase()} EQUIPPED ITEM`,
            title: c.name,
            description: `Equipped ${c.name} onto ${equipTarget.name}`,
            targetSlotId: targetSlotId,
            duration: 1500
          });
          activeP.gold -= c.goldCost;
          activeP.hand.splice(i, 1);
          c.charge = 0;
          c.chargeAddedThisTurn = 0;
          c.ownerIndex = activeP.index;
          if (!equipTarget.equipment) equipTarget.equipment = [];
          equipTarget.equipment.push(c);
          addLogEntry(`${activeP.name} equipped <strong>${c.name}</strong> to <strong>${equipTarget.name}</strong>`);
          renderAll();
        }
      }

      // 6. Healing Flash Items in Command Phase if damaged (Medium only)
      // Hard Mode AI hoards Healing Items and Gold for the Combat Phase stack over-heal!
      if (diff === "MEDIUM") {
        for (let i = activeP.hand.length - 1; i >= 0; i--) {
          const c = activeP.hand[i];
          if (!c || c.type !== "Flash" || !canAIAffordFlash(activeP, c)) continue;
          const cls = classifyFlashCard(c);
          if ((c.id === "small_healing_potion" || c.id === "favars_elixir" || (cls.isHeal && !cls.isEvasion)) && (c.goldCost === undefined || activeP.gold >= (c.goldCost || 0))) {
            const maxH = activeP.hero.maxHealth || activeP.hero.health;
            if (activeP.hero.currentHealth <= maxH - 4) {
              await showActionShowcase({
                card: c,
                actionTag: `${activeP.name.toUpperCase()} CAST FLASH ITEM`,
                title: c.name,
                description: `Using ${c.name} to heal ${activeP.hero.name}`,
                targetSlotId: `${aiDomPrx}-hero-slot`,
                duration: 1500
              });
              await playFlashCard(activeP, i);
            }
          }
        }
      }

      // 7. Unified Smart Mana Charging (Hard, Medium, Easy scaled via AI_DIFFICULTY_PROFILE)
      // Priority 1: Charge active Battle Zone Allies, Bench Strikers, unlocked finishable Bench Allies, and Hero Skills that can attack THIS turn
      if (!isFirstTurnSkipCombat) {
        let activeCandidates = [];
        const pushActiveUnit = (u, isSkill = false, extraBoost = 0) => {
          if (!u || u.chargeReq === undefined) return;
          const targetCharge = getUnitOptimalChargeTarget(u, activeP, diff);
          const curCharge = u.charge || 0;
          if (curCharge >= targetCharge) return;
          const need = targetCharge - curCharge;
          let priority = isSkill ? scoreAISkillValue(u, activeP, opp) : (estimateCardExpectedDamage(u, activeP) * 2 + (need <= activeP.manaPool ? 6 : 0));
          if (u.attackType === "Ranged") {
            const accProb = calculateAccuracyProbability(u, activeP);
            if (diff === "HARD" && accProb < 0.50) priority *= 0.35;
            else priority *= accProb;
          }
          priority += extraBoost;
          priority += (Math.random() - 0.5) * 30 * (1 - (profile.skillTierStrictness || 1));
          activeCandidates.push({ unit: u, need, targetCharge, priority, isSkill });
        };

        activeP.battleZone.forEach(u => {
          if (u && !u.isExhausted) pushActiveUnit(u, false, 0);
        });
        activeP.bench.forEach(u => {
          if (!u || u.isExhausted) return;
          if (checkKeyword(u, activeP, "canStrikeFromBench")) {
            pushActiveUnit(u, false, 0);
          } else if (profile.useBenchGarrison) {
            const targetCharge = getUnitOptimalChargeTarget(u, activeP, diff);
            const need = targetCharge - (u.charge || 0);
            const hasBzOpenOrSwap = activeP.battleZone.includes(null) || activeP.battleZone.some(bz => bz && ((bz.charge || 0) < (bz.chargeReq || 1) || bz.isExhausted));
            if (need > 0 && need <= activeP.manaPool && hasBzOpenOrSwap) {
              pushActiveUnit(u, false, -2);
            }
          }
        });

        if (!activeP.hero.isExhausted) {
          const heroSkillScores = activeP.skills.map(s => s ? scoreAISkillValue(s, activeP, opp) : -999);
          const bestSkillScore = Math.max(-999, ...heroSkillScores);
          activeP.skills.forEach((s, sIdx) => {
            if (!s) return;
            const sScore = heroSkillScores[sIdx];
            const isMulti = s.strikeType === "Multi" || checkKeyword(s, activeP, "multiStrike");
            const isLethalHero = getEffectiveNetDamage(s, activeP, opp.hero, opp) >= opp.hero.currentHealth;
            let boost = isLethalHero ? 120 : 0;
            if ((s.skillLevel || 1) === 1 && !isMulti && bestSkillScore >= sScore + 18) {
              boost -= 30 * (profile.skillTierStrictness || 1);
            }
            pushActiveUnit(s, true, boost);
          });
        }

        // Sort by highest priority first, then finishable with remaining Mana, then fewest Charge needed
        activeCandidates.sort((a, b) => {
          if (b.priority >= a.priority + 8) return 1;
          if (a.priority >= b.priority + 8) return -1;
          const aCanFinish = a.need <= activeP.manaPool ? 1 : 0;
          const bCanFinish = b.need <= activeP.manaPool ? 1 : 0;
          if (aCanFinish !== bCanFinish) return bCanFinish - aCanFinish;
          if (a.need !== b.need) return a.need - b.need;
          return b.priority - a.priority;
        });

        for (const cand of activeCandidates) {
          const cap = cand.targetCharge || cand.unit.chargeReq || 1;
          while (activeP.manaPool > 0 && (cand.unit.charge || 0) < cap) {
            cand.unit.charge = (cand.unit.charge || 0) + 1;
            activeP.manaPool -= 1;
          }
        }
      }

      // Priority 2: Charge matching Weapons on ready attackers (Hero weapons with ready Skill first)
      const heroHasReadySkill = !activeP.hero.isExhausted && activeP.skills.some(s => s && (s.charge || 0) >= (s.chargeReq || 1));
      const allEquip = [
        ...(activeP.hero.equipment || []).map(eq => ({ eq, prio: heroHasReadySkill ? 2 : 0 })),
        ...activeP.battleZone.flatMap(u => (u && u.equipment) ? u.equipment.map(eq => ({ eq, prio: (u && !u.isExhausted && (u.charge || 0) >= (u.chargeReq || 1)) ? 1 : 0 })) : [])
      ].sort((a, b) => b.prio - a.prio).map(x => x.eq);
      for (const eq of allEquip) {
        while (activeP.manaPool > 0 && eq && eq.chargeReq !== undefined && (eq.charge || 0) < eq.chargeReq) {
          eq.charge = (eq.charge || 0) + 1;
          activeP.manaPool -= 1;
        }
      }

      // Priority 3: Activate Command Phase Abilities
      await aiTryActivateAbilities(activeP, "COMMAND", diff);

      // Priority 4: Secondary Charging with End-Phase Passive Charge Preservation & Dynamic Mana Bank
      let maxBank = 0;
      if (profile.dynamicManaBank && isFirstTurnSkipCombat) {
        const holdsBigPlay = activeP.hand.some(h => h && (h.type === "Skill" || h.type === "Ally") && (h.manaCost || 0) >= 4);
        if (holdsBigPlay && activeP.manaPool >= 2) {
          maxBank = Math.min(2, activeP.manaPool);
        }
      }

      while (activeP.manaPool > maxBank) {
        let secondary = [];
        const addSecondary = (u, isPassiveEligible) => {
          if (!u || u.chargeReq === undefined) return;
          const targetCharge = getUnitOptimalChargeTarget(u, activeP, diff);
          const baseReq = u.chargeReq || 1;
          // ResolveEndPhase gives +1 passive Charge (up to chargeReq) to Benched Allies and Learned Skills
          let effectiveCap = targetCharge;
          if (profile.skipPassiveChargeWaste && isPassiveEligible && targetCharge <= baseReq) {
            effectiveCap = Math.max(0, targetCharge - 1);
          }
          if ((u.charge || 0) >= effectiveCap) return;
          let score = (u.type === "Skill") ? scoreAISkillValue(u, activeP, opp) : (estimateCardExpectedDamage(u, activeP) * 4);
          if (u.type === "Skill" && (u.skillLevel || 1) === 1 && !(u.strikeType === "Multi" || checkKeyword(u, activeP, "multiStrike"))) {
            const hasStrongerUnchargedSkill = activeP.skills.some(other => other && other !== u && (other.charge || 0) < getUnitOptimalChargeTarget(other, activeP, diff) && scoreAISkillValue(other, activeP, opp) >= score + 18);
            if (hasStrongerUnchargedSkill) score -= 28 * (profile.skillTierStrictness || 1);
          }
          const rem = effectiveCap - (u.charge || 0);
          score += (Math.random() - 0.5) * 20 * (1 - (profile.skillTierStrictness || 1));
          secondary.push({ unit: u, score: score - rem * 2 });
        };

        activeP.skills.forEach(s => addSecondary(s, isFirstTurnSkipCombat || activeP.hero.isExhausted || (s && (s.charge || 0) < (s.chargeReq || 1))));
        activeP.battleZone.forEach(u => addSecondary(u, false));
        activeP.bench.forEach(u => addSecondary(u, true));
        allEquip.forEach(eq => addSecondary(eq, false));

        if (secondary.length > 0) {
          secondary.sort((a, b) => b.score - a.score);
          secondary[0].unit.charge = (secondary[0].unit.charge || 0) + 1;
          activeP.manaPool -= 1;
        } else {
          break;
        }
      }

      // Post-Charge Formation Pass: Advance newly charged unlocked Bench Allies & retreat uncharged non-Vanguard BZ Allies
      if (diff !== "EASY") {
        await manageAIFormation(gameState.activePlayerIndex, diff, 'post_charge');
      }

      if (diff === "HARD" && activeP.manaPool > 0) {
        addLogEntry(`<span style="color:#38bdf8; font-weight:bold;">[AI TACTIC]</span> ${activeP.name} banks ${activeP.manaPool} unallocated Mana for future high-impact turns.`);
      }

      if (isTeamsMode()) {
        const tmIdx = getTeammateIndex(activeP.index);
        const tm = gameState.players[tmIdx];
        if (tm && tm.isAI && !tm.isEliminated && !tm._aiCommandDoneThisTurn) {
          tm._aiCommandDoneThisTurn = true;
          await runAITeammateCommandPhase(tm);
        }
      }

      renderAll();
      if (onlineSession.active && onlineSession.role === 'HOST') broadcastOnlineState();
      setTimeout(() => advancePhase(true), 1100);

    } else if (PHASES[gameState.currentPhaseIndex] === "COMBAT") {
      if (gameState.strikesUsed >= (gameState.maxStrikes || 3)) { setTimeout(() => advancePhase(true), 600); return; }

      // Pre-Combat Non-Combat Damage Ordering (enable Hemophage Reaver D8 / Fester-Spit Ghoul +1 Ranged BEFORE attacking)
      const hasNonCombatSynergyUnit = [...activeP.battleZone, ...activeP.bench].some(u =>
        u && !u.isExhausted && (u.id === "hemophage_reaver" || u.id === "fester_spit_ghoul" || /non-combat damage/i.test(u.abilities || u.text || ""))
      );
      if (profile.preCombatNonCombatOrder && !gameState.enemyTookNonCombatDamageThisTurn && hasNonCombatSynergyUnit) {
        await aiTryActivateAbilities(activeP, "COMBAT", diff, { onlyNonCombatDamage: true });
        if (!gameState.enemyTookNonCombatDamageThisTurn) {
          for (let i = activeP.hand.length - 1; i >= 0; i--) {
            const c = activeP.hand[i];
            if (!c || c.type !== "Flash" || !canAIAffordFlash(activeP, c)) continue;
            const cls = classifyFlashCard(c);
            if (!cls.isNonCombatDamage) continue;
            const gCost = Number(c.goldCost) || 0;
            if (gCost > 0 && minReactiveGold > 0 && (activeP.gold - gCost) < minReactiveGold && !stageInfo.isLethalMode) continue;
            await playFlashCard(activeP, i);
            break;
          }
        }
      }

      // Play Charge / Mana Flash if 1 Charge unlocks an attacker for this Combat Phase
      if ((profile.useGenericFlashOffense || 0) > 0) {
        for (let i = activeP.hand.length - 1; i >= 0; i--) {
          const c = activeP.hand[i];
          if (!c || c.type !== "Flash" || !canAIAffordFlash(activeP, c)) continue;
          const cls = classifyFlashCard(c);
          if (!(c.id === "mana_potion" || cls.isCharge || cls.isMana) || cls.isDamage || cls.isEvasion || cls.isHeal) continue;
          const gCost = Number(c.goldCost) || 0;
          if (gCost > 0 && minReactiveGold > 0 && (activeP.gold - gCost) < minReactiveGold && !stageInfo.isLethalMode) continue;
          const oneChargeAway = [
            ...activeP.battleZone.filter(u => u && !u.isExhausted),
            ...activeP.bench.filter(u => u && !u.isExhausted && checkKeyword(u, activeP, "canStrikeFromBench")),
            ...(!activeP.hero.isExhausted ? activeP.skills.filter(s => s !== null) : [])
          ].some(u => ((u.chargeReq || 1) - (u.charge || 0)) === 1);
          if (oneChargeAway && Math.random() < profile.useGenericFlashOffense) {
            await playFlashCard(activeP, i);
          }
        }
      }

      await aiTryActivateAbilities(activeP, "COMBAT", diff);
      if (gameState.strikesUsed >= (gameState.maxStrikes || 3)) { setTimeout(() => advancePhase(true), 600); return; }

      // Gather all ready attackers (Allies, Bench Allies with canStrikeFromBench, & Skills)
      let attackers = [];
      if (!activeP.hero.isExhausted) {
          activeP.skills.forEach((s, idx) => { if (s && s.charge >= s.chargeReq) attackers.push({ type: 'skill', slot: idx, card: s, playerIndex: activeP.index }); });
      }
      if (isTeamsMode()) {
          const tmIdx = getTeammateIndex(activeP.index);
          const tm = gameState.players[tmIdx];
          if (tm && tm.isAI && !tm.isEliminated && !tm.hero.isExhausted) {
              tm.skills.forEach((s, idx) => { if (s && s.charge >= s.chargeReq) attackers.push({ type: 'skill', slot: idx, card: s, playerIndex: tm.index }); });
          }
      }
      activeP.battleZone.forEach((u, idx) => {
          if (u && !u.isExhausted && u.charge >= u.chargeReq) attackers.push({ type: 'ally', slot: idx, card: u, playerIndex: u.ownerIndex !== undefined ? u.ownerIndex : activeP.index });
      });
      activeP.bench.forEach((u, idx) => {
          const canBenchStrike = u && checkKeyword(u, activeP, "canStrikeFromBench");
          if (u && canBenchStrike && !u.isExhausted && u.charge >= (u.chargeReq || 1)) attackers.push({ type: 'bench_ally', slot: idx, card: u, playerIndex: u.ownerIndex !== undefined ? u.ownerIndex : activeP.index });
      });

      if (attackers.length > 0) {
          // Generic Combat Flash offense & buffs scaled by profile.useGenericFlashOffense
          if ((profile.useGenericFlashOffense || 0) > 0) {
            for (let i = activeP.hand.length - 1; i >= 0; i--) {
              const c = activeP.hand[i];
              if (!c || c.type !== "Flash" || !canAIAffordFlash(activeP, c) || c.id === "mana_potion") continue;
              const cls = classifyFlashCard(c);
              if (cls.isEvasion) continue;
              const gCost = Number(c.goldCost) || 0;
              const allEnemies = [...opp.battleZone, ...opp.bench].filter(Boolean);
              const isImmediateFinish = cls.isDamage && (opp.hero.currentHealth <= cls.maxDmg || allEnemies.some(u => u.currentHealth <= cls.maxDmg));
              if (gCost > 0 && minReactiveGold > 0 && (activeP.gold - gCost) < minReactiveGold && !stageInfo.isLethalMode && !isImmediateFinish) {
                continue;
              }
              if (Math.random() > profile.useGenericFlashOffense) continue;

              if (c.id === "potion_of_vigor") {
                await playFlashCard(activeP, i);
              } else if (c.id === "tavern_draught") {
                if (attackers.some(a => a.card.attackType === "Melee")) await playFlashCard(activeP, i);
              } else if (c.id === "favars_elixir") {
                const hasMageAttacker = attackers.some(a => {
                  const u = a.type === 'skill' ? activeP.hero : a.card;
                  return u.heroClass === "Mage" || u.unitClass === "Mage";
                });
                if (hasMageAttacker && activeP.hero.currentHealth <= 18) await playFlashCard(activeP, i);
              } else if (cls.isDamage && (isImmediateFinish || stageInfo.isLethalMode)) {
                await playFlashCard(activeP, i);
              } else if (cls.isBuff && !cls.isHeal) {
                await playFlashCard(activeP, i);
              }
            }
          }

          const nextStrikeNum = gameState.strikesUsed + 1;
          const strikesRemaining = (gameState.maxStrikes || 3) - gameState.strikesUsed;

          const getStrikeTriggerVal = (card) => {
              const ab = card.mechanics?.passiveAbilities?.find(a => a.condition?.type === "strikeCount");
              return ab ? ab.condition.value : null;
          };
          const hasHeroStrike1Trigger = (att, pObj) => {
              return att.type === 'skill' && Boolean(pObj?.hero?.mechanics?.passiveAbilities?.some(a => a.condition?.type === "strikeCount" && a.condition?.value === 1));
          };
          const isMultiAttacker = (att, pObj) => {
              return att.card.strikeType === "Multi" || checkKeyword(att.card, pObj, "multiStrike") || (att.type === 'skill' && pObj?.hero && checkKeyword(pObj.hero, pObj, "multiStrike"));
          };
          const canMultiRepeat = (att, pObj) => {
              if (!isMultiAttacker(att, pObj)) return false;
              const depletes = (att.card.name === "Tsunami" || att.card.id === "Skill_Tsunami" || att.card.id === "skill_tsunami") ||
                (att.card.text || att.card.abilities || "").toLowerCase().includes("deplete 1 charge");
              return !depletes || (att.card.charge || 0) >= (att.card.chargeReq || 1) + 1;
          };

          // Evaluate optimal target & risk metrics for any candidate attacker
          const evaluateAttackerTarget = (att) => {
              const atkP = gameState.players[att.playerIndex !== undefined ? att.playerIndex : activeP.index] || activeP;
              const aUnit = (att.type === 'skill') ? atkP.hero : att.card;
              const expDmg = estimateCardExpectedDamage(att.card, atkP);
              const isRanged = att.card.attackType === "Ranged";
              const bzEmpty = opp.battleZone.every(s => s === null);
              const hasOverreach = checkKeyword(att.card, atkP, "overreach") || checkKeyword(aUnit, atkP, "overreach");
              const accProb = isRanged ? calculateAccuracyProbability(att.card, atkP) : 1.0;

              let tType = 'bz'; let tSlot = 0; let tUnit = opp.hero;
              let breakthroughHeroLethal = false;

              if (!isRanged) {
                  if (bzEmpty) {
                      tType = 'hero'; tUnit = opp.hero;
                  } else if (hasOverreach) {
                      const vIdx = opp.battleZone.findIndex(s => s !== null);
                      const vanguard = opp.battleZone[vIdx];
                      const netHero = getEffectiveNetDamage(att.card, atkP, opp.hero, opp);
                      const netVan = vanguard ? getEffectiveNetDamage(att.card, atkP, vanguard, opp) : 0;
                      if (diff === "EASY") {
                          if (Math.random() > 0.5) { tSlot = vIdx; tUnit = vanguard; tType = 'bz'; }
                          else { tType = 'hero'; tUnit = opp.hero; }
                      } else if (stageInfo.isLethalMode || opp.hero.currentHealth <= Math.max(10, netHero * 2)) {
                          tType = 'hero'; tUnit = opp.hero;
                      } else if (atkP.hero.currentHealth >= 15 && vanguard && netVan >= vanguard.currentHealth && (vanguard.charge || 0) >= (vanguard.chargeReq || 1)) {
                          tSlot = vIdx; tUnit = vanguard; tType = 'bz';
                      } else {
                          tType = 'hero'; tUnit = opp.hero;
                      }
                  } else {
                      tSlot = opp.battleZone.findIndex(s => s !== null);
                      tUnit = opp.battleZone[tSlot] || opp.hero;
                      if (!opp.battleZone[tSlot]) tType = 'hero';
                  }
              } else {
                  let validTargets = [];
                  if ((bzEmpty || hasOverreach) && !checkKeyword(opp.hero, opp, "protectionFromRanged")) validTargets.push({ t: 'hero', s: 0, u: opp.hero });
                  opp.battleZone.forEach((u, i) => { if (u && !checkKeyword(u, opp, "protectionFromRanged")) validTargets.push({ t: 'bz', s: i, u }); });
                  opp.bench.forEach((u, i) => { if (u && !checkKeyword(u, opp, "protectionFromRanged")) validTargets.push({ t: 'bench', s: i, u }); });

                  if (validTargets.length > 0) {
                      if (diff === "EASY" && Math.random() < 0.35) {
                          const choice = validTargets[Math.floor(Math.random() * validTargets.length)];
                          tType = choice.t; tSlot = choice.s; tUnit = choice.u;
                      } else {
                          const oppVanguardIndex = opp.battleZone.findIndex(s => s !== null);
                          validTargets.sort((a, b) => {
                              const scoreTarget = (cand) => {
                                  const u = cand.u;
                                  const isVanguard = (cand.t === 'bz' && cand.s === oppVanguardIndex);
                                  const uHP = u.currentHealth;
                                  const netDmg = getEffectiveNetDamage(att.card, atkP, u, opp);
                                  const lethal = netDmg >= uHP;
                                  if (cand.t === 'hero') {
                                      if (uHP <= netDmg) return 2000;
                                      const lowHpFocus = (diff === "HARD" && uHP <= 12) ? 45 : 0;
                                      return (70 + (30 - uHP) + lowHpFocus) * accProb;
                                  }
                                  if (isVanguard) {
                                      let bt = 0;
                                      if (lethal) {
                                          const rawExcess = netDmg - uHP;
                                          const isPierce = checkKeyword(att.card, atkP, "piercing") || (att.type === 'skill' && checkKeyword(atkP.hero, atkP, "piercing"));
                                          const heroPierceProof = checkKeyword(opp.hero, opp, "pierceProof");
                                          const hDef = (isPierce && !heroPierceProof) ? 0 : (getStat(opp.hero, 'defense', opp) || 0);
                                          bt = Math.max(0, rawExcess - hDef);
                                      }
                                      let s = 50 + (lethal ? 60 : netDmg * 8) + (bt * 25);
                                      if (bt >= opp.hero.currentHealth) return 1950;
                                      return s * accProb;
                                  }
                                  let s = 30;
                                  if (lethal) {
                                      s += 55 + (u.manaCost || 2) * 5;
                                      if ((u.charge || 0) >= (u.chargeReq || 1)) s += 25;
                                      if (u.mechanics?.activatedAbilities?.length || u.mechanics?.staticModifiers?.length) s += 20;
                                      const wastedDmg = Math.max(0, netDmg - uHP);
                                      if (wastedDmg >= 3) s -= wastedDmg * 12;
                                  } else {
                                      s += netDmg * 5;
                                  }
                                  if (u.attackType === "Melee" || u.isExhausted || (u.charge || 0) < (u.chargeReq || 1)) s += 20;
                                  return s * accProb;
                              };
                              return scoreTarget(b) - scoreTarget(a);
                          });
                          const choice = validTargets[0];
                          tType = choice.t; tSlot = choice.s; tUnit = choice.u;
                      }
                  } else {
                      return { targetType: 'hero', targetSlot: 0, targetUnit: opp.hero, netDmg: 0, counterThreat: 0, worstCaseHeroCounter: 0, expDmg: 0, accProb: 0, isHeroLethal: false, isUnitKill: false, wouldKillHero: false, isNearHeroDeath: false, isSuicidalAlly: false, isZeroDmg: true, hasValidTarget: false };
                  }
              }

              const netDmg = getEffectiveNetDamage(att.card, atkP, tUnit, opp);
              if (tType === 'bz' && tUnit !== opp.hero && netDmg > tUnit.currentHealth) {
                  const isPierce = checkKeyword(att.card, atkP, "piercing") || (att.type === 'skill' && checkKeyword(atkP.hero, atkP, "piercing"));
                  const heroPierceProof = checkKeyword(opp.hero, opp, "pierceProof");
                  const hDef = (isPierce && !heroPierceProof) ? 0 : (getStat(opp.hero, 'defense', opp) || 0);
                  if (Math.max(0, (netDmg - tUnit.currentHealth) - hDef) >= opp.hero.currentHealth) breakthroughHeroLethal = true;
              }
              const counterThreat = getAIUnitCounterThreat(tUnit, opp, att.card, atkP);
              const directMaxCounter = getAIUnitCounterThreat(tUnit, opp, att.card, atkP, true);
              const heroInterveneMaxCounter = (att.type === 'skill' && tType !== 'hero' && opp.hero && !opp.hero.isExhausted)
                ? getAIUnitCounterThreat(opp.hero, opp, att.card, atkP, true)
                : 0;
              const worstCaseHeroCounter = Math.max(directMaxCounter, heroInterveneMaxCounter);
              const isHeroLethal = (tType === 'hero' && netDmg >= opp.hero.currentHealth) || breakthroughHeroLethal;
              const isUnitKill = (tType !== 'hero' && tUnit !== opp.hero && netDmg >= tUnit.currentHealth);
              const wouldKillHero = (att.type === 'skill' && worstCaseHeroCounter >= atkP.hero.currentHealth && !isHeroLethal);
              const isNearHeroDeath = (att.type === 'skill' && !isHeroLethal && worstCaseHeroCounter > 0 && (atkP.hero.currentHealth - worstCaseHeroCounter) <= 2);
              const canTwoStrikeKillTarget = (tType === 'bz' && tUnit !== opp.hero && strikesRemaining >= 2 && netDmg > 0 && attackers.some(other => {
                if (other === att) return false;
                const oP = gameState.players[other.playerIndex ?? activeP.index] || activeP;
                return getEffectiveNetDamage(other.card, oP, tUnit, opp) >= (tUnit.currentHealth - netDmg);
              }));
              const isWorthwhileHeroChip = (tType === 'hero' && netDmg >= 3 && (opp.hero.currentHealth <= 15 || netDmg >= (att.card.manaCost || 2)));
              const hasBoardAdvantageTrade = (netDmg > 0 && atkP.battleZone.filter(Boolean).length >= 3 && (att.card.manaCost || 0) <= 3);
              const isSuicidalAlly = (att.type !== 'skill' && !isHeroLethal && !isUnitKill && !canTwoStrikeKillTarget && !isWorthwhileHeroChip && !hasBoardAdvantageTrade && counterThreat >= att.card.currentHealth && (att.card.manaCost || 0) >= 2 && !(stageInfo.isLethalMode && netDmg > 0));
              const isZeroDmg = (netDmg <= 0 && !stageInfo.isLethalMode);

              return { targetType: tType, targetSlot: tSlot, targetUnit: tUnit, netDmg, counterThreat, worstCaseHeroCounter, expDmg, accProb, isHeroLethal, isUnitKill, wouldKillHero, isNearHeroDeath, isSuicidalAlly, isZeroDmg, hasValidTarget: true };
          };

          // Precompute per-Hero ready Multi-Strike & top Skill scores
          const heroSkillMeta = {};
          attackers.filter(a => a.type === 'skill').forEach(a => {
              const pIdx = a.playerIndex !== undefined ? a.playerIndex : activeP.index;
              const pObj = gameState.players[pIdx] || activeP;
              if (!heroSkillMeta[pIdx]) heroSkillMeta[pIdx] = { hasMultiSkill: false, bestSkillVal: -999 };
              if (isMultiAttacker(a, pObj)) heroSkillMeta[pIdx].hasMultiSkill = true;
              const sVal = scoreAISkillValue(a.card, pObj, opp);
              if (sVal > heroSkillMeta[pIdx].bestSkillVal) heroSkillMeta[pIdx].bestSkillVal = sVal;
          });

          const oppVanguardIdx = opp.battleZone.findIndex(s => s !== null);
          const hasVanguard = (oppVanguardIdx !== -1);
          let chosenScheme = null;

          // --- Tactical Strike Scheming (Multi-Strike Sequencing, Breakthrough & 3-Strike Lethal) ---
          if (strikesRemaining >= 2 && (attackers.length >= 2 || attackers.some(a => canMultiRepeat(a, gameState.players[a.playerIndex ?? activeP.index] || activeP)))) {
              const vanguard = hasVanguard ? opp.battleZone[oppVanguardIdx] : null;
              const vHP = vanguard ? vanguard.currentHealth : 0;
              let schemes = [];

              for (let i = 0; i < attackers.length; i++) {
                  const att1 = attackers[i];
                  const att1P = gameState.players[att1.playerIndex ?? activeP.index] || activeP;
                  const att1Multi = isMultiAttacker(att1, att1P);
                  const att1CanRepeat = canMultiRepeat(att1, att1P);
                  const eval1 = evaluateAttackerTarget(att1);
                  if (eval1.hasValidTarget === false) continue;
                  if (eval1.wouldKillHero) continue;
                  if (eval1.isZeroDmg && !(nextStrikeNum === 1 && hasHeroStrike1Trigger(att1, att1P))) continue;

                  const att1Trig = getStrikeTriggerVal(att1.card);
                  if (att1Trig && att1Trig > nextStrikeNum) continue;

                  for (let j = 0; j < attackers.length; j++) {
                      if (i === j && !att1CanRepeat) continue;
                      const att2 = attackers[j];
                      const att2P = gameState.players[att2.playerIndex ?? activeP.index] || activeP;
                      if (att1.type === 'skill' && att2.type === 'skill' && (att1.playerIndex ?? activeP.index) === (att2.playerIndex ?? activeP.index) && !att1Multi) {
                          continue; // Single-Strike Hero Skill exhausts Hero, blocking att2 Hero Skill!
                      }

                      const dmg1ToTarget = hasVanguard ? getEffectiveNetDamage(att1.card, att1P, vanguard, opp) : getEffectiveNetDamage(att1.card, att1P, opp.hero, opp);
                      const dmg2ToVan = hasVanguard ? getEffectiveNetDamage(att2.card, att2P, vanguard, opp) : getEffectiveNetDamage(att2.card, att2P, opp.hero, opp);
                      const att1HeroDmg = getEffectiveNetDamage(att1.card, att1P, opp.hero, opp);
                      const att2HeroDmg = getEffectiveNetDamage(att2.card, att2P, opp.hero, opp);
                      const att2Power = getStat((att2.type === 'skill' ? att2P.hero : att2.card), 'power', att2P) || 0;
                      const att2Trig = getStrikeTriggerVal(att2.card);
                      const att2MatchesNext = (att2Trig === nextStrikeNum + 1);
                      const strike1Bonus = (nextStrikeNum === 1 && hasHeroStrike1Trigger(att1, att1P)) ? 35 : 0;

                      // Penalize blowing a Single-Strike Hero Skill on Strike 1/2 when that Hero has a Multi-Strike Skill ready
                      let singleExhaustPenalty = 0;
                      if (att1.type === 'skill' && !att1Multi && heroSkillMeta[att1P.index]?.hasMultiSkill && att1HeroDmg < opp.hero.currentHealth) {
                          singleExhaustPenalty = 120 * (profile.multiBeforeSingleSkill || 1);
                      }
                      // Never delay a high-impact Multi-Strike attacker (e.g. Iceshard Barrage) behind a weak Single-Strike unit (e.g. Gladeweaver) unless clearing for immediate Hero lethal
                      const att2Multi = isMultiAttacker(att2, att2P);
                      const att1Exp = estimateCardExpectedDamage(att1.card, att1P);
                      const att2Exp = estimateCardExpectedDamage(att2.card, att2P);
                      let multiDelayPenalty = 0;
                      if (!att1Multi && att2Multi && (att2Exp >= 4 || att2.type === 'skill') && att2Exp > att1Exp && att1HeroDmg < opp.hero.currentHealth) {
                          multiDelayPenalty = 150 * (profile.multiBeforeSingleSkill || 1);
                      }
                      const multiLeadBonus = att1Multi ? (att1.type === 'skill' ? 75 : 40) : 0;

                      if (stageInfo.isLethalMode && (!hasVanguard || (dmg1ToTarget + dmg2ToVan >= vHP && (att1HeroDmg + att2HeroDmg - vHP) >= opp.hero.currentHealth) || (!hasVanguard && att1HeroDmg + att2HeroDmg >= opp.hero.currentHealth))) {
                          const score = 260 + att1HeroDmg * 10 + att2HeroDmg * 12 + strike1Bonus + multiLeadBonus - singleExhaustPenalty - (multiDelayPenalty * 0.4);
                          schemes.push({ att1, att2, type: 'LETHAL_CLOSEOUT', score });
                      }

                      if (hasVanguard && dmg1ToTarget >= vHP) {
                          const isAtt2Heavier = att2Exp >= att1Exp;
                          // Penalize wasting excess overkill on Vanguard when att2 can also clear it with less waste
                          const overkill1 = Math.max(0, dmg1ToTarget - vHP);
                          const overkill2 = Math.max(0, dmg2ToVan - vHP);
                          const overkillWastePenalty = (diff === "HARD" && dmg2ToVan >= vHP && overkill1 > overkill2) ? (overkill1 - overkill2) * 14 : 0;
                          const score = 170 + (att2HeroDmg * 15) + (att2Power * 12) + multiLeadBonus + (isAtt2Heavier ? 25 : 0) + strike1Bonus - singleExhaustPenalty - multiDelayPenalty - overkillWastePenalty;
                          schemes.push({ att1, att2, type: 'CLEAR_THEN_HERO', score });
                      }

                      if (hasVanguard && dmg1ToTarget > 0 && dmg1ToTarget < vHP && (vHP - dmg1ToTarget) <= 4) {
                          const remHP = vHP - dmg1ToTarget;
                          if (dmg2ToVan > remHP || att2MatchesNext) {
                              const rawBT = dmg2ToVan - remHP;
                              const isP2 = checkKeyword(att2.card, att2P, "piercing") || (att2.type === 'skill' && checkKeyword(att2P.hero, att2P, "piercing"));
                              const hPP = checkKeyword(opp.hero, opp, "pierceProof");
                              const heroD = (isP2 && !hPP) ? 0 : (getStat(opp.hero, 'defense', opp) || 0);
                              const projectedBreakthrough = Math.max(0, rawBT - heroD);
                              const score = 145 + (projectedBreakthrough * 22) + (att2Power * 12) + (att2MatchesNext ? 25 : 0) + strike1Bonus + multiLeadBonus - singleExhaustPenalty - multiDelayPenalty;
                              schemes.push({ att1, att2, type: 'BREAKTHROUGH_SETUP', score });
                          }
                      }

                      if (att2MatchesNext || strike1Bonus > 0) {
                          const score = 100 + dmg1ToTarget + dmg2ToVan + (att2MatchesNext ? 25 : 0) + strike1Bonus + multiLeadBonus - singleExhaustPenalty - multiDelayPenalty;
                          schemes.push({ att1, att2, type: 'STRIKE_TRIGGER', score });
                      }
                  }
              }

              if (schemes.length > 0) {
                  schemes.sort((a, b) => b.score - a.score);
                  if (Math.random() < (profile.schemeChance ?? 0.75)) {
                      chosenScheme = schemes[0];
                  }
              }
          }

          // Unified General Attacker Scoring (Hard, Medium, Easy scaled by AI_DIFFICULTY_PROFILE)
          const evalCache = new Map();
          const getCachedEval = (att) => {
              if (!evalCache.has(att)) evalCache.set(att, evaluateAttackerTarget(att));
              return evalCache.get(att);
          };

          const scoredAttackers = attackers.map(att => {
              const atkP = gameState.players[att.playerIndex ?? activeP.index] || activeP;
              const ev = getCachedEval(att);
              const isSkill = att.type === 'skill';
              const isMulti = isMultiAttacker(att, atkP);
              let score = isSkill ? scoreAISkillValue(att.card, atkP, opp) : (ev.netDmg * 3 + ev.expDmg * 1.5);

              if (ev.isHeroLethal) score += 500;
              if (ev.isUnitKill) score += 45;
              if (ev.isZeroDmg) score -= 100;
              if (ev.isNearHeroDeath && (profile.avoidSuicidalStrikes || 0) >= 0.85) score -= 160;

              if (strikesRemaining >= 2 && isMulti) {
                  score += (isSkill ? 55 : 30) * (profile.skillTierStrictness || 1);
              }

              if (isSkill) {
                  const meta = heroSkillMeta[atkP.index];
                  if (meta) {
                      const sVal = scoreAISkillValue(att.card, atkP, opp);
                      if (sVal < meta.bestSkillVal - 15 && !ev.isHeroLethal) {
                          score -= 60 * (profile.skillTierStrictness || 1);
                      }
                      if (strikesRemaining >= 2 && meta.hasMultiSkill && !ev.isHeroLethal) {
                          if (!isMulti && Math.random() < (profile.multiBeforeSingleSkill || 0)) {
                              score -= 85; // Prevent Single-Strike Skill from exhausting Hero before Multi-Strike Skill!
                          } else if (isMulti) {
                              score += 40;
                          }
                      }
                  }
                  if (nextStrikeNum === 1 && hasHeroStrike1Trigger(att, atkP)) {
                      score += 35; // Irith Goldenthorn Strike 1 trigger
                  }
              }

              // Non-skill Ranged units still respect low-accuracy weighting; Skills already weight accuracy in scoreAISkillValue
              if (att.card.attackType === "Ranged") {
                  if (diff === "HARD" && ev.accProb < 0.50) score *= 0.4;
                  else if (!isSkill) score *= ev.accProb;
              }

              const strikeTrig = getStrikeTriggerVal(att.card);
              if (strikeTrig === nextStrikeNum) {
                  score += 30;
              } else if (strikeTrig && strikeTrig > nextStrikeNum && attackers.length > 1) {
                  score -= 25;
              }

              if (nextStrikeNum >= 2 && hasVanguard && opp.battleZone[oppVanguardIdx].currentHealth <= 4) {
                  score += Math.max(0, score * 0.45);
              }

              score += (Math.random() - 0.5) * 28 * (1 - (profile.skillTierStrictness || 1));
              return { att, score, ev };
          });
          scoredAttackers.sort((a, b) => b.score - a.score);

          // Candidate selection with voluntary early Combat stop on 0-damage or suicidal non-lethal attacks
          const orderedCandidates = [];
          if (chosenScheme && chosenScheme.att1) orderedCandidates.push(chosenScheme.att1);
          scoredAttackers.forEach(item => {
              if (!orderedCandidates.includes(item.att)) orderedCandidates.push(item.att);
          });

          let aInfo = null;
          let chosenEval = null;
          for (const cand of orderedCandidates) {
              const atkP = gameState.players[cand.playerIndex ?? activeP.index] || activeP;
              const ev = getCachedEval(cand);
              const allowStrike1 = (nextStrikeNum === 1 && hasHeroStrike1Trigger(cand, atkP));
              const isSchemeLead = Boolean(chosenScheme && cand === chosenScheme.att1);
              if (ev.isZeroDmg && !allowStrike1 && Math.random() < (profile.avoidZeroDmgStrikes || 0)) continue;
              if (ev.wouldKillHero && (profile.avoidSuicidalStrikes || 0) > 0) continue;
              if (ev.isSuicidalAlly && !isSchemeLead && Math.random() < (profile.avoidSuicidalStrikes || 0)) continue;
              aInfo = cand;
              chosenEval = ev;
              break;
          }

          if (!aInfo) {
              addLogEntry(`<span style="color:#f59e0b; font-weight:bold;">[AI TACTIC]</span> ${activeP.name} holds remaining Strikes to avoid unprofitable or suicidal trades.`);
              setTimeout(() => advancePhase(true), 600);
              return;
          }

          if (chosenScheme && aInfo === chosenScheme.att1) {
              if (chosenScheme.type === 'CLEAR_THEN_HERO') {
                  addLogEntry(`<span style="color:#a855f7; font-weight:bold;">[AI TACTIC]</span> ${activeP.name} sequences strikes: clearing Vanguard with <strong>${chosenScheme.att1.card.name}</strong> to unleash a Direct Assault with <strong>${chosenScheme.att2.card.name}</strong>!`);
              } else if (chosenScheme.type === 'BREAKTHROUGH_SETUP') {
                  addLogEntry(`<span style="color:#a855f7; font-weight:bold;">[AI TACTIC]</span> ${activeP.name} sequences strikes: softening Vanguard with <strong>${chosenScheme.att1.card.name}</strong> for a devastating Breakthrough with <strong>${chosenScheme.att2.card.name}</strong>!`);
              } else if (chosenScheme.type === 'LETHAL_CLOSEOUT') {
                  addLogEntry(`<span style="color:#ef4444; font-weight:bold;">[AI LETHAL]</span> ${activeP.name} initiates a 3-Strike lethal sequence with <strong>${chosenScheme.att1.card.name}</strong>!`);
              }
          }

          if (aInfo.playerIndex === undefined) aInfo.playerIndex = activeP.index;
          const atkPlayer = gameState.players[aInfo.playerIndex] || activeP;
          let aUnit = (aInfo.type === 'skill') ? atkPlayer.hero : aInfo.card;
          aInfo.activeWeapons = (aUnit.equipment || []).filter(eq => {
              const isWeapon = Boolean(eq.attack || (eq.rangedAttack !== undefined && Number(eq.rangedAttack) > 0) || eq.powerModifier || (eq.equipmentType && eq.equipmentType.includes("Weapon")));
              const eqAtkType = eq.attackType || (eq.rangedAttack !== undefined ? "Ranged" : "Melee");
              const reqWCharge = (eq.chargeReq !== undefined && Number(eq.chargeReq) > 0) ? Number(eq.chargeReq) : 1;
              return isWeapon && (!eqAtkType || eqAtkType === aInfo.card.attackType) && (eq.charge || 0) >= reqWCharge;
          });
          gameState.selectedAttacker = aInfo;

          const targetType = chosenEval.targetType;
          const targetSlot = chosenEval.targetSlot;
          const targetUnit = chosenEval.targetUnit;

          if (isFFAMode() && opp.index !== getLocalPlayerIndex()) {
            gameState.viewedOpponentIndex = opp.index;
            renderAll();
          }
          await promptDefenderDeclarationAsync(gameState.selectedAttacker, opp, targetType, targetSlot, targetUnit);
      } else { 
          setTimeout(() => advancePhase(true), 600); 
      }

    } else if (PHASES[gameState.currentPhaseIndex] === "END") {
      // End Phase Smart Trading for Gold while protecting core Flashes, sequential Skills, and needed Equipment
      const tradeAIPlayers = [activeP];
      if (isTeamsMode()) {
        const tmIdx = getTeammateIndex(activeP.index);
        const tm = gameState.players[tmIdx];
        if (tm && tm.isAI && !tm.isEliminated) tradeAIPlayers.push(tm);
      }
      for (const tp of tradeAIPlayers) {
        const alreadyTraded = isTeamsMode() ? tp.tradedThisTurn : gameState.tradedThisTurn;
        if (!alreadyTraded) {
          const tradeCandidates = tp.hand
            .map((c, idx) => ({ c, idx, val: c.tradeValue || c.goldCost || 0 }))
            .filter(item => item.c.type !== "Ally" && item.val > 0);

          if (tradeCandidates.length > 0) {
            const reactiveFlashCount = tp.hand.filter(h => {
              if (!h || h.type !== "Flash") return false;
              const hCls = classifyFlashCard(h);
              return hCls.isHeal || hCls.isEvasion;
            }).length;

            const scoredTrades = tradeCandidates.map(item => {
              const c = item.c;
              let expendability = 0;
              if (c.type === "Skill") {
                const lvl = c.skillLevel || 1;
                const slotIdx = lvl - 1;
                const sameLvlCount = tp.hand.filter(h => h.type === "Skill" && h.skillLevel === c.skillLevel).length;
                if (tp.skills[slotIdx] !== null) expendability += 100;
                if (sameLvlCount > 1) expendability += 80;
                if (lvl === 3 && !tp.skills[0] && !tp.skills[1] && !tp.hand.some(h => h.type === "Skill" && (h.skillLevel || 1) === 2)) {
                  expendability += 45;
                } else if (profile.smartTradingProtection && tp.skills[slotIdx] === null && sameLvlCount === 1) {
                  const hasPrevReady = lvl === 1 || tp.skills[slotIdx - 1] !== null || tp.hand.some(h => h && h.type === "Skill" && (h.skillLevel || 1) === lvl - 1);
                  if (hasPrevReady) expendability -= 70;
                }
              } else if (c.type === "Synergy") {
                const alreadyActive = tp.synergies.some(s => s && s.id === c.id);
                const dupInHand = tp.hand.filter(h => h.id === c.id).length > 1;
                if (alreadyActive || dupInHand) expendability += 85;
              } else if (c.type === "Equipment") {
                const dupEquipped = [tp.hero, ...tp.battleZone, ...tp.bench].some(u => u && (u.equipment || []).some(e => e.id === c.id));
                const dupInHand = tp.hand.filter(h => h.id === c.id).length > 1;
                if (dupEquipped || dupInHand) {
                  expendability += 75;
                } else if (profile.smartTradingProtection) {
                  const canEquipNow = [tp.hero, ...tp.battleZone, ...tp.bench].some(u => u && canUnitEquipCard(u, c));
                  if (canEquipNow) expendability -= 45;
                }
              } else if (c.type === "Flash" && profile.smartTradingProtection) {
                const cCls = classifyFlashCard(c);
                if ((cCls.isHeal || cCls.isEvasion) && reactiveFlashCount <= 1) {
                  expendability -= 90;
                }
              }
              const goldNeededInHand = tp.hand.some(h => h !== c && (h.goldCost || 0) > tp.gold);
              if (goldNeededInHand) expendability += 25;
              if (tp.hand.length >= 7) expendability += 20;

              return { ...item, score: expendability + item.val * 2 };
            });

            scoredTrades.sort((a, b) => b.score - a.score);
            const best = scoredTrades[0];
            const minThreshold = (diff === "EASY") ? 80 : 25;
            const hoardGoldSkip = Boolean(profile.smartTradingProtection && tp.gold >= 6 && tp.hand.length < 9 && best && best.score < 80);
            if (best && !hoardGoldSkip && best.score >= minThreshold && (diff !== "EASY" || Math.random() < 0.5)) {
              tp.hand.splice(best.idx, 1);
              tp.discard.push(best.c);
              tp.gold += best.val;
              tp.tradedThisTurn = true;
              if (!isTeamsMode()) gameState.tradedThisTurn = true;
              addLogEntry(`<strong>${tp.name}</strong> traded <strong>${best.c.name}</strong> for <strong style="color:var(--gold);">${best.val} Gold</strong>.`);
              if (typeof AudioManager !== 'undefined' && AudioManager.playGold) AudioManager.playGold();
              await triggerCardPlayShowcase(tp, best.c, `${tp.name.toUpperCase()} TRADED CARD`, `Traded ${best.c.name} for +${best.val} Gold`);
              renderAll();
              if (onlineSession.active && onlineSession.role === 'HOST') broadcastOnlineState();
            }
          }
        }
      }
      setTimeout(() => advancePhase(true), 800);
    }
  } catch (err) {
    console.error("Critical error in checkAIAction:", err);
    renderAll();
    setTimeout(() => advancePhase(true), 1000);
  }
  }, 800);
}

function triggerTradeAction() {
  const myIdx = getLocalPlayerIndex();
  if (!isPlayerActiveTurn(myIdx)) {
    showToast("It is not your turn!");
    return;
  }
  const p = gameState.players[myIdx]; 
  if (!p || p.isAI || p.isEliminated) return;
  if (PHASES[gameState.currentPhaseIndex] !== "END") { showToast("Trading is restricted to the End Phase!"); return; }
  const alreadyTraded = isTeamsMode() ? p.tradedThisTurn : gameState.tradedThisTurn;
  if (alreadyTraded) { showToast("Trade limit reached!"); return; }
  const tradeable = p.hand.map((c, idx) => ({ c, idx })).filter(item => item.c.type !== "Ally" && (item.c.tradeValue || item.c.goldCost));
  if (tradeable.length === 0) {
    showToast("No tradeable cards in hand.");
    return;
  }
  const actions = tradeable.map(item => {
    const val = item.c.tradeValue || item.c.goldCost || 2;
    return { text: item.c.name + " (Gain " + val + " Gold)", action: async () => {
        closeModal();
        if (onlineSession.active && onlineSession.role !== 'HOST') {
          sendOnlineBroadcast({
            type: 'CLIENT_ACTION',
            action: 'tradeCard',
            cardIndex: item.idx,
            playerIndex: myIdx
          });
          return;
        }
        p.hand.splice(item.idx, 1); p.discard.push(item.c); p.gold += val;
        p.tradedThisTurn = true;
        if (!isTeamsMode()) gameState.tradedThisTurn = true;
        addLogEntry(`${p.name} traded <strong>${item.c.name}</strong> for ${val} Gold.`);
        if (typeof AudioManager !== 'undefined' && AudioManager.playGold) AudioManager.playGold();
        await triggerCardPlayShowcase(p, item.c, `${p.name.toUpperCase()} TRADED CARD`, `Traded ${item.c.name} for +${val} Gold`);
        renderAll();
        if (typeof onTutorialAction === 'function') onTutorialAction('CARD_TRADED', { card: item.c, gold: val });
        if (onlineSession.active) broadcastOnlineState();
      }
    };
  });
  actions.push({ text: "Cancel", action: closeModal }); 
  showModal("Trade", "Discard 1 card to receive Gold Tokens:", actions);
}

window.runAITournament = async function(numGames = 12) {
  window.LOREFALL_SIM_FAST = true;
  const deckKeys = Object.keys(DECK_RECIPES || {}).length > 0 ? Object.keys(DECK_RECIPES) : Object.keys(BUILTIN_DECK_RECIPES || {});
  const results = [];
  const origSetTimeout = window.setTimeout;
  const origShowModal = window.showModal;
  let reportEl = document.getElementById('ai-tournament-report');
  if (!reportEl) {
    reportEl = document.createElement('pre');
    reportEl.id = 'ai-tournament-report';
    reportEl.style.cssText = 'position:fixed;inset:16px;z-index:99999;background:#090d16;color:#e2e8f0;border:2px solid #38bdf8;border-radius:12px;padding:16px;overflow:auto;font-size:12px;line-height:1.45;white-space:pre-wrap;';
    document.body.appendChild(reportEl);
  }
  reportEl.textContent = `Running ${numGames} AI-vs-AI games across decks: ${deckKeys.join(', ')}...`;

  // Speed up all AI phase/action timeouts during simulation
  window.setTimeout = function(fn, ms, ...args) {
    const fastMs = (typeof ms === 'number' && ms > 15) ? 5 : (ms || 0);
    return origSetTimeout.call(window, fn, fastMs, ...args);
  };

  try {
    for (let g = 0; g < numGames; g++) {
      const d1 = deckKeys[g % deckKeys.length];
      const d2 = deckKeys[(g + 1 + Math.floor(g / deckKeys.length)) % deckKeys.length];
      const p1Diff = (g % 2 === 0) ? 'HARD' : 'MEDIUM';
      const p2Diff = (g % 2 === 0) ? 'MEDIUM' : 'HARD';

      gameState.gameMode = 'AI';
      gameState.aiDifficulty = 'HARD';
      gameState.multiplayerType = '1V1';
      gameState.isPreMatchSetup = false;
      gameState.gameOver = false;
      gameState.turnNumber = 1;
      gameState.firstPlayerIndex = g % 2;
      gameState.activePlayerIndex = gameState.firstPlayerIndex;
      gameState.currentPhaseIndex = 0;
      gameState.strikesUsed = 0;
      gameState.maxStrikes = 3;
      gameState.skillLearnedThisTurn = false;
      gameState.tradedThisTurn = false;

      const p1 = createPlayer(0, `AI-1 (${p1Diff})`, d1, true);
      const p2 = createPlayer(1, `AI-2 (${p2Diff})`, d2, true);
      p1.aiDifficultyOverride = p1Diff;
      p2.aiDifficultyOverride = p2Diff;
      gameState.players = [p1, p2];
      drawCardsRaw(p1, 8);
      drawCardsRaw(p2, 8);
      runScoutPhase(p1);
      runScoutPhase(p2);

      let winnerIdx = null;
      window.showModal = (title, body, actions) => {
        if (gameState.gameOver && title && /VICTORY|GAME OVER/i.test(title)) {
          const p0Dead = !p1.hero || p1.hero.currentHealth <= 0 || p1.isEliminated;
          const p1Dead = !p2.hero || p2.hero.currentHealth <= 0 || p2.isEliminated;
          if (p0Dead && !p1Dead) winnerIdx = 1;
          else if (p1Dead && !p0Dead) winnerIdx = 0;
          else if (String(body).includes('AI-1')) winnerIdx = 0;
          else if (String(body).includes('AI-2')) winnerIdx = 1;
        }
      };

      const menuEl = document.getElementById('menu-screen');
      const gameEl = document.getElementById('game-screen');
      if (menuEl) menuEl.classList.remove('active');
      if (gameEl) gameEl.classList.add('active');

      await runManaPhase();

      const startWait = Date.now();
      while (!gameState.gameOver && (gameState.turnNumber || 1) <= 22 && (Date.now() - startWait) < 12000) {
        await new Promise(r => origSetTimeout(r, 40));
      }
      if (winnerIdx === null && gameState.gameOver) {
        winnerIdx = (p1.hero.currentHealth > p2.hero.currentHealth) ? 0 : 1;
      }

      const p1Skills = p1.skills.filter(Boolean).length;
      const p2Skills = p2.skills.filter(Boolean).length;
      const p1Allies = p1.battleZone.filter(Boolean).length + p1.bench.filter(Boolean).length;
      const p2Allies = p2.battleZone.filter(Boolean).length + p2.bench.filter(Boolean).length;
      const p1Eq = (p1.hero.equipment || []).length;
      const p2Eq = (p2.hero.equipment || []).length;

      results.push({
        game: g + 1,
        d1, d2, p1Diff, p2Diff,
        first: gameState.firstPlayerIndex,
        turns: gameState.turnNumber,
        winnerIdx,
        winDiff: winnerIdx === 0 ? p1Diff : (winnerIdx === 1 ? p2Diff : 'TIMEOUT'),
        winDeck: winnerIdx === 0 ? d1 : (winnerIdx === 1 ? d2 : 'TIMEOUT'),
        p1HP: p1.hero.currentHealth,
        p2HP: p2.hero.currentHealth,
        p1Skills, p2Skills, p1Allies, p2Allies, p1Eq, p2Eq
      });
      reportEl.textContent = `Completed ${g + 1}/${numGames} games... (Last: ${d1}[${p1Diff}] vs ${d2}[${p2Diff}] -> ${winnerIdx === 0 ? d1 : (winnerIdx === 1 ? d2 : 'TIMEOUT')} in ${gameState.turnNumber} turns)`;
    }
  } finally {
    window.setTimeout = origSetTimeout;
    window.showModal = origShowModal;
  }

  const finished = results.filter(r => r.winnerIdx !== null);
  const hardWins = finished.filter(r => r.winDiff === 'HARD').length;
  const medWins = finished.filter(r => r.winDiff === 'MEDIUM').length;
  const firstWins = finished.filter(r => r.winnerIdx === r.first).length;
  const avgTurns = finished.length ? (finished.reduce((s, r) => s + r.turns, 0) / finished.length).toFixed(1) : 'N/A';

  const deckStats = {};
  results.forEach(r => {
    [r.d1, r.d2].forEach(d => { if (!deckStats[d]) deckStats[d] = { games: 0, wins: 0 }; deckStats[d].games++; });
    if (r.winDeck !== 'TIMEOUT' && deckStats[r.winDeck]) deckStats[r.winDeck].wins++;
  });

  const winSkills = finished.reduce((s, r) => s + (r.winnerIdx === 0 ? r.p1Skills : r.p2Skills), 0);
  const loseSkills = finished.reduce((s, r) => s + (r.winnerIdx === 0 ? r.p2Skills : r.p1Skills), 0);
  const winEq = finished.reduce((s, r) => s + (r.winnerIdx === 0 ? r.p1Eq : r.p2Eq), 0);
  const loseEq = finished.reduce((s, r) => s + (r.winnerIdx === 0 ? r.p2Eq : r.p1Eq), 0);

  const summary = {
    totalGames: results.length,
    completedGames: finished.length,
    timeouts: results.length - finished.length,
    hardWins,
    mediumWins: medWins,
    hardWinRate: finished.length ? `${Math.round((hardWins / finished.length) * 100)}%` : 'N/A',
    firstPlayerWinRate: finished.length ? `${Math.round((firstWins / finished.length) * 100)}%` : 'N/A',
    avgTurns,
    winnerAvgSkills: finished.length ? (winSkills / finished.length).toFixed(2) : 0,
    loserAvgSkills: finished.length ? (loseSkills / finished.length).toFixed(2) : 0,
    winnerAvgEquip: finished.length ? (winEq / finished.length).toFixed(2) : 0,
    loserAvgEquip: finished.length ? (loseEq / finished.length).toFixed(2) : 0,
    deckStats,
    games: results
  };
  window.__aiTournamentSummary = summary;
  reportEl.textContent = JSON.stringify(summary, null, 2);
  return summary;
};

(function autoStartAITournamentFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search || '');
    const count = parseInt(params.get('aiTournament') || '0', 10);
    if (count > 0) {
      window.LOREFALL_SIM_FAST = true;
      setTimeout(() => {
        if (typeof runAITournament === 'function') runAITournament(count);
      }, 2200);
    }
  } catch (e) {}
})();

