/* =========================================================================
   TUTORIAL MODE: INTERACTIVE MINI-BATTLE ENGINE
   ========================================================================= */

// Duplicate createCardInstance removed - global createCardInstance (line 2519) handles instances.
function _deprecatedTutorialCreateCard() {
  const cData = CARDS_DATA[cardId] || CARDS_BY_NAME[cardId] || CARDS_BY_NAME[cardId.replace(/^[A-Za-z]+_/, '')];
  if (!cData) return null;
  const c = JSON.parse(JSON.stringify(cData));
  c.instanceId = 'card_' + Math.random().toString(36).substr(2, 9);
  if (c.chargeReq !== undefined && c.charge === undefined) c.charge = c.chargeReq;
  return c;
}

let tutorialState = {
  active: false,
  mode: "QUICKSTART",
  stepIndex: 0,
  manualDockOverride: null,
  isMinimized: false
};

function getActiveTutorialSteps() {
  if (tutorialState && tutorialState.mode === "INDEPTH") {
    return (typeof INDEPTH_TUTORIAL_STEPS !== "undefined") ? INDEPTH_TUTORIAL_STEPS : TUTORIAL_STEPS;
  }
  return TUTORIAL_STEPS;
}

function getTutorialClashTargetBtn() {
  const activeGameModal = document.getElementById('game-modal');
  if (activeGameModal && activeGameModal.classList.contains('active')) {
    const modalBtn = activeGameModal.querySelector('#modal-actions button');
    if (modalBtn) return modalBtn;
  }
  const clashModal = document.getElementById('clash-modal');
  if (clashModal && clashModal.style.display && clashModal.style.display !== 'none') {
    return document.querySelector('#clash-actions .dice-btn, #clash-actions .btn-primary, #clash-actions button:not([onclick*="triggerAttackerClashFlash"])');
  }
  return document.querySelector('#clash-actions .dice-btn, #clash-actions .btn-primary, #clash-actions button:not([onclick*="triggerAttackerClashFlash"])') || document.querySelector('#modal-actions button');
}

function getTutorialClashPrompt(defaultPrompt = "Click '🎲 Roll Attack' to roll dice and resolve damage!") {
  const btn = getTutorialClashTargetBtn();
  if (btn) {
    const txt = (btn.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt.includes('Roll Counter')) return `Click '${txt}' to roll your counterstrike!`;
    if (txt.includes('Roll Attack')) return `Click '${txt}' to roll dice and resolve damage!`;
    if (txt.includes('Roll')) return `Click '${txt}' to roll the dice!`;
    if (txt.includes('Continue')) return `Click 'Continue' to finish the roll!`;
    if (txt.includes('Resolve Strike')) return `Click 'Resolve Strike' to calculate and resolve clash damage!`;
    if (txt.includes('Complete Strike')) return `Click 'Complete Strike' to apply damage and finish the clash!`;
    if (txt.includes('Acknowledge') || txt.includes('Enter Clash Arena')) return `Click '${txt}' to enter the Clash Arena!`;
    return `Click '${txt}' to proceed!`;
  }
  return defaultPrompt;
}

function dockTutorialHUDTopAfterClashRoll() {
  if (typeof tutorialState !== 'undefined' && tutorialState && tutorialState.active) {
    tutorialState.manualDockOverride = 'top';
    const hud = document.getElementById('tutorial-hud');
    if (hud) hud.classList.remove('hud-bottom');
    if (typeof updateDockButtonText === 'function') updateDockButtonText(false);
    if (typeof updateTutorialUI === 'function') {
      updateTutorialUI();
      setTimeout(updateTutorialUI, 50);
    }
  }
}

