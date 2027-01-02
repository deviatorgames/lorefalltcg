/* =========================================================================
   CARDS DATABASE (GENERATED VIA JSON)
   ========================================================================= */
const RAW_CARDS_JSON = [
  {
    "id": "Ally_Legion Captain", "type": "Ally",
    "data": { "Race": "Human", "Class": "Knight", "Power": 2, "Attack": "D6", "Health": 12, "Faction": "Dominion", "Card Name": "Legion Captain", "Dexterity": 4, "Mana Cost": 6, "Attack Type": "Melee", "Card Rarity": "Rare", "Strike Type": "Multi", "Charge Requirement": 3, "Abilities": "Strike 2: Legion Captain gets chance for critical.", "mechanics": { "passiveAbilities": [ { "trigger": "onStrikeDeclared", "condition": { "type": "strikeCount", "value": 2 }, "effect": { "action": "grantKeyword", "value": "chanceForCritical", "target": "self", "duration": "thisStrike" } } ] } }
  },
  {
    "id": "Flash_Small Healing Potion", "type": "Flash",
    "data": { "Card Name": "Small Healing Potion", "Gold Cost": 2, "Card Rarity": "Common", "Flash Subtype": "Item", "Abilities": "Target character gains 5 health.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "heal", "amount": 5, "target": "targetCharacter" } } ] } }
  },
  {
    "id": "Equipment_Rune-Fortified Vest", "type": "Equipment",
    "data": { "Card Name": "Rune-Fortified Vest", "Gold Cost": 4, "Card Rarity": "Common", "Equipment Type": "Armor", "Equipment Subtype": "Tunic", "Defense Modifier": 2, "Abilities": "User must be an assassin, mage, or paladin.\n\n+1 mana or charge per turn.", "mechanics": { "passiveAbilities": [ { "trigger": "onTurnStart", "condition": { "type": "isEquippedToHero" }, "effect": { "action": "resourceGain", "type": "mana", "amount": 1, "target": "selfPlayer" } }, { "trigger": "onTurnStart", "condition": { "type": "isEquippedToAlly" }, "effect": { "action": "addCharge", "amount": 1, "target": "selfEquippedCharacter" } } ] } }
  },
  {
    "id": "Equipment_Apprentice's Linen Robe", "type": "Equipment",
    "data": { "Card Name": "Apprentice's Linen Robe", "Gold Cost": 3, "Card Rarity": "Common", "Equipment Type": "Armor", "Equipment Subtype": "Tunic", "Defense Modifier": 1, "Abilities": "+1 Defense.\n\n+1 mana or charge per turn.", "mechanics": { "passiveAbilities": [ { "trigger": "onTurnStart", "condition": { "type": "isEquippedToHero" }, "effect": { "action": "resourceGain", "type": "mana", "amount": 1, "target": "selfPlayer" } }, { "trigger": "onTurnStart", "condition": { "type": "isEquippedToAlly" }, "effect": { "action": "addCharge", "amount": 1, "target": "selfEquippedCharacter" } } ] } }
  },
  {
    "id": "Hero_Athran, Prince of Korvas", "type": "Hero",
    "data": { "Mana": 4, "Race": "Human", "Class": "Warrior", "Power": 4, "Health": 30, "Faction": "Dominion", "Card Name": "Athran, Prince of Korvas", "Dexterity": 4, "Card Rarity": "Hero", "Abilities": "Athran, Prince of Korvas has +1 defense for every soldier you control in play.", "mechanics": { "staticModifiers": [ { "condition": { "type": "controlUnitType", "unitClass": "Soldier", "excludeSelf": true }, "effect": { "action": "statBonus", "stat": "defense", "value": 1, "multiplier": "controlledSoldiers", "target": "self" } } ] } }
  },
  {
    "id": "Hero_Favar Dahv, Scholar", "type": "Hero",
    "data": { "Mana": 6, "Race": "Human", "Class": "Mage", "Power": 1, "Health": 26, "Faction": "Crusaders", "Card Name": "Favar Dahv, Scholar", "Dexterity": 2, "Card Rarity": "Hero", "Abilities": "Whenever Favar Dahv, Scholar gains any amount of health, look at the top card of your loot. You may put that card into your hand. If you do, Favar Dahv loses the health gained, otherwise, put the card on the bottom of your loot.", "mechanics": { "passiveAbilities": [ { "trigger": "onHeal", "effect": { "action": "lookAndDraw", "amount": 1, "target": "self", "penalty": "loseHeal" } } ] } }
  },
  {
    "id": "Ally_Gladeweaver", "type": "Ally",
    "data": { "Race": "Fairy", "Class": "Mage", "Power": 0, "Attack": "D4", "Health": 4, "Faction": "Crusaders, Rootbound", "Card Name": "Gladeweaver", "Dexterity": 2, "Mana Cost": 1, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "When Gladeweaver comes into play, draw a card.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "draw", "amount": 1, "target": "selfPlayer" } } ] } }
  },
  {
    "id": "Ally_Indignant Water Sprite", "type": "Ally",
    "data": { "Race": "Fairy", "Class": "Sprite", "Power": 1, "Attack": "D4", "Health": 2, "Faction": "Crusaders", "Card Name": "Indignant Water Sprite", "Dexterity": 2, "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Uncommon", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "[Mana:1] Indignant Water Sprite gets +2 health this turn.\n\nIf you draw a second card this turn, target character gains 1 health.", "mechanics": { "activatedAbilities": [ { "cost": { "mana": 1 }, "effect": { "action": "buffHealth", "amount": 2, "target": "self", "duration": "thisTurn" } } ], "passiveAbilities": [ { "trigger": "onDrawCard", "condition": { "type": "turnDrawCount", "value": 2 }, "effect": { "action": "heal", "amount": 1, "target": "targetCharacter" } } ] } }
  },
  {
    "id": "Ally_Brother-In-Arms", "type": "Ally",
    "data": { "Race": "Human", "Class": "Soldier", "Power": 1, "Attack": "D4", "Health": 5, "Faction": "Dominion", "Card Name": "Brother-In-Arms", "Dexterity": 1, "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Brother-In-Arms has D6 attack as long as you control another soldier.", "mechanics": { "staticModifiers": [ { "condition": { "type": "controlUnitType", "unitClass": "Soldier", "count": 1, "excludeSelf": true }, "effect": { "action": "overrideAttackDie", "value": "D6", "target": "self" } } ] } }
  },
  {
    "id": "Ally_Astute Cleric", "type": "Ally",
    "data": { "Race": "Human", "Class": "Cleric", "Power": 2, "Attack": "D4", "Health": 6, "Faction": "Covenant, Crusaders", "Card Name": "Astute Cleric", "Dexterity": 1, "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Pay 2 mana: Target character gains 2 health.", "mechanics": { "activatedAbilities": [ { "cost": { "mana": 2 }, "effect": { "action": "heal", "amount": 2, "target": "targetCharacter" } } ] } }
  },
  {
    "id": "Ally_Bastion Defender", "type": "Ally",
    "data": { "Race": "Human", "Class": "Soldier", "Power": 0, "Attack": "D4", "Health": 3, "Faction": "Factionless", "Card Name": "Bastion Defender", "Dexterity": 1, "Mana Cost": 1, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "When Bastion Defender is defeated, target character gets chance for critical this turn.", "mechanics": { "passiveAbilities": [ { "trigger": "onDefeat", "condition": { "type": "isSelfDefeated" }, "effect": { "action": "grantKeyword", "value": "chanceForCritical", "target": "targetCharacter", "duration": "thisTurn" } } ] } }
  },
  {
    "id": "Ally_Fleetfoot Skirmisher", "type": "Ally",
    "data": { "Race": "Human", "Class": "Archer", "Power": "", "Attack": "", "Health": 5, "Faction": "Factionless", "Card Name": "Fleetfoot Skirmisher", "Dexterity": 3, "Mana Cost": 2, "Attack Type": "Ranged", "Card Rarity": "Common", "Strike Type": "Single", "Ranged Attack": 4, "Charge Requirement": 1, "Abilities": "Strike 3: Fleetfoot Skirmisher gets +3 dexterity and +1 ranged attack.", "mechanics": { "passiveAbilities": [ { "trigger": "onStrikeDeclared", "condition": { "type": "strikeCount", "value": 3 }, "effect": { "action": "statBonus", "stats": { "dexterity": 3, "rangedAttack": 1 }, "target": "self", "duration": "thisStrike" } } ] } }
  },
  {
    "id": "Ally_Inspiring Commander", "type": "Ally",
    "data": { "Race": "Human", "Class": "Knight", "Power": 1, "Attack": "D8", "Health": 9, "Faction": "Covenant, Dominion", "Card Name": "Inspiring Commander", "Dexterity": 3, "Mana Cost": 5, "Attack Type": "Melee", "Card Rarity": "Uncommon", "Strike Type": "Single", "Charge Requirement": 2, "Abilities": "All soldiers you control have +1 power as long as Inspiring Commander is your Vanguard.", "mechanics": { "staticModifiers": [ { "condition": { "type": "isVanguard", "target": "self" }, "effect": { "action": "statBonus", "stat": "power", "value": 1, "target": "allFriendlySoldiers" } } ] } }
  },
  {
    "id": "Ally_Keen Visionary", "type": "Ally",
    "data": { "Race": "Human", "Class": "Mage", "Power": 1, "Attack": "D6", "Health": 7, "Faction": "Crusaders", "Card Name": "Keen Visionary", "Dexterity": 1, "Mana Cost": 3, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Whenever you draw a card from an ability, target ally or skill gains 1 charge.", "mechanics": { "passiveAbilities": [ { "trigger": "onDrawCard", "condition": { "type": "isFromAbility" }, "effect": { "action": "addCharge", "amount": 1, "target": "targetAllyOrSkill" } } ] } }
  },
  {
    "id": "Ally_Splashing Imp", "type": "Ally",
    "data": { "Race": "Imp", "Class": "Soldier", "Power": 1, "Attack": "D4", "Health": 6, "Faction": "Crusaders, Hollowed", "Card Name": "Splashing Imp", "Dexterity": 2, "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Strike 2: Splashing Imp gains 2 health.", "mechanics": { "passiveAbilities": [ { "trigger": "onStrikeDeclared", "condition": { "type": "strikeCount", "value": 2 }, "effect": { "action": "heal", "amount": 2, "target": "self" } } ] } }
  },
  {
    "id": "Ally_Neophyte Seeress", "type": "Ally",
    "data": { "Race": "Human", "Class": "Mage", "Health": 6, "Faction": "Crusaders, Stratossar", "Card Name": "Neophyte Seeress", "Dexterity": 4, "Mana Cost": 3, "Attack Type": "Ranged", "Card Rarity": "Uncommon", "Strike Type": "Single", "Ranged Attack": 5, "Charge Requirement": 2, "Abilities": "Exhaust Neophyte Seeress: Target wins chance roll this turn.\n\n[Mana:2] Draw a card.", "mechanics": { "activatedAbilities": [ { "cost": { "exhaust": true }, "effect": { "action": "forceChanceWin", "target": "targetCharacter", "duration": "thisTurn" } }, { "cost": { "mana": 2 }, "effect": { "action": "draw", "amount": 1, "target": "selfPlayer" } } ] } }
  },
  {
    "id": "Ally_Gotterdammerung Serpent", "type": "Ally",
    "data": { "Race": "Wyrm", "Class": "Serpent", "Power": 2, "Attack": "D6", "Health": 9, "Faction": "Crusaders", "Card Name": "Gotterdammerung Serpent", "Dexterity": 2, "Mana Cost": 5, "Attack Type": "Melee", "Card Rarity": "Uncommon", "Strike Type": "Single", "Charge Requirement": 2, "Abilities": "Piercing (Ignores all defense ratings.)\n\nIf you defeated an enemy ally this turn, Gotterdammerung Serpent has overreach.", "mechanics": { "staticModifiers": [ { "effect": { "action": "grantKeyword", "value": "Piercing", "target": "self" } }, { "condition": { "type": "enemyDefeatedThisTurn" }, "effect": { "action": "grantKeyword", "value": "Overreach", "target": "self" } } ] } }
  },
  {
    "id": "Ally_Behemoth Leviathan", "type": "Ally",
    "data": { "Race": "Wyrm", "Class": "Serpent", "Power": 2, "Attack": "D4", "Health": 15, "Faction": "Crusaders", "Card Name": "Behemoth Leviathan", "Dexterity": 0, "Mana Cost": 7, "Attack Type": "Melee", "Card Rarity": "Rare", "Strike Type": "Single", "Charge Requirement": 3, "Abilities": "Whenever Behemoth Leviathan counterstrikes, put a counter on it. Behemoth Leviathan gets an additional D4 attack roll for every counter on it.", "mechanics": { "passiveAbilities": [ { "trigger": "onCounterstrike", "condition": { "type": "isCounterstriker" }, "effect": { "action": "addCounter", "type": "LeviathanCounter", "amount": 1, "target": "self" } } ], "staticModifiers": [ { "condition": { "type": "hasCounter", "counterType": "LeviathanCounter" }, "effect": { "action": "bonusAttackDie", "value": "D4", "multiplier": "LeviathanCounter", "target": "self" } } ] } }
  },
  {
    "id": "Ally_Stonekeep Sentry", "type": "Ally",
    "data": { "Race": "Human", "Class": "Soldier", "Power": 1, "Attack": "D6", "Health": 6, "Faction": "Dominion", "Card Name": "Stonekeep Sentry", "Dexterity": 3, "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Allegiance (All other characters of the same class type as this character get advantage.)", "mechanics": { "staticModifiers": [ { "condition": { "type": "allegiance", "unitClass": "Soldier" }, "effect": { "action": "grantKeyword", "value": "advantage", "target": "allFriendlySameClass" } } ] } }
  },
  {
    "id": "Ally_Windrider Sniper", "type": "Ally",
    "data": { "Race": "Human", "Class": "Archer", "Health": 8, "Faction": "Covenant, Dominion", "Card Name": "Windrider Sniper", "Dexterity": 4, "Mana Cost": 5, "Attack Type": "Ranged", "Card Rarity": "Uncommon", "Strike Type": "Multi", "Ranged Attack": 6, "Charge Requirement": 3, "Abilities": "When Windrider Sniper is played, they roll for chance to deal 6 non-combat damage to target enemy ally.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "chanceRoll", "successEffect": { "action": "dealDamage", "amount": 6, "target": "targetEnemyAlly", "type": "nonCombat" } } } ] } }
  },
  {
    "id": "Skill_Frost", "type": "Skill",
    "data": { "Attack": "D4", "Faction": "Covenant, Crusaders", "Card Name": "Frost", "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Common", "Skill Level": "Level 1", "Strike Type": "Single", "Trade Value": 2, "Charge Requirement": 1, "Compatible Classes": "Mage, Paladin", "Abilities": "Whenever Frost deals damage to an enemy, look at the top 3 cards of your Loot. You may reveal a Skill card from among them and put it into your hand. Put the remaining cards back on top of your deck in any order.\n\nProficiency 2: Frost has Freeze (Roll for chance. If successful, defending enemy is exhausted until your next turn.)", "mechanics": { "passiveAbilities": [ { "trigger": "onDamageDealt", "condition": { "type": "isDamageSource" }, "effect": { "action": "lookAndDrawConditional", "amount": 3, "cardType": "Skill", "target": "selfPlayer" } } ], "staticModifiers": [ { "condition": { "type": "proficiency", "value": 2 }, "effect": { "action": "grantKeyword", "value": "freeze", "target": "self" } } ] } }
  },
  {
    "id": "Skill_Iceshard Barrage", "type": "Skill",
    "data": { "Faction": "Crusaders, Hollowed", "Card Name": "Iceshard Barrage", "Mana Cost": 2, "Attack Type": "Ranged", "Card Rarity": "Uncommon", "Skill Level": "Level 2", "Strike Type": "Multi", "Trade Value": 4, "Ranged Attack": 5, "Charge Requirement": 3, "Compatible Classes": "Assassin, Mage, Paladin", "Abilities": "User gets +2 to accuracy rolls.\nProficiency 3: User gets +2 to accuracy rolls.\nStrike 2: Draw a card.", "mechanics": { "staticModifiers": [ { "effect": { "action": "statBonus", "stat": "accuracy", "value": 2, "target": "selfEquippedCharacter" } }, { "condition": { "type": "proficiency", "value": 3 }, "effect": { "action": "statBonus", "stat": "accuracy", "value": 2, "target": "selfEquippedCharacter" } } ], "passiveAbilities": [ { "trigger": "onStrikeDeclared", "condition": { "type": "strikeCount", "value": 2 }, "effect": { "action": "draw", "amount": 1, "target": "selfPlayer" } } ] } }
  },
  {
    "id": "Skill_Water Whip", "type": "Skill",
    "data": { "Attack": "D6", "Faction": "Covenant, Crusaders", "Card Name": "Water Whip", "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Common", "Skill Level": "Level 1", "Strike Type": "Single", "Trade Value": 4, "Charge Requirement": 2, "Compatible Classes": "Mage, Paladin", "Abilities": "Strike 2: You gain 2 health.\nProficiency 3: Target ally gains 2 health.", "mechanics": { "passiveAbilities": [ { "trigger": "onStrikeDeclared", "condition": { "type": "strikeCount", "value": 2 }, "effect": { "action": "heal", "amount": 2, "target": "selfHero" } }, { "trigger": "onStrikeDeclared", "condition": { "type": "proficiency", "value": 3 }, "effect": { "action": "heal", "amount": 2, "target": "targetAlly" } } ] } }
  },
  {
    "id": "Skill_Tsunami", "type": "Skill",
    "data": { "Faction": "Crusaders", "Card Name": "Tsunami", "Mana Cost": 6, "Attack Type": "Ranged", "Card Rarity": "Rare", "Skill Level": "Level 3", "Strike Type": "Multi", "Trade Value": 6, "Ranged Attack": 10, "Charge Requirement": 4, "Compatible Classes": "Mage", "Abilities": "Striking with Tsunami depletes 2 charge instead of 1.\n\n[Mana:1] Tsunami has knockback this strike.", "mechanics": { "passiveAbilities": [ { "trigger": "onStrikeDeclared", "condition": { "type": "isAttacker" }, "effect": { "action": "removeCharge", "amount": 1, "target": "self" } } ], "activatedAbilities": [ { "cost": { "mana": 1 }, "effect": { "action": "grantKeyword", "value": "knockback", "duration": "thisStrike", "target": "self" } } ] } }
  },
  {
    "id": "Skill_Torrential Surge", "type": "Skill",
    "data": { "Attack": "D12", "Faction": "Crusaders", "Card Name": "Torrential Surge", "Mana Cost": 4, "Attack Type": "Melee", "Card Rarity": "Rare", "Skill Level": "Level 3", "Strike Type": "Single", "Trade Value": 5, "Charge Requirement": 5, "Compatible Classes": "Mage, Paladin", "Abilities": "User has advantage.\n\nKnockback (When defending enemy takes combat damage, they lose all charge. If defender is a hero, choose a card among their learned skills. That skill loses all charge.)", "mechanics": { "staticModifiers": [ { "effect": { "action": "grantKeyword", "value": "advantage", "target": "self" } }, { "effect": { "action": "grantKeyword", "value": "knockback", "target": "self" } } ] } }
  },
  {
    "id": "Skill_Bash", "type": "Skill",
    "data": { "Attack": "D4", "Faction": "Factionless", "Card Name": "Bash", "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Uncommon", "Skill Level": "Level 2", "Strike Type": "Single", "Trade Value": 4, "Charge Requirement": 2, "Compatible Classes": "Berserker, Warrior", "Abilities": "Proficiency 3: Bash's attack is D6.\n\nAptitude (Roll X times with advantage where X is your proficiency.)", "mechanics": { "staticModifiers": [ { "condition": { "type": "proficiency", "value": 3 }, "effect": { "action": "overrideAttackDie", "value": "D6", "target": "self" } }, { "effect": { "action": "grantKeyword", "value": "aptitude", "target": "self" } } ] } }
  },
  {
    "id": "Skill_Leaping Strike", "type": "Skill",
    "data": { "Attack": "D6", "Faction": "Factionless", "Card Name": "Leaping Strike", "Mana Cost": 2, "Attack Type": "Melee", "Card Rarity": "Uncommon", "Skill Level": "Level 2", "Strike Type": "Single", "Trade Value": 4, "Charge Requirement": 2, "Compatible Classes": "Assassin, Ranger, Warrior", "Abilities": "Knockback (When defending enemy takes combat damage, they lose all charge. If defender is a hero, choose a card among their learned skills. That skill loses all charge.)", "mechanics": { "staticModifiers": [ { "effect": { "action": "grantKeyword", "value": "knockback", "target": "self" } } ] } }
  },
  {
    "id": "Skill_Pivot Swing", "type": "Skill",
    "data": { "Attack": "D10", "Faction": "Factionless", "Card Name": "Pivot Swing", "Mana Cost": 5, "Attack Type": "Melee", "Card Rarity": "Rare", "Skill Level": "Level 3", "Strike Type": "Single", "Trade Value": 4, "Charge Requirement": 3, "Compatible Classes": "Assassin, Warrior", "Abilities": "If Pivot Swing has 3 charge, you get chance for critical.", "mechanics": { "staticModifiers": [ { "condition": { "type": "hasCharge", "value": 3 }, "effect": { "action": "grantKeyword", "value": "chanceForCritical", "target": "self" } } ] } }
  },
  {
    "id": "Skill_Pummel", "type": "Skill",
    "data": { "Attack": "D10", "Faction": "Dominion, Pyreheart", "Card Name": "Pummel", "Mana Cost": 4, "Attack Type": "Melee", "Card Rarity": "Rare", "Skill Level": "Level 3", "Strike Type": "Single", "Trade Value": 5, "Charge Requirement": 3, "Compatible Classes": "Berserker, Warrior", "Abilities": "Strike 2: Roll with advantage.\nStrike 3: Roll with double advantage.", "mechanics": { "passiveAbilities": [ { "trigger": "onStrikeDeclared", "condition": { "type": "strikeCount", "value": 2 }, "effect": { "action": "grantKeyword", "value": "advantage", "target": "self", "duration": "thisStrike" } }, { "trigger": "onStrikeDeclared", "condition": { "type": "strikeCount", "value": 3 }, "effect": { "action": "grantKeyword", "value": "doubleAdvantage", "target": "self", "duration": "thisStrike" } } ] } }
  },
  {
    "id": "Skill_Slash", "type": "Skill",
    "data": { "Attack": "D4", "Faction": "Factionless", "Card Name": "Slash", "Mana Cost": 1, "Attack Type": "Melee", "Card Rarity": "Common", "Skill Level": "Level 1", "Strike Type": "Single", "Trade Value": 3, "Charge Requirement": 1, "Compatible Classes": "Assassin, Paladin, Warrior", "Abilities": "If you roll a 1, roll again and your original roll is null. You can only re-roll once.\nProficiency 2: You have +1 power.", "mechanics": { "passiveAbilities": [ { "trigger": "onDieRoll", "condition": { "type": "rollValue", "value": 1 }, "effect": { "action": "rerollDie", "maxUses": 1, "target": "self" } } ], "staticModifiers": [ { "condition": { "type": "proficiency", "value": 2 }, "effect": { "action": "statBonus", "stat": "power", "value": 1, "target": "selfEquippedCharacter" } } ] } }
  },
  {
    "id": "Flash_Mana Potion", "type": "Flash",
    "data": { "Card Name": "Mana Potion", "Gold Cost": 3, "Card Rarity": "Common", "Flash Subtype": "Item", "Abilities": "Choose one:\n- You gain 3 mana.\n- Target ally gains 2 charge.\n- Target skill gains 2 charge.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "chooseOne", "choices": [ { "action": "resourceGain", "type": "mana", "amount": 3, "target": "selfPlayer" }, { "action": "addCharge", "amount": 2, "target": "targetAlly" }, { "action": "addCharge", "amount": 2, "target": "targetSkill" } ] } } ] } }
  },
  {
    "id": "Flash_Small Mana Potion", "type": "Flash",
    "data": { "Card Name": "Small Mana Potion", "Gold Cost": 2, "Card Rarity": "Common", "Flash Subtype": "Item", "Abilities": "You gain 2 mana.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "resourceGain", "type": "mana", "amount": 2, "target": "selfPlayer" } } ] } }
  },
  {
    "id": "Flash_Favar's Elixir", "type": "Flash",
    "data": { "Card Name": "Favar's Elixir", "Gold Cost": 4, "Card Rarity": "Uncommon", "Flash Subtype": "Item", "Abilities": "Target character gains 10 health. If target is a mage, they gain 10 health and get +4 max health instead.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "condition": { "type": "notTargetClass", "unitClass": "Mage" }, "effect": { "action": "heal", "amount": 10, "target": "targetCharacter" } }, { "trigger": "onPlay", "condition": { "type": "targetClass", "unitClass": "Mage" }, "effect": { "action": "multipleEffects", "effects": [ { "action": "statBonus", "stat": "maxHealth", "value": 4, "target": "targetCharacter" }, { "action": "heal", "amount": 10, "target": "targetCharacter" } ] } } ] } }
  },
  {
    "id": "Flash_Potion of Vigor", "type": "Flash",
    "data": { "Card Name": "Potion of Vigor", "Gold Cost": 2, "Card Rarity": "Common", "Flash Subtype": "Item", "Abilities": "Target character gets +2 power this turn.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "statBonus", "stat": "power", "value": 2, "target": "targetCharacter", "duration": "thisTurn" } } ] } }
  },
  {
    "id": "Flash_Tavern Draught", "type": "Flash",
    "data": { "Card Name": "Tavern Draught", "Gold Cost": 1, "Card Rarity": "Common", "Flash Subtype": "Item", "Abilities": "Target character gets +2 power and gets -5 dexterity this turn.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "multipleEffects", "effects": [ { "action": "statBonus", "stat": "power", "value": 2, "target": "targetCharacter", "duration": "thisTurn" }, { "action": "statBonus", "stat": "dexterity", "value": -5, "target": "targetCharacter", "duration": "thisTurn" } ] } } ] } }
  },
  {
    "id": "Synergy_Comrade's Call", "type": "Synergy",
    "data": { "Faction": "Dominion", "Card Name": "Comrade's Call", "Mana Cost": 3, "Card Rarity": "Common", "Trade Value": 3, "Abilities": "When this card is played, you get 2 Korvas Soldier Tokens.\n\n[Gold:2] You get a Korvas Soldier token.", "mechanics": { "passiveAbilities": [ { "trigger": "onPlay", "effect": { "action": "summonToken", "unit": "Korvas Soldier", "amount": 2, "target": "friendlyBoard" } } ], "activatedAbilities": [ { "cost": { "gold": 2 }, "effect": { "action": "summonToken", "unit": "Korvas Soldier", "amount": 1, "target": "friendlyBoard" } } ] } }
  },
  {
    "id": "Equipment_Leather Tunic", "type": "Equipment",
    "data": { "Card Name": "Leather Tunic", "Gold Cost": 3, "Card Rarity": "Common", "Equipment Type": "Armor", "Defense Modifier": 2, "Equipment Subtype": "Tunic", "Charge Requirement": 1, "Abilities": "+2 Defense.", "mechanics": {} }
  },
  {
    "id": "Equipment_Favar's Scepter", "type": "Equipment",
    "data": { "Card Name": "Favar's Scepter", "Gold Cost": 5, "Attack Type": "Ranged", "Card Rarity": "Uncommon", "Ranged Attack": 2, "Equipment Type": "Two-Handed Weapon", "Equipment Subtype": "Staff", "Charge Requirement": 1, "Abilities": "+1 mana per turn if user is Favar Dahv, Scholar.\n\nUser passive abilities trigger twice instead of once.", "mechanics": { "passiveAbilities": [ { "trigger": "onTurnStart", "condition": { "type": "equippedBy", "name": "Favar Dahv, Scholar" }, "effect": { "action": "resourceGain", "type": "mana", "amount": 1, "target": "selfPlayer" } } ], "staticModifiers": [ { "effect": { "action": "grantKeyword", "value": "doublePassives", "target": "selfEquippedCharacter" } } ] } }
  },
  {
    "id": "Equipment_Dantalion's Might", "type": "Equipment",
    "data": { "Attack": "D6", "Card Name": "Dantalion's Might", "Gold Cost": 5, "Attack Type": "Melee", "Card Rarity": "Uncommon", "Equipment Type": "Two-Handed Weapon", "Equipment Subtype": "Sword", "Charge Requirement": 2, "Abilities": "User has piercing if equipped by Athran, Prince of Korvas.", "mechanics": { "staticModifiers": [ { "condition": { "type": "equippedBy", "name": "Athran, Prince of Korvas" }, "effect": { "action": "grantKeyword", "value": "Piercing", "target": "selfEquippedCharacter" } } ] } }
  },
  {
    "id": "Equipment_Pious' Chestplate", "type": "Equipment",
    "data": { "Card Name": "Pious' Chestplate", "Gold Cost": 4, "Card Rarity": "Rare", "Equipment Type": "Armor", "Equipment Subtype": "Chestplate", "Charge Requirement": 1, "Abilities": "If user is Pious, he has protection from enemy abilities.\n(Protection: Cannot be the target of.)", "mechanics": { "staticModifiers": [ { "condition": { "type": "equippedBy", "name": "Pious" }, "effect": { "action": "grantKeyword", "value": "protectionFromEnemyAbilities", "target": "selfEquippedCharacter" } } ] } }
  },
  {
    "id": "Equipment_Sharpened Broadsword", "type": "Equipment",
    "data": { "Attack": "D4", "Card Name": "Sharpened Broadsword", "Gold Cost": 3, "Attack Type": "Melee", "Card Rarity": "Common", "Equipment Type": "One-Handed Weapon", "Equipment Subtype": "Sword", "Charge Requirement": 1, "Abilities": "", "mechanics": {} }
  },
  {
    "id": "Synergy_Essence Wellspring", "type": "Synergy",
    "data": { "Faction": "Crusaders, Rootbound", "Card Name": "Essence Wellspring", "Mana Cost": 3, "Card Rarity": "Common", "Trade Value": 2, "Abilities": "[Mana:1-3] Once per turn during your command phase, you may spend 1 mana up to 3 times. If you do, you gain 1 health for each mana that was spent. All health gained this way counts as 1 trigger.", "mechanics": { "activatedAbilities": [ { "cost": { "mana": 1, "maxSpend": 3, "oncePerTurn": true, "phase": "command" }, "effect": { "action": "heal", "amount": 1, "target": "selfHero" } } ] } }
  },
  {
    "id": "Synergy_Scroll-Bound Peddler_1790395456380", "type": "Synergy",
    "data": { "Faction": "Factionless", "Card Name": "Scroll-Bound Peddler", "Mana Cost": 3, "Card Rarity": "Uncommon", "Trade Value": 4, "Abilities": "Discard 2 skills of the same level: Search your loot for a skill 1 level higher than those and put it into your hand. Shuffle your loot.\n\n[Gold:2] Search your loot for a level 1 skill, reveal it and put it into your hand. Shuffle your loot.", "mechanics": { "activatedAbilities": [ { "cost": { "discard": { "count": 2, "type": "Skill", "matchingAttribute": "skillLevel" } }, "effect": { "action": "searchDeck", "targetType": "Skill", "targetLevel": "discardedLevelPlusOne", "destination": "hand" } }, { "cost": { "gold": 2 }, "effect": { "action": "searchDeck", "targetType": "Skill", "targetLevel": 1, "destination": "hand" } } ] } }
  },
  {
    "id": "Token_Korvas Soldier", "type": "Ally",
    "data": { "Race": "Human", "Class": "Soldier", "Power": 1, "Attack": "D4", "Health": 3, "Faction": "Dominion", "Card Name": "Korvas Soldier", "Dexterity": 1, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Token Soldier unit.", "mechanics": {} }
  },
  {
    "id": "Token_Elf Companion", "type": "Ally",
    "data": { "Race": "Elf", "Class": "Ranger", "Power": 1, "Attack": "D4", "Health": 3, "Faction": "Rootbound", "Card Name": "Elf Companion", "Dexterity": 2, "Attack Type": "Melee", "Card Rarity": "Common", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Token Elf Companion unit.", "mechanics": {} }
  },
  {
    "id": "Token_Covenant Conscript", "type": "Ally",
    "data": { "Race": "Human", "Class": "Soldier", "Power": 0, "Attack": "D4", "Health": 2, "Faction": "Covenant", "Card Name": "Covenant Conscript", "Dexterity": 2, "Attack Type": "Melee", "Card Rarity": "Token", "Strike Type": "Single", "Charge Requirement": 1, "Abilities": "Token Covenant Conscript unit.", "mechanics": {} }
  }
];

const CARDS_DATA = {};
const CARDS_BY_NAME = {};

function stripAbilityReminders(text) {
  if (!text) return "";
  // Remove keyword reminder lines like "Curse: (..." or "Poison: (..." or "Leach: (..." or "Overreach: ..."
  return text
    .replace(/^(Curse|Poison|Leach|Leech|Overreach|Revive|Advantage|Allegiance|Piercing|Knockback|Freeze|Aptitude|Overcharge|Blind|Protection)\s*:\s*\(?.*$/gim, "")
    .replace(/\((?!choose a skill)[^)]*\)?/gi, "")
    .trim();
}

function parseStatNameFromEnglish(rawStat) {
  const s = (rawStat || "").trim().toLowerCase();
  if (s.includes("ranged")) return "rangedAttack";
  if (s.includes("dex")) return "dexterity";
  if (s.includes("pow")) return "power";
  if (s.includes("def")) return "defense";
  if (s.includes("acc")) return "accuracy";
  if (s.includes("max health")) return "maxHealth";
  if (s.includes("health")) return "health";
  return null;
}

function guessTargetFromText(text) {
  const t = (text || "").toLowerCase();
  if (/target\s+enemy\s+ally/i.test(t)) return "targetEnemyAlly";
  if (/target\s+friendly\s+ally|target\s+ally\s+you\s+control/i.test(t)) return "targetFriendlyAlly";
  if (/target\s+ally\s+or\s+skill/i.test(t)) return "targetAllyOrSkill";
  if (/target\s+skill/i.test(t)) return "targetSkill";
  if (/target\s+ally/i.test(t)) return "targetAlly";
  if (/target\s+(character|enemy|unit|creature)/i.test(t)) return "targetCharacter";
  if (/all\s+friendly\s+allies/i.test(t)) return "allFriendlyAllies";
  if (/all\s+allies/i.test(t)) return "allAllies";
  if (/you\s+gain|your\s+hero|heal\s+yourself/i.test(t)) return "selfHero";
  return "self";
}

function parseEnglishEffectClause(clauseText, cardType, cardName) {
  // Literal targeting: "target ally you control" restricts to friendly allies; plain "target ally" = any ally.
  const raw = (clauseText || "").trim();
  const friendlyOnly = /target\s+ally\s+you\s+control/i.test(raw);
  const normalized = raw.replace(/target\s+ally\s+you\s+control/gi, "target ally");
  const eff = parseEnglishEffectClauseCore(normalized, cardType, cardName);
  if (eff && friendlyOnly) {
    const retarget = (e) => {
      if (!e || typeof e !== "object") return;
      if (e.target === "targetAlly") e.target = "targetFriendlyAlly";
      if (e.successEffect) retarget(e.successEffect);
      if (Array.isArray(e.effects)) e.effects.forEach(retarget);
      if (Array.isArray(e.choices)) e.choices.forEach(retarget);
    };
    retarget(eff);
  }
  return eff;
}

function parseEnglishEffectClauseCore(clauseText, cardType, cardName) {
  const t = clauseText.trim();
  if (!t) return null;

  // Choose one bullet list
  if (/^choose one\s*:/i.test(t)) {
    const lines = t.split(/\r?\n/).slice(1).map(l => l.replace(/^[-•*–—]\s*/, '').trim()).filter(Boolean);
    const choices = lines.map(l => {
      let parsed = null;
      const parts = l.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
      if (parts.length > 1) {
        const subs = parts.map(p => parseEnglishEffectClause(p, cardType, cardName)).filter(Boolean);
        if (subs.length > 0) parsed = subs.length === 1 ? subs[0] : { action: "multipleEffects", effects: subs };
      }
      if (!parsed) parsed = parseEnglishEffectClause(l, cardType, cardName);
      if (parsed && typeof parsed === 'object') parsed.label = l;
      return parsed;
    }).filter(Boolean);
    if (choices.length > 0) return { action: "chooseOne", choices };
  }

  // Chance roll wrapper: "roll for chance. If successful, <effect>", "roll for chance. If you win, <effect>", or "roll for chance to <effect>"
  const chanceClauseMatch = t.match(/roll\s+for\s+chance\.\s*If\s+(?:successful|you\s+win)\s*,\s*(.+)/i);
  if (chanceClauseMatch) {
    const inner = parseEnglishEffectClause(chanceClauseMatch[1], cardType, cardName);
    if (inner) return { action: "chanceRoll", successEffect: inner };
  }
  const chanceWrapMatch = t.match(/roll\s+for\s+chance\s+to\s+(.+)/i);
  if (chanceWrapMatch && !/instead of D\d+/i.test(t) && !/summon an Elf Companion/i.test(t)) {
    const inner = parseEnglishEffectClause(chanceWrapMatch[1], cardType, cardName);
    if (inner) return { action: "chanceRoll", successEffect: inner };
  }

  // Search your loot for a skill 1 level higher ("search your loot for a skill 1 level higher than those and put it into your hand. Shuffle your loot.")
  if (/search\s+your\s+loot\s+for\s+a\s+skill\s+1\s+level\s+higher/i.test(t)) {
    return { action: "searchDeck", targetType: "Skill", targetLevel: "discardedLevelPlusOne", destination: "hand" };
  }
  // Search your loot for a level X skill ("search your loot for a level 1 skill...")
  const searchLevelSkillMatch = t.match(/search\s+your\s+loot\s+for\s+a\s+level\s+(\d+)\s+skill/i);
  if (searchLevelSkillMatch) {
    return { action: "searchDeck", targetType: "Skill", targetLevel: parseInt(searchLevelSkillMatch[1], 10), destination: "hand" };
  }
  // Search your loot for a generic card type ("search your loot for an Equipment card...", "search your loot for a Skill...")
  const searchTypeMatch = t.match(/search\s+your\s+loot\s+for\s+(?:a|an)\s+(skill|ally|equipment|synergy|flash)(?:\s+card)?(?:\s*,\s*reveal\s+it)?\s+and\s+put\s+(?:it|that\s+card)\s+in(?:to)?\s+your\s+hand/i);
  if (searchTypeMatch) {
    const rawT = searchTypeMatch[1].toLowerCase();
    const mappedType = rawT.charAt(0).toUpperCase() + rawT.slice(1);
    return { action: "searchDeck", targetType: mappedType, destination: "hand" };
  }
  // Search your loot for a specific named card ("search your loot for Pious' Armor and put it in your hand. Then shuffle your loot.")
  const searchSpecificCardMatch = t.match(/search\s+your\s+loot\s+for\s+(.+?)(?:\s*,\s*reveal\s+it)?\s+and\s+put\s+(?:it|that\s+card)\s+in(?:to)?\s+your\s+hand/i);
  if (searchSpecificCardMatch) {
    const targetCardName = searchSpecificCardMatch[1].trim().replace(/^["']|["']$/g, "");
    return { action: "searchDeck", targetCardName: targetCardName, destination: "hand" };
  }

  // Look at the top X cards of your loot and arrange (top / bottom / hand)
  const scryLootMatch = t.match(/look\s+at\s+the\s+top\s+(\d+|a|an)\s+cards?\s+of\s+your\s+loot/i);
  if (scryLootMatch && /(?:put|place)\s+.*(?:on\s+(?:the\s+)?top|on\s+(?:the\s+)?bottom)/i.test(t)) {
    const rawAmt = scryLootMatch[1].toLowerCase();
    const amount = (rawAmt === 'a' || rawAmt === 'an') ? 1 : parseInt(rawAmt, 10);
    const putHand = /into\s+your\s+hand/i.test(t) ? 1 : 0;
    const putBottom = /on\s+(?:the\s+)?bottom/i.test(t) ? 1 : 0;
    const putTop = /on\s+(?:the\s+)?top/i.test(t) ? 1 : 0;
    return { action: "scryLoot", amount, putTop, putBottom, putHand, target: "selfPlayer" };
  }

  // Draw X card(s)
  const drawMatch = t.match(/\bdraw\s+(a|an|\d+)\s+cards?\b/i);
  if (drawMatch) {
    const amt = (drawMatch[1].toLowerCase() === 'a' || drawMatch[1].toLowerCase() === 'an') ? 1 : parseInt(drawMatch[1]);
    return { action: "draw", amount: amt, target: "selfPlayer" };
  }

  // Gain X mana
  const manaMatch = t.match(/\b(?:you\s+)?gain\s+(\d+)\s+mana\b/i);
  if (manaMatch) {
    return { action: "resourceGain", type: "mana", amount: parseInt(manaMatch[1]), target: "selfPlayer" };
  }

  // Summon / get token(s): "you get 2 Korvas Soldier Tokens" or "summon a/an <Name> token"
  const tokenMatch = t.match(/(?:you\s+get|summon)\s+(a|an|\d+)\s+([A-Za-z0-9' -]+?)\s+tokens?\b/i);
  if (tokenMatch) {
    const amt = (tokenMatch[1].toLowerCase() === 'a' || tokenMatch[1].toLowerCase() === 'an') ? 1 : parseInt(tokenMatch[1]);
    const unitName = tokenMatch[2].trim();
    return { action: "summonToken", unit: unitName, amount: amt, target: "friendlyBoard" };
  }

  // Tithewarden tax: "target player pays 2 mana or 2 gold. If that player cannot pay either cost, they lose 2 health"
  if (/pays\s+(\d+)\s+mana\s+or\s+(\d+)\s+gold/i.test(t)) {
    const m = t.match(/pays\s+(\d+)\s+mana\s+or\s+(\d+)\s+gold.*lose\s+(\d+)\s+health/i);
    return {
      action: "tithewardenTax",
      manaCost: m ? parseInt(m[1]) : 2,
      goldCost: m ? parseInt(m[2]) : 2,
      healthLoss: m ? parseInt(m[3]) : 2,
      target: "selfPlayer"
    };
  }

  // Vanguard Momentum: "The next ally you play to the battle zone comes into play with +2 dexterity"
  const nextAllyMatch = t.match(/next\s+ally\s+you\s+play.*comes\s+into\s+play\s+with\s+\+(\d+)\s+(dexterity|power|health)/i);
  if (nextAllyMatch) {
    return {
      action: "buffNextAlly",
      stat: parseStatNameFromEnglish(nextAllyMatch[2]),
      amount: parseInt(nextAllyMatch[1]),
      target: "selfPlayer"
    };
  }

  // Revive target ally: "revive target ally"
  if (/\brevive\s+target\s+ally\b/i.test(t)) {
    return {
      action: "reviveAlly",
      discardNextTurn: /discard\s+that\s+ally\s+at\s+the\s+start\s+of\s+your\s+next\s+turn/i.test(t),
      target: "selfPlayer"
    };
  }

  // Target wins chance roll this turn
  if (/target\s+wins\s+chance\s+roll/i.test(t)) {
    return { action: "forceChanceWin", target: "targetCharacter", duration: "thisTurn" };
  }

  // Add / gain charge: "target ally or skill gains X charge", "target ranged skill gains X charge", "target skill gains X charge", "target ally gains X charge", "add X charge to target ..."
  const chargeMatch = t.match(/(?:(target\s+(?:ranged\s+)?skill|target\s+ally\s+or\s+skill|target\s+ally|target\s+character)\s+gains\s+(\d+)\s+charge|add\s+(\d+)\s+charge\s+to\s+(target\s+(?:ranged\s+)?skill|target\s+ally\s+or\s+skill|target\s+ally|target\s+character))/i);
  if (chargeMatch) {
    const rawTgt = (chargeMatch[1] || chargeMatch[4] || "").toLowerCase();
    const amt = parseInt(chargeMatch[2] || chargeMatch[3]);
    let tgt = "targetAllyOrSkill";
    if (rawTgt.includes("ally or skill")) tgt = "targetAllyOrSkill";
    else if (rawTgt.includes("skill")) tgt = "targetSkill";
    else if (rawTgt.includes("ally")) tgt = "targetAlly";
    return { action: "addCharge", amount: amt, target: tgt };
  }

  // Deplete / remove charge from self
  const selfDepleteMatch = t.match(/deplete\s+(\d+)\s+charge\s+from\s+it/i);
  if (selfDepleteMatch) {
    return { action: "removeCharge", amount: parseInt(selfDepleteMatch[1]), target: "self" };
  }

  // Put / return this card back into your hand
  if (/(?:put|return)\s+this\s+card\s+(?:back\s+)?in(?:to)?\s+your\s+hand/i.test(t)) {
    return { action: "returnToHand", target: "self" };
  }

  // Self-damage ("You take 2 damage", "You take 5 non-combat damage")
  const selfTakeDmgMatch = t.match(/\byou\s+take\s+(\d+)\s+(?:non-combat\s+)?damage\b/i);
  if (selfTakeDmgMatch) {
    return { action: "dealDamage", amount: parseInt(selfTakeDmgMatch[1], 10), target: "selfHero", type: "nonCombat" };
  }

  // Deal damage to damaged ally's controller ("that ally's controller takes 1 non-combat damage")
  const controllerDmgMatch = t.match(/(?:that\s+ally'?s|its|their)\s+controller\s+takes?\s+(\d+)\s+(?:non-combat\s+)?damage/i);
  if (controllerDmgMatch) {
    return { action: "dealDamage", amount: parseInt(controllerDmgMatch[1], 10), target: "damagedAllyController", type: "nonCombat" };
  }

  // Deal damage to all enemies in play ("all enemies in play take 2 non-combat damage", "deals 2 non-combat damage to all enemies")
  const allEnemiesDmg = t.match(/all\s+enemies(?:\s+in\s+play)?\s+take\s+(\d+)\s+(?:non-combat\s+)?damage/i) ||
                        t.match(/deals?\s+(\d+)\s+(?:non-combat\s+)?damage\s+to\s+all\s+enemies(?:\s+in\s+play)?/i);
  if (allEnemiesDmg) {
    return { action: "dealDamage", amount: parseInt(allEnemiesDmg[1], 10), target: "allEnemies", type: "nonCombat" };
  }

  // Deal damage to all allies in play ("Buried in Flame deals 3 damage to all allies in play")
  const allAlliesDmg = t.match(/deals?\s+(\d+)\s+(?:non-combat\s+)?damage\s+to\s+all\s+allies/i);
  if (allAlliesDmg) {
    return { action: "dealDamage", amount: parseInt(allAlliesDmg[1]), target: "allAllies", type: "nonCombat" };
  }

  // Deal X damage to target enemy ally / target ally / target character
  const dealDmgMatch = t.match(/deals?\s+(\d+)\s+(?:non-combat\s+)?damage\s+to\s+(target\s+enemy\s+ally|target\s+ally|target\s+character)/i);
  if (dealDmgMatch) {
    const amt = parseInt(dealDmgMatch[1]);
    const rawTgt = dealDmgMatch[2].toLowerCase();
    const tgt = rawTgt.includes("enemy ally") ? "targetEnemyAlly" : (rawTgt.includes("ally") ? "targetAlly" : "targetCharacter");
    return { action: "dealDamage", amount: amt, target: tgt, type: "nonCombat" };
  }

  // Target ally / character loses X health ("target ally loses 2 health", "Target character loses 1 health")
  const loseHpMatch = t.match(/(target\s+enemy\s+ally|target\s+ally|target\s+character)\s+loses\s+(\d+)\s+health/i);
  if (loseHpMatch) {
    const rawTgt = loseHpMatch[1].toLowerCase();
    const amt = parseInt(loseHpMatch[2]);
    const tgt = rawTgt.includes("enemy ally") ? "targetEnemyAlly" : (rawTgt.includes("ally") ? "targetAlly" : "targetCharacter");
    return { action: "dealDamage", amount: amt, target: tgt, type: "nonCombat" };
  }

  // Heal: "Target character gains X health", "Target ally gains X health", "You gain X health", "<Card> gains X health"
  const healMatch = t.match(/(target\s+character|target\s+ally|you|[A-Za-z0-9' -]+?)\s+gains?\s+(\d+)\s+health/i);
  if (healMatch && !/for each mana/i.test(t) && !/equal to/i.test(t)) {
    const who = healMatch[1].trim().toLowerCase();
    const amt = parseInt(healMatch[2]);
    let tgt = "self";
    if (who === "target character") tgt = "targetCharacter";
    else if (who === "target ally") tgt = "targetAlly";
    else if (who === "you") tgt = "selfHero";
    return { action: "heal", amount: amt, target: tgt };
  }

  // Overcharge keyword grant ("target melee skill has Overcharge until your next turn")
  if (/\b(?:has|have|gets?|gains?|grant(?:ing)?)\s+overcharge\b/i.test(t)) {
    let tgt = "self";
    if (/target\s+melee\s+skill/i.test(t)) tgt = "targetMeleeSkill";
    else if (/target\s+skill/i.test(t)) tgt = "targetSkill";
    else if (/target\s+ally\s+you\s+control/i.test(t)) tgt = "targetFriendlyAlly";
    else if (/target\s+ally/i.test(t)) tgt = "targetAlly";
    else if (/target\s+character/i.test(t)) tgt = "targetCharacter";
    else if (/you\s+get|yourself/i.test(t)) tgt = "selfHero";
    const dur = /this\s+strike/i.test(t) ? "thisStrike" : (/until\s+your\s+next\s+turn/i.test(t) ? "untilNextTurn" : (/this\s+turn/i.test(t) ? "thisTurn" : "untilNextTurn"));
    return { action: "grantKeyword", value: "overcharge", target: tgt, duration: dur };
  }

  // Blind keyword grant
  if (/\b(?:gets?|have|has|grant(?:ing)?)\s+blind\b|\bis\s+blinded\b/i.test(t)) {
    let tgt = "self";
    if (/target\s+enemy\s+ally/i.test(t)) tgt = "targetEnemyAlly";
    else if (/target\s+ally\s+you\s+control/i.test(t)) tgt = "targetFriendlyAlly";
    else if (/target\s+ally/i.test(t)) tgt = "targetAlly";
    else if (/target\s+character/i.test(t)) tgt = "targetCharacter";
    else if (/you\s+get|yourself/i.test(t)) tgt = "selfHero";
    const dur = /this\s+strike/i.test(t) ? "thisStrike" : (/permanent/i.test(t) ? "permanent" : "thisTurn");
    return { action: "grantKeyword", value: "blind", target: tgt, duration: dur };
  }

  // Chance for evasion / critical / advantage / overreach grants
  if (/chance\s+for\s+evasion/i.test(t)) {
    const tgt = /target/i.test(t) ? guessTargetFromText(t) : (/you\s+get/i.test(t) ? "selfHero" : "self");
    return { action: "grantKeyword", value: "chanceForEvasion", target: tgt, duration: "thisTurn" };
  }
  if (/roll\s+for\s+critical\s+with\s+advantage/i.test(t)) {
    return {
      action: "multipleEffects",
      effects: [
        { action: "grantKeyword", value: "chanceForCritical", target: "self", duration: "thisStrike" },
        { action: "grantKeyword", value: "advantage", target: "self", duration: "thisStrike" }
      ]
    };
  }
  // Automatic critical damage ("All In deals critical damage this strike") — no chance roll
  if (/\bdeals?\s+critical\s+damage\b/i.test(t) && !/chance/i.test(t)) {
    const dur = /this\s+turn/i.test(t) ? "thisTurn" : "thisStrike";
    return { action: "grantKeyword", value: "autoCritical", target: "self", duration: dur };
  }
  if (/roll\s+for\s+critical|gets?\s+chance\s+for\s+critical/i.test(t)) {
    const tgt = /target\s+character/i.test(t) ? "targetCharacter" : "self";
    const dur = /this\s+turn/i.test(t) ? "thisTurn" : "thisStrike";
    return { action: "grantKeyword", value: "chanceForCritical", target: tgt, duration: dur };
  }
  if (/roll\s+with\s+double\s+advantage/i.test(t)) {
    return { action: "grantKeyword", value: "doubleAdvantage", target: "self", duration: "thisStrike" };
  }
  if (/roll\s+with\s+advantage/i.test(t)) {
    return { action: "grantKeyword", value: "advantage", target: "self", duration: "thisStrike" };
  }
  if (/\b(?:gains?|has)\s+overreach\b/i.test(t)) {
    return { action: "grantKeyword", value: "overreach", target: "self", duration: "thisTurn" };
  }
  if (/\bhas\s+knockback\s+this\s+strike\b/i.test(t)) {
    return { action: "grantKeyword", value: "knockback", target: "self", duration: "thisStrike" };
  }
  if (/cancel\s+target\s+ranged\s+strike/i.test(t)) {
    return { action: "cancelIncomingStrike", strikeType: "Ranged", target: "selfPlayer" };
  }
  if (/cancel\s+target\s+strike/i.test(t)) {
    return { action: "cancelIncomingStrike", strikeType: "Any", target: "selfPlayer" };
  }
  if (/does\s+not\s+exhaust\s+(?:on\s+)?(?:their|its|his|her)?\s*next\s+strike/i.test(t)) {
    const tgt = /target/i.test(t) ? guessTargetFromText(t) : "targetCharacter";
    return { action: "grantNoExhaustNextStrike", target: tgt };
  }
  if (/protection\s+from\s+(?:any\s+)?ranged\s+strikes?\s+or\s+abilit(?:y|ies)/i.test(t)) {
    const tgt = /target/i.test(t) ? guessTargetFromText(t) : "targetCharacter";
    const dur = /this\s+strike/i.test(t) ? "thisStrike" : (/until\s+your\s+next\s+turn/i.test(t) ? "untilNextTurn" : (/this\s+turn/i.test(t) ? "thisTurn" : "untilNextTurn"));
    return { action: "grantKeyword", value: "protectionFromRangedOrAbility", target: tgt, duration: dur };
  }
  if (/cannot\s+be\s+the\s+target\s+of|\b(?:has|have|gets?|grant)\s+protection\b/i.test(t) && !/damage\s+reduction/i.test(t)) {
    const tgt = /target/i.test(t) ? guessTargetFromText(t) : "self";
    const dur = /this\s+strike/i.test(t) ? "thisStrike" : (/until\s+your\s+next\s+turn|this\s+turn/i.test(t) ? "thisTurn" : "permanent");
    return { action: "grantKeyword", value: "protectionFromEnemyAbilities", target: tgt, duration: dur };
  }

  // Attack die / fixed attack override: "attack is 8 instead of D8 this turn" or "attack is D12 this turn"
  const atkIsMatch = t.match(/(?:ranged\s+attack|attack)\s+(?:is|be)\s+(\d+|D\d+)(?:\s+instead\s+of\s+([A-Za-z0-9]+))?(?:\s+(this\s+turn|this\s+strike))?/i);
  if (atkIsMatch) {
    const isRanged = /ranged/i.test(atkIsMatch[0]);
    const val = atkIsMatch[1].toUpperCase();
    const insteadOf = atkIsMatch[2] ? atkIsMatch[2].toUpperCase() : null;
    const durRaw = atkIsMatch[3] ? atkIsMatch[3].toLowerCase().replace(/\s+/g, '') : "thisturn";
    const dur = durRaw === "thisstrike" ? "thisStrike" : "thisTurn";
    let tgt = "self";
    if (/target\s+character/i.test(t)) tgt = "targetCharacter";
    else if (/target\s+ally/i.test(t)) tgt = "targetAlly";
    return {
      action: "overrideAttack",
      stat: isRanged ? "rangedAttack" : "attack",
      value: /^\d+$/.test(val) ? parseInt(val, 10) : val,
      insteadOf: insteadOf,
      target: tgt,
      duration: dur
    };
  }

  // Defending allies you control get +X power and +Y ranged attack this turn ("Stalwart Prowess")
  if (/defending\s+allies\s+you\s+control\s+get/i.test(t)) {
    const stats = {};
    const statMatches = [...t.matchAll(/([+-]\d+)\s+(power|dexterity|ranged\s+attack)/gi)];
    statMatches.forEach(m => {
      const st = parseStatNameFromEnglish(m[2]);
      if (st) stats[st] = parseInt(m[1]);
    });
    return { action: "statBonus", stats, target: "allFriendlyDefendingAllies", duration: "thisTurn" };
  }

  // Variable X scaled stat buff / temporary health (e.g. "target ally gets +X health this turn where X is the amount of damage reduced.")
  const varStatMatch = t.match(/(target\s+character|target\s+ally|you|[A-Za-z0-9' -]+?)\s+(?:gets?|gains?)\s+\+?X\s+(ranged\s+attack|dexterity|power|defense|max\s+health|health|charge|mana)(?:\s+(this\s+turn|this\s+strike))?(?:\s+where\s+X\s+is\s+(.+?))?\.?$/i);
  if (varStatMatch && (/where\s+X\s+is/i.test(t) || /\+X\s+/i.test(t))) {
    const who = varStatMatch[1].trim().toLowerCase();
    const rawStat = varStatMatch[2].trim().toLowerCase();
    const durRaw = (varStatMatch[3] || "this turn").toLowerCase();
    const whereClause = (varStatMatch[4] || "").toLowerCase();
    let tgt = "self";
    if (who.includes("target character")) tgt = "targetCharacter";
    else if (who.includes("target ally")) tgt = "targetAlly";
    else if (who === "you") tgt = "selfHero";
    const dur = durRaw.includes("strike") ? "thisStrike" : "thisTurn";

    let scaleAmount = "damageReduced";
    if (whereClause.includes("damage reduced")) scaleAmount = "damageReduced";
    else if (whereClause.includes("attack roll")) scaleAmount = "attackRollValue";
    else if (whereClause.includes("combat damage")) scaleAmount = "damageDealt";
    else if (whereClause.includes("health gained")) scaleAmount = "healAmount";

    if (rawStat === "health") {
      if (/\bgets?\s+\+X\s+health/i.test(t) || /this\s+turn/i.test(t)) {
        return { action: "buffHealth", amount: scaleAmount, target: tgt, duration: "thisTurn" };
      }
      return { action: "heal", amount: scaleAmount, target: tgt };
    }
    if (rawStat === "charge") {
      return { action: "addCharge", amount: scaleAmount, target: tgt };
    }
    if (rawStat === "mana") {
      return { action: "resourceGain", type: "mana", amount: scaleAmount, target: "selfPlayer" };
    }
    const st = parseStatNameFromEnglish(rawStat);
    if (st) {
      return { action: "statBonus", stat: st, value: scaleAmount, target: tgt, duration: dur };
    }
  }

  // Shield / Defense Die Roll Modifier: "<Target> gets a D4 defense roll modifier (this turn|this strike)?"
  const defRollModMatch = t.match(/(?:a\s+)?(D\d+)\s+defense\s+(?:die\s+)?roll\s+modifier/i);
  if (defRollModMatch && /\b(gets?|have|has|gains?|give)\b/i.test(t)) {
    let tgt = "self";
    if (/equipped\s+character|user/i.test(t)) tgt = "selfEquippedCharacter";
    else if (/target\s+character/i.test(t)) tgt = "targetCharacter";
    else if (/target\s+enemy\s+ally/i.test(t)) tgt = "targetEnemyAlly";
    else if (/target\s+ally\s+you\s+control/i.test(t)) tgt = "targetFriendlyAlly";
    else if (/target\s+ally/i.test(t)) tgt = "targetAlly";
    else if (/defending\s+allies/i.test(t)) tgt = "allFriendlyDefendingAllies";
    else if (/you\s+(?:get|have|gain)|yourself/i.test(t)) tgt = "selfHero";
    const dur = /this\s+strike/i.test(t) ? "thisStrike" : (/this\s+turn/i.test(t) ? "thisTurn" : "permanent");
    return { action: "statBonus", stat: "defenseDieRollModifier", value: defRollModMatch[1].toUpperCase(), target: tgt, duration: dur };
  }

  // Multi-stat or single-stat temporary bonus: "<Target/Self/Hero> gets +X <stat> (and +Y <stat2>) (this turn)?"
  const statMatches = [...t.matchAll(/([+-]\d+)\s+(ranged\s+attack|dexterity|power|defense|max\s+health|health)/gi)];
  if (statMatches.length > 0 && /\b(gets?|have|has|gains?)\b/i.test(t)) {
    let tgt = "self";
    if (/target\s+character/i.test(t)) tgt = "targetCharacter";
    else if (/target\s+ally/i.test(t)) tgt = "targetAlly";
    else if (/irith\s+goldenthorn|you\s+(?:get|have)/i.test(t)) tgt = "selfHero";
    const dur = /this\s+turn/i.test(t) ? "thisTurn" : "thisStrike";

    if (statMatches.length === 1 && parseStatNameFromEnglish(statMatches[0][2]) === "health") {
      return { action: "buffHealth", amount: parseInt(statMatches[0][1]), target: tgt, duration: "thisTurn" };
    }
    if (statMatches.length === 1) {
      const st = parseStatNameFromEnglish(statMatches[0][2]);
      if (st) return { action: "statBonus", stat: st, value: parseInt(statMatches[0][1]), target: tgt, duration: dur };
    } else {
      const stats = {};
      statMatches.forEach(m => {
        const st = parseStatNameFromEnglish(m[2]);
        if (st) stats[st] = parseInt(m[1]);
      });
      return { action: "statBonus", stats, target: tgt, duration: dur };
    }
  }

  return null;
}

function inferMechanicsFromCardData(type, data, existingMechanics) {
  const rawAbText = (data["Abilities"] || data.abilities || "").trim();

  // 1. Preserve existing hardcoded mechanics only if they actually contain rules and aren't stale snapshots missing newly supported mechanics
  if (existingMechanics && typeof existingMechanics === 'object') {
    const hasRules = Boolean(
      (existingMechanics.staticModifiers && existingMechanics.staticModifiers.length > 0) ||
      (existingMechanics.passiveAbilities && existingMechanics.passiveAbilities.length > 0) ||
      (existingMechanics.activatedAbilities && existingMechanics.activatedAbilities.length > 0) ||
      existingMechanics.equipRestriction ||
      existingMechanics.volleyOfArrowsMaxHits ||
      existingMechanics.sliceAndDiceFlatDmg ||
      existingMechanics.backstabClash ||
      existingMechanics.strikeEndsCombatPhase ||
      existingMechanics.luckyStrikeBase ||
      existingMechanics.luckyStrikeProf
    );
    const needsNonFlashChooseOne = type !== "Flash" && /\bchoose\s+one\s*:/i.test(rawAbText) &&
      !(existingMechanics.passiveAbilities || []).some(pa => pa && pa.trigger === "onStrikeDeclared" && pa.effect && pa.effect.action === "chooseOne");
    const needsAutoCrit = /\bdeals?\s+critical\s+damage\b/i.test(rawAbText) && !/chance/i.test(rawAbText) &&
      !JSON.stringify(existingMechanics).includes('"autoCritical"');
    const needsAllEnemies = /\ball\s+enemies\b/i.test(rawAbText) &&
      !JSON.stringify(existingMechanics).includes('"allEnemies"');
    if (hasRules && !needsNonFlashChooseOne && !needsAutoCrit && !needsAllEnemies) {
      return JSON.parse(JSON.stringify(existingMechanics));
    }
  }

  const mech = {
    staticModifiers: [],
    passiveAbilities: [],
    activatedAbilities: []
  };
  if (!rawAbText) return mech;

  const cardName = (data["Card Name"] || data["Hero Name"] || data.name || "").trim();
  const cleanText = stripAbilityReminders(rawAbText);

  // 2. Equipment user restrictions ("User must be Irith Goldenthorn." / "User must be an assassin, ranger, or warrior.")
  const mustBeMatch = rawAbText.match(/User\s+must\s+be\s+([^.\n]+)/i);
  if (mustBeMatch) {
    const restStr = mustBeMatch[1].trim();
    const classNames = ["assassin", "mage", "paladin", "ranger", "warrior", "berserker", "knight", "soldier", "cleric", "archer"];
    const foundClasses = classNames.filter(cl => new RegExp(`\\b${cl}\\b`, 'i').test(restStr)).map(cl => cl.charAt(0).toUpperCase() + cl.slice(1));
    if (foundClasses.length > 0) {
      mech.equipRestriction = { allowedClasses: foundClasses };
    } else {
      mech.equipRestriction = { allowedNames: [restStr.replace(/^an?\s+/i, '').trim()] };
    }
  }

  // 3. Flash Cards -> parse entire text as onPlay passiveAbility
  if (type === "Flash") {
    const flashEff = parseEnglishEffectClause(cleanText, type, cardName);
    if (flashEff) {
      mech.passiveAbilities.push({ trigger: "onPlay", effect: flashEff });
    }
    return mech;
  }

  // 4. Split into paragraphs / logical clauses (keep Choose one: attached to all its bullet lines even if separated by blank lines)
  let normalizedRawAbText = rawAbText;
  while (/(?:^|\n)choose\s+one\s*:[^\n]*(?:\r?\n[^\n]*)*?\r?\n\s*\r?\n(?=[-•*–—])/i.test(normalizedRawAbText)) {
    normalizedRawAbText = normalizedRawAbText.replace(/((?:^|\n)choose\s+one\s*:[^\n]*(?:\r?\n[^\n]*)*?)\r?\n\s*\r?\n(?=[-•*–—])/gi, "$1\n");
  }
  const rawChunks = normalizedRawAbText.split(/\r?\n\s*\r?\n/).map(c => c.trim()).filter(Boolean);
  const clauses = [];
  rawChunks.forEach(chunk => {
    // Skip pure reminder blocks like "Curse: (..." or "Poison: (..." or "Leach: (..." or "Revive: (..."
    if (/^(Curse|Poison|Leach|Leech|Overreach|Revive|Advantage|Allegiance|Piercing|Knockback|Freeze|Aptitude|Overcharge)\s*:\s*\(/i.test(chunk)) {
      return;
    }
    // Split single-newline subclauses if they start with Proficiency X: or Strike X: or [Mana:X] or activated ability prefixes
    const subLines = chunk.split(/\n/).map(l => l.trim()).filter(Boolean);
    if (subLines.length > 1 && subLines.some(l => /^(Proficiency\s+\d+|Strike\s+\d+|\[Mana|\[Gold|Pay\s+\d+|Spend\s+\d+|Exhaust\b|Tap\b|Discard\b|Sacrifice\b|Once\s+per\s+turn|Up\s+to\s+twice\s+per\s+turn|During\s+(?:your\s+|any\s+)?(?:command|combat))/i.test(l))) {
      subLines.forEach(l => clauses.push(l));
    } else {
      clauses.push(chunk);
    }
  });

  const selfOrEquippedTarget = (type === "Equipment" || type === "Skill") ? "selfEquippedCharacter" : "self";

  clauses.forEach(rawClause => {
    const clause = stripAbilityReminders(rawClause);
    if (!clause) return;

    // --- A. SPECIAL CARD-LEVEL MECHANICS ---
    // Irith Goldenthorn Strike 1 Elf Companion summon
    if (/attacks\s+on\s+strike\s+1.*roll\s+for\s+chance\s+to\s+summon\s+an\s+Elf\s+Companion\s+token/i.test(clause)) {
      mech.passiveAbilities.push({
        trigger: "onStrikeDeclared",
        condition: { type: "strikeCount", value: 1, requireYourTurn: true },
        effect: {
          action: "chanceRoll",
          successEffect: { action: "irithSummonCompanion", unit: "Elf Companion", target: "friendlyBoard" }
        }
      });
      return;
    }

    // Malacai, Spiteful Eye: counterstrike heal & free counterstrike on heal
    if (/Whenever\s+a\s+character\s+counterstrikes/i.test(clause) && /gain\s+(\d+)\s+health/i.test(clause)) {
      const m = clause.match(/gain\s+(\d+)\s+health/i);
      mech.passiveAbilities.push({
        trigger: "onCounterstrike",
        condition: { type: "isAttacker" },
        effect: { action: "heal", amount: m ? parseInt(m[1]) : 1, target: "selfHero" }
      });
      return;
    }
    if (/Whenever\s+you\s+gain\s+health.*free\s+counterstrike/i.test(clause)) {
      mech.passiveAbilities.push({
        trigger: "onHeal",
        effect: { action: "grantKeyword", value: "freeCounterstrike", target: "self", duration: "untilUsed" }
      });
      return;
    }

    // Vampiric Relay: "Whenever you gain health, you may instead grant that amount to target ally as +X health this turn."
    if (/Whenever\s+you\s+gain\s+health.*grant\s+that\s+amount\s+to\s+target\s+ally/i.test(clause)) {
      mech.passiveAbilities.push({
        trigger: "onHeal",
        effect: { action: "vampiricRelay", target: "selfPlayer" }
      });
      return;
    }

    // Aureon's Blessing: "Whenever an ally you control gains health, they gain twice that amount instead."
    if (/Whenever\s+an\s+ally\s+you\s+control\s+(?:gains?|recovers?)\s+health\s*,\s*(?:they|it)\s+(?:gain|gains|recover|recovers)\s+twice\s+that\s+amount\s+instead/i.test(clause)) {
      mech.staticModifiers.push({
        effect: { action: "doubleFriendlyAllyHeal", target: "allFriendlyAllies" }
      });
      return;
    }

    // Annointed Herald / General Friendly Heal Trigger: "Whenever you or an ally you control gains health, <effect>"
    const friendlyHealMatch = clause.match(/^(?:Whenever|Each\s+time)\s+(?:you\s+or\s+an\s+ally\s+you\s+control|you\s+or\s+a\s+friendly\s+character|an\s+ally\s+you\s+control)\s+(?:gains?|recovers?)\s+health\s*,\s*(.+)/i);
    if (friendlyHealMatch) {
      const eff = parseEnglishEffectClause(friendlyHealMatch[1], type, cardName);
      if (eff) {
        mech.passiveAbilities.push({
          trigger: "onHeal",
          condition: { type: "friendlyHealed" },
          effect: eff
        });
      }
      return;
    }

    // Fortuitous Surge: "Whenever you win a chance roll, you gain 1 mana."
    if (/(?:Whenever|Each\s+time)\s+you\s+win\s+a\s+chance\s+roll,?\s*(?:you\s+)?gain\s+(\d+)\s+mana/i.test(clause)) {
      const m = clause.match(/gain\s+(\d+)\s+mana/i);
      mech.passiveAbilities.push({
        trigger: "onChanceWin",
        effect: { action: "resourceGain", type: "mana", amount: m ? parseInt(m[1]) : 1, target: "selfPlayer" }
      });
      return;
    }

    // True-Strike Kin: "If you win a chance roll, True-Strike Kin's attack is D8 and they get advantage this turn."
    if (/If\s+you\s+win\s+a\s+chance\s+roll.*attack\s+is\s+(D\d+)/i.test(clause)) {
      const m = clause.match(/attack\s+is\s+(D\d+)/i);
      mech.passiveAbilities.push({
        trigger: "onChanceWin",
        effect: {
          action: "multipleEffects",
          effects: [
            { action: "overrideAttackDieTemp", value: m ? m[1].toUpperCase() : "D8", target: "self" },
            { action: "grantKeyword", value: "advantage", target: "self", duration: "thisTurn" }
          ]
        }
      });
      return;
    }

    // Lucky Strike: "Roll for chance to deal D6 attack damage instead of D4." / "Proficiency 2: Roll for chance to deal D8 attack damage instead of D6."
    if (/Roll\s+for\s+chance\s+to\s+deal\s+(D\d+)\s+(?:attack\s+)?damage\s+instead\s+of\s+(D\d+)/i.test(clause)) {
      const m = clause.match(/Proficiency\s+(\d+)\s*:\s*Roll\s+for\s+chance\s+to\s+deal\s+(D\d+)/i);
      if (m) {
        mech.luckyStrikeProf = { prof: parseInt(m[1]), die: m[2].toUpperCase() };
      } else {
        const mBase = clause.match(/deal\s+(D\d+)\s+(?:attack\s+)?damage/i);
        mech.luckyStrikeBase = mBase ? mBase[1].toUpperCase() : "D6";
      }
      if (!mech.staticModifiers.some(sm => sm.effect?.action === "luckyStrike")) {
        mech.staticModifiers.push({ effect: { action: "luckyStrike" } });
      }
      return;
    }

    // Slice and Dice: "Slice and Dice deals 4 damage instead of D4 if user has a dagger equipped."
    if (/(?:deals\s+\d+\s+(?:attack\s+)?damage|attack\s+is\s+\d+)\s+instead\s+of\s+D\d+.*if\s+(?:the\s+)?user\s+has\s+a\s+dagger\s+equipped/i.test(clause)) {
      const m = clause.match(/(?:deals|attack\s+is)\s+(\d+)/i);
      const flatVal = m ? parseInt(m[1]) : 4;
      mech.sliceAndDiceFlatDmg = flatVal;
      if (!mech.staticModifiers.some(sm => sm.effect?.action === "flatDamageOverride")) {
        mech.staticModifiers.push({
          condition: { type: "hasDaggerEquipped" },
          effect: { action: "flatDamageOverride", value: flatVal, target: "self" }
        });
      }
      return;
    }

    // Backstab: "Both attacker and defender roll for chance. If you win, damage from Backstab is critical. If you lose, you take D4 non-combat damage."
    if (/Both\s+attacker\s+and\s+defender\s+roll\s+for\s+chance/i.test(clause)) {
      mech.backstabClash = true;
      mech.staticModifiers.push({ effect: { action: "backstabOpposedChance" } });
      return;
    }

    // Striking ends combat phase: "Striking with <Card> ends your combat phase."
    if (/Striking\s+with.*ends\s+your\s+combat\s+phase/i.test(clause)) {
      mech.strikeEndsCombatPhase = true;
    }

    // Extra strike charge depletion (Tsunami): "Striking with <Card> depletes 2 charge instead of 1."
    const strikingDepleteMatch = clause.match(/^Striking\s+with\s+.+?\s+depletes?\s+(\d+)\s+charge(?:\s+instead\s+of\s+1)?\.?$/i);
    if (strikingDepleteMatch) {
      const totalDeplete = parseInt(strikingDepleteMatch[1], 10);
      const extraDeplete = Math.max(0, totalDeplete - 1);
      if (extraDeplete > 0) {
        mech.passiveAbilities.push({
          trigger: "onStrikeDeclared",
          condition: { type: "isAttacker" },
          effect: { action: "removeCharge", amount: extraDeplete, target: "self" }
        });
      }
      return;
    }

    // Conditional charge threshold static bonus (Pivot Swing): "If <Card> has 3 charge, you get chance for critical."
    const ifChargeMatch = clause.match(/^If\s+(?:this\s+card|[A-Za-z0-9' -]+?)\s+has\s+(\d+)\s+charge\s*,\s*(.+)/i);
    if (ifChargeMatch) {
      const reqCh = parseInt(ifChargeMatch[1], 10);
      const eff = parseEnglishEffectClause(ifChargeMatch[2], type, cardName);
      if (eff) {
        mech.staticModifiers.push({
          condition: { type: "hasCharge", value: reqCh },
          effect: eff
        });
      }
      return;
    }

    // Volley of Arrows & Cascade Accuracy: "When rolling accuracy for Volley of Arrows, keep rolling until you fail or until you succeed 5 times..."
    if (/keep\s+rolling\s+until\s+you\s+fail\s+or\s+until\s+you\s+succeed\s+(\d+)\s+times/i.test(clause)) {
      const m = clause.match(/succeed\s+(\d+)\s+times/i);
      const maxH = m ? parseInt(m[1]) : 5;
      mech.volleyOfArrowsMaxHits = maxH;
      mech.staticModifiers.push({ effect: { action: "volleyOfArrows", maxHits: maxH } });
      if (/Striking\s+with.*ends\s+your\s+combat\s+phase/i.test(clause)) {
        mech.strikeEndsCombatPhase = true;
      }
      return;
    }

    // Sunken Teeth: "You gain health equal to Sunken Teeth's attack roll."
    if (/You\s+gain\s+health\s+equal\s+to.*attack\s+roll/i.test(clause)) {
      mech.passiveAbilities.push({
        trigger: "onDamageDealt",
        condition: { type: "isDamageSource" },
        effect: { action: "heal", amount: "attackRollValue", target: "selfHero" }
      });
      return;
    }

    // Ether Gouge: "Whenever a character takes combat damage from Ether Gouge and user has a dagger equipped, remove 1 charge from that character (choose a skill if hero) and add it to your mana pool."
    if (/takes\s+combat\s+damage\s+from.*user\s+has\s+a\s+dagger\s+equipped.*remove\s+(\d+)\s+charge/i.test(clause)) {
      mech.passiveAbilities.push({
        trigger: "onDamageDealt",
        condition: { type: "isDamageSourceWithDagger" },
        effect: { action: "etherGougeDrain", amount: 1, target: "selfPlayer" }
      });
      return;
    }

    // Soporific Dart: "Whenever a character takes combat damage from Soporific Dart, they get -2 power until your next turn."
    if (/takes\s+combat\s+damage\s+from.*get\s+(-\d+)\s+power\s+until\s+your\s+next\s+turn/i.test(clause)) {
      const m = clause.match(/get\s+(-\d+)\s+power/i);
      mech.passiveAbilities.push({
        trigger: "onDamageDealt",
        condition: { type: "isDamageSource" },
        effect: { action: "soporificDebuff", amount: m ? parseInt(m[1]) : -2, target: "selfPlayer" }
      });
      return;
    }

    // Blood-Pact Hexer: "Whenever Blood-Pact Hexer deals combat damage to a hero, they are cursed."
    if (/deals\s+combat\s+damage\s+to\s+a\s+hero,\s+they\s+are\s+cursed/i.test(clause)) {
      mech.passiveAbilities.push({
        trigger: "onDamageDealt",
        condition: { type: "isDamageSource" },
        effect: { action: "curseHero", target: "selfPlayer" }
      });
      return;
    }

    // Fireball-style: "Whenever an ally takes combat damage from <Card>, that ally's controller takes 1 non-combat damage."
    const onAllyDmgFromMatch = clause.match(/^Whenever\s+an\s+ally\s+takes\s+combat\s+damage\s+from\s+[^,]+,\s*(.+)/i);
    if (onAllyDmgFromMatch) {
      const eff = parseEnglishEffectClause(onAllyDmgFromMatch[1], type, cardName);
      if (eff) {
        mech.passiveAbilities.push({
          trigger: "onDamageDealt",
          condition: { type: "isDamageSourceToAlly" },
          effect: eff
        });
      }
      return;
    }

    // Hollowed Assassin: "If Hollowed Assassin dealt combat damage to an ally this turn, poison defender."
    if (/dealt\s+combat\s+damage\s+to\s+an\s+ally.*poison\s+defender/i.test(clause)) {
      mech.passiveAbilities.push({
        trigger: "onDamageDealt",
        condition: { type: "isDamageSource" },
        effect: { action: "poisonDefender", target: "selfPlayer" }
      });
      return;
    }

    // --- B. ACTIVATED ABILITIES ([Mana:X], Pay X mana:, [Gold:X], Exhaust ..., Discard ..., Stone Pulse Meditation, etc.) ---
    const isActivated = /^(\[(?:Mana|Gold)\b|\[\d+\s*(?:Mana|Gold)\]|\d+\s*(?:Mana|Gold)\s*[:\-]|Pay\s+\d+|Spend\s+\d+|Exhaust\b|Tap\b|Discard\b|Sacrifice\b|Lose\s+\d+\s+health\s*:|Once\s+per\s+turn|Up\s+to\s+twice\s+per\s+turn|If\s+you\s+have\s+struck\s+twice\s+this\s+turn|During\s+(?:your\s+|any\s+)?(?:command|combat)(?:\s+phase)?)/i.test(clause);
    if (isActivated) {
      // Stone Pulse Meditation: "If you have struck twice this turn, you may have target ally or skill gain 2 charge. If you do, sacrifice your third strike."
      if (/struck\s+twice\s+this\s+turn.*target\s+ally\s+or\s+skill\s+gain\s+(\d+)\s+charge.*sacrifice\s+your\s+third\s+strike/i.test(clause)) {
        const m = clause.match(/gain\s+(\d+)\s+charge/i);
        mech.activatedAbilities.push({
          cost: { oncePerTurn: true, requiresStrikesUsed: 2, sacrificeStrike: true },
          effect: { action: "addCharge", amount: m ? parseInt(m[1]) : 2, target: "targetAllyOrSkill" }
        });
        return;
      }

      const cost = {};
      let restText = clause;

      // Cost parser: extracts all cost tokens regardless of order (e.g. "[Mana: 1] Exhaust:", "Exhaust, 2 Mana:", etc.)
      let changed = true;
      while (changed) {
        changed = false;
        restText = restText.trim().replace(/^[:\-,|]\s*/, "");

        // Variable mana range: "[Mana:1-3]"
        const manaRange = restText.match(/^\[Mana\s*:\s*(\d+)\s*-\s*(\d+)\]/i);
        if (manaRange) {
          cost.mana = parseInt(manaRange[1]);
          cost.maxSpend = parseInt(manaRange[2]);
          restText = restText.slice(manaRange[0].length);
          changed = true;
          continue;
        }

        // Mana costs: [Mana: X], [Mana X], [X Mana], X Mana:, Pay X Mana:, Spend X Mana:
        const manaMatch = restText.match(/^\[Mana\s*:?\s*(\d+)\]/i) ||
                          restText.match(/^\[(\d+)\s*Mana\]/i) ||
                          restText.match(/^Pay\s+(\d+)\s+mana\b/i) ||
                          restText.match(/^Spend\s+(\d+)\s+mana\b/i) ||
                          restText.match(/^(\d+)\s+mana\s*[:\-]/i);
        if (manaMatch) {
          cost.mana = parseInt(manaMatch[1]);
          restText = restText.slice(manaMatch[0].length);
          changed = true;
          continue;
        }

        // Gold costs: [Gold: X], [Gold X], [X Gold], X Gold:, Pay X Gold:
        const goldMatch = restText.match(/^\[Gold\s*:?\s*(\d+)\]/i) ||
                          restText.match(/^\[(\d+)\s*Gold\]/i) ||
                          restText.match(/^Pay\s+(\d+)\s+gold\b/i) ||
                          restText.match(/^Spend\s+(\d+)\s+gold\b/i) ||
                          restText.match(/^(\d+)\s+gold\s*[:\-]/i);
        if (goldMatch) {
          cost.gold = parseInt(goldMatch[1]);
          restText = restText.slice(goldMatch[0].length);
          changed = true;
          continue;
        }

        // Exhaust / Tap
        const exhMatch = restText.match(/^(?:Exhaust|Tap)(?:\s+(this\s+card|this\s+ally|this\s+unit|yourself|your\s+hero|hero))?\s*[:\-,]?/i);
        if (exhMatch) {
          const targetWord = exhMatch[1] ? exhMatch[1].toLowerCase() : "";
          if (/yourself|hero/i.test(targetWord)) {
            cost.exhaustHero = true;
          } else {
            cost.exhaust = true;
          }
          restText = restText.slice(exhMatch[0].length);
          changed = true;
          continue;
        }

        // Phase restrictions: (Once per turn )?during your/any command/combat phase
        const phaseMatch = restText.match(/^(?:Once\s+per\s+turn\s*,?\s*)?during\s+(?:your\s+|any\s+)?(command|combat)(?:\s+phase)?\s*[:\-,]?/i);
        if (phaseMatch) {
          if (/Once/i.test(phaseMatch[0])) cost.oncePerTurn = true;
          cost.phase = phaseMatch[1].toLowerCase();
          restText = restText.slice(phaseMatch[0].length);
          changed = true;
          continue;
        }

        const onceMatch = restText.match(/^Once\s+per\s+turn\s*[:\-,]?/i);
        if (onceMatch) {
          cost.oncePerTurn = true;
          restText = restText.slice(onceMatch[0].length);
          changed = true;
          continue;
        }

        const twiceMatch = restText.match(/^Up\s+to\s+twice\s+per\s+turn\s*[:\-,]?/i);
        if (twiceMatch) {
          cost.maxUsesPerTurn = 2;
          restText = restText.slice(twiceMatch[0].length);
          changed = true;
          continue;
        }

        // Discard cost: "Discard 2 skills:", "Discard 2 skills of the same level:", "Discard a card:"
        const discardMatch = restText.match(/^Discard\s+(\d+|a|an)\s+(skills?|allies|ally|equipment|synergies|synergy|flash|cards?)(?:\s+of\s+the\s+same\s+level)?\s*[:\-,]?/i);
        if (discardMatch) {
          const rawCount = discardMatch[1].toLowerCase();
          const count = (rawCount === 'a' || rawCount === 'an') ? 1 : parseInt(rawCount, 10);
          const rawType = discardMatch[2].toLowerCase();
          let mappedType = null;
          if (/^skill/.test(rawType)) mappedType = "Skill";
          else if (/^all/.test(rawType)) mappedType = "Ally";
          else if (/^equip/.test(rawType)) mappedType = "Equipment";
          else if (/^synerg/.test(rawType)) mappedType = "Synergy";
          else if (/^flash/.test(rawType)) mappedType = "Flash";
          cost.discard = { count, ...(mappedType ? { type: mappedType } : {}) };
          if (/of\s+the\s+same\s+level/i.test(discardMatch[0])) {
            cost.discard.matchingAttribute = "skillLevel";
          }
          restText = restText.slice(discardMatch[0].length);
          changed = true;
          continue;
        }

        // Sacrifice friendly ally cost: "(you may )?sacrifice an ally you control(. If you do,)?"
        const sacAllyMatch = restText.match(/^(?:you\s+may\s+)?sacrifice\s+an\s+ally\s+you\s+control(?:\s*[.,]\s*if\s+you\s+do\s*,?)?\s*/i);
        if (sacAllyMatch) {
          cost.sacrificeAlly = true;
          restText = restText.slice(sacAllyMatch[0].length);
          changed = true;
          continue;
        }
      }

      // "you may spend 1 mana up to 3 times. If you do, you gain 1 health for each mana that was spent."
      const varSpend = restText.match(/spend\s+(\d+)\s+mana\s+up\s+to\s+(\d+)\s+times/i);
      if (varSpend) {
        cost.mana = parseInt(varSpend[1]);
        cost.maxSpend = parseInt(varSpend[2]);
        cost.oncePerTurn = true; // a single activation covers all spends
        const perHeal = restText.match(/gain\s+(\d+)\s+health\s+for\s+each\s+mana/i);
        if (perHeal) {
          mech.activatedAbilities.push({ cost, effect: { action: "heal", amount: parseInt(perHeal[1]), target: "selfHero" } });
          return;
        }
        const perCharge = restText.match(/(\d+)\s+charge\s+for\s+each\s+mana/i);
        if (perCharge) {
          mech.activatedAbilities.push({ cost, effect: { action: "addCharge", amount: parseInt(perCharge[1]), target: /skill/i.test(restText) ? "targetAllyOrSkill" : "targetAlly" } });
          return;
        }
      }

      restText = restText.replace(/^[:\-\s,]+/, "").replace(/^and\s+/i, "").replace(/^you\s+may\s+(?:have\s+)?/i, "").trim();
      const parsedEff = parseEnglishEffectClause(restText, type, cardName);
      if (parsedEff) {
        mech.activatedAbilities.push({ cost, effect: parsedEff });
      } else {
        // Fallback for custom wording from Card Forge so the ability is NEVER lost!
        mech.activatedAbilities.push({
          cost,
          effect: {
            action: "customAbility",
            text: restText || clause,
            target: guessTargetFromText(restText || clause)
          }
        });
      }
      return;
    }

    // Choose one on non-Flash cards (e.g. Skill "All In"): triggers when striking
    if (/^choose one\s*:/i.test(clause)) {
      const eff = parseEnglishEffectClause(clause, type, cardName);
      if (eff) {
        mech.passiveAbilities.push({
          trigger: "onStrikeDeclared",
          condition: { type: "isAttacker" },
          effect: eff
        });
      }
      return;
    }

    // --- C. TRIGGERED PASSIVES: ON PLAY / ON DEFEAT / STRIKE X / PROFICIENCY X ---
    // On Play: "When <Card/this card> is played / comes into play, <effect>"
    const onPlayMatch = clause.match(/^When\s+(?:this\s+card|[A-Za-z0-9' -]+?)\s+(?:is\s+played|comes\s+into\s+play)\s*,\s*(.+)/i);
    if (onPlayMatch) {
      const eff = parseEnglishEffectClause(onPlayMatch[1], type, cardName);
      if (eff) mech.passiveAbilities.push({ trigger: "onPlay", effect: eff });
      return;
    }

    // On Defeat: "When/Whenever <Card/an ally you control> is defeated, <effect>"
    const onDefeatMatch = clause.match(/^(?:When|Whenever)\s+([A-Za-z0-9' -]+?)\s+is\s+defeated\s*,\s*(.+)/i);
    if (onDefeatMatch) {
      const eff = parseEnglishEffectClause(onDefeatMatch[2], type, cardName);
      if (eff) {
        const isAnyFriendly = /an\s+ally\s+you\s+control/i.test(onDefeatMatch[1]);
        mech.passiveAbilities.push({
          trigger: "onDefeat",
          condition: isAnyFriendly ? { type: "isFriendlyDefeated" } : { type: "isSelfDefeated" },
          effect: eff
        });
      }
      return;
    }

    // On Damage Reduced using Defense (Pious): "Whenever <Card/Pious/you> reduces combat/incoming damage using defense, <effect>"
    const onDmgReducedMatch = clause.match(/^Whenever\s+(.+?)\s+reduces?\s+(?:(?:incoming|combat)\s+)?damage(?:\s+from\s+a\s+strike)?(?:\s+using\s+defense)?\s*,\s*(.+)/i);
    if (onDmgReducedMatch) {
      const subjRaw = onDmgReducedMatch[1].trim();
      const eff = parseEnglishEffectClause(onDmgReducedMatch[2], type, cardName);
      if (eff) {
        let cond = { type: "isDamageReducedDefender" };
        if (/an\s+ally\s+you\s+control/i.test(subjRaw)) {
          cond = { type: "isFriendlyAllyDamageReduced" };
        } else if (/a\s+character(?:\s+you\s+control)?/i.test(subjRaw)) {
          cond = { type: "isAnyFriendlyDamageReduced" };
        }
        mech.passiveAbilities.push({
          trigger: "onDamageReduced",
          condition: cond,
          effect: eff
        });
      }
      return;
    }

    // Strike X: <effect> or Strike X - <effect>
    const strikeMatch = clause.match(/^Strike\s+(\d+)\s*[:\-]\s*(.+)/i);
    if (strikeMatch) {
      const sNum = parseInt(strikeMatch[1]);
      const sRest = strikeMatch[2].trim();

      // Hulking Dreadmaw: "Lose 1 health: Hulking Dreadmaw's attack is D12 this turn."
      const payHpDieMatch = sRest.match(/^Lose\s+(\d+)\s+health\s*:\s*.*attack\s+is\s+(D\d+)/i);
      if (payHpDieMatch) {
        mech.passiveAbilities.push({
          trigger: "onStrikeDeclared",
          condition: { type: "strikeCount", value: sNum },
          effect: {
            action: "payHealthForAttackDie",
            healthCost: parseInt(payHpDieMatch[1]),
            dieValue: payHpDieMatch[2].toUpperCase(),
            target: "self"
          }
        });
        return;
      }

      const eff = parseEnglishEffectClause(sRest, type, cardName);
      if (eff) {
        if (eff.action === "grantKeyword" && String(eff.value || "").toLowerCase() === "overreach") {
          mech.staticModifiers.push({
            condition: { type: "strikeCount", value: sNum },
            effect: { action: "grantKeyword", value: "overreach", target: eff.target || "self" }
          });
        } else {
          mech.passiveAbilities.push({
            trigger: "onStrikeDeclared",
            condition: { type: "strikeCount", value: sNum },
            effect: eff
          });
        }
      }
      return;
    }

    // Proficiency X: <effect> or Proficiency X - <effect>
    const profMatch = clause.match(/^Proficiency\s+(\d+)\s*[:\-]\s*(.+)/i);
    if (profMatch) {
      const pVal = parseInt(profMatch[1]);
      const pRest = profMatch[2].trim();

      // "Piercing Shot's ranged attack is 4."
      const rngOvr = pRest.match(/ranged\s+attack\s+is\s+(\d+)/i);
      if (rngOvr) {
        mech.staticModifiers.push({
          condition: { type: "proficiency", value: pVal },
          effect: { action: "overrideRangedAttack", value: parseInt(rngOvr[1]), target: "self" }
        });
        return;
      }

      // "Bash's attack is D6."
      const dieOvr = pRest.match(/attack\s+is\s+(D\d+)/i);
      if (dieOvr) {
        mech.staticModifiers.push({
          condition: { type: "proficiency", value: pVal },
          effect: { action: "overrideAttackDie", value: dieOvr[1].toUpperCase(), target: "self" }
        });
        return;
      }

      // "Belphegor's attack is multi-strike."
      if (/attack\s+is\s+multi-?strike/i.test(pRest)) {
        mech.staticModifiers.push({
          condition: { type: "proficiency", value: pVal },
          effect: { action: "grantKeyword", value: "multiStrike", target: "self" }
        });
        return;
      }

      // "Whenever an ally takes combat damage from Fireball, that ally's controller takes 2 non-combat damage."
      const profAllyDmgMatch = pRest.match(/^Whenever\s+an\s+ally\s+takes\s+combat\s+damage\s+from\s+[^,]+,\s*(.+)/i);
      if (profAllyDmgMatch) {
        const innerEff = parseEnglishEffectClause(profAllyDmgMatch[1], type, cardName);
        if (innerEff) {
          if (innerEff.target === "damagedAllyController") {
            mech.passiveAbilities.forEach(pa => {
              if (pa.trigger === "onDamageDealt" && pa.condition && pa.condition.type === "isDamageSourceToAlly" && pa.effect && pa.effect.target === "damagedAllyController") {
                pa.condition.maxProficiency = pVal - 1;
              }
            });
          }
          mech.passiveAbilities.push({
            trigger: "onDamageDealt",
            condition: { type: "proficiencyAndDamageSourceToAlly", value: pVal },
            effect: innerEff
          });
        }
        return;
      }

      // "Whenever you deal combat damage with Sentinel's Focus, target ranged skill gains 1 charge."
      if (/Whenever\s+you\s+deal\s+combat\s+damage/i.test(pRest)) {
        const innerEff = parseEnglishEffectClause(pRest.replace(/^Whenever\s+you\s+deal\s+combat\s+damage[^,]*,\s*/i, ""), type, cardName);
        if (innerEff) {
          mech.passiveAbilities.push({
            trigger: "onDamageDealt",
            condition: { type: "proficiencyAndDamageSource", value: pVal },
            effect: innerEff
          });
        }
        return;
      }

      // "You have +1 power." / "User gets +2 to accuracy rolls."
      const statModMatch = pRest.match(/(?:you\s+have|user\s+gets?)\s+([+-]\d+)\s+(?:to\s+)?(power|dexterity|ranged\s+attack|defense|accuracy)/i);
      if (statModMatch) {
        mech.staticModifiers.push({
          condition: { type: "proficiency", value: pVal },
          effect: {
            action: "statBonus",
            stat: parseStatNameFromEnglish(statModMatch[2]),
            value: parseInt(statModMatch[1]),
            target: selfOrEquippedTarget
          }
        });
        return;
      }

      const eff = parseEnglishEffectClause(pRest, type, cardName);
      if (eff) {
        mech.passiveAbilities.push({
          trigger: "onStrikeDeclared",
          condition: { type: "proficiency", value: pVal },
          effect: eff
        });
      }
      return;
    }

    // --- D. STATIC / CONDITIONAL MODIFIERS & KEYWORDS ---
    // "<Card> can strike from your bench."
    if (/can\s+strike\s+from\s+your\s+bench/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "canStrikeFromBench", target: "self" } });
    }

    // Standalone Keywords
    if (/\bPierce\s+Proof\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "pierceProof", target: selfOrEquippedTarget } });
    } else if (/\bPiercing\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "piercing", target: selfOrEquippedTarget } });
    }
    if (/\bOverreach\b/i.test(clause) && !/if\s+you\s+defeated/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "overreach", target: selfOrEquippedTarget } });
    }
    if (/\bAptitude\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "aptitude", target: selfOrEquippedTarget } });
    }
    if (/\bAllegiance\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "allegiance", target: selfOrEquippedTarget } });
      mech.staticModifiers.push({
        condition: { type: "allegiance", unitClass: data["Class"] || data["Race"] || null },
        effect: { action: "grantKeyword", value: "advantage", target: "allFriendlySameClass" }
      });
    }
    if (/\bOvercharge\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "overcharge", target: "self" } });
    }
    if (/\bKnockback\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "knockback", target: selfOrEquippedTarget } });
    }
    if (/\bFreeze\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "freeze", target: selfOrEquippedTarget } });
    }
    if (/\bBlind\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "blind", target: selfOrEquippedTarget } });
    }
    if (/\b(?:You\s+have\s+Leach|Leach)\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "leach", target: type === "Synergy" ? "selfHero" : "self" } });
    }
    if (/\bUser\s+has\s+advantage\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "advantage", target: selfOrEquippedTarget } });
    }

    // Protection / "Cannot be the target of" keywords (conditional e.g. "If user is Pious, he cannot be the target of enemy abilities." or standalone)
    const protPhrase = `(?:(?:has|have|gets?)\\s+protection(?:\\s+from\\s+enemy\\s+abilities)?|cannot\\s+be\\s+the\\s+target\\s+of(?:\\s+enemy\\s+abilities)?)`;
    const equippedProtectionMatch = clause.match(new RegExp(`(?:If\\s+user\\s+is|if\\s+equipped\\s+by)\\s+([A-Za-z0-9' ,-]+?),?\\s*(?:he|user|she|they)?\\s*${protPhrase}`, 'i')) ||
                                    clause.match(new RegExp(`(?:he|user|she|they)?\\s*${protPhrase}\\s+(?:if\\s+user\\s+is|if\\s+equipped\\s+by)\\s+([A-Za-z0-9' ,-]+)`, 'i'));
    if (equippedProtectionMatch) {
      const heroName = equippedProtectionMatch[1].trim();
      mech.staticModifiers.push({
        condition: { type: "equippedBy", name: heroName },
        effect: { action: "grantKeyword", value: "protectionFromEnemyAbilities", target: "selfEquippedCharacter" }
      });
    } else if (/cannot\s+be\s+the\s+target\s+of|\b(?:has|have|gets?|grant)\s+protection\s+from\s+enemy\s+abilities\b|\bprotection\s+from\s+enemy\s+abilities\b/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "protectionFromEnemyAbilities", target: selfOrEquippedTarget } });
    } else if (/\b(?:has|have|gets?|grant)\s+protection\b|\bProtection\b/i.test(clause) && !/damage\s+reduction/i.test(clause)) {
      mech.staticModifiers.push({ effect: { action: "grantKeyword", value: "protectionFromEnemyAbilities", target: selfOrEquippedTarget } });
    }

    // "+1 dexterity." / "+2 defense." / "+1 to accuracy rolls." / "User gets +2 to accuracy rolls."
    const simpleStatMod = clause.match(/^(?:User\s+gets\s+)?([+-]\d+)\s+(?:to\s+)?(dexterity|power|defense|accuracy(?:\s+rolls)?|ranged\s+attack)\.?$/i);
    if (simpleStatMod) {
      const st = parseStatNameFromEnglish(simpleStatMod[2]);
      if (st) {
        const isEquipmentDuplicate = (type === "Equipment") && (
          (st === "defense" && (data["Defense Modifier"] !== undefined || data.defenseModifier !== undefined)) ||
          (st === "power" && (data["Power Modifier"] !== undefined || data.powerModifier !== undefined || data["Power"] !== undefined || data.power !== undefined)) ||
          (st === "dexterity" && (data["Dexterity"] !== undefined || data.dexterity !== undefined)) ||
          (st === "rangedAttack")
        );
        if (!isEquipmentDuplicate) {
          mech.staticModifiers.push({
            effect: { action: "statBonus", stat: st, value: parseInt(simpleStatMod[1]), target: selfOrEquippedTarget }
          });
        }
      }
      return;
    }

    // "<Card> gets +1 ranged attack for every charge on it."
    const perChargeMod = clause.match(/gets?\s+([+-]\d+)\s+(ranged\s+attack|power|dexterity)\s+for\s+every\s+charge\s+on\s+it/i);
    if (perChargeMod) {
      mech.staticModifiers.push({
        effect: {
          action: "statBonus",
          stat: parseStatNameFromEnglish(perChargeMod[2]),
          value: parseInt(perChargeMod[1]),
          multiplier: "currentCharge",
          target: "self"
        }
      });
      return;
    }

    // Blade of Divinity: "<Card> gets +1 ranged attack for every 1 health that was gained this turn."
    const perHealTurnMod = clause.match(/gets?\s+([+-]\d+)\s+(ranged\s+attack|power|dexterity)\s+for\s+every\s+(\d+)\s+health\s+(?:that\s+was\s+)?gained\s+this\s+turn/i);
    if (perHealTurnMod) {
      mech.staticModifiers.push({
        condition: { type: "healthGainedThisTurn" },
        effect: {
          action: "statBonus",
          stat: parseStatNameFromEnglish(perHealTurnMod[2]),
          value: parseInt(perHealTurnMod[1]),
          perAmount: Math.max(1, parseInt(perHealTurnMod[3])),
          multiplier: "healthGainedThisTurn",
          target: "self"
        }
      });
      return;
    }

    // Guiding Beacon: "Allies you control [get] with 3 health or lower get +2 health."
    const lowHealthAuraMatch = clause.match(/Allies\s+you\s+control\s+(?:get\s+)?with\s+(\d+)\s+health\s+or\s+(?:lower|less)\s+(?:get|gain)\s+\+(\d+)\s+health/i);
    if (lowHealthAuraMatch) {
      mech.staticModifiers.push({
        effect: {
          action: "buffHealthAura",
          maxBaseHealth: parseInt(lowHealthAuraMatch[1]),
          amount: parseInt(lowHealthAuraMatch[2]),
          target: "allFriendlyAllies"
        }
      });
      return;
    }

    // "Other elves you control get +2 ranged attack."
    const otherGroupMod = clause.match(/Other\s+([A-Za-z]+)s?\s+you\s+control\s+get\s+([+-]\d+)\s+(ranged\s+attack|power|dexterity|defense)/i);
    if (otherGroupMod) {
      let groupName = otherGroupMod[1].trim();
      if (/^elve$/i.test(groupName) || /^elves$/i.test(groupName)) groupName = "Elf";
      else groupName = groupName.replace(/s$/i, '');
      groupName = groupName.charAt(0).toUpperCase() + groupName.slice(1).toLowerCase();
      mech.staticModifiers.push({
        effect: {
          action: "statBonus",
          stat: parseStatNameFromEnglish(otherGroupMod[3]),
          value: parseInt(otherGroupMod[2]),
          target: "allFriendlyMatchingGroup",
          groupName: groupName,
          excludeSelf: true
        }
      });
      return;
    }

    // "If an enemy took non-combat damage this turn, Hemophage Reaver's attack is D8."
    const nonCombatDieMod = clause.match(/If\s+an\s+enemy\s+took\s+non[-\s]?combat\s+damage\s+this\s+turn.*attack\s+is\s+(D\d+)/i);
    if (nonCombatDieMod) {
      mech.staticModifiers.push({
        condition: { type: "enemyTookNonCombatDamageThisTurn" },
        effect: { action: "overrideAttackDie", value: nonCombatDieMod[1].toUpperCase(), target: "self" }
      });
      return;
    }

    // "Fester-Spit Ghoul gets +1 ranged attack if an enemy took non-combat damage this turn."
    const nonCombatStatMod = clause.match(/gets?\s+([+-]\d+)\s+(ranged\s+attack|power|dexterity)\s+if\s+an\s+enemy\s+took\s+non-combat\s+damage\s+this\s+turn/i);
    if (nonCombatStatMod) {
      mech.staticModifiers.push({
        condition: { type: "enemyTookNonCombatDamageThisTurn" },
        effect: {
          action: "statBonus",
          stat: parseStatNameFromEnglish(nonCombatStatMod[2]),
          value: parseInt(nonCombatStatMod[1]),
          target: "self"
        }
      });
      return;
    }

    // Belphegor: "ranged attack is equal to the total number of allies, skills, and synergies in your discard pile"
    if (/ranged\s+attack\s+is\s+equal\s+to\s+the\s+total\s+number\s+of\s+allies,\s+skills,\s+and\s+synergies\s+in\s+your\s+discard\s+pile/i.test(clause)) {
      mech.staticModifiers.push({
        effect: { action: "statBonus", stat: "rangedAttack", value: 1, multiplier: "discardCount", target: "self" }
      });
      return;
    }
  });

  return mech;
}

function formatArenaImageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  let finalUrl = url.trim();
  if (!finalUrl) return null;

  // Convert GitHub blob permalink with 40-char commit hash to raw.githubusercontent.com
  const commitHashRegex = /github\.com\/([^\/]+)\/([^\/]+)\/blob\/[a-f0-9]{40}\/(.+)/i;
  if (commitHashRegex.test(finalUrl)) {
    finalUrl = finalUrl.replace(commitHashRegex, 'raw.githubusercontent.com/$1/$2/main/$3');
  } else if (finalUrl.includes('github.com') && finalUrl.includes('/blob/')) {
    finalUrl = finalUrl.replace('github.com', 'raw.githubusercontent.com').replace('/blob/', '/');
  }

  if (finalUrl.includes('raw.githubusercontent.com')) {
    finalUrl = finalUrl.split('?')[0];
  }
  return finalUrl;
}

const IS_LOCAL_ARENA_HOST = (typeof window !== 'undefined' && (window.location.protocol === 'file:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));

const CANONICAL_CARD_IMG_WIDTH = 600;
const GITHUB_ART_SHA_STORAGE_KEY = 'lorefall_github_art_sha_map';
let githubArtShaMap = {};
try {
  const savedShas = localStorage.getItem(GITHUB_ART_SHA_STORAGE_KEY);
  if (savedShas) {
    const parsedShas = JSON.parse(savedShas);
    if (parsedShas && typeof parsedShas === 'object') githubArtShaMap = parsedShas;
  }
} catch (e) {}

function getGitHubArtShaForUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const clean = rawUrl.split('#')[0].split('?')[0];
    const lastSlash = clean.lastIndexOf('/');
    const segment = lastSlash >= 0 ? clean.slice(lastSlash + 1) : clean;
    if (!segment) return null;
    let decoded = segment;
    try { decoded = decodeURIComponent(segment); } catch (e) {}
    return githubArtShaMap[decoded] || githubArtShaMap[decoded.toLowerCase()] || null;
  } catch (e) {
    return null;
  }
}