const TUTORIAL_STEPS = [
  {
    id: "scout",
    title: "🎓 Scout Phase & Starting Hand",
    preferredDock: "top",
    text: "Welcome to <strong>Lorefall TCG</strong>! Both players draw 8 cards in the Scout Phase.<br><br>You can replace unwanted cards, but our hand is well-balanced — let's keep all 8 cards!",
    taskPrompt: "Click the green '✓ Keep Hand (8 Cards) & Ready' button.",
    getTargetEl: () => {
      const actions = document.getElementById('modal-actions');
      return actions ? actions.querySelector('button.btn-primary') : null;
    },
    canClick: (target) => {
      const btn = document.getElementById('modal-actions')?.querySelector('button.btn-primary');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "hero_health",
    title: "❤️ Hero Health",
    text: "The red shield icon on the bottom-left shows Athran's current Health (<strong>14 HP</strong>). If your Hero reaches 0 HP, you lose the battle!",
    taskPrompt: "Inspect Health, then click 'Next Stat ▶'.",
    actionButtonText: "Next Stat ▶",
    getTargetEl: () => document.querySelector('#p1-hero-slot .mini-hp') || document.getElementById('p1-hero-slot'),
    canClick: () => true
  },
  {
    id: "hero_mana",
    title: "💎 Natural Mana Intake",
    text: "The blue and purple crystal icon at top-left shows Athran generates <strong>4 Mana</strong> at the start of each turn to summon Allies and Skills.",
    taskPrompt: "Inspect Mana, then click 'Next Stat ▶'.",
    actionButtonText: "Next Stat ▶",
    getTargetEl: () => document.querySelector('#p1-hero-slot .mini-mana') || document.getElementById('p1-hero-slot'),
    canClick: () => true
  },
  {
    id: "hero_power",
    title: "💥 Hero Power Stat",
    text: "The swords and shield icon at bottom-right shows <strong>4 Power</strong>, adding flat bonus damage to all melee strikes (<code>Die Roll + Power</code>).",
    taskPrompt: "Inspect Power, then click 'Next Stat ▶'.",
    actionButtonText: "Next Stat ▶",
    getTargetEl: () => document.querySelector('#p1-hero-slot .mini-pow') || document.getElementById('p1-hero-slot'),
    canClick: () => true
  },
  {
    id: "hero_dexterity",
    title: "⚡ Hero Dexterity",
    text: "The red D20 icon at top-right shows <strong>4 Dexterity</strong>, adding a modifier to Ranged accuracy, Evasion rolls, or any chance roll.",
    taskPrompt: "Inspect Dexterity, then click 'Next Stat ▶'.",
    actionButtonText: "Next Stat ▶",
    getTargetEl: () => document.querySelector('#p1-hero-slot .mini-dex') || document.getElementById('p1-hero-slot'),
    canClick: () => true
  },
  {
    id: "hero_gold",
    title: "🪙 Gold Tokens Economy",
    text: "You have <strong>3 Gold Tokens</strong>. Gold is spent on Weapons, Armor, and Flash Potions. Get more gold by selling applicable cards in the end phase.",
    taskPrompt: "Inspect Gold, then click 'Next: Controls ▶'.",
    actionButtonText: "Next: Controls ▶",
    getTargetEl: () => document.querySelector('#half-p1 .stat-gold') || document.getElementById('p1-gold-val'),
    canClick: () => true
  },
  {
    id: "board_controls_intro",
    title: "🎮 Board Layout & Controls (Desktop & Mobile)",
    text: "<strong>Desktop:</strong> Board cards stay compact—only effect statuses show while idle. <strong>Hover</strong> over any card to grow it and reveal its <strong>Name</strong> and <strong>Board Icons</strong>, <strong>click</strong> to open its full preview, or <strong>drag &amp; drop</strong> Allies between Battle Zone and Bench slots.<br><br><strong>Mobile:</strong> <strong>Tap</strong> any board card once to expand it and reveal its Name and Board Icons (tap again to collapse). <strong>Press &amp; hold</strong> a board card to open its full preview, where you can add <strong>Charge (⚡)</strong> or tap <strong>🔄 Move Slot</strong> to rearrange your 6 slots in a live Formation view!",
    taskPrompt: "Review the Desktop & Mobile controls, then click 'Next: Allies ▶'.",
    actionButtonText: "Next: Allies ▶",
    getTargetEl: () => document.getElementById('p1-hero-slot'),
    canClick: () => true
  },
  {
    id: "hero_overview",
    title: "🛡️ Inspect Frontline Defender",
    text: "Click on <strong>Bastion Defender</strong> in your hand to preview her stats before deploying him to the battlefield.",
    taskPrompt: "Click on 'Bastion Defender' in your hand to inspect the card.",
    getTargetEl: () => document.getElementById('p1-hand-card-0'),
    canClick: (target) => {
      const cardEl = document.getElementById('p1-hand-card-0');
      return Boolean(cardEl && (target === cardEl || cardEl.contains(target)));
    }
  },
  {
    id: "melee_inspect",
    title: "🛡️ Card Anatomy — Melee Ally",
    text: "Bastion Defender costs 1 Mana, has D4 Melee Attack, Single-Strike, and must be in the Battle Zone to strike.<br><br>Click '▶ Play / Equip to Field' to deploy him.",
    taskPrompt: "Click '▶ Play / Equip to Field' in the card preview panel.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]'),
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "deploy_vanguard",
    title: "⚔️ Deploy to Battle Zone",
    text: "Deploy Bastion Defender to the <strong>Battle Zone (Vanguard)</strong> to shield your Hero and attack enemy units.",
    taskPrompt: "Click 'Battle Zone' to deploy Bastion Defender to your frontline.",
    getTargetEl: () => {
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      return btns.find(b => (b.textContent || '').trim().includes("Battle Zone")) || btns[0] || null;
    },
    canClick: (target) => {
      const btn = target.closest('#modal-actions button');
      if (btn && (btn.textContent || '').trim().includes("Battle Zone")) return true;
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      const bzBtn = btns.find(b => (b.textContent || '').trim().includes("Battle Zone")) || btns[0];
      return Boolean(bzBtn && (target === bzBtn || bzBtn.contains(target)));
    }
  },
  {
    id: "equip_select",
    title: "🛡️ Equipment & Gold Economy",
    text: "Equipment cards cost <strong>Gold Tokens</strong> and attach directly to characters for persistent buffs.<br><br>Click on <strong>Leather Tunic</strong> in your hand (+2 Defense Modifier).",
    taskPrompt: "Click on 'Leather Tunic' in your hand.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Leather Tunic") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (target) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Leather Tunic") : -1;
      const el = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "equip_play_btn",
    title: "🛡️ Equipping Armor",
    text: "Leather Tunic costs 3 Gold Tokens and grants +2 Defense to absorb incoming attack damage.",
    taskPrompt: "Click '▶ Play / Equip to Field'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]'),
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "equip_target_hero",
    title: "🛡️ Select Recipient — Hero Athran",
    text: "Equip Leather Tunic to your Hero <strong>Prince Athran</strong> to boost his Defense by +2.",
    taskPrompt: "Click 'Hero (Athran, Prince of Korvas)' in the modal.",
    getTargetEl: () => {
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      return btns.find(b => (b.textContent || '').trim().includes("Hero")) || btns[0] || null;
    },
    canClick: (target) => {
      const btn = target.closest('#modal-actions button');
      if (btn && (btn.textContent || '').trim().includes("Hero")) return true;
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      const heroBtn = btns.find(b => (b.textContent || '').trim().includes("Hero")) || btns[0];
      return Boolean(heroBtn && (target === heroBtn || heroBtn.contains(target)));
    }
  },
  {
    id: "charge_inspect",
    title: "⚡ The Charge System (⚡)",
    text: "Allies require <strong>Charge (⚡)</strong> to attack.<br><br>During Command Phase, you can invest leftover Mana: <strong>1 Mana = +1 Charge⚡</strong>.<br><br><strong>Desktop:</strong> Click the pulsing <strong>⚡ Charge</strong> badge directly on <strong>Bastion Defender</strong>, or click the card to open its preview.<br><strong>Mobile:</strong> Board Charge badges don't pulse or click directly—<strong>press &amp; hold</strong> Bastion Defender to open its preview and tap <strong>'+ Add Charge'</strong>.",
    taskPrompt: "Desktop: Click ⚡ or the card. Mobile: Press & hold Bastion Defender to open preview.",
    getTargetEl: () => {
      if (gameState?.players?.[0]?.battleZone[0]) gameState.players[0].battleZone[0].isExhausted = false;
      return document.getElementById('p1-bz-0');
    },
    canClick: (target) => {
      const el = document.getElementById('p1-bz-0');
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "charge_add",
    title: "⚡ Allocating Charge (1 Mana ➔ +1 Charge)",
    text: "Click <strong>'+ Add Charge'</strong> in the side panel to spend 1 Mana and give Bastion Defender <strong>1 Charge (⚡ 1)</strong>. Under Lorefall rules, <strong>1 Strike = 1 Charge</strong>!",
    taskPrompt: "Click '+ Add Charge' in the card preview panel.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]') || Array.from(document.querySelectorAll('#card-detail-modal button')).find(b => (b.textContent || '').includes("Add Charge")) || null,
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]') || Array.from(document.querySelectorAll('#card-detail-modal button')).find(b => (b.textContent || '').includes("Add Charge"));
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "charge_close",
    title: "🛡️ Frontline Ready",
    text: "Bastion Defender is ready to strike (⚡ 1)! Close the preview panel to return to the board.",
    taskPrompt: "Click '✕ Close Preview' (or anywhere outside) to return to the board.",
    getTargetEl: () => document.getElementById('fc-side-close-btn') || document.querySelector('#card-detail-modal .fc-close'),
    canClick: () => true
  },
  {
    id: "advance_combat",
    title: "⚔️ Enter Combat Phase",
    text: "Your frontline is charged and Athran is fortified! Click <strong>'NEXT PHASE'</strong> to enter Combat.",
    taskPrompt: "Click the 'NEXT PHASE' button to enter Combat Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (target) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "select_attacker",
    title: "🎯 Declaring Strikes (3 Strikes Per Turn)",
    text: "You have 3 Strikes per turn. On <strong>Desktop</strong>, hover and click <strong>'⚔️ Strike'</strong> on <strong>Bastion Defender</strong>, or click the card for its preview.<br><br>On <strong>Mobile</strong>, <strong>tap</strong> Bastion Defender to expand and reveal <strong>'⚔️ Strike'</strong>, or <strong>press &amp; hold</strong> to open its preview and tap <strong>'⚔️ Declare Strike'</strong>.",
    taskPrompt: "Click/tap '⚔️ Strike' on Bastion Defender, or open its preview (press & hold on mobile).",
    getTargetEl: () => {
      if (gameState?.players?.[0]?.battleZone[0]) gameState.players[0].battleZone[0].isExhausted = false;
      return document.getElementById('p1-bz-0');
    },
    canClick: (target) => {
      const el = document.getElementById('p1-bz-0');
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "declare_strike_btn",
    title: "⚔️ Confirm Strike Declaration",
    text: "Click <strong>'⚔️ Declare Strike'</strong> in the side panel.<br><br>⚡ <strong>Golden Rule of Charge:</strong> Striking on your turn does NOT deplete Charge! Bastion Defender keeps his 1 Charge⚡.",
    taskPrompt: "Click '⚔️ Declare Strike' in the side panel.",
    getTargetEl: () => {
      if (gameState?.players?.[0]?.battleZone[0]) gameState.players[0].battleZone[0].isExhausted = false;
      return document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
    },
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "select_target_vanguard",
    title: "🎯 Frontline Defense Rule",
    text: "You must breach defending frontline units before striking the Hero directly. Click enemy <strong>Gladeweaver</strong> to attack.",
    taskPrompt: "Click enemy Gladeweaver in their Battle Zone to attack him.",
    getTargetEl: () => document.getElementById('p2-bz-0'),
    canClick: (target) => {
      const el = document.getElementById('p2-bz-0');
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "clash_roll",
    title: "🎲 The Clash Arena",
    text: "Melee Damage equals <strong>Attack Die + Power</strong> (D4 + 0 = D4 damage).<br><br>Defense reduces damage flatly: <code>Damage - Defense = Final Damage</code>.<br><br>Both striking and counterstriking spend <strong>1 Charge (⚡)</strong>, and Single-Strike units exhaust until the start of your next turn.<br><br>Both combatants strike simultaneously — click '🎲 Roll Attack' to clash!",
    taskPrompt: "Click '🎲 Roll Attack' (or '🎲 Roll D4') to clash!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack' to clash!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: (target) => {
      if (target.closest('#game-modal #modal-actions button')) return true;
      const btn = getTutorialClashTargetBtn();
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "turn2_intro",
    title: "🏹 Turn 2 — Ranged Attacks & Multi-Strike",
    text: "Turn 2 begins! You have 8 Mana. Click <strong>Windrider Sniper</strong> in your hand to inspect her.<br><br><strong>Ranged Attacks (🏹):</strong> Deal fixed 6 damage on Accuracy roll (D20 + Dex, 11+). Melee defenders cannot counterstrike!<br><br><strong>Multi-Strike:</strong> Can attack multiple times per Combat Phase up to the 3-strike turn limit.",
    taskPrompt: "Click on 'Windrider Sniper' in your hand.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Windrider Sniper") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (target) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Windrider Sniper") : -1;
      const el = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "ranged_play_btn",
    title: "🏹 Deploying Ranged Unit",
    text: "Windrider Sniper costs <strong>5 Mana</strong>. With your Vanguard slot open, let's deploy her to the field!",
    taskPrompt: "Click '▶ Play / Equip to Field'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]'),
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "deploy_vanguard_sniper",
    title: "🏹 Deploy to Battle Zone",
    text: "Select <strong>'Battle Zone'</strong> to summon Windrider Sniper into Vanguard Slot 1.",
    taskPrompt: "Click 'Battle Zone' in the deployment modal.",
    getTargetEl: () => {
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      return btns.find(b => (b.textContent || '').trim().includes("Battle Zone")) || btns[0] || null;
    },
    canClick: (target) => {
      const btn = target.closest('#modal-actions button');
      if (btn && (btn.textContent || '').trim().includes("Battle Zone")) return true;
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      const bzBtn = btns.find(b => (b.textContent || '').trim().includes("Battle Zone")) || btns[0];
      return Boolean(bzBtn && (target === bzBtn || bzBtn.contains(target)));
    }
  },
  {
    id: "charge_sniper_select",
    title: "⚡ Select Sniper for Charging",
    text: "Windrider Sniper needs <strong>1 Charge per strike</strong> (let's give her <strong>2 Charge ⚡</strong> for 2 Multi-Strike shots). On <strong>Desktop</strong>, click the pulsing <strong>⚡ Charge</strong> badge on her card or click her card to open its preview. On <strong>Mobile</strong>, <strong>press &amp; hold</strong> her card to open its preview and tap <strong>'+ Add Charge'</strong>.",
    taskPrompt: "Desktop: Click ⚡ or the card. Mobile: Press & hold Windrider Sniper to open preview.",
    getTargetEl: () => {
      const p = gameState?.players?.[0];
      if (!p) return document.getElementById('p1-bz-0');
      const bzIdx = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      if (bzIdx !== -1) {
        p.battleZone[bzIdx].isExhausted = false;
        return document.getElementById('p1-bz-' + bzIdx);
      }
      const benchIdx = p.bench.findIndex(u => u && u.name === "Windrider Sniper");
      if (benchIdx !== -1) {
        p.bench[benchIdx].isExhausted = false;
        return document.getElementById('p1-bench-' + benchIdx);
      }
      return document.getElementById('p1-bz-0');
    },
    canClick: (target) => {
      const p = gameState?.players?.[0];
      if (!p) return false;
      const bzIdx = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      if (bzIdx !== -1) {
        const el = document.getElementById('p1-bz-' + bzIdx);
        if (el && (target === el || el.contains(target))) return true;
      }
      const benchIdx = p.bench.findIndex(u => u && u.name === "Windrider Sniper");
      if (benchIdx !== -1) {
        const el = document.getElementById('p1-bench-' + benchIdx);
        if (el && (target === el || el.contains(target))) return true;
      }
      const bz0 = document.getElementById('p1-bz-0');
      return Boolean(bz0 && (target === bz0 || bz0.contains(target)));
    }
  },
  {
    id: "charge_sniper_add",
    title: "⚡ Charging Your Sniper",
    text: "Click <strong>'+ Add Charge'</strong> in the side panel to invest 2 Mana and give Windrider Sniper <strong>⚡ 2 Charge</strong> (enough for 2 strikes).",
    taskPrompt: "Click '+ Add Charge' in the side panel.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]') || Array.from(document.querySelectorAll('#card-detail-modal button')).find(b => (b.textContent || '').includes("Add Charge")) || null,
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]') || Array.from(document.querySelectorAll('#card-detail-modal button')).find(b => (b.textContent || '').includes("Add Charge"));
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "charge_sniper_close",
    title: "🏹 Ranged Unit Ready",
    text: "Windrider Sniper is charged (⚡ 2)! Close the preview panel to proceed to combat.",
    taskPrompt: "Click '✕ Close Preview' (or anywhere outside) to return to the board.",
    getTargetEl: () => document.getElementById('fc-side-close-btn') || document.querySelector('#card-detail-modal .fc-close'),
    canClick: () => true
  },
  {
    id: "advance_combat_2",
    title: "⚔️ Enter Turn 2 Combat",
    text: "Click <strong>'NEXT PHASE'</strong> to enter the Combat Phase and unleash your arrows.",
    taskPrompt: "Click 'NEXT PHASE' to enter Combat Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (target) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "select_ranged_attacker",
    title: "🏹 Initiate Ranged Strike",
    text: "Click/tap the <strong>'⚔️ Strike'</strong> button on <strong>Windrider Sniper</strong> (hover on Desktop, or tap to expand on Mobile), or open her preview (<strong>press &amp; hold</strong> on Mobile) and click <strong>'⚔️ Declare Strike'</strong>.",
    taskPrompt: "Click/tap '⚔️ Strike' on Windrider Sniper, or open her preview (press & hold on mobile).",
    getTargetEl: () => {
      const p = gameState?.players?.[0];
      if (!p) return document.getElementById('p1-bz-0');
      const bzIdx = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      if (bzIdx !== -1) {
        p.battleZone[bzIdx].isExhausted = false;
        return document.getElementById('p1-bz-' + bzIdx);
      }
      return document.getElementById('p1-bz-0');
    },
    canClick: (target) => {
      const p = gameState?.players?.[0];
      if (!p) return false;
      const bzIdx = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      const el = bzIdx !== -1 ? document.getElementById('p1-bz-' + bzIdx) : document.getElementById('p1-bz-0');
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "declare_ranged_strike",
    title: "⚔️ Confirm Ranged Strike",
    text: "Click <strong>'⚔️ Declare Strike'</strong> in the side panel to ready your bow.",
    taskPrompt: "Click '⚔️ Declare Strike'.",
    getTargetEl: () => {
      if (gameState?.players?.[0]?.battleZone[0]) gameState.players[0].battleZone[0].isExhausted = false;
      return document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
    },
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "target_enemy_hero",
    title: "🎯 Direct Hero Assault",
    text: "With the enemy Battle Zone empty, click enemy Hero <strong>Scholar Favar Dahv</strong> to strike him directly!<br><br><strong>Ranged Targeting Rule:</strong> Ranged attacks can target any unit, and defeating non-Vanguard units causes no Breakthrough.",
    taskPrompt: "Click enemy Hero Favar Dahv to attack him.",
    getTargetEl: () => document.getElementById('p2-hero-slot'),
    canClick: (target) => {
      const el = document.getElementById('p2-hero-slot');
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "clash_roll_ranged_1",
    title: "🏹 Ranged Accuracy Roll",
    text: "Roll Accuracy (D20 + Dex, 11+ succeeds). Deals 6 fixed damage directly to Favar Dahv!<br><br>Defenders cannot counterstrike Ranged attacks, and attacking on your turn does not deplete Charge.<br><br>Click '🎲 Roll Attack' to fire your first shot!",
    taskPrompt: "Click '🎲 Roll Attack' (or '🎲 Roll D20') to fire your first shot!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack' to fire your first shot!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: (target) => {
      if (target.closest('#game-modal #modal-actions button')) return true;
      const btn = getTutorialClashTargetBtn();
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "multi_strike_2nd",
    title: "⚡ Multi-Strike — Fire Again!",
    text: "Windrider Sniper is NOT exhausted! Thanks to <strong>Multi-Strike</strong>, click the <strong>'⚔️ Strike'</strong> button at the bottom of her card, or click her card to open the preview and declare strike #2.",
    taskPrompt: "Click '⚔️ Strike' on Windrider Sniper, or click her card to open the preview.",
    getTargetEl: () => {
      const p = gameState?.players?.[0];
      if (!p) return document.getElementById('p1-bz-0');
      const bzIdx = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      if (bzIdx !== -1) {
        p.battleZone[bzIdx].isExhausted = false;
        return document.getElementById('p1-bz-' + bzIdx);
      }
      return document.getElementById('p1-bz-0');
    },
    canClick: (target) => {
      const p = gameState?.players?.[0];
      if (!p) return false;
      const bzIdx = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      const el = bzIdx !== -1 ? document.getElementById('p1-bz-' + bzIdx) : document.getElementById('p1-bz-0');
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "declare_multi_strike_btn",
    title: "⚔️ Confirm Final Strike",
    text: "Click <strong>'⚔️ Declare Strike'</strong> in the side panel to spend your 2nd Strike Pip.",
    taskPrompt: "Click '⚔️ Declare Strike'.",
    getTargetEl: () => {
      if (gameState?.players?.[0]?.battleZone[0]) gameState.players[0].battleZone[0].isExhausted = false;
      return document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
    },
    canClick: (target) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  },
  {
    id: "target_enemy_hero_2",
    title: "🎯 Final Direct Strike",
    text: "Favar Dahv is at critical health. Click enemy Hero <strong>Scholar Favar Dahv</strong> to target the finishing blow!",
    taskPrompt: "Click enemy Hero Favar Dahv.",
    getTargetEl: () => document.getElementById('p2-hero-slot'),
    canClick: (target) => {
      const el = document.getElementById('p2-hero-slot');
      return Boolean(el && (target === el || el.contains(target)));
    }
  },
  {
    id: "clash_roll_final",
    title: "💥 The Finishing Blow!",
    text: "Roll your final <strong>Accuracy Chance roll (D20 + Dex, 11+)</strong> to deliver lethal damage and claim victory!",
    taskPrompt: "Click '🎲 Roll Attack' (or '🎲 Roll D20') to win the battle!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack' to win the battle!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: (target) => {
      if (target.closest('#game-modal #modal-actions button')) return true;
      const btn = getTutorialClashTargetBtn();
      return Boolean(btn && (target === btn || btn.contains(target)));
    }
  }
];

const INDEPTH_TUTORIAL_STEPS = [
  // --- TURN 1 (ATHRAN) ---
  {
    id: "id_scout",
    title: "🎓 Phase 1: Scout Phase & Mulligan System",
    preferredDock: "top",
    text: "Welcome to the <strong>In-Depth Battle Tutorial</strong>! You are playing as <strong>Prince Athran of Korvas</strong> (30 HP) against <strong>Scholar Favar Dahv</strong> (26 HP).<br><br>Every battle begins with the <strong>Scout Phase</strong>. You draw 8 cards and may replace any cards you don't need. Our opening hand contains a balanced squad of Allies, Equipment, Skills, and Synergies. Let's keep all 8 cards!",
    taskPrompt: "Click the green '✓ Keep Hand (8 Cards) & Ready' button.",
    getTargetEl: () => document.getElementById('modal-actions')?.querySelector('button.btn-primary'),
    canClick: (t) => {
      const btn = document.getElementById('modal-actions')?.querySelector('button.btn-primary');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_hero_intro",
    title: "👑 Athran's Commander Ability & Defense Scaling",
    text: "Meet your Hero: <strong>Prince Athran of Korvas</strong> (30 HP, 4 Natural Mana, 4 Power, 4 Dexterity, 3 Gold).<br><br>Notice Athran's passive Hero ability:<br><em style='color:var(--gold);'>\"Athran has +1 Defense for every Soldier you control in play.\"</em><br><br>Right now, your Defense is 0 because you have no Soldiers on the battlefield. Next, a quick look at Desktop &amp; Mobile controls!",
    taskPrompt: "Inspect Athran, then click 'Controls Guide ▶'.",
    actionButtonText: "Controls Guide ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_board_controls_intro",
    title: "🎮 Board Layout & Controls (Desktop & Mobile)",
    text: "<strong>Desktop:</strong> Board cards stay compact—only effect statuses show while idle. <strong>Hover</strong> over a card to grow it and reveal its <strong>Name</strong> and <strong>Board Icons</strong>, <strong>click</strong> for full preview, or <strong>drag &amp; drop</strong> Allies between slots.<br><br><strong>Mobile:</strong> <strong>Tap</strong> a board card once to expand it and reveal its Name and Board Icons (tap again to collapse). <strong>Press &amp; hold</strong> a board card to open its full preview, where you can add <strong>Charge (⚡)</strong> or tap <strong>🔄 Move Slot</strong> to rearrange all 6 slots in a live Formation view!",
    taskPrompt: "Click 'Deploy Soldier ▶' when ready.",
    actionButtonText: "Deploy Soldier ▶",
    getTargetEl: () => document.getElementById('p1-hero-slot'),
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_bastion_inspect",
    title: "🛡️ Frontline Protector — Bastion Defender",
    text: "Click on <strong>Bastion Defender</strong> in your hand. He is a <strong>Soldier</strong> ally with 3 Health, D4 Attack, and costs only <strong>1 Mana</strong>.",
    taskPrompt: "Click on 'Bastion Defender' in your hand.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Bastion Defender") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Bastion Defender") : -1;
      const el = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_bastion_play_btn",
    title: "🛡️ Deploying Bastion Defender",
    text: "Bastion Defender costs 1 Mana (you have 4 Mana). Let's deploy her to the bench!",
    taskPrompt: "Click '▶ Play / Equip to Field'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_bastion_deploy_bench",
    title: "🛡️ Deploy to the Bench (The Garrison Bonus)",
    text: "In Lorefall, you choose where each summoned Ally is positioned:<br>• <strong style='color:#f43f5e;'>Battle Zone (Frontline)</strong>: Fights in active combat and guards your Hero.<br>• <strong style='color:#38bdf8;'>Bench (Reserve Line)</strong>: A safe zone sheltered behind your frontline.<br><br>Under official rules, <strong>any Ally on your Bench gains +1 Charge⚡ automatically at the end of each turn (the Garrison Bonus)</strong>!<br><br>Since you cannot attack on Turn 1 anyway, and we will not counterattack on Favar's first turn, deploy Bastion Defender to the <strong>Bench</strong>! He will gain 1⚡ Charge for free in the End Phase without spending any Mana!",
    taskPrompt: "Click 'Bench' in the deployment modal.",
    getTargetEl: () => {
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      return btns.find(b => (b.textContent || '').includes("Bench")) || btns[1] || null;
    },
    canClick: (t) => {
      const btn = t.closest('#modal-actions button');
      return Boolean(btn && (btn.textContent || '').includes("Bench"));
    }
  },
  {
    id: "id_turn1_learn_slash_inspect",
    title: "⚔️ Learn Level 1 Skill — Slash",
    text: "Click on <strong>Slash</strong> in your hand. Slash is a <strong>Level 1 Skill</strong> (costs <strong>1 Mana</strong>, D4 Melee Attack, Single-Strike — 1 Charge per strike).<br><br>Learning a Skill adds it to your Hero's Skill slots, enabling Athran to unleash martial strikes in combat!",
    taskPrompt: "Click 'Slash' in your hand.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Slash") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Slash") : -1;
      const el = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn1_learn_slash_play",
    title: "⚔️ Learn Slash (1 Mana)",
    text: "Click <strong>'▶ Play / Equip to Field'</strong> to learn Slash. Costs 1 Mana (1 -> 0 Mana remaining).",
    taskPrompt: "Click '▶ Play / Equip to Field'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn1_learn_slash_callout",
    title: "⚔️ Bench Garrison & Skill Bonus Synergy",
    text: "Look at your play area:<br>• <strong>Bastion Defender</strong> is on your Bench: in the End Phase, the <strong>Garrison Bonus</strong> will grant him +1 Charge (⚡ 1) for free!<br>• <strong>Slash</strong> is in Skill Slot 1: in the End Phase, you choose <strong>1 learned Skill</strong> for the <strong>Skill Bonus</strong> (+1 Charge, giving Slash ⚡ 1 for free)!<br><br>By utilizing your Bench and Support Zone, you saved 2 Mana that would have been wasted on manual charging! Let's advance to the End Phase!",
    taskPrompt: "Click 'Proceed to End Phase ▶'.",
    actionButtonText: "Proceed to End Phase ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_turn1_advance_end",
    title: "⏳ Turn 1 First-Player Rule: Combat Skip",
    text: "Under official Lorefall rules, <strong>the player who takes the first turn skips the Combat Phase on Turn 1</strong> to prevent first-turn unfair advantage!<br><br>Advancing phase will take you straight to the End Phase, where Slash will receive its free <strong>+1 Skill Bonus Charge</strong>!",
    taskPrompt: "Click 'NEXT PHASE' to proceed to End Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn1_trade_btn",
    title: "🪙 End Phase Trading: Discard for Gold",
    text: "In Lorefall, you may trade 1 card from your hand each turn during the <strong>End Phase</strong> to receive Gold Tokens! (Trading is restricted exclusively to the End Phase).<br><br>Gold Tokens never reset at the end of turns. They allow you to equip Weapons, Armor, and drink Flash Potions.<br><br>Let's trade <strong>Leather Tunic</strong> (Trade Value: <strong>3 Gold</strong>) to build our treasury!",
    taskPrompt: "Click 'TRADE FOR GOLD' in the bottom right action panel.",
    getTargetEl: () => document.getElementById('btn-trade'),
    canClick: (t) => {
      const btn = document.getElementById('btn-trade');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn1_trade_card",
    title: "🪙 Select Card to Trade",
    text: "In the trade selection modal, choose <strong>Leather Tunic (Gain 3 Gold)</strong> to discard it and gain <strong>+3 Gold Tokens</strong>!",
    taskPrompt: "Click 'Leather Tunic (Gain 3 Gold)' in the modal.",
    getTargetEl: () => {
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      return btns.find(b => (b.textContent || '').includes("Leather Tunic")) || btns[0] || null;
    },
    canClick: (t) => {
      const btn = t.closest('#modal-actions button');
      return Boolean(btn && (btn.textContent || '').includes("Leather Tunic"));
    }
  },
  {
    id: "id_turn1_pass_turn",
    title: "🔁 Passing the Turn to Opponent",
    text: "Look at your battlefield:<br>• You banked <strong>6 Gold Tokens</strong> (3 starting + 3 from trading Leather Tunic)!<br>• Bastion Defender is in Vanguard with <strong>⚡ 1 Charge</strong>.<br>• Slash received <strong>⚡ 1 Charge</strong> for free from the End Phase Skill Bonus!<br><br>Click <strong>'NEXT PHASE'</strong> to pass the turn to Scholar Favar Dahv and watch his Turn 1!",
    taskPrompt: "Click 'NEXT PHASE' to pass the turn to Favar Dahv.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },

  // --- OPPONENT TURN 1 (FAVAR DAHV) ---
  {
    id: "id_opp_turn1_glade",
    title: "🌿 Opponent Turn 1: Favar Summons Gladeweaver",
    text: "Watch Scholar Favar Dahv take his turn!<br><br>Favar starts with <strong>6 Mana</strong> (his natural hero intake). He plays <strong>Gladeweaver</strong> (costs <strong>1 Mana</strong>, 4 HP, D4 Attack) into his Vanguard (Battle Zone Slot 1).<br><br>Gladeweaver's on-play passive ability triggers immediately:<br><em style='color:#38bdf8;'>\"When Gladeweaver comes into play, draw a card.\"</em>",
    taskPrompt: "Click 'Play Gladeweaver ▶' to watch Favar summon her and draw a card.",
    actionButtonText: "Play Gladeweaver ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_opp_turn1_seeress",
    title: "🔮 Opponent Turn 1: Deploying to the Bench & Charging",
    text: "Favar has 5 Mana remaining.<br><br>He deploys <strong>Neophyte Seeress</strong> (costs <strong>3 Mana</strong>, 6 HP, 5 Ranged Attack) to his <strong>Bench</strong> (Safe Garrison). Safe on the Bench, she cannot be targeted by melee frontline strikes.<br><br>Then, Favar spends 1 Mana to charge <strong>Gladeweaver</strong> (⚡ 1/1) so she is ready to strike in combat! (1 Mana remaining)",
    taskPrompt: "Click 'Deploy & Charge ▶' to watch Favar position his forces.",
    actionButtonText: "Deploy & Charge ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_opp_turn1_combat",
    title: "🛡️ Opponent Turn 1: Direct Assault & Defend Only",
    text: "Lorefall Targeting Rule: <strong>Direct Assault!</strong><br><br>Because Bastion Defender is garrisoned safely on the Bench, your Battle Zone is empty!<br><br>Under Lorefall combat rules: <em>If the defender's Battle Zone is empty, Melee strikes target the opposing Hero directly!</em><br><br>Gladeweaver strikes Prince Athran directly. Athran has 30 HP and chooses <strong>Option A: Hold the Line (Defend Only)</strong> (0 Charge). Athran absorbs the 2 damage (30 -> 28 HP), conserving his power!",
    taskPrompt: "Click 'Hold the Line ▶' to absorb the attack.",
    actionButtonText: "Hold the Line ▶",
    getTaskPrompt: () => {
      const clashModal = document.getElementById('clash-modal');
      const isClashOpen = Boolean(clashModal && clashModal.style.display && clashModal.style.display !== 'none');
      const activeGameModal = document.getElementById('game-modal');
      const isModalOpen = Boolean(activeGameModal && activeGameModal.classList.contains('active'));
      if (isClashOpen || isModalOpen) {
        return getTutorialClashPrompt("Wait for opponent roll, then click 'Resolve Strike'!");
      }
      return "Click 'Hold the Line ▶' to absorb the attack.";
    },
    getTargetEl: () => {
      const clashModal = document.getElementById('clash-modal');
      const isClashOpen = Boolean(clashModal && clashModal.style.display && clashModal.style.display !== 'none');
      const activeGameModal = document.getElementById('game-modal');
      const isModalOpen = Boolean(activeGameModal && activeGameModal.classList.contains('active'));
      if (isClashOpen || isModalOpen) return getTutorialClashTargetBtn();
      return null;
    },
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud') || t.closest('#clash-actions button') || t.closest('#modal-actions button'))
  },
  {
    id: "id_opp_turn1_charge_end",
    title: "⚡ End Phase: Garrison Bonus & Pass Turn",
    text: "Favar moves through to the End Phase:<br>• <strong style='color:#a855f7;'>Garrison Bonus</strong>: Favar's Neophyte Seeress on the Bench gains +1 Charge (⚡ 1/2)!<br>• Bastion Defender on your Bench holds ⚡ 1/1 Charge from the Garrison Bonus!<br><br>Favar's turn ends. Let's begin Turn 2 with Prince Athran!",
    taskPrompt: "Click 'Start Turn 2 ▶' to begin your turn!",
    actionButtonText: "Start Turn 2 ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },

  // --- TURN 2 (ATHRAN) ---
  {
    id: "id_turn2_intro",
    title: "🛡️ Form Up: Move Bastion to Vanguard & Deploy Sniper to Bench",
    text: "Turn 2 begins! Athran generates 4 Mana (bringing you to 4 Mana and 6 Gold). You draw <strong>Tavern Draught</strong> from your loot deck.<br><br>Notice two core tactical maneuvers:<br>1. <strong style='color:#38bdf8;'>Form Up (Command Phase Rotation)</strong>: During your Command Phase, you can freely move Allies between your Bench and Battle Zone at zero cost! Let's move Bastion Defender from the Bench into the Vanguard.<br>2. <strong style='color:#fbbf24;'>Windrider Sniper to the Bench</strong>: Windrider Sniper costs 5 Mana. Since Bastion Defender will defend our Vanguard, we will deploy Windrider Sniper to the Bench so she can gather Charge from the Garrison Bonus!<br><br>Let's first Form Up and move Bastion Defender into the Vanguard!",
    taskPrompt: "Click 'Form Up: Move Bastion ▶'.",
    actionButtonText: "Form Up: Move Bastion ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_turn2_select_bastion_bench",
    title: "🛡️ Select Bastion Defender on Bench",
    text: "<strong>Desktop:</strong> Drag <strong>Bastion Defender</strong> from your Bench (Slot 1) to Battle Zone Slot 1, or click the card to open its preview.<br><br><strong>Mobile:</strong> <strong>Press &amp; hold</strong> Bastion Defender to open his preview, then tap <strong>'⚔️ Deploy to Battle Zone'</strong> (or <strong>'🔄 Move Slot'</strong> to drag/tap him in the live 6-slot Formation screen).",
    taskPrompt: "Desktop: Drag to Battle Zone or click to open preview. Mobile: Press & hold to open preview.",
    getTargetEl: () => document.getElementById('p1-bench-0'),
    canClick: (t) => {
      const el = document.getElementById('p1-bench-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn2_deploy_bastion_bz",
    title: "⚔️ Form Up: Deploy to Battle Zone",
    text: "Click <strong>'⚔️ Deploy to Battle Zone'</strong> in the side panel to move Bastion Defender into your Vanguard (Slot 1)!",
    taskPrompt: "Click '⚔️ Deploy to Battle Zone'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="deployFromDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="deployFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn2_select_mana_potion",
    title: "🧪 Select Small Mana Potion in Hand",
    text: "Click on <strong>Small Mana Potion</strong> in your hand. Flash items cost Gold Tokens and can be played at instant speed during your turn!",
    taskPrompt: "Click on 'Small Mana Potion' in your hand.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Small Mana Potion") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Small Mana Potion") : -1;
      const el = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn2_play_mana_potion",
    title: "⚡ Drink Potion for +2 Mana",
    text: "Click <strong>'▶ Play / Equip to Field'</strong> (or 'Cast Flash'). It costs 2 Gold (6 -> 4 Gold) and immediately adds <strong>+2 Mana</strong> to your pool (4 -> 6 Mana)!",
    taskPrompt: "Click '▶ Play / Equip to Field' in the card preview panel.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]') || document.querySelector('#card-detail-modal button[onclick*="playFlashFromHandDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]') || document.querySelector('#card-detail-modal button[onclick*="playFlashFromHandDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn2_sniper_intro",
    title: "🏹 Deploy Windrider Sniper to the Bench",
    text: "You now have <strong>6 Mana</strong>! Let's summon <strong>Windrider Sniper</strong> (costs 5 Mana).<br><br>As planned, we will deploy Windrider Sniper to the <strong>Bench</strong>! Her on-play snipe will eliminate Gladeweaver immediately, while she sits safely on the Bench gathering Charge from the Garrison Bonus!",
    taskPrompt: "Click 'Summon Sniper ▶'.",
    actionButtonText: "Summon Sniper ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_sniper_inspect",
    title: "🏹 Select Windrider Sniper in Hand",
    text: "Click on <strong>Windrider Sniper</strong> in your hand.",
    taskPrompt: "Click on 'Windrider Sniper' in your hand.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Windrider Sniper") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Windrider Sniper") : -1;
      const el = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_sniper_play_btn",
    title: "🏹 Deploy Windrider Sniper (5 Mana)",
    text: "Windrider Sniper costs 5 Mana (you have 6 Mana). Click '▶ Play / Equip to Field'.",
    taskPrompt: "Click '▶ Play / Equip to Field'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_sniper_deploy_bench",
    title: "🛡️ Deploy Sniper to Bench (Garrison Line)",
    text: "In the deployment modal, choose <strong>Bench</strong> to garrison Windrider Sniper safely behind the lines!",
    taskPrompt: "Click 'Bench' in the deployment modal.",
    getTargetEl: () => {
      const btns = Array.from(document.querySelectorAll('#modal-actions button'));
      return btns.find(b => (b.textContent || '').includes("Bench")) || btns[1] || null;
    },
    canClick: (t) => {
      const btn = t.closest('#modal-actions button');
      return Boolean(btn && (btn.textContent || '').includes("Bench"));
    }
  },
  {
    id: "id_sniper_target_glade",
    title: "🎯 On-Play Trigger: Select Target Enemy Ally",
    text: "Windrider Sniper's on-play passive ability activates!<br><em style='color:#38bdf8;'>\"When Windrider Sniper is played, roll for chance to deal 6 non-combat damage to target enemy ally.\"</em><br><br>Target enemy Vanguard <strong>Gladeweaver</strong> to shoot her down!",
    taskPrompt: "Click enemy Vanguard Gladeweaver.",
    getTargetEl: () => document.getElementById('p2-bz-0'),
    canClick: (t) => {
      const el = document.getElementById('p2-bz-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_sniper_roll_chance",
    title: "🎲 Accuracy Chance Roll (D20 + Dex, 11+)",
    text: "Roll your D20 Accuracy check! With Athran's Archer accuracy, a roll of <strong>11 or higher</strong> scores a direct hit for 6 non-combat damage, instantly eliminating Gladeweaver!",
    taskPrompt: "Click '🎲 Roll D20' to fire!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll D20' to fire!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: () => true
  },
  {
    id: "id_turn2_sniper_garrison_callout",
    title: "⚡ Allocate 1 Mana Charge to Sniper",
    text: "Direct hit! Gladeweaver is eliminated before combat begins! Windrider Sniper is resting on your Bench.<br><br>Windrider Sniper has <strong>Multi-Strike</strong>, which requires <strong>3 Charge (⚡ 3/3)</strong> to unlock both strikes. You have 1 Mana remaining from your potion. Let's spend that 1 Mana now to give Windrider Sniper her first Charge (⚡ 1/3)!<br><br>In the End Phase, the <strong>Garrison Bonus</strong> will automatically grant her second Charge for free, bringing her to <strong>⚡ 2/3 Charge</strong>!",
    taskPrompt: "Click 'Charge Sniper ▶'.",
    actionButtonText: "Charge Sniper ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_turn2_select_sniper_bench_charge",
    title: "⚡ Select Windrider Sniper on Bench",
    text: "<strong>Desktop:</strong> Click the pulsing <strong>⚡ Charge</strong> badge on <strong>Windrider Sniper</strong> on your Bench, or click her card to open its preview.<br><strong>Mobile:</strong> <strong>Press &amp; hold</strong> Windrider Sniper to open her preview and tap <strong>'+ Add Charge'</strong> (board Charge badges don't pulse/click on mobile).",
    taskPrompt: "Desktop: Click ⚡ or the card. Mobile: Press & hold Windrider Sniper to open preview.",
    getTargetEl: () => document.getElementById('p1-bench-0'),
    canClick: (t) => {
      const el = document.getElementById('p1-bench-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn2_add_sniper_bench_charge",
    title: "⚡ Add +1 Charge to Sniper",
    text: "Click <strong>'+ Add Charge'</strong> in the side panel to spend 1 Mana (1 -> 0 Mana) and give Windrider Sniper ⚡ 1/3 Charge!",
    taskPrompt: "Click '+ Add Charge'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn2_close_sniper_bench_charge",
    title: "⚔️ Forces Prepared for Combat",
    text: "Windrider Sniper has ⚡ 1/3 Charge on the Bench (will reach ⚡ 2/3 in End Phase), and Bastion Defender has ⚡ 1/1 Charge in the Vanguard. Close the preview to enter Combat!",
    taskPrompt: "Click '✕ Close Preview' (or anywhere outside).",
    getTargetEl: () => document.getElementById('fc-side-close-btn') || document.querySelector('#card-detail-modal .fc-close'),
    canClick: () => true
  },
  {
    id: "id_turn2_advance_combat",
    title: "⚔️ Enter Turn 2 Combat Phase",
    text: "With the enemy Vanguard eliminated and Favar's Battle Zone empty, your units can assault the enemy Hero directly!",
    taskPrompt: "Click 'NEXT PHASE' to enter Combat Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn2_select_bastion",
    title: "⚔️ Declare Strike with Slash",
    text: "Click the <strong>'⚔️ Strike'</strong> button on <strong>Slash</strong> (Skill Slot 1), or open its preview (<strong>press &amp; hold</strong> on mobile) and click <strong>'⚔️ Declare Strike'</strong>!<br><br><em>Tactical Tip:</em> Keeping <strong>Bastion Defender</strong> un-exhausted lets him counterstrike when Favar attacks on his turn!",
    taskPrompt: "Click/tap '⚔️ Strike' on Slash, or open its preview.",
    getTargetEl: () => {
      if (gameState?.players?.[0]?.hero) gameState.players[0].hero.isExhausted = false;
      const p2 = gameState.players[1];
      if (p2 && p2.battleZone.some(s => s !== null)) {
        p2.battleZone = [null, null, null];
        renderAll();
      }
      return document.getElementById('p1-skill-0');
    },
    canClick: (t) => {
      const el = document.getElementById('p1-skill-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn2_declare_bastion",
    title: "⚔️ Declare Slash Strike",
    text: "Confirm strike declaration for <strong>Slash</strong>.",
    taskPrompt: "Click '⚔️ Declare Strike'.",
    getTargetEl: () => {
      if (gameState?.players?.[0]?.hero) gameState.players[0].hero.isExhausted = false;
      return document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
    },
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn2_target_favar_1",
    title: "🎯 Direct Assault on Enemy Hero",
    text: "Because the enemy Battle Zone is empty, strike <strong>Scholar Favar Dahv</strong> directly!",
    taskPrompt: "Click enemy Hero Favar Dahv.",
    getTargetEl: () => document.getElementById('p2-hero-slot'),
    canClick: (t) => {
      const el = document.getElementById('p2-hero-slot');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn2_clash_bastion",
    title: "💥 Athran Strikes Favar Dahv with Slash!",
    text: "Prince Athran strikes with <strong>Slash</strong>! Click <strong>'🎲 Roll Attack (D4)'</strong> to roll your attack die and deal physical damage (D4 + 4 Power = 6 damage, 26 -> 20 HP)!",
    taskPrompt: "Click '🎲 Roll Attack (D4)' to roll dice and resolve damage!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack (D4)' to roll dice and resolve damage!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: () => true
  },
  {
    id: "id_turn2_advance_end",
    title: "⏳ Advance to End Phase (Garrison Bonus for Sniper!)",
    text: "Favar Dahv was hit for 6 damage (down to 20 HP)! Slash spent its 1⚡ Charge on the strike, while Bastion Defender stayed ready (un-exhausted, 1⚡) in your Vanguard so he can counterstrike on Favar's turn.<br><br>In the End Phase, <strong>Windrider Sniper on the Bench will gain +1 Charge from the Garrison Bonus (reaching ⚡ 2 Charge!)</strong><br><br>Click 'NEXT PHASE' to enter End Phase.",
    taskPrompt: "Click 'NEXT PHASE' to enter End Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn2_pass_turn",
    title: "🔁 Pass Turn to Favar Dahv",
    text: "Click 'NEXT PHASE' to pass the turn to Scholar Favar Dahv.",
    taskPrompt: "Click 'NEXT PHASE' to pass the turn.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },

  // --- OPPONENT TURN 2 (FAVAR DAHV) ---
  {
    id: "id_opp_turn2_seeress",
    title: "🔮 Opponent Turn 2: Activated Abilities",
    text: "Favar Dahv generates 6 Mana.<br><br>Units in play can use <strong>Activated Abilities</strong> by paying costs during the Command Phase. Favar activates <strong>Neophyte Seeress's ability</strong> [Mana: 2] to draw another card! (4 Mana remaining)",
    taskPrompt: "Click 'Activate Ability ▶' to watch Favar spend 2 Mana to draw.",
    actionButtonText: "Activate Ability ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_opp_turn2_heal",
    title: "🧪 Opponent Turn 2: Flash Potion & Hero Passive",
    text: "Favar is wounded from Turn 2 (20 HP)! He drinks a <strong>Small Healing Potion</strong> (costs <strong>2 Gold</strong>, 3 -> 1 Gold) to recover <strong>+5 HP</strong> up to 25 HP.<br><br>Healing triggers Favar's Hero passive ability:<br><em style='color:var(--gold);'>\"When Favar recovers health, inspect the top card of his loot deck.\"</em>",
    taskPrompt: "Click 'Drink Potion ▶' to trigger heal & Hero passive.",
    actionButtonText: "Drink Potion ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_opp_turn2_trade",
    title: "⚔️ Opponent Turn 2: Vanguard Summon & Mutual Clash",
    text: "Favar spends 2 Mana to summon <strong>Indignant Water Sprite</strong> (2 Mana, 2 HP) and 1 Mana to charge it (⚡ 1/1), then enters Combat Phase!<br><br>Water Sprite attacks your <strong>Bastion Defender</strong> (3 HP). Enter the Clash Arena to witness both frontlines clash: Water Sprite deals 3 damage to defeat Bastion, and Bastion counterstrikes for 2 damage to defeat Water Sprite!<br><br><strong>Bastion Defender's defeat ability</strong> activates: granting Prince Athran a guaranteed Critical hit chance for his upcoming strike!",
    taskPrompt: "Click 'Launch Frontline Clash ▶' to enter Clash Arena.",
    actionButtonText: "Launch Frontline Clash ▶",
    getTaskPrompt: () => {
      if (gameState.targetingState) {
        return "Click Prince Athran to grant Critical Hit Chance from Bastion Defender's defeat ability!";
      }
      const clashModal = document.getElementById('clash-modal');
      const isClashOpen = Boolean(clashModal && clashModal.style.display && clashModal.style.display !== 'none');
      const activeGameModal = document.getElementById('game-modal');
      const isModalOpen = Boolean(activeGameModal && activeGameModal.classList.contains('active'));
      if (isClashOpen || isModalOpen) {
        return getTutorialClashPrompt("Wait for opponent roll, then click '🎲 Roll Counter'!");
      }
      return "Click 'Launch Frontline Clash ▶' to enter Clash Arena.";
    },
    getTargetEl: () => {
      if (gameState.targetingState) {
        return document.getElementById('p1-hero-slot') || document.querySelector('.card-slot.valid-target');
      }
      const clashModal = document.getElementById('clash-modal');
      const isClashOpen = Boolean(clashModal && clashModal.style.display && clashModal.style.display !== 'none');
      const activeGameModal = document.getElementById('game-modal');
      const isModalOpen = Boolean(activeGameModal && activeGameModal.classList.contains('active'));
      if (isClashOpen || isModalOpen) return getTutorialClashTargetBtn();
      return null;
    },
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud') || t.closest('#clash-actions button') || t.closest('#modal-actions button') || t.closest('.card-slot.valid-target') || t.closest('#p1-hero-slot'))
  },
  {
    id: "id_opp_turn2_charge_end",
    title: "⚡ Opponent Turn 2: Garrison Bonus & Pass Turn",
    text: "In the End Phase, <strong>Neophyte Seeress</strong> on Favar's Bench gains +1 Charge (now fully charged at ⚡ 2/2)!<br><br>Bastion Defender went down in noble frontline clash, leaving Windrider Sniper on your bench with ⚡ 2/3 Charge and charging Prince Athran with Critical power. Ready to take Turn 3?",
    taskPrompt: "Click 'Start Turn 3 ▶' to begin your turn!",
    actionButtonText: "Start Turn 3 ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },

  // --- TURN 3 (ATHRAN: FORM UP & SKILL LEVELING) ---
  {
    id: "id_turn3_intro",
    title: "🏹 Form Up: Move Sniper to Battle Zone & Learn Bash",
    text: "Turn 3 begins! Athran generates 4 Mana (bringing you to 4 Mana and 4 Gold).<br><br>Notice your tactical board:<br>• Windrider Sniper has <strong>2/3 Charge (⚡ 2/3)</strong> from your Turn 2 manual charge and the Garrison Bonus!<br>• First, let's Form Up: Move Windrider Sniper from the Bench into the Battle Zone (Slot 1).<br>• Then, we will learn <strong>Bash (Level 2)</strong> into Skill Slot 2, charge Bash, and spend our final 1 Mana to bring Windrider Sniper to full charge (⚡ 3/3)!",
    taskPrompt: "Click 'Form Up: Move Sniper ▶'.",
    actionButtonText: "Form Up: Move Sniper ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_turn3_select_sniper_bench",
    title: "🏹 Select Windrider Sniper on Bench",
    text: "<strong>Desktop:</strong> Drag <strong>Windrider Sniper</strong> from your Bench (Slot 1) to the Battle Zone, or click her card to open its preview.<br><br><strong>Mobile:</strong> <strong>Press &amp; hold</strong> Windrider Sniper to open her preview, then tap <strong>'⚔️ Deploy to Battle Zone'</strong> (or <strong>'🔄 Move Slot'</strong> to rearrange in the 6-slot view).",
    taskPrompt: "Desktop: Drag to Battle Zone or click to open preview. Mobile: Press & hold to open preview.",
    getTargetEl: () => document.getElementById('p1-bench-0'),
    canClick: (t) => {
      const el = document.getElementById('p1-bench-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn3_deploy_sniper_bz",
    title: "⚔️ Form Up: Deploy to Battle Zone",
    text: "Click <strong>'⚔️ Deploy to Battle Zone'</strong> in the side panel to move Windrider Sniper into the Battle Zone!",
    taskPrompt: "Click '⚔️ Deploy to Battle Zone'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="deployFromDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="deployFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn3_select_bash",
    title: "⚔️ Select Skill: Bash (Level 2)",
    text: "Click on <strong>Bash</strong> in your hand. Notice it costs <strong>2 Mana</strong>, has D4 Attack, and Level 2.",
    taskPrompt: "Click 'Bash' in your hand.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Bash") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Bash") : -1;
      const el = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn3_play_bash",
    title: "⚔️ Learn Bash into Slot 2",
    text: "Click <strong>'▶ Play / Equip to Field'</strong> to learn Bash. Costs 2 Mana (4 -> 2 Mana remaining).",
    taskPrompt: "Click '▶ Play / Equip to Field'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn3_bash_callout",
    title: "🌟 Proficiency 2 Active & Charging Bash",
    text: "Look at Skill Slot 2: <strong>Bash is now learned!</strong><br><br>• <strong style='color:#a855f7;'>Sequential Leveling</strong>: Slot 2 Level 2 requires Slot 1 Level 1.<br>• <strong style='color:#fbbf24;'>Proficiency 2 Active</strong>: Unlocks <em>Aptitude (2x Advantage on attack rolls)</em>!<br><br>You have 2 Mana remaining. Let's spend 1 Mana to give Bash 1 Charge (⚡ 1), and 1 Mana to Windrider Sniper so she has 3 Charge (1 for Turn 3 + 2 for Turn 4)! During the End Phase, the Skill Bonus will let you give Bash +1 more Charge (⚡ 2)!",
    taskPrompt: "Click 'Charge Bash ▶'.",
    actionButtonText: "Charge Bash ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_turn3_select_bash_charge",
    title: "⚡ Select Skill: Bash",
    text: "<strong>Desktop:</strong> Click the pulsing <strong>⚡ Charge</strong> badge on <strong>Bash</strong> in Skill Slot 2, or click the card to open its preview.<br><strong>Mobile:</strong> <strong>Press &amp; hold</strong> Bash to open its preview and tap <strong>'+ Add Charge'</strong>.",
    taskPrompt: "Desktop: Click ⚡ or Bash. Mobile: Press & hold Bash to open preview.",
    getTargetEl: () => document.getElementById('p1-skill-1'),
    canClick: (t) => {
      const el = document.getElementById('p1-skill-1');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn3_add_bash_charge",
    title: "⚡ Allocate 1 Mana into Bash",
    text: "Click <strong>'+ Add Charge'</strong> in the side panel to spend 1 Mana (2 -> 1 Mana) and give Bash ⚡ 1 Charge!",
    taskPrompt: "Click '+ Add Charge'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn3_close_bash_charge",
    title: "⚡ Bash Charged (⚡ 1)",
    text: "Bash now has ⚡ 1 Charge! Close the preview to allocate your remaining 1 Mana to Windrider Sniper.",
    taskPrompt: "Click '✕ Close Preview' (or anywhere outside).",
    getTargetEl: () => document.getElementById('fc-side-close-btn') || document.querySelector('#card-detail-modal .fc-close'),
    canClick: () => true
  },
  {
    id: "id_turn3_select_sniper_charge",
    title: "🏹 Select Windrider Sniper in Battle Zone",
    text: "You have 1 Mana remaining. Windrider Sniper currently has <strong>⚡ 2 Charge</strong>. On <strong>Desktop</strong>, click her pulsing <strong>⚡ Charge</strong> badge or click her card to open its preview. On <strong>Mobile</strong>, <strong>press &amp; hold</strong> her card to open its preview and allocate that final 1 Mana!",
    taskPrompt: "Desktop: Click ⚡ or her card. Mobile: Press & hold Windrider Sniper to open preview.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      return slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      const el = slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn3_add_sniper_charge",
    title: "⚡ Stockpile Charge on Windrider Sniper (⚡ 3)",
    text: "Click <strong>'+ Add Charge'</strong> in the side panel to spend your last 1 Mana (1 -> 0 Mana). Windrider Sniper reaches <strong>⚡ 3 Charge</strong> — enough for 1 strike this turn and 2 Multi-Strike shots next turn!",
    taskPrompt: "Click '+ Add Charge'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"][onclick*=", 1)"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn3_close_sniper_charge",
    title: "⚔️ Forces Fully Ready for Combat!",
    text: "Windrider Sniper now has <strong>⚡ 3 Charge</strong>, and Bash has ⚡ 1! Close the preview to enter Combat!",
    taskPrompt: "Click '✕ Close Preview' (or anywhere outside).",
    getTargetEl: () => document.getElementById('fc-side-close-btn') || document.querySelector('#card-detail-modal .fc-close'),
    canClick: () => true
  },
  {
    id: "id_turn3_advance_combat",
    title: "⚔️ Enter Turn 3 Combat Phase",
    text: "Favar's Battle Zone is wide open! Advance to Combat Phase to let Windrider Sniper strike Favar Dahv!",
    taskPrompt: "Click 'NEXT PHASE' to enter Combat Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn3_select_sniper_strike",
    title: "🏹 Declare Strike with Windrider Sniper",
    text: "Click the <strong>'⚔️ Strike'</strong> button at the bottom of <strong>Windrider Sniper</strong>, or click the card to open its preview and click <strong>'⚔️ Declare Strike'</strong> from there.",
    taskPrompt: "Click '⚔️ Strike' on Windrider Sniper, or click the card to open its preview.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      return slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      const el = slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn3_declare_sniper_strike",
    title: "🏹 Confirm Strike Declaration",
    text: "Click <strong>'⚔️ Declare Strike'</strong> in the side panel.",
    taskPrompt: "Click '⚔️ Declare Strike'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn3_target_favar",
    title: "🎯 Target Enemy Hero",
    text: "Target <strong>Scholar Favar Dahv</strong> with your Ranged strike!",
    taskPrompt: "Click enemy Hero Favar Dahv.",
    getTargetEl: () => document.getElementById('p2-hero-slot'),
    canClick: (t) => {
      const el = document.getElementById('p2-hero-slot');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn3_clash_sniper",
    title: "💥 Sniper Fires on Favar Dahv",
    text: "Windrider Sniper fires! Click <strong>'🎲 Roll Attack (D20)'</strong> to roll accuracy and deal 6 fixed Ranged damage to Favar Dahv (26 HP -> 20 HP)!",
    taskPrompt: "Click '🎲 Roll Attack (D20)' to roll dice and resolve damage!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack (D20)' to roll dice and resolve damage!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: () => true
  },
  {
    id: "id_turn3_advance_end",
    title: "⚡ End Phase: The Skill Charge Bonus",
    text: "Favar Dahv was hit for 6 damage (down to 20 HP), and Windrider Sniper spent 1⚡ (leaving <strong>⚡ 2 Charge</strong> for Turn 4)!<br><br>During the End Phase, you choose <strong>1 learned Skill</strong> to gain <strong>+1 Charge⚡</strong> (Skill Bonus) — granting Bash +1 Charge (<strong>⚡ 2</strong>)!<br><br>Click 'NEXT PHASE' to enter End Phase.",
    taskPrompt: "Click 'NEXT PHASE' to enter End Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn3_pass_turn",
    title: "🔁 Pass Turn to Favar Dahv",
    text: "Click 'NEXT PHASE' to pass the turn to Scholar Favar Dahv.",
    taskPrompt: "Click 'NEXT PHASE' to pass the turn.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },

  // --- OPPONENT TURN 3 (FAVAR DAHV) ---
  {
    id: "id_opp_turn3_deploy_seeress",
    title: "🛡️ Opponent Turn 3: Favar Mobilizes Neophyte Seeress",
    text: "Favar Dahv generates 6 Mana.<br><br>Favar transfers his fully charged <strong>Neophyte Seeress</strong> (⚡ 2/2, 6 HP) from the Bench to the Battle Zone Vanguard!",
    taskPrompt: "Click 'Transfer Seeress to Vanguard ▶'.",
    actionButtonText: "Transfer Seeress to Vanguard ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_opp_turn3_learn_frost",
    title: "❄️ Opponent Turn 3: Favar Learns & Charges Frost",
    text: "Favar plays Level 1 Skill <strong>Frost</strong> (costs 2 Mana, 6 -> 4 Mana) into his Skill Slot 1, then spends 1 Mana to charge it (⚡ 0/1 -> 1/1, 4 -> 3 Mana)!",
    taskPrompt: "Click 'Learn & Charge Frost ▶'.",
    actionButtonText: "Learn & Charge Frost ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_opp_turn3_combat",
    title: "⚔️ Opponent Turn 3: Dual Assault — Frost & Seeress Attack!",
    text: "Favar enters Combat Phase!<br><br>1. <strong>Favar casts Frost</strong>: Melee strike strikes your Vanguard <strong>Windrider Sniper</strong> for 2 damage (8 -> 6 HP)!<br>2. <strong>Neophyte Seeress fires</strong>: Ranged assault targets <strong>Prince Athran</strong> for 5 damage (28 -> 23 HP)!",
    taskPrompt: "Click 'Resolve Enemy Attacks ▶'.",
    actionButtonText: "Resolve Enemy Attacks ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_opp_turn3_end",
    title: "⏳ Opponent Turn 3: End Phase & Pass to Athran",
    text: "Favar's unspent mana clears, exhaustion resets, and Athran draws <strong>Tavern Draught</strong> for Turn 4!<br><br>Ready for <strong>Turn 4: The Grand Finale Lethal Knockout</strong>?",
    taskPrompt: "Click 'Start Turn 4 ▶' to begin your turn!",
    actionButtonText: "Start Turn 4 ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },

  // --- TURN 4 (ATHRAN - THE GRAND FINALE KNOCKOUT!) ---
  {
    id: "id_turn4_intro",
    title: "👑 Turn 4: The Grand Finale Lethal Knockout!",
    text: "Turn 4 begins! Athran generates 4 Mana and 4 Gold. Scholar Favar Dahv has <strong>20 HP</strong>, and <strong>Neophyte Seeress</strong> (6 HP) guards his front.<br><br>Here is our flawless lethal plan for a 100% full knockout this turn:<br>1. <strong>Equip Sharpened Broadsword</strong> (3 Gold) & Charge it (1 Mana).<br>2. <strong>Strike 1</strong>: Windrider Sniper destroys Neophyte Seeress (6 Ranged dmg vs 6 HP) &rarr; blowing the frontline wide open!<br>3. <strong>Drink Tavern Draught</strong> (Flash Item, 1 Gold) &rarr; grants Athran <strong>+2 Power</strong>!<br>4. <strong>Strike 2</strong>: Prince Athran unleashes Level 2 <strong>Bash</strong> + charged <strong>Broadsword</strong> (5 Bash + 3 Broadsword + 6 Power = <strong>14 damage!</strong> Favar 20 -> 6 HP)!<br>5. <strong>Strike 3</strong>: Windrider Sniper uses Multi-Strike to strike Favar Dahv for 6 damage, reducing him to <strong>0 HP evenly!</strong>",
    taskPrompt: "Click 'Equip Sharpened Broadsword ▶'.",
    actionButtonText: "Equip Sharpened Broadsword ▶",
    getTargetEl: () => null,
    canClick: (t) => Boolean(t.closest('#tut-action-text button') || t.closest('#tutorial-hud'))
  },
  {
    id: "id_turn4_equip_sword",
    title: "🗡️ Step 1: Equip Sharpened Broadsword to Prince Athran",
    text: "Click on <strong>Sharpened Broadsword</strong> in hand (costs <strong>3 Gold</strong>, 4 -> 1 Gold).<br><br><strong style='color:var(--gold);'>SAFEGUARD:</strong> Select <strong>Prince Athran</strong> (`#p1-hero-slot`) to attach the blade!",
    taskPrompt: "Click Sharpened Broadsword in hand -> Click Prince Athran.",
    getTargetEl: () => {
      const modal = document.getElementById('game-modal');
      if (modal && modal.classList.contains('active')) {
        const btns = Array.from(document.querySelectorAll('#modal-actions button'));
        return btns.find(b => (b.textContent || '').includes("Hero")) || null;
      }
      const playBtn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      if (playBtn && playBtn.offsetParent !== null) return playBtn;
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Sharpened Broadsword") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Sharpened Broadsword") : -1;
      const cardEl = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      const playBtn = document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      const modalBtn = t.closest('#modal-actions button');
      const isHeroBtn = modalBtn && (modalBtn.textContent || '').includes("Hero");
      return Boolean((cardEl && (t === cardEl || cardEl.contains(t))) || (playBtn && (t === playBtn || playBtn.contains(t))) || isHeroBtn);
    }
  },
  {
    id: "id_turn4_select_broadsword",
    title: "🗡️ Step 2: Inspect & Charge Sharpened Broadsword",
    text: "Prince Athran is now armed with the Broadsword! Equipment Weapons also follow the same <strong>1 Charge per strike</strong> and <strong>Single-Strike / Multi-Strike</strong> rules as Allies and Skills: a <strong>Single-Strike</strong> weapon like Sharpened Broadsword exhausts after its bonus is used until the start of your next turn, while a <strong>Multi-Strike</strong> weapon stays ready to use again as long as it has Charge.<br><br><strong>Desktop:</strong> Click the pulsing <strong>⚡ Charge</strong> badge on the <strong>Sharpened Broadsword</strong> popout above Athran, or click the popout to open its preview.<br><strong>Mobile:</strong> Tap the <strong>Sharpened Broadsword</strong> popout above Prince Athran to open its preview and charge it there!",
    taskPrompt: "Click/tap the 'Sharpened Broadsword' popout above Prince Athran.",
    getTargetEl: () => document.querySelector('#p1-hero-slot .hero-equip-peek') || document.getElementById('p1-hero-slot'),
    canClick: (t) => {
      const peek = document.querySelector('#p1-hero-slot .hero-equip-peek');
      return Boolean(peek && (t === peek || peek.contains(t)));
    }
  },
  {
    id: "id_turn4_add_sword_charge",
    title: "⚡ Step 3: Spend 1 Mana to Charge Sharpened Broadsword",
    text: "Notice the Broadsword has <strong>⚡ 0 Charge</strong>. When charged (1⚡), it adds +D4 Melee damage to Prince Athran's attacks!<br><br>Spend <strong>1 Mana</strong> (4 -> 3 Mana) to charge the Broadsword to <strong>⚡ 1</strong>!",
    taskPrompt: "Click '+ Add Charge' (⚡ 0 -> 1).",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="modifyChargeFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn4_close_sword_charge",
    title: "🗡️ Broadsword Charged!",
    text: "The Sharpened Broadsword is now charged at <strong>⚡ 1</strong>!<br><br>Close the gear preview to return to the battlefield.",
    taskPrompt: "Click '✕' or outside modal to close preview.",
    getTargetEl: () => document.querySelector('#card-detail-modal .fc-close') || document.getElementById('fc-side-close-btn'),
    canClick: (t) => {
      const closeBtn = document.querySelector('#card-detail-modal .fc-close');
      const sideCloseBtn = document.getElementById('fc-side-close-btn');
      const modal = document.getElementById('card-detail-modal');
      return Boolean((closeBtn && (t === closeBtn || closeBtn.contains(t))) || (sideCloseBtn && (t === sideCloseBtn || sideCloseBtn.contains(t))) || t === modal);
    }
  },
  {
    id: "id_turn4_advance_combat",
    title: "⚔️ Step 4: Advance to Combat Phase",
    text: "Broadsword is charged (⚡ 1), Bash is charged (⚡ 2), and Windrider Sniper has (⚡ 2) for 2 Multi-Strike shots! Advance to Combat Phase to execute the knockout sequence!",
    taskPrompt: "Click 'NEXT PHASE' to enter Combat Phase.",
    getTargetEl: () => document.getElementById('btn-next-phase'),
    canClick: (t) => {
      const btn = document.getElementById('btn-next-phase');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn4_select_sniper_1",
    title: "🏹 Strike 1: Select Windrider Sniper",
    text: "Enemy Vanguard <strong>Neophyte Seeress</strong> (6 HP) blocks the path to Favar Dahv.<br><br>Click the <strong>'⚔️ Strike'</strong> button at the bottom of <strong>Windrider Sniper</strong>, or click the card to open its preview and click <strong>'⚔️ Declare Strike'</strong> to eliminate her!",
    taskPrompt: "Click '⚔️ Strike' on Windrider Sniper, or click the card to open its preview.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      return slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      const el = slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn4_declare_sniper_1",
    title: "⚔️ Confirm Strike 1",
    text: "Click <strong>'⚔️ Declare Strike'</strong> in the side panel.",
    taskPrompt: "Click '⚔️ Declare Strike'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn4_target_seeress",
    title: "🎯 Target Neophyte Seeress",
    text: "Target enemy Vanguard <strong>Neophyte Seeress</strong> (`#p2-bz-0`) to eliminate her!",
    taskPrompt: "Click enemy Vanguard Neophyte Seeress.",
    getTargetEl: () => document.getElementById('p2-bz-0'),
    canClick: (t) => {
      const el = document.getElementById('p2-bz-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn4_clash_sniper_1",
    title: "💥 Sniper Eliminates Neophyte Seeress",
    text: "Windrider Sniper releases a 6 fixed Ranged damage volley, obliterating the 6 HP Seeress! Favar Dahv's frontline is blown wide open!",
    taskPrompt: "Click '🎲 Roll Attack (D20)' to roll dice and resolve damage!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack (D20)' to roll dice and resolve damage!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: () => true
  },
  {
    id: "id_turn4_play_flash",
    title: "🧪 Step 5: Drink Tavern Draught (+2 Power)",
    text: "Click on <strong>Tavern Draught</strong> in hand (costs <strong>1 Gold</strong>, 1 -> 0 Gold) -> Select <strong>Prince Athran</strong> (`#p1-hero-slot`) to empower his melee strike with +2 Power!",
    taskPrompt: "Click Tavern Draught in hand -> Click Prince Athran.",
    getTargetEl: () => {
      if (gameState.targetingState) return document.getElementById('p1-hero-slot');
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Tavern Draught") : -1;
      return idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const idx = p ? p.hand.findIndex(c => c && c.name === "Tavern Draught") : -1;
      const cardEl = idx !== -1 ? document.getElementById('p1-hand-card-' + idx) : null;
      const playBtn = document.querySelector('#card-detail-modal button[onclick*="playFlashFromHandDetail"]') || document.querySelector('#card-detail-modal button[onclick*="playFromHandDetail"]');
      const heroSlot = document.getElementById('p1-hero-slot');
      const isHeroClick = heroSlot && (t === heroSlot || heroSlot.contains(t));
      return Boolean((cardEl && (t === cardEl || cardEl.contains(t))) || (playBtn && (t === playBtn || playBtn.contains(t))) || isHeroClick);
    }
  },
  {
    id: "id_turn4_select_bash",
    title: "💥 Strike 2: Select Skill Bash",
    text: "Prince Athran is empowered by Tavern Draught (+2 Power) and armed with the Sharpened Broadsword! Click the <strong>'⚔️ Strike'</strong> button at the bottom of <strong>Bash</strong> (`#p1-skill-1`), or click the card to open its preview and click <strong>'⚔️ Declare Strike'</strong> from there.",
    taskPrompt: "Click '⚔️ Strike' on Bash, or click Bash to open its preview.",
    getTargetEl: () => document.getElementById('p1-skill-1'),
    canClick: (t) => {
      const el = document.getElementById('p1-skill-1');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn4_declare_bash",
    title: "⚔️ Confirm Strike 2",
    text: "Click <strong>'⚔️ Declare Strike'</strong> in the side panel.",
    taskPrompt: "Click '⚔️ Declare Strike'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn4_target_favar_bash",
    title: "🗡️ Activate Broadsword Bonus & Target Favar Dahv",
    text: "Click <strong>'Yes, Use Bonus'</strong> in the Weapon Charged prompt to spend <strong>1⚡</strong> and add Sharpened Broadsword's +D4 Attack Die to Bash (since it is a <strong>Single-Strike</strong> weapon, it will also exhaust until your next turn), then target enemy Hero <strong>Scholar Favar Dahv</strong> (`#p2-hero-slot`) to deliver Athran's crushing blow!",
    taskPrompt: "Click 'Yes, Use Bonus' -> Click enemy Hero Favar Dahv.",
    getTaskPrompt: () => {
      const modal = document.getElementById('game-modal');
      if (modal && modal.classList.contains('active')) {
        const useBonusBtn = Array.from(document.querySelectorAll('#modal-actions button')).find(b => (b.textContent || '').includes("Use Bonus"));
        if (useBonusBtn) return "Click 'Yes, Use Bonus' to activate Sharpened Broadsword (+D4 Attack Die)!";
      }
      return "Click enemy Hero Favar Dahv.";
    },
    getTargetEl: () => {
      const modal = document.getElementById('game-modal');
      if (modal && modal.classList.contains('active')) {
        const useBonusBtn = Array.from(document.querySelectorAll('#modal-actions button')).find(b => (b.textContent || '').includes("Use Bonus"));
        if (useBonusBtn) return useBonusBtn;
      }
      return document.getElementById('p2-hero-slot');
    },
    canClick: (t) => {
      const modalBtn = t.closest('#modal-actions button');
      if (modalBtn) return (modalBtn.textContent || '').includes("Use Bonus");
      const el = document.getElementById('p2-hero-slot');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn4_clash_bash",
    title: "💥 Athran's Brutal Strike with Bash & Broadsword!",
    text: "Prince Athran charges in! Bash rolls a <strong>5</strong>, Sharpened Broadsword rolls a <strong>3</strong>, plus <strong>6 Power</strong> (+4 Base + 2 Tavern Draught) = <strong>14 massive damage!</strong> Favar Dahv is reduced from 20 HP to 6 HP!",
    taskPrompt: "Click '🎲 Roll Attack (D4)' to roll dice and resolve damage!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack (D4)' to roll dice and resolve damage!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: () => true
  },
  {
    id: "id_turn4_select_sniper_2",
    title: "🏹 Strike 3: Multi-Strike Finishing Shot",
    text: "Scholar Favar Dahv is staggering at <strong>3 HP</strong>!<br><br>Because Windrider Sniper has <strong>Multi-Strike</strong>, she is NOT exhausted and can strike again in the same Combat Phase!<br><br>Click the <strong>'⚔️ Strike'</strong> button at the bottom of <strong>Windrider Sniper</strong>, or click her card to open the preview and click <strong>'⚔️ Declare Strike'</strong>.",
    taskPrompt: "Click '⚔️ Strike' on Windrider Sniper, or click her card to open the preview.",
    getTargetEl: () => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      return slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
    },
    canClick: (t) => {
      const p = gameState.players[0];
      const slot = p.battleZone.findIndex(u => u && u.name === "Windrider Sniper");
      const el = slot !== -1 ? document.getElementById('p1-bz-' + slot) : document.getElementById('p1-bz-0');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn4_declare_sniper_2",
    title: "⚔️ Confirm Final Strike",
    text: "Click <strong>'⚔️ Declare Strike'</strong> in the side panel.",
    taskPrompt: "Click '⚔️ Declare Strike'.",
    getTargetEl: () => document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]'),
    canClick: (t) => {
      const btn = document.querySelector('#card-detail-modal button[onclick*="declareStrikeFromDetail"]');
      return Boolean(btn && (t === btn || btn.contains(t)));
    }
  },
  {
    id: "id_turn4_target_favar_sniper",
    title: "🎯 Target Favar Dahv for the Finish!",
    text: "Target enemy Hero <strong>Scholar Favar Dahv</strong> (`#p2-hero-slot`) for the final shot!",
    taskPrompt: "Click enemy Hero Favar Dahv.",
    getTargetEl: () => document.getElementById('p2-hero-slot'),
    canClick: (t) => {
      const el = document.getElementById('p2-hero-slot');
      return Boolean(el && (t === el || el.contains(t)));
    }
  },
  {
    id: "id_turn4_clash_sniper_2",
    title: "👑 The Lethal Knockout Blow!",
    text: "Windrider Sniper releases her final arrow for 6 fixed Ranged damage, reducing Favar Dahv from 6 HP to <strong>0 HP evenly!</strong>",
    taskPrompt: "Click '🎲 Roll Attack (D20)' to win the battle!",
    getTaskPrompt: () => getTutorialClashPrompt("Click '🎲 Roll Attack (D20)' to win the battle!"),
    getTargetEl: () => getTutorialClashTargetBtn(),
    canClick: () => true
  }
];

function initTutorialEngine() {
  tutorialState.active = true;
  tutorialState.stepIndex = 0;
  tutorialState.manualDockOverride = null;
  tutorialState.isMinimized = false;
  document.removeEventListener('click', tutorialGlobalClickHandler, true);
  document.addEventListener('click', tutorialGlobalClickHandler, true);
  window.removeEventListener('resize', updateTutorialUI);
  window.addEventListener('resize', updateTutorialUI);
  updateTutorialUI();
}

function cleanupTutorialEngine() {
  tutorialState.active = false;
  tutorialState.manualDockOverride = null;
  tutorialState.isMinimized = false;
  cancelTargeting(false);
  document.removeEventListener('click', tutorialGlobalClickHandler, true);
  window.removeEventListener('resize', updateTutorialUI);
  const hud = document.getElementById('tutorial-hud');
  if (hud) hud.style.display = 'none';
  const ptr = document.getElementById('tutorial-pointer');
  if (ptr) ptr.style.display = 'none';
  document.querySelectorAll('.tutorial-target').forEach(el => el.classList.remove('tutorial-target'));
  document.querySelectorAll('.tutorial-force-hover').forEach(el => el.classList.remove('tutorial-force-hover', 'mobile-card-expanded'));
}

function updateTutorialHUDPosition(targetEl, isCardDetailOpen) {
  const hud = document.getElementById('tutorial-hud');
  if (!hud) return;

  // If user explicitly chose a position for this step, respect it
  if (tutorialState.manualDockOverride) {
    if (tutorialState.manualDockOverride === 'bottom') {
      hud.classList.add('hud-bottom');
    } else {
      hud.classList.remove('hud-bottom');
    }
    updateDockButtonText(hud.classList.contains('hud-bottom'));
    return;
  }

  const steps = typeof getActiveTutorialSteps === 'function' ? getActiveTutorialSteps() : [];
  const currentStep = steps[tutorialState.stepIndex];
  const isScoutStep = Boolean(currentStep && (currentStep.id === 'scout' || currentStep.id === 'id_scout' || currentStep.preferredDock === 'top'));

  // Player Hand Region Docking:
  // Modal always fits into the player hand region (docked at the bottom)
  // ONLY when having to click on a card in hand does it move to the top!
  // Scout phase defaults to the top so it doesn't obstruct cards or buttons in the modal!
  const isTargetInHand = Boolean(
    targetEl && (
      (targetEl.id && targetEl.id.startsWith('p1-hand-card')) ||
      targetEl.classList.contains('hand-card') ||
      Boolean(targetEl.closest('#player-hand-container')) ||
      Boolean(targetEl.closest('.hand-card'))
    )
  );
  const clashModal = document.getElementById('clash-modal');
  const isClashOpen = Boolean(clashModal && clashModal.style.display && clashModal.style.display !== 'none');
  const clashActionBtn = isClashOpen ? document.querySelector('#clash-actions button:not([onclick*="triggerAttackerClashFlash"])') : null;
  const clashBtnText = clashActionBtn ? (clashActionBtn.textContent || '') : '';
  const isPostRollClashBtn = isClashOpen && (clashBtnText.includes('Roll Counter') || clashBtnText.includes('Resolve') || clashBtnText.includes('Complete'));

  let shouldDockBottom = !isTargetInHand && !isScoutStep && !isPostRollClashBtn;

  if (shouldDockBottom) {
    hud.classList.add('hud-bottom');
  } else {
    hud.classList.remove('hud-bottom');
  }
  updateDockButtonText(shouldDockBottom);
}

function updateDockButtonText(isBottom) {
  const btn = document.getElementById('tut-dock-btn');
  if (btn) btn.innerHTML = isBottom ? '⬆ Dock Top' : '⬇ Dock Bottom';
}

function toggleTutorialHUDDock(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const hud = document.getElementById('tutorial-hud');
  if (!hud) return;
  const isBottom = hud.classList.contains('hud-bottom');
  if (isBottom) {
    hud.classList.remove('hud-bottom');
    tutorialState.manualDockOverride = 'top';
    updateDockButtonText(false);
  } else {
    hud.classList.add('hud-bottom');
    tutorialState.manualDockOverride = 'bottom';
    updateDockButtonText(true);
  }
}

function getTutorialPages(rawText) {
  if (!rawText) return [""];
  // Split on double <br> or paragraphs
  const rawParts = rawText.split(/(?:<br\s*\/?>\s*){2,}|(?:\r?\n){2,}/i).map(s => s.trim()).filter(Boolean);
  const refined = [];
  rawParts.forEach(part => {
    if (part.includes('•') && /<br\s*\/?>\s*•/i.test(part)) {
      const sub = part.split(/<br\s*\/?>\s*(?=•)/i).map(s => s.trim()).filter(Boolean);
      refined.push(...sub);
    } else {
      refined.push(part);
    }
  });
  if (refined.length === 0) return [rawText];
  return refined;
}

function pageTutorialText(delta) {
  if (!tutorialState || !tutorialState.active) return;
  const steps = getActiveTutorialSteps();
  const currentStep = steps[tutorialState.stepIndex];
  if (!currentStep) return;
  const pages = getTutorialPages(currentStep.text);
  let cur = tutorialState.textPage || 0;
  cur += delta;
  if (cur < 0) cur = 0;
  if (cur >= pages.length) cur = pages.length - 1;
  tutorialState.textPage = cur;
  updateTutorialTextDisplay(currentStep);
}

function updateTutorialTextDisplay(currentStep) {
  if (!currentStep) return;
  const pages = getTutorialPages(currentStep.text);
  if (tutorialState.textPage === undefined || tutorialState.lastPagingStep !== tutorialState.stepIndex) {
    tutorialState.textPage = 0;
    tutorialState.lastPagingStep = tutorialState.stepIndex;
  }
  const curPage = Math.min(tutorialState.textPage, pages.length - 1);
  tutorialState.textPage = curPage;

  const textEl = document.getElementById('tut-text');
  if (textEl) textEl.innerHTML = pages[curPage] || currentStep.text;

  const pageInd = document.getElementById('tut-page-indicator');
  const prevBtn = document.getElementById('tut-prev-text-btn');
  const nextBtn = document.getElementById('tut-next-text-btn');

  if (pages.length > 1) {
    if (pageInd) {
      pageInd.style.display = 'inline';
      pageInd.innerText = `(${curPage + 1}/${pages.length})`;
    }
    if (prevBtn) {
      prevBtn.style.display = 'inline-block';
      prevBtn.disabled = (curPage === 0);
    }
    if (nextBtn) {
      nextBtn.style.display = 'inline-block';
      nextBtn.disabled = (curPage === pages.length - 1);
      nextBtn.classList.toggle('pulse-btn', curPage < pages.length - 1);
    }
  } else {
    if (pageInd) pageInd.style.display = 'none';
    if (prevBtn) prevBtn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'none';
  }
}

function updateTutorialUI() {
  if (!tutorialState || !tutorialState.active) {
    const hud = document.getElementById('tutorial-hud');
    if (hud) hud.style.display = 'none';
    const ptr = document.getElementById('tutorial-pointer');
    if (ptr) ptr.style.display = 'none';
    document.querySelectorAll('.tutorial-target').forEach(el => el.classList.remove('tutorial-target'));
    document.querySelectorAll('.tutorial-force-hover').forEach(el => el.classList.remove('tutorial-force-hover', 'mobile-card-expanded'));
    return;
  }

  const steps = getActiveTutorialSteps();
  const currentStep = steps[tutorialState.stepIndex];
  if (!currentStep) return;

  const cardModal = document.getElementById('card-detail-modal');
  const isCardDetailOpen = Boolean(cardModal && (cardModal.style.display === 'flex' || cardModal.offsetHeight > 0));

  if (currentStep.requiredPhase && PHASES[gameState.currentPhaseIndex] !== currentStep.requiredPhase) {
    gameState.currentPhaseIndex = PHASES.indexOf(currentStep.requiredPhase);
    updatePhaseTracker();
  } else {
    // Safety net: ensure phase matches the step's phase requirements
    const combatStepIds = [
      'select_attacker', 'declare_strike_btn', 'select_target_vanguard', 'clash_roll',
      'select_ranged_attacker', 'declare_ranged_strike', 'target_enemy_hero', 'clash_roll_ranged_1',
      'multi_strike_2nd', 'declare_multi_strike_btn', 'target_enemy_hero_2', 'clash_roll_final'
    ];
    const commandStepIds = [
      'hero_health', 'hero_mana', 'hero_power', 'hero_dexterity', 'hero_gold', 'hero_overview',
      'melee_inspect', 'deploy_vanguard', 'equip_select', 'equip_play_btn', 'equip_target_hero',
      'charge_inspect', 'charge_add', 'charge_close',
      'turn2_intro', 'ranged_play_btn', 'deploy_bench', 'charge_bench_select',
      'charge_bench_add', 'charge_bench_close'
    ];
    if (combatStepIds.includes(currentStep.id) && PHASES[gameState.currentPhaseIndex] !== 'COMBAT') {
      gameState.currentPhaseIndex = PHASES.indexOf('COMBAT');
      updatePhaseTracker();
      if (isCardDetailOpen) {
        if ((currentStep.id === 'declare_strike_btn' || currentStep.id === 'declare_ranged_strike' || currentStep.id === 'declare_multi_strike_btn') && gameState.players[0].battleZone[0]) {
          openCardDetail(0, 'bz', 0);
        }
      }
    } else if (commandStepIds.includes(currentStep.id) && PHASES[gameState.currentPhaseIndex] !== 'COMMAND') {
      gameState.currentPhaseIndex = PHASES.indexOf('COMMAND');
      updatePhaseTracker();
    }
  }

  if (['id_turn1_advance_end', 'id_turn2_advance_combat', 'id_turn2_advance_end', 'id_turn3_advance_combat', 'id_turn3_advance_end', 'id_turn4_advance_combat'].includes(currentStep.id)) {
    closeCardDetail();
  }

  document.querySelectorAll('.tutorial-target').forEach(el => el.classList.remove('tutorial-target'));
  document.querySelectorAll('.tutorial-force-hover').forEach(el => el.classList.remove('tutorial-force-hover', 'mobile-card-expanded'));

  if (['hero_health', 'hero_mana', 'hero_power', 'hero_dexterity'].includes(currentStep.id)) {
    const heroSlotEl = document.getElementById('p1-hero-slot');
    if (heroSlotEl) {
      heroSlotEl.classList.add('tutorial-force-hover', 'mobile-card-expanded');
    }
  }

  const targetEl = currentStep.getTargetEl ? currentStep.getTargetEl() : null;
  if (targetEl) {
    targetEl.classList.add('tutorial-target');
    updateTutorialPointer(targetEl);
  } else {
    updateTutorialPointer(null);
  }

  const hud = document.getElementById('tutorial-hud');
  if (hud) {
    updateTutorialHUDPosition(targetEl, isCardDetailOpen);
    hud.style.display = 'block';
    const numEl = document.getElementById('tut-step-num');
    if (numEl) numEl.innerText = `Step ${tutorialState.stepIndex + 1}/${steps.length}`;
    const badgeEl = document.getElementById('tut-badge-text');
    if (badgeEl) badgeEl.innerText = tutorialState.mode === "INDEPTH" ? "In-Depth Tutorial" : "Quickstart Tutorial";
    const titleEl = document.getElementById('tut-title');
    if (titleEl) titleEl.innerHTML = currentStep.title;
    
    updateTutorialTextDisplay(currentStep);

    const actionEl = document.getElementById('tut-action-text');
    if (actionEl) {
      const basePrompt = (typeof currentStep.getTaskPrompt === 'function') ? currentStep.getTaskPrompt() : currentStep.taskPrompt;
      const clashModal = document.getElementById('clash-modal');
      const isClashOpen = Boolean(clashModal && clashModal.style.display && clashModal.style.display !== 'none');
      const activeGameModal = document.getElementById('game-modal');
      const isGameModalOpen = Boolean(activeGameModal && activeGameModal.classList.contains('active'));
      if (currentStep.actionButtonText && !isClashOpen && !isGameModalOpen && !gameState.targetingState) {
        const btnBg = tutorialState.mode === "INDEPTH" ? "linear-gradient(135deg, #10b981, #059669)" : "linear-gradient(135deg, #f59e0b, #d97706)";
        actionEl.innerHTML = `<span>${basePrompt}</span> <button class="btn btn-primary" onclick="handleTutorialActionButtonClick('${currentStep.id}')" style="margin-left:10px; padding:3px 12px; font-size:0.75rem; background:${btnBg}; cursor:pointer;">${currentStep.actionButtonText}</button>`;
      } else {
        actionEl.innerText = basePrompt;
      }
    }
  }
}

let _tutorialPointerRafId = null;
let _tutorialPointerTargetEl = null;

function _positionTutorialPointer(ptr, targetEl) {
  if (!targetEl || !targetEl.isConnected || !tutorialState.active) {
    ptr.style.display = 'none';
    return false;
  }
  const rect = targetEl.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    ptr.style.display = 'none';
    return false;
  }
  ptr.style.display = 'block';
  let nextTop, nextLeft, nextHtml;
  if (rect.top < 110) {
    nextHtml = '👆';
    nextTop = Math.round(Math.max(0, rect.bottom + 8)) + 'px';
    nextLeft = Math.round(Math.max(0, rect.left + (rect.width / 2) - 18)) + 'px';
  } else {
    nextHtml = '👇';
    nextTop = Math.round(Math.max(0, rect.top - 46)) + 'px';
    nextLeft = Math.round(Math.max(0, rect.left + (rect.width / 2) - 18)) + 'px';
  }
  if (ptr.innerHTML !== nextHtml) ptr.innerHTML = nextHtml;
  if (ptr.style.top !== nextTop) ptr.style.top = nextTop;
  if (ptr.style.left !== nextLeft) ptr.style.left = nextLeft;
  return true;
}

function updateTutorialPointer(targetEl) {
  let ptr = document.getElementById('tutorial-pointer');
  if (!ptr) {
    ptr = document.createElement('div');
    ptr.id = 'tutorial-pointer';
    ptr.className = 'tutorial-pointer-indicator';
    ptr.innerHTML = '👇';
    document.body.appendChild(ptr);
  }

  _tutorialPointerTargetEl = targetEl || null;
  if (_tutorialPointerRafId) {
    cancelAnimationFrame(_tutorialPointerRafId);
    _tutorialPointerRafId = null;
  }

  if (!_positionTutorialPointer(ptr, _tutorialPointerTargetEl)) {
    return;
  }

  const trackPointer = () => {
    if (!_tutorialPointerTargetEl || !tutorialState.active) {
      ptr.style.display = 'none';
      _tutorialPointerRafId = null;
      return;
    }
    if (!_tutorialPointerTargetEl.isConnected) {
      const steps = typeof getActiveTutorialSteps === 'function' ? getActiveTutorialSteps() : null;
      const step = steps && steps[tutorialState.stepIndex];
      if (step && typeof step.getTargetEl === 'function') {
        _tutorialPointerTargetEl = step.getTargetEl() || null;
      }
    }
    _positionTutorialPointer(ptr, _tutorialPointerTargetEl);
    _tutorialPointerRafId = requestAnimationFrame(trackPointer);
  };
  _tutorialPointerRafId = requestAnimationFrame(trackPointer);
}

function advanceTutorialStep() {
  if (!tutorialState || !tutorialState.active) return;
  tutorialState.manualDockOverride = null;
  tutorialState.textPage = 0;
  const steps = getActiveTutorialSteps();
  if (tutorialState.stepIndex < steps.length - 1) {
    tutorialState.stepIndex += 1;
    setTimeout(updateTutorialUI, 40);
    setTimeout(updateTutorialUI, 160);
  }
}

function setTutorialStepById(stepId) {
  if (!tutorialState || !tutorialState.active) return;
  tutorialState.manualDockOverride = null;
  tutorialState.textPage = 0;
  const steps = getActiveTutorialSteps();
  const idx = steps.findIndex(s => s.id === stepId);
  if (idx !== -1) {
    tutorialState.stepIndex = idx;
    setTimeout(updateTutorialUI, 40);
    setTimeout(updateTutorialUI, 160);
  }
}

function tutorialGlobalClickHandler(e) {
  if (!tutorialState || !tutorialState.active) return;
  const steps = getActiveTutorialSteps();
  const currentStep = steps[tutorialState.stepIndex];
  if (!currentStep) return;

  if (e.target.closest('#tutorial-hud') || e.target.closest('.tutorial-hud')) return;

  // Allow passive popup OK button
  if (e.target.closest('button[id^="popup-ok-btn"]')) return;

  // If game-modal is active, handle modal action buttons cleanly
  const activeModal = document.getElementById('game-modal');
  if (activeModal && activeModal.classList.contains('active')) {
    const modalBtn = e.target.closest('#modal-actions button');
    if (modalBtn) {
      if (currentStep.id === 'deploy_vanguard' || currentStep.id === 'deploy_vanguard_sniper' || currentStep.id === 'id_bastion_deploy_bz') {
        if ((modalBtn.textContent || '').includes("Battle Zone")) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        showToast("👉 Please select Battle Zone!");
        return false;
      } else if (currentStep.id === 'id_bastion_deploy_bench' || currentStep.id === 'id_sniper_deploy_bench') {
        if ((modalBtn.textContent || '').includes("Bench")) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        showToast("👉 Please select Bench!");
        return false;
      } else if (currentStep.id === 'equip_target_hero' || currentStep.id === 'id_turn4_equip_sword') {
        if ((modalBtn.textContent || '').includes("Hero")) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        showToast("👉 Please select Prince Athran to equip the Sharpened Broadsword!");
        return false;
      } else if (currentStep.id === 'scout' || currentStep.id === 'id_scout') {
        if ((modalBtn.textContent || '').includes("Keep") || (modalBtn.textContent || '').includes("Ready")) return;
      } else if (currentStep.id === 'id_turn1_trade_card') {
        if ((modalBtn.textContent || '').includes("Leather Tunic")) return;
      } else if (Array.from(activeModal.querySelectorAll('#modal-actions button')).some(b => (b.textContent || '').includes("Use Bonus"))) {
        if ((modalBtn.textContent || '').includes("Use Bonus")) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        showToast("👉 Click 'Yes, Use Bonus' to activate your charged Sharpened Broadsword!");
        return false;
      } else {
        // Any roll animation (e.g. "🎲 Roll D4", "🎲 Roll D20", "Continue")
        return;
      }
    }
  }

  // Allow clash modal buttons: Roll, Roll Counter, Resolve Strike, Complete Strike (block Flash / Ability in tutorial)
  const clashBtnEl = e.target.closest('#clash-actions button');
  if (clashBtnEl) {
    const onclickAttr = clashBtnEl.getAttribute('onclick') || '';
    if (onclickAttr.includes('triggerAttackerClashFlash')) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      showToast("👉 Click the Roll Attack button to roll dice and resolve damage!");
      return false;
    }
    return;
  }

  // Allow targeting banner and valid board targets if targeting state is active
  if (gameState.targetingState) {
    if (currentStep.id === 'id_turn4_play_flash') {
      const heroSlot = document.getElementById('p1-hero-slot');
      if (e.target.closest('#targeting-banner') || (heroSlot && (e.target === heroSlot || heroSlot.contains(e.target)))) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      showToast("👉 Select Prince Athran to drink the Tavern Draught!");
      return false;
    }
    if (e.target.closest('#targeting-banner') || e.target.closest('.card-slot.valid-target')) {
      return;
    }
  }

  const chargeAddStepIds = [
    'charge_add', 'charge_sniper_add', 'charge_bench_add', 'id_bastion_add_charge', 'id_sniper_add_charge',
    'id_turn2_add_sniper_charge', 'id_turn2_add_sniper_bench_charge',
    'id_turn3_add_bash_charge', 'id_turn3_add_sniper_charge',
    'id_turn4_add_sword_charge'
  ];
  const chargeCloseStepIds = [
    'charge_close', 'charge_sniper_close', 'charge_bench_close', 'id_bastion_close_charge', 'id_sniper_close_charge',
    'id_turn2_close_sniper_charge', 'id_turn2_close_sniper_bench_charge',
    'id_turn3_close_bash_charge', 'id_turn3_close_sniper_charge',
    'id_turn4_close_sword_charge'
  ];

  if (chargeAddStepIds.includes(currentStep.id)) {
    const chargeBtn = e.target.closest('#card-detail-modal button[onclick*="modifyChargeFromDetail"]');
    if (chargeBtn) return;
  } else if (chargeCloseStepIds.includes(currentStep.id)) {
    closeCardDetail();
    return;
  }

  const targetEl = currentStep.getTargetEl ? currentStep.getTargetEl() : null;
  if (targetEl && (e.target === targetEl || targetEl.contains(e.target))) {
    if (currentStep.id === 'id_turn1_trade_btn') {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn1_pass_turn') {
      setTutorialStepById('id_opp_turn1_glade');
    } else if (currentStep.id === 'id_turn2_pass_turn') {
      setTutorialStepById('id_opp_turn2_seeress');
    } else if (currentStep.id === 'id_turn3_pass_turn') {
      setTutorialStepById('id_opp_turn3_deploy_seeress');
    } else if (currentStep.id === 'id_sniper_target_glade') {
      advanceTutorialStep();
    }
    return;
  }

  const isAllowed = currentStep.canClick ? currentStep.canClick(e.target) : false;
  if (!isAllowed) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if (targetEl) {
      targetEl.classList.remove('tutorial-shake');
      void targetEl.offsetWidth;
      targetEl.classList.add('tutorial-shake');
    }
    showToast("👉 Follow the tutorial: " + currentStep.taskPrompt);
    return false;
  }
}

function onTutorialAction(type, payload) {
  if (!tutorialState || !tutorialState.active) return;
  const steps = getActiveTutorialSteps();
  const currentStep = steps[tutorialState.stepIndex];
  if (!currentStep) return;

  if (type === 'SCOUT_KEPT' && (currentStep.id === 'scout' || currentStep.id === 'id_scout')) {
    advanceTutorialStep();
  } else if (type === 'CARD_TRADED') {
    if (currentStep.id === 'id_turn1_trade_card') {
      advanceTutorialStep();
    }
  } else if (type === 'CARD_DETAIL_OPENED') {
    if ((currentStep.id === 'hero_overview' || currentStep.id === 'id_bastion_inspect') && payload.card?.name === 'Bastion Defender') {
      advanceTutorialStep();
    } else if (currentStep.id === 'equip_select' && payload.card?.name === 'Leather Tunic') {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_bastion_select_charge' && (payload.zone === 'bz' || payload.card?.name === 'Bastion Defender')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn1_learn_slash_inspect' && payload.card?.name === 'Slash') {
      advanceTutorialStep();
    } else if (currentStep.id === 'charge_inspect' && (payload.zone === 'bz' || payload.card?.name === 'Bastion Defender')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn2_select_bastion_bench' && (payload.zone === 'bench' || payload.card?.name === 'Bastion Defender')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn2_select_mana_potion' && payload.card?.name === 'Small Mana Potion') {
      advanceTutorialStep();
    } else if ((currentStep.id === 'turn2_intro' || currentStep.id === 'id_sniper_inspect') && payload.card?.name === 'Windrider Sniper') {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn2_select_sniper_bench_charge' && (payload.zone === 'bench' || payload.card?.name === 'Windrider Sniper')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn2_select_sniper_charge' && (payload.zone === 'bz' || payload.card?.name === 'Windrider Sniper')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'select_attacker' && payload.card?.name === 'Bastion Defender') {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn2_select_bastion' && (payload.zone === 'skill' || payload.card?.name === 'Slash')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_select_sniper_bench' && (payload.zone === 'bench' || payload.card?.name === 'Windrider Sniper')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_select_bash' && payload.card?.name === 'Bash') {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_select_sniper_charge' && (payload.zone === 'bz' || payload.card?.name === 'Windrider Sniper')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_select_bash_charge' && (payload.zone === 'skill' || payload.card?.name === 'Bash')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_select_sniper_strike' && (payload.zone === 'bz' || payload.card?.name === 'Windrider Sniper')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn4_select_broadsword' && (payload.zone === 'equip' || payload.card?.name === 'Sharpened Broadsword')) {
      advanceTutorialStep();
    } else if ((currentStep.id === 'id_turn4_select_sniper_1' || currentStep.id === 'id_turn4_select_sniper_2') && (payload.zone === 'bz' || payload.card?.name === 'Windrider Sniper')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn4_select_bash' && (payload.zone === 'skill' || payload.card?.name === 'Bash')) {
      advanceTutorialStep();
    } else if ((currentStep.id === 'charge_sniper_select' || currentStep.id === 'charge_bench_select' || currentStep.id === 'id_sniper_charge_select') && (payload.zone === 'bz' || payload.zone === 'bench' || payload.card?.name === 'Windrider Sniper')) {
      advanceTutorialStep();
    } else if ((currentStep.id === 'select_ranged_attacker' || currentStep.id === 'id_turn2_select_sniper') && payload.card?.name === 'Windrider Sniper') {
      advanceTutorialStep();
    } else if (currentStep.id === 'multi_strike_2nd' && payload.card?.name === 'Windrider Sniper') {
      advanceTutorialStep();
    }
  } else if (type === 'CHARGE_MODIFIED') {
    const directBoardChargeMap = {
      charge_inspect: { zones: ['bz'], next: 'advance_combat' },
      charge_sniper_select: { zones: ['bz', 'bench'], next: 'advance_combat_2' },
      id_turn2_select_sniper_bench_charge: { zones: ['bench'], next: 'id_turn2_advance_combat' },
      id_turn3_select_bash_charge: { zones: ['skill'], next: 'id_turn3_select_sniper_charge' },
      id_turn3_select_sniper_charge: { zones: ['bz'], next: 'id_turn3_advance_combat' },
      id_turn4_select_broadsword: { zones: ['equip'], next: 'id_turn4_advance_combat' }
    };
    const chargeAddStepIds = [
      'charge_add', 'charge_sniper_add', 'charge_bench_add', 'id_bastion_add_charge', 'id_sniper_add_charge',
      'id_turn2_add_sniper_charge', 'id_turn2_add_sniper_bench_charge',
      'id_turn3_add_bash_charge', 'id_turn3_add_sniper_charge',
      'id_turn4_add_sword_charge'
    ];
    const directCfg = directBoardChargeMap[currentStep.id];
    if (directCfg && payload?.fromBoard && directCfg.zones.includes(payload.zone)) {
      setTutorialStepById(directCfg.next);
    } else if (chargeAddStepIds.includes(currentStep.id)) {
      advanceTutorialStep();
    }
  } else if (type === 'CARD_DETAIL_CLOSED') {
    const chargeCloseStepIds = [
      'charge_close', 'charge_sniper_close', 'charge_bench_close', 'id_bastion_close_charge', 'id_sniper_close_charge',
      'id_turn2_close_sniper_charge', 'id_turn2_close_sniper_bench_charge',
      'id_turn3_close_bash_charge', 'id_turn3_close_sniper_charge',
      'id_turn4_close_sword_charge'
    ];
    if (chargeCloseStepIds.includes(currentStep.id)) {
      advanceTutorialStep();
    }
  } else if (type === 'PROMPT_DEPLOY_OPENED') {
    if (currentStep.id === 'melee_inspect' || currentStep.id === 'ranged_play_btn' || currentStep.id === 'id_bastion_play_btn' || currentStep.id === 'id_sniper_play_btn') {
      advanceTutorialStep();
    }
  } else if (type === 'DEPLOY_DONE') {
    if ((currentStep.id === 'deploy_vanguard' || currentStep.id === 'deploy_vanguard_sniper' || currentStep.id === 'id_bastion_deploy_bz') && payload.choice === 'bz') {
      advanceTutorialStep();
    } else if ((currentStep.id === 'deploy_bench' || currentStep.id === 'id_bastion_deploy_bench') && (payload.choice === 'bz' || payload.choice === 'bench')) {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_sniper_deploy_bench' && payload.choice === 'bench') {
      setTutorialStepById('id_sniper_target_glade');
    } else if (currentStep.id === 'id_sniper_deploy_bz') {
      setTutorialStepById('id_sniper_target_glade');
    }
  } else if (type === 'DEPLOYED_FROM_BENCH' || (type === 'SLOT_SWAPPED' && payload?.fromZone === 'bench' && payload?.toZone === 'bz')) {
    if (currentStep.id === 'id_turn2_select_bastion_bench') {
      if (typeof closeSlotArrangeModal === 'function') closeSlotArrangeModal();
      setTutorialStepById('id_turn2_select_mana_potion');
    } else if (currentStep.id === 'id_turn2_deploy_bastion_bz') {
      if (typeof closeSlotArrangeModal === 'function') closeSlotArrangeModal();
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_select_sniper_bench') {
      if (typeof closeSlotArrangeModal === 'function') closeSlotArrangeModal();
      setTutorialStepById('id_turn3_select_bash');
    } else if (currentStep.id === 'id_turn3_deploy_sniper_bz') {
      if (typeof closeSlotArrangeModal === 'function') closeSlotArrangeModal();
      advanceTutorialStep();
    }
  } else if (type === 'PROMPT_EQUIP_OPENED') {
    if (currentStep.id === 'equip_play_btn') {
      advanceTutorialStep();
    }
  } else if (type === 'EQUIP_DONE') {
    if (currentStep.id === 'equip_target_hero' || currentStep.id === 'id_turn4_equip_sword') {
      advanceTutorialStep();
    }
  } else if (type === 'SKILL_LEARNED') {
    if (currentStep.id === 'id_turn1_learn_slash_play') {
      closeCardDetail();
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_play_bash') {
      advanceTutorialStep();
    }
  } else if (type === 'SYNERGY_PLAYED') {
    if (currentStep.id === 'id_turn4_play_synergy') {
      advanceTutorialStep();
    }
  } else if (type === 'FLASH_PLAYED') {
    if (currentStep.id === 'id_turn2_play_mana_potion' || currentStep.id === 'id_turn4_play_flash') {
      advanceTutorialStep();
    }
  } else if (type === 'PHASE_ADVANCED') {
    if (payload.phase === 'COMBAT') {
      [...gameState.players[0].battleZone, ...gameState.players[0].bench].forEach(u => { if (u) { u.isExhausted = false; u.chargeAddedThisTurn = 0; } });
      if (gameState.gameMode === 'TUTORIAL') {
        if (gameState.players[0].battleZone[0]) {
          gameState.players[0].battleZone[0].charge = Math.max(gameState.players[0].battleZone[0].charge || 0, 1);
        }
        if (gameState.players[0].battleZone[1]) {
          gameState.players[0].battleZone[1].charge = Math.max(gameState.players[0].battleZone[1].charge || 0, 1);
        }
        if (gameState.players[0].bench[0]) {
          gameState.players[0].bench[0].charge = Math.max(gameState.players[0].bench[0].charge || 0, 1);
        }
      }
      if (currentStep.id === 'id_turn2_advance_combat') {
        if (gameState?.players?.[0]?.battleZone[0]) gameState.players[0].battleZone[0].isExhausted = false;
        const p2 = gameState.players[1];
        if (p2) {
          p2.battleZone = [null, null, null];
          renderAll();
        }
      }
    }
    if ((currentStep.id === 'advance_combat' || currentStep.id === 'charge_close') && payload.phase === 'COMBAT') {
      if (currentStep.id === 'charge_close') advanceTutorialStep();
      advanceTutorialStep();
    } else if ((currentStep.id === 'advance_combat_2' || currentStep.id === 'charge_sniper_close' || currentStep.id === 'charge_bench_close') && payload.phase === 'COMBAT') {
      if (currentStep.id === 'charge_sniper_close' || currentStep.id === 'charge_bench_close') advanceTutorialStep();
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn1_advance_end' && payload.phase === 'END') {
      const p1 = gameState.players[0];
      if (p1 && p1.skills[0]) {
        p1.skills[0].charge = (p1.skills[0].charge || 0) + 1;
        addLogEntry(`<strong style='color:#a855f7;'>End Phase Skill Bonus:</strong> Slash gained +1 Charge⚡ (${p1.skills[0].charge}⚡)!`);
      }
      if (p1 && p1.bench[0]) {
        p1.bench[0].charge = (p1.bench[0].charge || 0) + 1;
        addLogEntry(`<strong style='color:#a855f7;'>Garrison Bonus:</strong> Bastion Defender on Bench gained +1 Charge⚡ (${p1.bench[0].charge}⚡)!`);
      }
      renderAll();
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn1_pass_turn') {
      setTutorialStepById('id_opp_turn1_glade');
    } else if (currentStep.id === 'id_turn2_advance_combat' && payload.phase === 'COMBAT') {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn2_advance_end' && payload.phase === 'END') {
      const p1 = gameState.players[0];
      if (p1 && p1.bench[0]) {
        p1.bench[0].charge = 2;
        addLogEntry("<strong style='color:#a855f7;'>Garrison Bonus:</strong> Windrider Sniper on Bench gained +1 Charge⚡ (2⚡ Charge)!");
        renderAll();
      }
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn2_pass_turn') {
      setTutorialStepById('id_opp_turn2_seeress');
    } else if (currentStep.id === 'id_turn3_advance_combat' && payload.phase === 'COMBAT') {
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_advance_end' && payload.phase === 'END') {
      const p1 = gameState.players[0];
      if (p1 && p1.skills[1]) {
        p1.skills[1].charge = 2;
        addLogEntry("<strong style='color:#a855f7;'>End Phase Skill Bonus:</strong> Bash gained +1 Charge⚡ (2⚡)!");
        renderAll();
      }
      advanceTutorialStep();
    } else if (currentStep.id === 'id_turn3_pass_turn') {
      setTutorialStepById('id_opp_turn3_deploy_seeress');
    } else if (currentStep.id === 'id_turn4_advance_combat' && payload.phase === 'COMBAT') {
      advanceTutorialStep();
    }
  } else if (type === 'STRIKE_DECLARED_FROM_DETAIL') {
    const directStrikeTargetMap = {
      select_attacker: 'select_target_vanguard',
      select_ranged_attacker: 'target_enemy_hero',
      multi_strike_2nd: 'target_enemy_hero_2',
      id_turn2_select_bastion: 'id_turn2_target_favar_1',
      id_turn3_select_sniper_strike: 'id_turn3_target_favar',
      id_turn4_select_sniper_1: 'id_turn4_target_seeress',
      id_turn4_select_bash: 'id_turn4_target_favar_bash',
      id_turn4_select_sniper_2: 'id_turn4_target_favar_sniper'
    };
    if (directStrikeTargetMap[currentStep.id]) {
      const expectedZone = (currentStep.id === 'id_turn4_select_bash' || currentStep.id === 'id_turn2_select_bastion') ? 'skill' : 'bz';
      if (!payload || payload.zone === expectedZone) {
        setTutorialStepById(directStrikeTargetMap[currentStep.id]);
      }
    } else if (currentStep.id === 'declare_strike_btn' || currentStep.id === 'declare_ranged_strike' || currentStep.id === 'declare_multi_strike_btn' || currentStep.id === 'id_turn2_declare_bastion' || currentStep.id === 'id_turn3_declare_sniper_strike' || currentStep.id === 'id_turn4_declare_sniper_1' || currentStep.id === 'id_turn4_declare_bash' || currentStep.id === 'id_turn4_declare_sniper_2') {
      advanceTutorialStep();
    }
  } else if (type === 'CLASH_OPENED') {
    if (currentStep.id === 'id_turn4_target_favar_bash') {
      if (tutorialState) tutorialState.turn4BashRollDone = false;
    }
    if (currentStep.id === 'select_target_vanguard' || currentStep.id === 'target_enemy_hero' || currentStep.id === 'target_enemy_hero_2' || currentStep.id === 'id_turn2_target_favar_1' || currentStep.id === 'id_turn3_target_favar' || currentStep.id === 'id_turn4_target_seeress' || currentStep.id === 'id_turn4_target_favar_bash' || currentStep.id === 'id_turn4_target_favar_sniper') {
      advanceTutorialStep();
    }
  } else if (type === 'CLASH_CLOSED') {
    cancelTargeting(false);
    if (currentStep.id === 'clash_roll') {
      setTimeout(() => {
        setTutorialStepById('turn2_intro');
        gameState.turnNumber = 2;
        gameState.activePlayerIndex = 0;
        gameState.currentPhaseIndex = PHASES.indexOf('COMMAND');
        gameState.strikesUsed = 0;
        gameState.maxStrikes = 3;
        gameState.players[0].manaPool = 8;
        updateStrikePips();
        updatePhaseTracker();
        addLogEntry("<strong style='color:var(--gold);'>Tutorial: Turn 2 begins! 8 Mana accumulated (2 leftover + 6 generated). Command Phase active.</strong>");
        renderAll();
      }, 300);
    } else if (currentStep.id === 'clash_roll_ranged_1') {
      setTimeout(() => {
        setTutorialStepById('multi_strike_2nd');
      }, 300);
    } else if (currentStep.id === 'clash_roll_final') {
      setTimeout(() => {
        showTutorialVictoryModal();
      }, 400);
    } else if (currentStep.id === 'id_opp_turn1_combat') {
      const p1 = gameState.players[0];
      const p2 = gameState.players[1];
      if (p1?.bench[0]) p1.bench[0].charge = 1;
      if (p2?.battleZone[0]) { p2.battleZone[0].charge = 0; p2.battleZone[0].isExhausted = true; }
      setTimeout(() => {
        setTutorialStepById('id_opp_turn1_charge_end');
        updateTutorialUI();
      }, 300);
    } else if (currentStep.id === 'id_opp_turn2_trade') {
      const p1 = gameState.players[0];
      const p2 = gameState.players[1];
      if (p1.battleZone[0]?.name === "Bastion Defender") { p1.battleZone[0] = null; shiftSlotsLeft(p1); }
      if (p2.battleZone[0]?.name === "Indignant Water Sprite") { p2.battleZone[0] = null; shiftSlotsLeft(p2); }
      p1.hero.temp_chanceForCritical = false;
      renderAll();
      setTimeout(() => {
        setTutorialStepById('id_opp_turn2_charge_end');
        updateTutorialUI();
      }, 300);
    } else if (currentStep.id === 'id_turn2_clash_bastion') {
      setTimeout(() => {
        setTutorialStepById('id_turn2_advance_end');
        updateTutorialUI();
      }, 300);
    } else if (currentStep.id === 'id_turn3_clash_sniper') {
      setTimeout(() => {
        setTutorialStepById('id_turn3_advance_end');
        updateTutorialUI();
      }, 300);
    } else if (currentStep.id === 'id_opp_turn3_combat') {
      setTimeout(() => {
        setTutorialStepById('id_opp_turn3_end');
        updateTutorialUI();
      }, 300);
    } else if (currentStep.id === 'id_turn4_clash_sniper_1') {
      const p2 = gameState.players[1];
      p2.battleZone[0] = null;
      shiftSlotsLeft(p2);
      renderAll();
      setTimeout(() => {
        setTutorialStepById('id_turn4_play_flash');
        updateTutorialUI();
      }, 300);
    } else if (currentStep.id === 'id_turn4_clash_bash') {
      setTimeout(() => {
        setTutorialStepById('id_turn4_select_sniper_2');
        updateTutorialUI();
      }, 300);
    } else if (currentStep.id === 'id_turn4_clash_sniper_2' || gameState.players[1]?.hero?.currentHealth <= 0) {
      setTimeout(() => {
        showInDepthVictoryModal();
      }, 400);
    }
  }

  setTimeout(updateTutorialUI, 60);
}

async function startTutorialBattle() {
  if (typeof AudioManager !== 'undefined') AudioManager.playBGM();
  cleanupTutorialEngine();
  onlineSession.active = false;
  onlineSession.myPlayerIndex = 0;
  gameState.gameMode = "TUTORIAL";

  document.getElementById('menu-screen').classList.remove('active');
  document.getElementById('game-screen').classList.add('active');
  if (typeof AudioManager !== 'undefined') AudioManager.playBGM();

  // Player 1: Athran with 14 HP
  const p1 = createPlayer(0, "Athran, Prince of Korvas", "Dominion Starter (Beta)", false);
  p1.hero.health = 14;
  p1.hero.maxHealth = 14;
  p1.hero.currentHealth = 14;
  p1.hero.mana = 4;
  p1.manaPool = 4;
  p1.gold = 3;

  // Player 2: Favar with 12 HP (Scripted Opponent)
  const p2 = createPlayer(1, "Scholar Favar Dahv", "Crusaders Starter (Beta)", false);
  p2.hero.health = 12;
  p2.hero.maxHealth = 12;
  p2.hero.currentHealth = 12;
  p2.hero.mana = 4;
  p2.manaPool = 4;
  p2.gold = 3;

  gameState.players = [p1, p2];
  preloadAllDeckImages();
  gameState.turnNumber = 1;
  gameState.isPreMatchSetup = true;
  if (typeof lastCinematicBannerState !== 'undefined') lastCinematicBannerState.matchKey = null;
  gameState.firstPlayerIndex = 0;
  gameState.activePlayerIndex = 0;
  gameState.currentPhaseIndex = 0;
  gameState.strikesUsed = 0;
  gameState.maxStrikes = 3;

  // Seed Player 1 Hand with exact tutorial cards
  p1.hand = [
    createCardInstance("Ally_Bastion Defender"),
    createCardInstance("Equipment_Leather Tunic"),
    createCardInstance("Ally_Windrider Sniper"),
    createCardInstance("Skill_Slash"),
    createCardInstance("Flash_Small Healing Potion"),
    createCardInstance("Equipment_Sharpened Broadsword"),
    createCardInstance("Ally_Brother-In-Arms"),
    createCardInstance("Synergy_Comrade's Call")
  ].filter(Boolean);

  // Isolate core combat mechanics for tutorial pacing while preserving authentic 5 Mana & 3 ChargeReq stats
  const sniper = p1.hand.find(c => c.name === "Windrider Sniper");
  if (sniper) {
    sniper.mechanics = { passiveAbilities: [], activatedAbilities: [], staticModifiers: [] };
  }

  const bastion = p1.hand.find(c => c.name === "Bastion Defender");
  if (bastion) {
    bastion.mechanics = { passiveAbilities: [], activatedAbilities: [], staticModifiers: [] };
  }

  // Pre-deploy Gladeweaver into P2 Vanguard (4 HP, Melee, Single Strike)
  const gladeweaver = createCardInstance("Ally_Gladeweaver");
  if (gladeweaver) {
    gladeweaver.health = 4;
    gladeweaver.maxHealth = 4;
    gladeweaver.currentHealth = 4;
    gladeweaver.attack = "D4";
    gladeweaver.power = 1;
    gladeweaver.dexterity = 1;
    gladeweaver.attackType = "Melee";
    gladeweaver.strikeType = "Single";
    gladeweaver.charge = 1;
    gladeweaver.mechanics = { passiveAbilities: [], activatedAbilities: [], staticModifiers: [] };
    p2.battleZone[0] = gladeweaver;
  }

  renderAll();
  initTutorialEngine();

  // Run Scout Phase for player
  await runScoutPhase(p1);

  // Advance to Command Phase
  setPhase("COMMAND");
  renderAll();
  setTutorialStepById("hero_health");
}

async function startInDepthTutorialBattle() {
  if (typeof AudioManager !== 'undefined') AudioManager.playBGM();
  cleanupTutorialEngine();
  onlineSession.active = false;
  onlineSession.myPlayerIndex = 0;
  gameState.gameMode = "INDEPTH_TUTORIAL";

  document.getElementById('menu-screen').classList.remove('active');
  document.getElementById('game-screen').classList.add('active');
  if (typeof AudioManager !== 'undefined') AudioManager.playBGM();

  // Player 1: Athran with 30 HP
  const p1 = createPlayer(0, "Athran, Prince of Korvas", "Dominion Starter (Beta)", false);
  p1.hero.health = 30;
  p1.hero.maxHealth = 30;
  p1.hero.currentHealth = 30;
  p1.hero.mana = 4;
  p1.manaPool = 4;
  p1.gold = 3;

  // Player 2: Favar with 26 HP (Scripted Opponent AI)
  const p2 = createPlayer(1, "Scholar Favar Dahv", "Crusaders Starter (Beta)", true);
  p2.hero.health = 26;
  p2.hero.maxHealth = 26;
  p2.hero.currentHealth = 26;
  p2.hero.mana = 6;
  p2.manaPool = 0;
  p2.gold = 3;

  gameState.players = [p1, p2];
  preloadAllDeckImages();
  gameState.turnNumber = 1;
  gameState.isPreMatchSetup = true;
  if (typeof lastCinematicBannerState !== 'undefined') lastCinematicBannerState.matchKey = null;
  gameState.firstPlayerIndex = 0;
  gameState.activePlayerIndex = 0;
  gameState.currentPhaseIndex = 0;
  gameState.strikesUsed = 0;
  gameState.maxStrikes = 3;

  // Seed Player 1 Hand with exact in-depth tutorial cards
  p1.hand = [
    createCardInstance("Ally_Bastion Defender"),
    createCardInstance("Equipment_Leather Tunic"),
    createCardInstance("Flash_Small Mana Potion"),
    createCardInstance("Ally_Windrider Sniper"),
    createCardInstance("Skill_Slash"),
    createCardInstance("Skill_Bash"),
    createCardInstance("Synergy_Comrade's Call"),
    createCardInstance("Equipment_Sharpened Broadsword")
  ].filter(Boolean);

  p1.deck = [
    createCardInstance("Flash_Tavern Draught")
  ].filter(Boolean);

  // Seed Player 2 Hand & Deck for scripted plays
  p2.hand = [
    createCardInstance("Ally_Gladeweaver"),
    createCardInstance("Ally_Neophyte Seeress"),
    createCardInstance("Flash_Small Healing Potion"),
    createCardInstance("Ally_Indignant Water Sprite"),
    createCardInstance("Skill_Frost")
  ].filter(Boolean);

  p2.deck = [
    createCardInstance("Flash_Small Healing Potion"),
    createCardInstance("Ally_Brother-In-Arms"),
    createCardInstance("Equipment_Leather Tunic")
  ].filter(Boolean);

  tutorialState.mode = "INDEPTH";
  renderAll();
  initTutorialEngine();

  // Run Scout Phase for player
  await runScoutPhase(p1);

  // Advance to Command Phase at id_hero_intro
  setPhase("COMMAND");
  renderAll();
  setTutorialStepById("id_hero_intro");
}

async function executeOpponentTutorialPlay(stepId) {
  const p1 = gameState.players[0];
  const p2 = gameState.players[1];
  if (!p1 || !p2) return;

  if (stepId === 'id_opp_turn1_glade') {
    // 1. Play Gladeweaver into Vanguard (Battle Zone Slot 0)
    let gw = p2.hand.find(c => c && c.name === "Gladeweaver");
    if (!gw) gw = createCardInstance("Ally_Gladeweaver");
    p2.hand = p2.hand.filter(c => c !== gw);
    p2.manaPool = Math.max(0, p2.manaPool - (gw.manaCost || 1));
    gw.health = gw.health || 4;
    gw.maxHealth = gw.health || 4;
    gw.currentHealth = gw.health || 4;
    gw.charge = 0;
    gw.isExhausted = false;
    p2.battleZone[0] = gw;
    addLogEntry(`${p2.name} played Ally: <strong>${gw.name}</strong> into Vanguard.`);

    // Gladeweaver's passive: draw a card
    addLogEntry(`<strong style='color:#38bdf8;'>Gladeweaver's passive ability triggered:</strong> ${p2.name} drew 1 card!`);
    await drawCard(p2, true);
    renderAll();
    setTutorialStepById('id_opp_turn1_seeress');
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn1_seeress') {
    // 2. Play Neophyte Seeress to Bench (Bench Slot 0) & Charge Gladeweaver
    let seeress = p2.hand.find(c => c && c.name === "Neophyte Seeress");
    if (!seeress) seeress = createCardInstance("Ally_Neophyte Seeress");
    p2.hand = p2.hand.filter(c => c !== seeress);
    p2.manaPool = Math.max(0, p2.manaPool - (seeress.manaCost || 3));
    seeress.health = seeress.health || 6;
    seeress.maxHealth = seeress.health || 6;
    seeress.currentHealth = seeress.health || 6;
    seeress.charge = 0;
    seeress.benchLocked = true;
    p2.bench[0] = seeress;
    addLogEntry(`${p2.name} deployed <strong>${seeress.name}</strong> to the Bench (Safe Garrison).`);

    // Charge Gladeweaver with 1 Mana so she can strike in combat
    if (p2.battleZone[0]) {
      p2.battleZone[0].charge = 1;
      p2.manaPool = Math.max(0, p2.manaPool - 1);
      addLogEntry(`${p2.name} spent 1 Mana to charge <strong>Gladeweaver</strong> (⚡ 1/1).`);
    }

    renderAll();
    setTutorialStepById('id_opp_turn1_combat');
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn1_combat') {
    // 3. Favar enters Combat Phase! Gladeweaver strikes Prince Athran directly (Direct Assault)
    setPhase("COMBAT");
    const gw = p2.battleZone[0];
    if (gw) {
      addLogEntry(`<strong style='color:#f43f5e;'>Turn 1 Combat Phase:</strong> Favar Dahv went second, so he takes a full Combat Phase!`);
      addLogEntry(`${p2.name}'s <strong>Gladeweaver</strong> strikes <strong>Prince Athran</strong> directly (Direct Assault)!`);
      const aInfo = {
        playerIndex: 1,
        zone: "battleZone",
        slot: 0,
        card: gw,
        type: "ally"
      };
      await executeStrikeResolution(aInfo, p1, 'hero', 0, p1.hero, false, null);
    }

  } else if (stepId === 'id_opp_turn1_charge_end') {
    // 4. Garrison Bonus (+1 Charge), Clear Unused Mana, and Pass to Athran Turn 2
    setPhase("END");
    if (p2.bench[0]) p2.bench[0].charge = (p2.bench[0].charge || 0) + 1;
    p2.manaPool = 0; // Unused mana clears in End Phase!
    addLogEntry(`<strong style='color:#a855f7;'>Garrison Bonus:</strong> Neophyte Seeress on Bench gains +1 Charge⚡!`);
    addLogEntry(`Favar's unused Mana cleared to 0. Favar Dahv ends his turn.`);

    // Lorefall End Phase rules: reset exhaustion, untap all characters, reset turn charge limits, regenerate surviving units
    gameState.players.forEach(p => {
      if (p.hero) p.hero.isExhausted = false;
      [...p.battleZone, ...p.bench].forEach(u => {
        if (u) {
          u.isExhausted = false;
          u.chargeAddedThisTurn = 0;
          if (u.maxHealth || u.health) {
            u.currentHealth = u.maxHealth || u.health;
          }
        }
      });
    });
    if (p1.bench[0]) {
      p1.bench[0].charge = 1; // Preserved charge from Turn 1 Garrison Bonus!
      p1.bench[0].benchLocked = false; // Bench lock expires at start of next Command Phase!
    }

    // Set up Turn 2 cleanly for Athran
    gameState.turnNumber = 2;
    gameState.activePlayerIndex = 0;
    gameState.currentPhaseIndex = PHASES.indexOf("COMMAND");
    p1.manaPool = 4;
    p1.gold = 6;
    gameState.strikesUsed = 0;
    gameState.maxStrikes = 3;
    if (p1.deck.length > 0 && !p1.hand.some(c => c && c.name === "Tavern Draught")) {
      await drawCard(p1, false);
    }
    updateStrikePips();
    updatePhaseTracker();
    setTutorialStepById("id_turn2_intro");
    renderAll();
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn2_seeress') {
    // Turn 2 Favar: 1. Neophyte Seeress Activated Ability: [Mana:2] Draw a card
    p2.manaPool = Math.max(0, p2.manaPool - 2);
    addLogEntry(`<strong style='color:#38bdf8;'>${p2.name} activated Neophyte Seeress's ability!</strong> (Spent 2 Mana: Drew 1 card)`);
    await drawCard(p2, true);
    renderAll();
    setTutorialStepById('id_opp_turn2_heal');
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn2_heal') {
    // 2. Flash Healing Potion & Favar Dahv Hero Passive
    p2.gold = Math.max(0, p2.gold - 2);
    await healCharacter(p2, p2.hero, 5);
    addLogEntry(`<strong style='color:#10b981;'>${p2.name} drank Small Healing Potion (+5 HP)!</strong>`);
    addLogEntry(`<strong style='color:var(--gold);'>Scholar Favar Dahv's Hero Ability triggered (onHeal):</strong> Inspected the top card of his loot deck!`);
    renderAll();
    setTutorialStepById('id_opp_turn2_trade');
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn2_trade') {
    // 3. Deploy Indignant Water Sprite into Vanguard & Clash with Bastion Defender
    let sprite = p2.hand.find(c => c && c.name === "Indignant Water Sprite");
    if (!sprite) sprite = createCardInstance("Ally_Indignant Water Sprite");
    p2.hand = p2.hand.filter(c => c !== sprite);
    p2.manaPool = Math.max(0, p2.manaPool - (sprite.manaCost || 2));
    sprite.health = sprite.health || 2;
    sprite.maxHealth = sprite.health || 2;
    sprite.currentHealth = sprite.health || 2;
    sprite.charge = 1;
    sprite.isExhausted = false;
    p2.battleZone[0] = sprite;
    addLogEntry(`${p2.name} deployed <strong>${sprite.name}</strong> into Vanguard (⚡ 1/1).`);

    setPhase("COMBAT");
    const bastion = p1.battleZone[0];
    if (bastion) {
      addLogEntry(`<strong style='color:#f43f5e;'>Frontline Clash:</strong> Indignant Water Sprite attacks Bastion Defender!`);
      const aInfo = {
        playerIndex: 1,
        zone: "battleZone",
        slot: 0,
        card: sprite,
        type: "ally"
      };
      await executeStrikeResolution(aInfo, p1, 'bz', 0, bastion, true, null);
    }

  } else if (stepId === 'id_opp_turn2_charge_end') {
    // End Phase for Opponent Turn 2 -> Pass to Athran Turn 3
    setPhase("END");
    if (p2.bench[0]) p2.bench[0].charge = Math.min(2, (p2.bench[0].charge || 0) + 1);
    p2.manaPool = 0;
    addLogEntry(`<strong style='color:#a855f7;'>Garrison Bonus:</strong> Neophyte Seeress on Bench gains +1 Charge (⚡ 2/2)!`);

    gameState.players.forEach(p => {
      if (p.hero) p.hero.isExhausted = false;
      [...p.battleZone, ...p.bench].forEach(u => {
        if (u) {
          u.isExhausted = false;
          u.chargeAddedThisTurn = 0;
          if (u.maxHealth || u.health) {
            u.currentHealth = u.maxHealth || u.health;
          }
        }
      });
    });

    gameState.turnNumber = 3;
    gameState.activePlayerIndex = 0;
    gameState.currentPhaseIndex = PHASES.indexOf("COMMAND");
    p1.manaPool = 4;
    p1.gold = 4;
    gameState.strikesUsed = 0;
    gameState.maxStrikes = 3;
    if (p1.bench[0]) {
      p1.bench[0].charge = 2; // Windrider Sniper is ⚡ 2/2 from Garrison Bonus!
      p1.bench[0].benchLocked = false; // Bench lock expires at start of next Command Phase!
    }
    updateStrikePips();
    updatePhaseTracker();
    setTutorialStepById("id_turn3_intro");
    renderAll();
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn3_deploy_seeress') {
    // 1. Move Neophyte Seeress from Bench to Battle Zone Vanguard
    let seeress = p2.bench.find(c => c && c.name === "Neophyte Seeress") || p2.bench[0];
    const sSlot = p2.bench.findIndex(c => c && c.name === "Neophyte Seeress");
    if (seeress) {
      if (sSlot !== -1) p2.bench[sSlot] = null;
      p2.battleZone[0] = seeress;
      seeress.isExhausted = false;
      shiftSlotsLeft(p2);
    }
    addLogEntry(`<strong>${p2.name}</strong> transferred <strong>Neophyte Seeress</strong> from Bench to Battle Zone Vanguard!`);
    renderAll();
    setTutorialStepById('id_opp_turn3_learn_frost');
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn3_learn_frost') {
    // 2. Learn and charge Level 1 Skill Frost
    p2.manaPool = Math.max(0, p2.manaPool - 3);
    let frost = createCardInstance("Skill_Frost");
    frost.charge = 1;
    p2.skills[0] = frost;
    addLogEntry(`<strong>${p2.name}</strong> learned Skill <strong>Frost</strong> and charged it (⚡ 1/1)!`);
    renderAll();
    setTutorialStepById('id_opp_turn3_combat');
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn3_combat') {
    // 3. Attack with both Frost and Neophyte Seeress
    setPhase("COMBAT");
    const sniper = p1.battleZone.find(u => u && u.name === "Windrider Sniper");
    if (sniper) {
      sniper.currentHealth = Math.max(1, (sniper.currentHealth || 8) - 2);
    }
    p1.hero.currentHealth = Math.max(1, (p1.hero.currentHealth || 30) - 5);
    addLogEntry(`<strong>${p2.name}</strong> cast <strong>Frost</strong> at Windrider Sniper (deals 2 damage, 8 -> 6 HP)!`);
    addLogEntry(`<strong>Neophyte Seeress</strong> unleashed Ranged strike at <strong>Prince Athran</strong> (deals 5 damage, 28 -> 23 HP)!`);
    renderAll();
    setTutorialStepById('id_opp_turn3_end');
    updateTutorialUI();

  } else if (stepId === 'id_opp_turn3_end') {
    setPhase("END");
    p2.manaPool = 0;
    gameState.players.forEach(p => {
      if (p.hero) p.hero.isExhausted = false;
      [...p.battleZone, ...p.bench].forEach(u => {
        if (u) {
          u.isExhausted = false;
          u.chargeAddedThisTurn = 0;
          if (u.maxHealth || u.health) {
            u.currentHealth = u.maxHealth || u.health;
          }
        }
      });
    });

    gameState.turnNumber = 4;
    gameState.activePlayerIndex = 0;
    gameState.currentPhaseIndex = PHASES.indexOf("COMMAND");
    p1.manaPool = 4;
    p1.gold = 4;
    gameState.strikesUsed = 0;
    gameState.maxStrikes = 3;

    // Ensure Athran has Tavern Draught in hand for Turn 4
    if (!p1.hand.some(c => c && c.name === "Tavern Draught")) {
      const tdIdx = p1.deck.findIndex(c => c && c.name === "Tavern Draught");
      if (tdIdx !== -1) {
        p1.hand.push(p1.deck.splice(tdIdx, 1)[0]);
      } else {
        p1.hand.push(createCardInstance("Flash_Tavern Draught"));
      }
    }

    updateStrikePips();
    updatePhaseTracker();
    setTutorialStepById("id_turn4_intro");
    renderAll();
    updateTutorialUI();
  }
}

async function handleTutorialActionButtonClick(stepId) {
  const oppSteps = [
    'id_opp_turn1_glade',
    'id_opp_turn1_seeress',
    'id_opp_turn1_combat',
    'id_opp_turn1_charge_end',
    'id_opp_turn2_seeress',
    'id_opp_turn2_heal',
    'id_opp_turn2_trade',
    'id_opp_turn2_charge_end',
    'id_opp_turn3_deploy_seeress',
    'id_opp_turn3_learn_frost',
    'id_opp_turn3_combat',
    'id_opp_turn3_end'
  ];
  if (oppSteps.includes(stepId)) {
    await executeOpponentTutorialPlay(stepId);
  } else if (stepId === 'id_turn1_learn_slash_callout') {
    closeCardDetail();
    setTutorialStepById('id_turn1_advance_end');
    updateTutorialUI();
  } else if (stepId === 'id_turn2_intro') {
    setTutorialStepById('id_turn2_select_bastion_bench');
    updateTutorialUI();
  } else if (stepId === 'id_turn2_sniper_intro') {
    setTutorialStepById('id_sniper_inspect');
    updateTutorialUI();
  } else if (stepId === 'id_turn2_sniper_garrison_callout') {
    setTutorialStepById('id_turn2_select_sniper_bench_charge');
    updateTutorialUI();
  } else if (stepId === 'id_turn3_intro') {
    setTutorialStepById('id_turn3_select_sniper_bench');
    updateTutorialUI();
  } else if (stepId === 'id_turn3_bash_callout') {
    setTutorialStepById('id_turn3_select_bash_charge');
    updateTutorialUI();
  } else if (stepId === 'id_turn4_intro') {
    setTutorialStepById('id_turn4_equip_sword');
    updateTutorialUI();
  } else {
    advanceTutorialStep();
  }
}

function runInDepthTutorialAITurn() {
  // Deprecated timer loop: opponent plays are now driven step-by-step by player interaction
}

function showInDepthVictoryModal() {
  cleanupTutorialEngine();
  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  modalContent.classList.remove('wide-modal');
  document.getElementById('modal-title').innerText = "🏆 In-Depth Battle Tutorial Complete!";
  document.getElementById('modal-body').innerHTML = `
    <div style="text-align:center; padding:10px 0;">
      <div style="font-size:3rem; margin-bottom:10px;">👑⚔️🏹🛡️</div>
      <h3 style="color:var(--gold); font-size:1.35rem; margin-bottom:8px;">Decisive Victory, Commander Athran!</h3>
      <p style="font-size:0.92rem; color:#cbd5e1; line-height:1.5; max-width:560px; margin:0 auto 14px;">
        You have achieved a <strong>100% full knockout</strong> against Scholar Favar Dahv, demonstrating mastery of all Lorefall battle systems:
      </p>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; text-align:left; background:rgba(15,23,42,0.8); border:1px solid #334155; border-radius:10px; padding:12px; margin-bottom:16px;">
        <div><strong style="color:#38bdf8;">✓ Turn Structure</strong>: First-turn combat skip & watching opponent turns</div>
        <div><strong style="color:#fbbf24;">✓ Hero Abilities</strong>: Athran's Soldier defense scaling & Favar's heal trigger</div>
        <div><strong style="color:#10b981;">✓ On-Play Passives</strong>: Windrider Sniper non-combat snipe & Gladeweaver draw</div>
        <div><strong style="color:#a855f7;">✓ Skill Leveling</strong>: Sequential progression (Slots 1 & 2) & Proficiency</div>
        <div><strong style="color:#f43f5e;">✓ All Card Types</strong>: Synergies (Tokens), Equipment (Gold), Skills, & Flash Potions</div>
        <div><strong style="color:#fb923c;">✓ Combat Rules</strong>: Melee vs Ranged, Multi-Strike, Counterstrikes, & Lethal Knockout</div>
      </div>
      <p style="font-size:0.85rem; color:#94a3b8;">You are fully equipped to construct competitive decks and conquer online or AI battlefields!</p>
    </div>
  `;
  const actions = document.getElementById('modal-actions');
  actions.innerHTML = `
    <button class="btn btn-secondary" onclick="exitTutorialMode()" style="padding:10px 20px;">Return to Main Menu</button>
    <button class="btn btn-primary" onclick="exitTutorialMode(); setGameMode('AI'); startGame();" style="padding:10px 24px; background:linear-gradient(135deg, #10b981, #059669);">⚔️ Play vs AI Opponent</button>
  `;
  modal.classList.add('active');
}

function exitTutorialMode() {
  cleanupTutorialEngine();
  const modal = document.getElementById('game-modal');
  if (modal) modal.classList.remove('active');
  const clashModal = document.getElementById('clash-modal');
  if (clashModal) clashModal.style.display = 'none';
  const detailModal = document.getElementById('card-detail-modal');
  if (detailModal) detailModal.style.display = 'none';
  if (typeof toggleMobileHandDrawer === 'function') toggleMobileHandDrawer(false);
  const combatLog = document.getElementById('combat-log-box');
  if (combatLog) combatLog.style.display = 'none';
  document.getElementById('game-screen').classList.remove('active');
  document.getElementById('menu-screen').classList.add('active');
  setGameMode('AI');
  showMainMenu();
}

function showTutorialVictoryModal() {
  cleanupTutorialEngine();
  const modal = document.getElementById('game-modal');
  const modalContent = document.getElementById('modal-content');
  modalContent.classList.remove('wide-modal');
  document.getElementById('modal-title').innerText = "🏆 Tutorial Complete — Battle Mastered!";
  document.getElementById('modal-body').innerHTML = `
    <div style="text-align:center; padding:10px 0;">
      <div style="font-size:3rem; margin-bottom:10px;">👑⚔️🏹</div>
      <h3 style="color:var(--gold); font-size:1.3rem; margin-bottom:8px;">Congratulations, Commander!</h3>
      <p style="font-size:0.92rem; color:#cbd5e1; line-height:1.5; max-width:540px; margin:0 auto 14px;">
        You have successfully mastered all core pillars of <strong>Lorefall TCG</strong>:
      </p>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; text-align:left; background:rgba(15,23,42,0.8); border:1px solid #334155; border-radius:10px; padding:12px; margin-bottom:16px;">
        <div><strong style="color:#38bdf8;">✓ 4 Turn Phases</strong>: Mana, Command, Combat, & End</div>
        <div><strong style="color:#fbbf24;">✓ Scouting & Mulligan</strong>: Setting up opening hands</div>
        <div><strong style="color:#f43f5e;">✓ Melee vs Ranged</strong>: Fixed Ranged damage, Accuracy rolls, targeting any unit, & Vanguard-only Breakthrough</div>
        <div><strong style="color:#a855f7;">✓ Single vs Multi-Strike</strong>: Managing strike pips</div>
        <div><strong style="color:#10b981;">✓ Equipment & Gold</strong>: Persistent stat buffs & gear</div>
        <div><strong style="color:#fb923c;">✓ Clash Arena</strong>: Dice & Power, Defense mitigation, & Optional Counterstrikes (attacking keeps charge; counterstriking depletes charge)</div>
      </div>
      <p style="font-size:0.85rem; color:#94a3b8;">You are now ready to build custom decks and challenge the AI or human players online!</p>
    </div>
  `;
  const actions = document.getElementById('modal-actions');
  actions.innerHTML = `
    <button class="btn btn-secondary" onclick="exitTutorialMode()" style="padding:10px 20px;">Return to Main Menu</button>
    <button class="btn btn-primary" onclick="exitTutorialMode(); setGameMode('AI'); startGame();" style="padding:10px 24px; background:linear-gradient(135deg, #10b981, #059669);">⚔️ Play vs AI Opponent</button>
  `;
  modal.classList.add('active');
}
// Global window assignments for robust HTML inline handlers