function getOptimizedArenaImageUrl(rawUrl, width = CANONICAL_CARD_IMG_WIDTH) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  const isRemote = /^https?:\/\//i.test(rawUrl);
  const sha = isRemote ? getGitHubArtShaForUrl(rawUrl) : null;
  const versionedRaw = (sha && !/[?&]v=/.test(rawUrl))
    ? `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}v=${sha}`
    : rawUrl;
  if (isRemote && !/(^https?:\/\/)?(localhost|127\.0\.0\.1|wsrv\.nl|images\.weserv\.nl)/i.test(rawUrl)) {
    return `https://wsrv.nl/?url=${encodeURIComponent(versionedRaw).replace(/'/g, '%27')}&w=${width}&output=webp&q=80&we${sha ? `&v=${sha}` : ''}`;
  }
  return versionedRaw;
}

function extractRawUrlFromProxy(url) {
  if (!url || typeof url !== 'string') return null;
  if (/https?:\/\/(?:wsrv\.nl|images\.weserv\.nl)\//i.test(url)) {
    try {
      const parsed = new URL(url);
      return parsed.searchParams.get('url');
    } catch (e) {}
  }
  return null;
}

function cleanFieldVal(val) {
  if (val === "" || val === null || val === undefined) return undefined;
  if (typeof val === "string" && val.trim().toLowerCase() === "none") return undefined;
  return val;
}

function registerCardInEngine(id, type, rawData, imageUrl = null) {
  if (!id || !rawData) return null;
  const cardName = cleanFieldVal(rawData["Card Name"]) || cleanFieldVal(rawData["Hero Name"]) || id.replace(/^[^_]+_/, '').replace(/_\d+$/, '');
  const existing = CARDS_DATA[id] || CARDS_BY_NAME[cardName];
  const rawAbText = cleanFieldVal(rawData["Abilities"]) !== undefined ? String(rawData["Abilities"]).trim() : undefined;
  const existingAbText = existing && existing.abilities !== undefined ? String(existing.abilities).trim() : undefined;
  const abilitiesChanged = Boolean(rawAbText !== undefined && existingAbText !== undefined && rawAbText !== existingAbText);
  const preservedMechanics = (rawData.mechanics && Object.keys(rawData.mechanics).length > 0)
    ? rawData.mechanics
    : (!abilitiesChanged && existing && existing.mechanics && Object.keys(existing.mechanics).length > 0 ? existing.mechanics : null);

  const idPrefixType = /^Flash_/i.test(String(id)) ? "Flash"
    : (/^Skill_/i.test(String(id)) ? "Skill"
    : (/^Equipment_/i.test(String(id)) ? "Equipment"
    : (/^Synergy_/i.test(String(id)) ? "Synergy"
    : (/^Hero_/i.test(String(id)) ? "Hero"
    : (/^Ally_/i.test(String(id)) ? "Ally" : null)))));
  const resolvedType = cleanFieldVal(type) || cleanFieldVal(rawData._type) || cleanFieldVal(rawData.type) || (cleanFieldVal(rawData["Flash Subtype"]) ? "Flash" : null) || idPrefixType || (existing ? existing.type : "Ally");
  const isTokenType = resolvedType === "Token" || rawData._type === "Token" || rawData.type === "Token" || String(id).startsWith("Token_");
  const tokenKind = cleanFieldVal(rawData["Token Type"]) || (cleanFieldVal(rawData["Health"]) !== undefined ? "Ally" : "Misc");
  const finalEngineType = isTokenType ? (tokenKind === "Ally" ? "Ally" : "Token") : resolvedType;

  const rawDefDieMod = cleanFieldVal(rawData["Defense Die Roll Modifier"]) !== undefined ? cleanFieldVal(rawData["Defense Die Roll Modifier"]) : cleanFieldVal(rawData.defenseDieRollModifier);
  const eqType = cleanFieldVal(rawData["Equipment Type"]) !== undefined ? cleanFieldVal(rawData["Equipment Type"]) : (existing ? existing.equipmentType : undefined);
  const rawChargeReq = cleanFieldVal(rawData["Charge Requirement"]);
  const rawImg = formatArenaImageUrl(imageUrl) || formatArenaImageUrl(rawData.image_url) || formatArenaImageUrl(rawData["Image URL"]) || (existing ? existing.image_url : null);

  const rawPower = cleanFieldVal(rawData["Power"]);
  const rawPowerMod = cleanFieldVal(rawData["Power Modifier"]);
  let resolvedPowerMod = rawPowerMod !== undefined ? Number(rawPowerMod) : (existing ? existing.powerModifier : undefined);
  // Fallback for Daggers from older saved_decks snapshots where Power Modifier wasn't yet saved on the embedded deck copy
  if (resolvedPowerMod === undefined && resolvedType === "Equipment" && cleanFieldVal(rawData["Attack"]) === undefined && cleanFieldVal(rawData["Ranged Attack"]) === undefined && eqType && eqType.includes("Weapon")) {
    if (/Tungsten-Forged Dagger|Augur's Tooth/i.test(cardName)) resolvedPowerMod = 2;
    else if (/Nimble Dirk|Dagger/i.test(cardName)) resolvedPowerMod = 1;
  }

  let resolvedSubtype = cleanFieldVal(rawData["Equipment Subtype"]) || cleanFieldVal(rawData["Flash Subtype"]) || cleanFieldVal(rawData.subtype) || (existing ? existing.subtype : undefined);
  if (!resolvedSubtype && resolvedType === "Equipment" && /Dagger|Dirk|Augur's Tooth/i.test(cardName)) {
    resolvedSubtype = "Dagger";
  }

  const rawManaCost = cleanFieldVal(rawData["Mana Cost"]) !== undefined ? cleanFieldVal(rawData["Mana Cost"]) : cleanFieldVal(rawData.manaCost);
  const rawGoldCost = cleanFieldVal(rawData["Gold Cost"]) !== undefined ? cleanFieldVal(rawData["Gold Cost"]) : cleanFieldVal(rawData.goldCost);
  const resolvedManaCost = (finalEngineType === "Flash" && resolvedSubtype === "Item")
    ? undefined
    : (rawManaCost !== undefined ? Number(rawManaCost) : (existing ? existing.manaCost : undefined));
  const resolvedGoldCost = (finalEngineType === "Flash" && resolvedSubtype === "Event")
    ? undefined
    : (rawGoldCost !== undefined ? Number(rawGoldCost) : (existing ? existing.goldCost : undefined));

  const resolvedHealth = cleanFieldVal(rawData["Health"]) !== undefined
    ? Number(rawData["Health"])
    : (existing && existing.health !== undefined ? existing.health : (finalEngineType === "Ally" ? 4 : undefined));

  const resolvedAbilities = cleanFieldVal(rawData["Abilities"]) !== undefined ? rawData["Abilities"] : (existing ? existing.abilities : "");
  const effectiveDataForParser = { ...rawData, "Card Name": cardName, "Abilities": resolvedAbilities };

  const rawRangedAtkVal = cleanFieldVal(rawData["Ranged Attack"]) !== undefined ? cleanFieldVal(rawData["Ranged Attack"]) : cleanFieldVal(rawData.rangedAttack);
  let resolvedRangedAtk = rawRangedAtkVal !== undefined ? Number(rawRangedAtkVal) : (existing ? existing.rangedAttack : undefined);
  if (resolvedRangedAtk === undefined && finalEngineType === "Equipment" && resolvedAbilities) {
    const rngAbMatch = resolvedAbilities.match(/(?:^|\n|\bUser\s+gets\s+)\+?(\d+)\s+ranged\s+attack\b/i);
    if (rngAbMatch) resolvedRangedAtk = parseInt(rngAbMatch[1], 10);
  }
  // Behind-the-scenes base ranged attack stat for Heroes is strictly 0 (heroes have no innate base ranged attack; all ranged attack comes from skills, weapons, and auras)
  if (finalEngineType === "Hero") {
    resolvedRangedAtk = 0;
  }
  let rawAttackVal = cleanFieldVal(rawData["Attack"]) !== undefined ? cleanFieldVal(rawData["Attack"]) : (existing ? existing.attack : undefined);
  let resolvedAttackType = cleanFieldVal(rawData["Attack Type"]) !== undefined ? cleanFieldVal(rawData["Attack Type"]) : (existing ? existing.attackType : undefined);
  if (finalEngineType === "Equipment" && resolvedAttackType === "Ranged" && resolvedRangedAtk === undefined && rawAttackVal !== undefined && /^\+?\d+$/.test(String(rawAttackVal).trim())) {
    resolvedRangedAtk = parseInt(String(rawAttackVal).trim(), 10);
    rawAttackVal = undefined;
  }
  if (!resolvedAttackType) {
    if (finalEngineType === "Hero") {
      const heroClassLower = String(cleanFieldVal(rawData["Class"]) || "").toLowerCase();
      if (heroClassLower === "ranger" || heroClassLower === "archer" || heroClassLower === "hunter") {
        resolvedAttackType = "Ranged";
      } else {
        resolvedAttackType = "Melee";
      }
    } else if (resolvedRangedAtk !== undefined) {
      resolvedAttackType = "Ranged";
    } else if (rawAttackVal !== undefined || (finalEngineType === "Equipment" && resolvedPowerMod !== undefined)) {
      resolvedAttackType = "Melee";
    }
  }
  const isEquipmentWeapon = finalEngineType === "Equipment" && Boolean(rawAttackVal !== undefined || resolvedRangedAtk !== undefined || resolvedPowerMod !== undefined || (eqType && eqType.includes("Weapon")));

  const parsed = {
    id: id,
    name: cardName,
    type: finalEngineType,
    isToken: isTokenType,
    tokenType: isTokenType ? tokenKind : undefined,
    rarity: cleanFieldVal(rawData["Card Rarity"]) || (existing ? existing.rarity : "Common"),
    race: cleanFieldVal(rawData["Race"]) !== undefined ? cleanFieldVal(rawData["Race"]) : (existing ? existing.race : undefined),
    unitClass: cleanFieldVal(rawData["Class"]) !== undefined ? cleanFieldVal(rawData["Class"]) : (existing ? existing.unitClass : undefined),
    heroClass: cleanFieldVal(rawData["Class"]) !== undefined ? cleanFieldVal(rawData["Class"]) : (existing ? existing.heroClass : undefined),
    faction: cleanFieldVal(rawData["Faction"]) || (existing ? existing.faction : "Factionless"),
    manaCost: resolvedManaCost,
    goldCost: resolvedGoldCost,
    health: resolvedHealth,
    maxHealth: resolvedHealth,
    attackType: resolvedAttackType,
    attack: rawAttackVal,
    rangedAttack: resolvedRangedAtk,
    power: rawPower !== undefined ? Number(rawPower) : (existing && existing.power !== undefined ? existing.power : 0),
    powerModifier: resolvedPowerMod,
    dexterity: cleanFieldVal(rawData["Dexterity"]) !== undefined ? Number(rawData["Dexterity"]) : (existing ? existing.dexterity : 0),
    chargeReq: (finalEngineType === "Hero" || finalEngineType === "Synergy" || finalEngineType === "Flash" || ((eqType === "Armor" || eqType === "Accessory") && !isEquipmentWeapon))
      ? undefined
      : (rawChargeReq !== undefined && Number(rawChargeReq) > 0 ? Number(rawChargeReq) : (existing && existing.chargeReq ? existing.chargeReq : 1)),
    strikeType: cleanFieldVal(rawData["Strike Type"]) || (existing ? existing.strikeType : "Single"),
    mana: cleanFieldVal(rawData["Mana"]) !== undefined ? Number(rawData["Mana"]) : (existing ? existing.mana : undefined),
    skillLevel: parseInt(String(cleanFieldVal(rawData["Skill Level"]) || (existing ? existing.skillLevel : "0")).replace(/\D/g, '')) || 0,
    tradeValue: cleanFieldVal(rawData["Trade Value"]) !== undefined ? Number(rawData["Trade Value"]) : (existing ? existing.tradeValue : undefined),
    defenseModifier: cleanFieldVal(rawData["Defense Modifier"]) !== undefined ? Number(rawData["Defense Modifier"]) : (existing ? existing.defenseModifier : undefined),
    defenseDieRollModifier: rawDefDieMod ? String(rawDefDieMod).toUpperCase() : (existing ? existing.defenseDieRollModifier : undefined),
    equipmentType: eqType || (isEquipmentWeapon ? "Weapon" : undefined),
    subtype: resolvedSubtype,
    abilities: resolvedAbilities,
    image_url: rawImg,
    mechanics: inferMechanicsFromCardData(finalEngineType, effectiveDataForParser, preservedMechanics)
  };

  CARDS_DATA[id] = parsed;
  CARDS_DATA["Token_" + cardName] = parsed;
  CARDS_BY_NAME[cardName] = parsed;
  CARDS_BY_NAME["Token_" + cardName] = parsed;
  CARDS_BY_NAME[cardName.toLowerCase()] = parsed;
  CARDS_BY_NAME[("Token_" + cardName).toLowerCase()] = parsed;
  return parsed;
}

RAW_CARDS_JSON.forEach(c => {
  registerCardInEngine(c.id, c.type, c.data, c.image_url || null);
});

if (CARDS_DATA["Hero_Favar Dahv, Scholar"] && CARDS_DATA["Hero_Favar Dahv, Scholar"].mechanics?.passiveAbilities?.[0]) {
    CARDS_DATA["Hero_Favar Dahv, Scholar"].mechanics.passiveAbilities[0].condition = { "type": "isHealedTarget" };
}
if (CARDS_DATA["Skill_Frost"] && CARDS_DATA["Skill_Frost"].mechanics?.passiveAbilities?.[0]) {
    CARDS_DATA["Skill_Frost"].mechanics.passiveAbilities[0].condition = { "type": "isDamageSource" };
}

function createCardInstance(idOrName) {
  if (!idOrName) return null;
  const cleanId = String(idOrName).trim();
  const cleanName = cleanId.replace(/^[^_]+_/, '');
  let cData = CARDS_DATA[cleanId] || 
              CARDS_BY_NAME[cleanId] || 
              CARDS_BY_NAME[cleanName] || 
              CARDS_DATA[cleanName] ||
              Object.values(CARDS_DATA).find(c => c && (c.id === cleanId || c.name === cleanId || c.name === cleanName));
  if (!cData) return null;
  let c = JSON.parse(JSON.stringify(cData));
  c.instanceId = 'card_' + Math.random().toString(36).substr(2, 9);
  c.currentHealth = c.health;
  c.maxHealth = c.health;
  c.charge = 0;
  c.chargeAddedThisTurn = 0;
  c.isExhausted = false;
  if (c.type === "Hero") {
    c.rangedAttack = 0;
  }
  return c;
}

const BUILTIN_DECK_RECIPES = {
  "Crusaders Starter (Beta)": {
    name: "Crusaders Starter (Beta)",
    hero: "Hero_Favar Dahv, Scholar",
    creator: "Built-In Starter",
    isBuiltIn: true,
    isOfficial: true,
    cards: [ { id: "Skill_Frost", count: 3 }, { id: "Skill_Tsunami", count: 2 }, { id: "Ally_Gladeweaver", count: 3 }, { id: "Skill_Water Whip", count: 2 }, { id: "Flash_Mana Potion", count: 2 }, { id: "Ally_Astute Cleric", count: 1 }, { id: "Ally_Splashing Imp", count: 2 }, { id: "Ally_Keen Visionary", count: 3 }, { id: "Flash_Favar's Elixir", count: 1 }, { id: "Ally_Neophyte Seeress", count: 3 }, { id: "Skill_Iceshard Barrage", count: 3 }, { id: "Skill_Torrential Surge", count: 1 }, { id: "Ally_Behemoth Leviathan", count: 2 }, { id: "Equipment_Favar's Scepter", count: 1 }, { id: "Flash_Small Healing Potion", count: 2 }, { id: "Synergy_Essence Wellspring", count: 2 }, { id: "Ally_Indignant Water Sprite", count: 2 }, { id: "Ally_Gotterdammerung Serpent", count: 2 }, { id: "Equipment_Rune-Fortified Vest", count: 1 }, { id: "Equipment_Apprentice's Linen Robe", count: 2 } ]
  },
  "Dominion Starter (Beta)": {
    name: "Dominion Starter (Beta)",
    hero: "Hero_Athran, Prince of Korvas",
    creator: "Built-In Starter",
    isBuiltIn: true,
    isOfficial: true,
    cards: [ { id: "Skill_Bash", count: 2 }, { id: "Skill_Slash", count: 4 }, { id: "Skill_Pummel", count: 2 }, { id: "Flash_Mana Potion", count: 1 }, { id: "Skill_Pivot Swing", count: 1 }, { id: "Ally_Legion Captain", count: 1 }, { id: "Ally_Brother-In-Arms", count: 2 }, { id: "Flash_Tavern Draught", count: 1 }, { id: "Skill_Leaping Strike", count: 2 }, { id: "Ally_Bastion Defender", count: 3 }, { id: "Ally_Stonekeep Sentry", count: 3 }, { id: "Ally_Windrider Sniper", count: 1 }, { id: "Flash_Potion of Vigor", count: 1 }, { id: "Synergy_Comrade's Call", count: 2 }, { id: "Equipment_Leather Tunic", count: 2 }, { id: "Flash_Small Mana Potion", count: 3 }, { id: "Ally_Inspiring Commander", count: 2 }, { id: "Ally_Fleetfoot Skirmisher", count: 2 }, { id: "Flash_Small Healing Potion", count: 2 }, { id: "Equipment_Dantalion's Might", count: 1 }, { id: "Equipment_Sharpened Broadsword", count: 1 }, { id: "Synergy_Scroll-Bound Peddler_1790395456380", count: 1 } ]
  }
};

const DECK_RECIPES = {};

const PHASES = ["MANA", "COMMAND", "COMBAT", "END"];

let gameState = {
  gameMode: "AI", aiDifficulty: "MEDIUM",
  multiplayerType: "1V1", // '1V1', 'FFA', or 'TEAMS'
  viewedOpponentIndex: 1,
  player1DeckKey: "Crusaders Starter (Beta)",
  player2DeckKey: "Dominion Starter (Beta)",
  turnNumber: 1, activePlayerIndex: 0, firstPlayerIndex: 0, currentPhaseIndex: 0,
  strikesUsed: 0, maxStrikes: 3, skillLearnedThisTurn: false, tradedThisTurn: false,
  selectedAttacker: null, targetingState: null, players: [],
  enemiesDefeatedThisTurn: false,
  enemyTookNonCombatDamageThisTurn: false
};

let currentClash = null;

function isTeamsMode() {
  return gameState && gameState.multiplayerType === 'TEAMS' && Array.isArray(gameState.players) && gameState.players.length === 4;
}

function isFFAMode() {
  return gameState && gameState.multiplayerType === 'FFA' && Array.isArray(gameState.players) && gameState.players.length > 2;
}

function getTeamIndex(pIdx) {
  if (!isTeamsMode()) return pIdx;
  return pIdx < 2 ? 0 : 1;
}

function getTeammateIndex(pIdx) {
  if (!isTeamsMode()) return null;
  return pIdx ^ 1;
}

function isSameTeam(pIdxA, pIdxB) {
  if (pIdxA === pIdxB) return true;
  if (!isTeamsMode()) return false;
  return getTeamIndex(pIdxA) === getTeamIndex(pIdxB);
}

function isPlayerActiveTurn(pIdx) {
  if (!gameState || !gameState.players || !gameState.players[pIdx]) return false;
  if (gameState.players[pIdx].isEliminated) return false;
  if (isTeamsMode()) {
    return getTeamIndex(pIdx) === getTeamIndex(gameState.activePlayerIndex);
  }
  return gameState.activePlayerIndex === pIdx;
}

function ensureTeamSharedZones(updatedPlayerIdx = null) {
  if (!isTeamsMode() || !gameState.players || gameState.players.length < 4) return;
  // Team 0: players 0 and 1
  if (updatedPlayerIdx === 1) {
    gameState.players[0].battleZone = gameState.players[1].battleZone;
    gameState.players[0].bench = gameState.players[1].bench;
  } else {
    gameState.players[1].battleZone = gameState.players[0].battleZone;
    gameState.players[1].bench = gameState.players[0].bench;
  }
  // Team 1: players 2 and 3
  if (updatedPlayerIdx === 3) {
    gameState.players[2].battleZone = gameState.players[3].battleZone;
    gameState.players[2].bench = gameState.players[3].bench;
  } else {
    gameState.players[3].battleZone = gameState.players[2].battleZone;
    gameState.players[3].bench = gameState.players[2].bench;
  }
}

function getLocalPlayerIndex() {
  if (gameState && gameState.gameMode === "TEST") {
    return (gameState.activePlayerIndex !== undefined && gameState.activePlayerIndex !== null)
      ? Number(gameState.activePlayerIndex)
      : 0;
  }
  if (typeof onlineSession !== 'undefined') {
    if (onlineSession.role === 'CHALLENGER') {
      return (onlineSession.myPlayerIndex !== undefined && onlineSession.myPlayerIndex !== null && Number(onlineSession.myPlayerIndex) > 0)
        ? Number(onlineSession.myPlayerIndex)
        : 1;
    }
    if (onlineSession.role === 'HOST') {
      return 0;
    }
    if (onlineSession.active) {
      if (onlineSession.myPlayerIndex !== undefined && onlineSession.myPlayerIndex !== null && Number(onlineSession.myPlayerIndex) > 0) {
        return Number(onlineSession.myPlayerIndex);
      }
      return 1;
    }
  }
  return 0;
}

function getBottomPrimaryIndex() {
  return getLocalPlayerIndex();
}

function getBottomPartnerIndex() {
  if (!isTeamsMode()) return null;
  return getTeammateIndex(getLocalPlayerIndex());
}

function getViewedOpponentIndex() {
  const myIdx = getLocalPlayerIndex();
  if (!gameState.players || gameState.players.length < 2) return 1;
  if (isTeamsMode()) {
    const oppTeamStart = myIdx < 2 ? 2 : 0;
    const v = gameState.viewedOpponentIndex;
    if ((v === oppTeamStart || v === oppTeamStart + 1) && gameState.players[v] && !gameState.players[v].isEliminated) {
      return v;
    }
    if (gameState.players[oppTeamStart] && !gameState.players[oppTeamStart].isEliminated) return oppTeamStart;
    return oppTeamStart + 1;
  }
  if (isFFAMode()) {
    const v = gameState.viewedOpponentIndex;
    if (v !== undefined && v !== null && v !== myIdx && gameState.players[v]) {
      return v;
    }
    const livingOpp = gameState.players.find(p => p && p.index !== myIdx && !p.isEliminated);
    if (livingOpp) {
      gameState.viewedOpponentIndex = livingOpp.index;
      return livingOpp.index;
    }
    const anyOpp = gameState.players.find(p => p && p.index !== myIdx);
    return anyOpp ? anyOpp.index : 1;
  }
  return myIdx === 1 ? 0 : 1;
}

function getTopPrimaryIndex() {
  const myIdx = getLocalPlayerIndex();
  if (isTeamsMode()) {
    return myIdx < 2 ? 2 : 0;
  }
  if (isFFAMode()) {
    return getViewedOpponentIndex();
  }
  return myIdx === 1 ? 0 : 1;
}

function getTopPartnerIndex() {
  if (!isTeamsMode()) return null;
  const topPrim = getTopPrimaryIndex();
  return getTeammateIndex(topPrim);
}

function switchViewedOpponent(oppIdx) {
  if (oppIdx === getLocalPlayerIndex()) return;
  gameState.viewedOpponentIndex = oppIdx;
  renderAll();
  if (gameState.selectedAttacker && PHASES[gameState.currentPhaseIndex] === "COMBAT") {
    highlightCombatTargets(gameState.selectedAttacker);
  }
}

function getPrimaryOpponentForPlayer(pIdx) {
  if (!gameState || !gameState.players) return null;
  if (pIdx === getLocalPlayerIndex() && (isFFAMode() || isTeamsMode())) {
    const vIdx = getViewedOpponentIndex();
    if (gameState.players[vIdx] && !isSameTeam(pIdx, vIdx) && !gameState.players[vIdx].isEliminated) {
      return gameState.players[vIdx];
    }
  }
  const enemies = gameState.players.filter(p => p && !isSameTeam(pIdx, p.index) && !p.isEliminated);
  if (enemies.length === 0) return gameState.players.find(p => p && !isSameTeam(pIdx, p.index)) || gameState.players[1 - pIdx];
  if (enemies.length === 1) return enemies[0];

  // In Free For All (or Teams with multiple living targets), AI bots evaluate all living opponents
  // instead of always dogpiling enemies[0] (Player 1)!
  const diff = gameState.aiDifficulty || "MEDIUM";
  const scored = enemies.map(e => {
    let score = 0;
    const heroHP = e.hero?.currentHealth || 30;
    const bzAllies = (e.battleZone || []).filter(Boolean);
    const hasVanguard = bzAllies.length > 0;

    // 1. Lethal opportunity: if an opponent's Hero is critical HP (<= 6) and open (or near death), go for the elimination
    if (heroHP <= 5 && !hasVanguard) {
      score += 45;
    } else if (heroHP <= 4) {
      score += 25;
    } else {
      // 2. Anti-dogpile / target the leader: healthier Heroes are more attractive targets in FFA so bots don't gang up on one low-HP player
      score += heroHP * 1.1;
    }

    // 3. Undefended Hero (empty Battle Zone) is an inviting target for direct strikes
    if (!hasVanguard) {
      score += 12;
    } else {
      // Or if their Vanguard is low HP and easy to break through
      const vanguard = bzAllies[0];
      if (vanguard && vanguard.currentHealth <= 3) score += 8;
    }

    // 4. Board threat: opponents with more deployed/charged allies or skills draw attention
    const chargedThreats = [...bzAllies, ...(e.skills || []).filter(Boolean)].filter(u => (u.charge || 0) >= (u.chargeReq || 1)).length;
    score += chargedThreats * 6 + bzAllies.length * 3;

    // 5. Avoid repeatedly targeting the exact same player if other healthy opponents exist
    if (gameState._lastAITargetIndex === e.index && enemies.length > 1 && heroHP > 5) {
      score -= 16;
    }

    // 6. Natural per-bot & per-strike spread so each bot favors different opponents and mixes targets
    const seatSpread = ((pIdx * 2 + (gameState.turnNumber || 1) + (gameState.strikesUsed || 0) + e.index) % enemies.length === 0) ? 10 : 0;
    const randomJitter = (diff === "EASY") ? (Math.random() * 35) : (Math.random() * 22);
    score += seatSpread + randomJitter;

    return { enemy: e, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored[0].enemy;
  gameState._lastAITargetIndex = chosen.index;
  return chosen;
}

