/* =========================================================================
   UTILITIES & ASYNC MODAL PROMPTS
   ========================================================================= */

let _modalAsyncQueue = Promise.resolve();
function showModalAsync(title, bHTML, acts) {
    const run = () => new Promise(resolve => {
        document.getElementById('modal-title').innerText = title;
        document.getElementById('modal-body').innerHTML = bHTML;
        const c = document.getElementById('modal-actions'); c.innerHTML = "";
        acts.forEach(a => {
            const b = document.createElement('button'); b.className = 'btn btn-primary'; b.innerText = a.text;
            if(a.color) b.style.background = a.color;
            b.onclick = () => { closeModal(); resolve(a.value); };
            if(a.onHover) b.onmouseover = a.onHover;
            if(a.onLeave) b.onmouseout = a.onLeave;
            c.appendChild(b);
        });
        document.getElementById('game-modal').classList.add('active');
        if (typeof updateTutorialUI === 'function' && typeof tutorialState !== 'undefined' && tutorialState.active) {
            setTimeout(updateTutorialUI, 30);
            setTimeout(updateTutorialUI, 120);
        }
    });
    const next = _modalAsyncQueue.then(run, run);
    _modalAsyncQueue = next.then(() => {}, () => {});
    return next;
}

function isLocalPlayer(playerOrIndex) {
    if (playerOrIndex === null || playerOrIndex === undefined) return true;
    const pIdx = (typeof playerOrIndex === 'object') ? playerOrIndex.index : Number(playerOrIndex);
    if (gameState.players && gameState.players[pIdx]?.isAI) {
        return false;
    }
    if (onlineSession && onlineSession.active) {
        return Number(pIdx) === Number(getLocalPlayerIndex());
    }
    if (gameState.gameMode === "TEST") {
        return true;
    }
    // Local match vs AI: player 0 is human, player 1 is AI
    return pIdx === 0;
}

let activeRollAnimationContext = null;

async function performAnimatedRoll(title, text, finalRoll, modifier, targetVal, forceWin, rollDetails = null, rollerIndex = null, fromNetwork = false) {
    const myIdx = getLocalPlayerIndex();
    const isBot = Boolean(rollerIndex !== null && rollerIndex !== undefined && gameState.players && gameState.players[rollerIndex]?.isAI);

    let isController = false;
    if (onlineSession.active) {
        if (isBot) {
            isController = (onlineSession.role === 'HOST');
        } else {
            isController = (rollerIndex !== null && rollerIndex !== undefined) ? (Number(rollerIndex) === Number(myIdx)) : true;
        }
    } else {
        if (isBot) isController = false;
        else isController = (rollerIndex === null || rollerIndex === undefined || Number(rollerIndex) === Number(myIdx));
    }
    const isOpponent = !isController;

    if (onlineSession.active && !fromNetwork && isController) {
        if (forceWin) {
            sendOnlineBroadcast({
                type: 'UI_ROLL_FORCE_WIN',
                title, text, modifier, targetVal, forceWin, rollDetails, rollerIndex
            });
        } else {
            sendOnlineBroadcast({
                type: 'UI_ROLL_PREPARE',
                title, text, modifier, targetVal, forceWin, rollDetails, rollerIndex
            });
        }
    }
    return new Promise(resolve => {
        const modal = document.getElementById('game-modal');
        document.getElementById('modal-title').innerText = title;

        const parseMaxDie = (dStr) => {
            const m = String(dStr || "D20").match(/D(\d+)/i);
            return m ? parseInt(m[1], 10) : 20;
        };
        let dieMatch = text.match(/\((D\d+)\)/i);
        let dieType = dieMatch ? dieMatch[1].toUpperCase() : "D20";

        const buildDiceRowHTML = (details) => {
            const advCount = (details && Array.isArray(details.allRolls) && details.allRolls.length > 1) ? details.allRolls.length : 1;
            const bonusDice = (details && Array.isArray(details.bonusDice)) ? details.bonusDice : [];
            const flatBonuses = (details && Array.isArray(details.flatBonuses)) ? details.flatBonuses : [];

            let html = `<div class="roll-dice-row" id="animated-roll-row">`;
            if (advCount > 1) {
                for (let i = 0; i < advCount; i++) {
                    html += `<div class="roll-die-box" data-adv-idx="${i}"><div class="roll-die-label">${dieType} #${i + 1}</div><div class="roll-die-val">?</div></div>`;
                }
            } else {
                html += `<div class="roll-die-box" data-main-die="1"><div class="roll-die-label">${dieType}</div><div class="roll-die-val" id="animated-roll-val">?</div></div>`;
            }
            bonusDice.forEach((b, idx) => {
                const bLabel = b.label || 'Bonus';
                const bDie = b.dieType || 'D6';
                html += `<div class="roll-die-box is-bonus" data-bonus-idx="${idx}"><div class="roll-die-label">${bLabel} (${bDie})</div><div class="roll-die-val">?</div></div>`;
            });
            flatBonuses.forEach(fb => {
                const fbText = fb.label ? fb.label : `${fb.name ? fb.name + ': ' : ''}Bonus +${fb.amount}`;
                html += `<div class="roll-flat-bonus-pill">⚔️ ${fbText}</div>`;
            });
            html += `</div>`;
            return html;
        };

        let resultHTML = forceWin
            ? "<div style='color:#10b981; font-weight:bold; font-size:1.4rem; margin-top:15px; text-align:center;'>AUTO-SUCCESS!</div>"
            : `${buildDiceRowHTML(rollDetails)}<div id="roll-calc-text" style="text-align:center; font-size:1.1rem; opacity:0; transition: opacity 0.3s;"></div>`;
        document.getElementById('modal-body').innerHTML = `<div style="text-align:center; font-size:1.1rem;">${text}</div>${resultHTML}`;
        const c = document.getElementById('modal-actions'); 
        c.innerHTML = "";
        
        let hasResolved = false;
        let autoDismissTimer = null;
        function finishAndResolve() {
            if (hasResolved) return;
            hasResolved = true;
            if (autoDismissTimer) clearTimeout(autoDismissTimer);
            activeRollAnimationContext = null;
            modal.classList.remove('active');
            const clashModal = document.getElementById('clash-modal');
            if (clashModal && clashModal.style.display && clashModal.style.display !== 'none' && typeof dockTutorialHUDTopAfterClashRoll === 'function') {
                dockTutorialHUDTopAfterClashRoll();
            } else if (typeof updateTutorialUI === 'function') {
                setTimeout(updateTutorialUI, 40);
            }
            resolve();
        }

        if (forceWin) {
            const btn = document.createElement('button');
            btn.className = 'btn btn-primary';
            btn.innerText = "Continue";
            btn.onclick = finishAndResolve;
            c.appendChild(btn);
            modal.classList.add('active');
            if (typeof updateTutorialUI === 'function') setTimeout(updateTutorialUI, 30);
            if (isOpponent) {
                autoDismissTimer = setTimeout(finishAndResolve, 1800);
            }
        } else {
            let rollStarted = false;
            const startRollAnimation = (fVal = finalRoll, rDetails = rollDetails) => {
                if (rollStarted) return;
                rollStarted = true;
                if (autoDismissTimer) { clearTimeout(autoDismissTimer); autoDismissTimer = null; }
                if (typeof AudioManager !== 'undefined' && AudioManager.playDiceRoll) {
                    AudioManager.playDiceRoll();
                }
                if (c.contains(btn)) btn.style.display = 'none';

                const actualDetails = rDetails || rollDetails;
                const rowContainer = document.getElementById('animated-roll-row');
                if (rowContainer && actualDetails) {
                    const existingAdvCount = rowContainer.querySelectorAll('[data-adv-idx]').length;
                    const neededAdvCount = (Array.isArray(actualDetails.allRolls) && actualDetails.allRolls.length > 1) ? actualDetails.allRolls.length : 0;
                    const existingBonusCount = rowContainer.querySelectorAll('[data-bonus-idx]').length;
                    const neededBonusCount = Array.isArray(actualDetails.bonusDice) ? actualDetails.bonusDice.length : 0;
                    if (existingAdvCount !== neededAdvCount || existingBonusCount !== neededBonusCount) {
                        rowContainer.outerHTML = buildDiceRowHTML(actualDetails);
                    }
                }

                let startTime = Date.now();
                let delay = 30; // Starts fast
                const maxDie = parseMaxDie(dieType);

                function flash() {
                    let elapsed = Date.now() - startTime;
                    const rowEl = document.getElementById('animated-roll-row');
                    if (elapsed > 1100) {
                        const actualFinal = (fVal !== null && fVal !== undefined) ? fVal : finalRoll;
                        const advBoxes = rowEl ? Array.from(rowEl.querySelectorAll('[data-adv-idx]')) : [];
                        const mainBox = rowEl ? rowEl.querySelector('[data-main-die]') : null;
                        const bonusBoxes = rowEl ? Array.from(rowEl.querySelectorAll('[data-bonus-idx]')) : [];

                        if (advBoxes.length > 0 && actualDetails && Array.isArray(actualDetails.allRolls)) {
                            const chosenIdx = actualDetails.allRolls.indexOf(actualFinal);
                            advBoxes.forEach((box, idx) => {
                                const valEl = box.querySelector('.roll-die-val');
                                const v = actualDetails.allRolls[idx];
                                if (valEl && v !== undefined) valEl.innerText = v;
                                if (idx === chosenIdx) {
                                    box.classList.add('is-chosen');
                                } else {
                                    box.classList.add('is-discarded');
                                }
                            });
                        } else if (mainBox) {
                            const valEl = mainBox.querySelector('.roll-die-val');
                            if (valEl) {
                                valEl.innerText = actualFinal;
                                mainBox.style.transform = "scale(1.18)";
                                setTimeout(() => { mainBox.style.transform = "scale(1)"; }, 160);
                            }
                        }

                        const bonusDiceArr = (actualDetails && Array.isArray(actualDetails.bonusDice)) ? actualDetails.bonusDice : [];
                        let bonusDiceSum = 0;
                        let bonusBreakdown = "";
                        bonusDiceArr.forEach((b, idx) => {
                            const bVal = (b && b.rollVal !== undefined && b.rollVal !== null) ? b.rollVal : 0;
                            bonusDiceSum += bVal;
                            const bBox = bonusBoxes[idx];
                            if (bBox) {
                                const valEl = bBox.querySelector('.roll-die-val');
                                if (valEl) valEl.innerText = bVal;
                                bBox.style.transform = "scale(1.15)";
                                setTimeout(() => { bBox.style.transform = "scale(1)"; }, 160);
                            }
                            bonusBreakdown += `${b.label || 'Bonus Die'} (${b.dieType || 'D6'}): +${bVal}<br>`;
                        });

                        let total = actualFinal + bonusDiceSum + modifier;
                        let isSuccess = targetVal ? (total >= targetVal) : null;
                        let resultMsg = isSuccess === true ? "<div style='color:#10b981; font-weight:bold; font-size:1.4rem; margin-top:10px;'>SUCCESS!</div>" : (isSuccess === false ? "<div style='color:#f43f5e; font-weight:bold; font-size:1.4rem; margin-top:10px;'>FAILED!</div>" : "");

                        let rollsBreakdown = "";
                        if (actualDetails && actualDetails.allRolls && actualDetails.allRolls.length > 1) {
                            const rollsLabel = actualDetails.aptitudeVal > 0
                                ? `Aptitude (${actualDetails.aptitudeVal}x Adv, ${actualDetails.allRolls.length} rolls)`
                                : (actualDetails.isDoubleAdv ? `Double Advantage (3 rolls)` : (actualDetails.isDisadv && !actualDetails.isAdv ? `Disadvantage (2 rolls)` : `Advantage (2 rolls)`));
                            const keptWord = (actualDetails.isDisadv && !actualDetails.isAdv && !actualDetails.isDoubleAdv && actualDetails.aptitudeVal === 0) ? "Lowest" : "Highest";
                            rollsBreakdown = `<div style="color:#38bdf8; font-size:1.05rem; font-weight:600; margin-bottom:8px;">🎲 ${rollsLabel}: [${actualDetails.allRolls.join(', ')}] &rarr; <strong>${keptWord}: ${actualFinal}</strong></div>`;
                        }

                        const calcText = document.getElementById('roll-calc-text');
                        const totalLabel = bonusDiceArr.length > 0 ? 'Combined Total' : 'Total';
                        const modLine = (modifier !== 0 || bonusDiceArr.length === 0) ? `Modifier: +${modifier}<br>` : '';
                        calcText.innerHTML = `${rollsBreakdown}Base Roll: ${actualFinal}<br>${bonusBreakdown}${modLine}${totalLabel}: <strong style="font-size:1.25rem; color:#fde68a;">${total}</strong>${resultMsg}`;
                        calcText.style.opacity = 1;

                        c.innerHTML = "";
                        const contBtn = document.createElement('button');
                        contBtn.className = 'btn btn-primary';
                        contBtn.innerText = "Continue";
                        contBtn.style.width = "100%";
                        contBtn.onclick = finishAndResolve;
                        c.appendChild(contBtn);
                        if (typeof updateTutorialUI === 'function') setTimeout(updateTutorialUI, 30);

                        if (isOpponent) {
                            autoDismissTimer = setTimeout(finishAndResolve, 2400);
                        }
                    } else {
                        if (rowEl) {
                            rowEl.querySelectorAll('[data-adv-idx] .roll-die-val, [data-main-die] .roll-die-val').forEach(vEl => {
                                vEl.innerText = Math.floor(Math.random() * maxDie) + 1;
                            });
                            const bonusDiceArr = (actualDetails && Array.isArray(actualDetails.bonusDice)) ? actualDetails.bonusDice : [];
                            rowEl.querySelectorAll('[data-bonus-idx]').forEach((bBox, idx) => {
                                const bMax = parseMaxDie((bonusDiceArr[idx] && bonusDiceArr[idx].dieType) || 'D6');
                                const vEl = bBox.querySelector('.roll-die-val');
                                if (vEl) vEl.innerText = Math.floor(Math.random() * bMax) + 1;
                            });
                        }
                        delay += (elapsed > 600 ? 15 : 0);
                        setTimeout(flash, delay);
                    }
                }
                flash();
            };

            activeRollAnimationContext = {
                startRoll: (fVal, rDetails) => {
                    startRollAnimation(fVal, rDetails);
                },
                finish: finishAndResolve
            };

            const btn = document.createElement('button');
            btn.className = 'btn btn-primary';
            const bonusDiceMeta = (rollDetails && Array.isArray(rollDetails.bonusDice)) ? rollDetails.bonusDice : [];
            const diceBtnDesc = bonusDiceMeta.length > 0 ? `${dieType} + ${bonusDiceMeta.map(b => b.dieType || 'D6').join(' + ')}` : dieType;

            if (isOpponent) {
                const rollerPlayer = (gameState && gameState.players && rollerIndex !== null && rollerIndex !== undefined) ? gameState.players[rollerIndex] : null;
                const rollerName = rollerPlayer ? rollerPlayer.name : "Opponent";
                btn.innerText = `⏳ Waiting for ${rollerName} to roll ${diceBtnDesc}...`;
                btn.style.background = "linear-gradient(135deg, #475569, #334155)";
                btn.style.width = "100%";
                btn.style.padding = "16px";
                btn.style.fontSize = "1.2rem";
                btn.disabled = true;
                btn.style.pointerEvents = "none";
                btn.style.cursor = "not-allowed";
                btn.style.opacity = "0.75";
                c.appendChild(btn);
                modal.classList.add('active');
                if (typeof updateTutorialUI === 'function') setTimeout(updateTutorialUI, 30);

                if (!onlineSession.active) {
                    setTimeout(() => startRollAnimation(finalRoll, rollDetails), 350);
                }
            } else {
                btn.innerText = `🎲 Roll ${diceBtnDesc}`;
                btn.style.background = "linear-gradient(135deg, #f43f5e, #be123c)";
                btn.style.width = "100%";
                btn.style.padding = "16px";
                btn.style.fontSize = "1.2rem";
                btn.disabled = false;
                btn.style.pointerEvents = "auto";
                btn.onclick = () => {
                    btn.style.display = 'none';
                    if (onlineSession.active) {
                        sendOnlineBroadcast({
                            type: 'UI_ROLL_TRIGGER',
                            finalRoll,
                            modifier,
                            targetVal,
                            forceWin,
                            rollDetails,
                            rollerIndex
                        });
                    }
                    startRollAnimation(finalRoll, rollDetails);
                };
                c.appendChild(btn);
                modal.classList.add('active');
                if (typeof updateTutorialUI === 'function') setTimeout(updateTutorialUI, 30);

                if (isBot && onlineSession.active && isController) {
                    setTimeout(() => {
                        if (!hasResolved && !rollStarted) btn.click();
                    }, 600);
                }
            }
        }
    });
}

function toggleLog() { const pane = document.getElementById('combat-log-box'); pane.style.display = pane.style.display === 'block' ? 'none' : 'block'; }

let pillDragState = {
  isDragging: false,
  hasMoved: false,
  startX: 0,
  startY: 0,
  initialLeft: 0,
  initialTop: 0,
  suppressClickUntil: 0
};

function initMobileHandPillDrag() {
  const pill = document.getElementById('mobile-hand-toggle-btn');
  if (!pill || pill._dragInitialized) return;
  pill._dragInitialized = true;

  const onPointerDown = (e) => {
    pillDragState.isDragging = true;
    pillDragState.hasMoved = false;
    pillDragState.startX = e.clientX;
    pillDragState.startY = e.clientY;

    const rect = pill.getBoundingClientRect();
    pillDragState.initialLeft = rect.left;
    pillDragState.initialTop = rect.top;

    try { pill.setPointerCapture(e.pointerId); } catch(err) {}
  };

  const onPointerMove = (e) => {
    if (!pillDragState.isDragging) return;
    const dx = e.clientX - pillDragState.startX;
    const dy = e.clientY - pillDragState.startY;

    if (!pillDragState.hasMoved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
      pillDragState.hasMoved = true;
      pill.classList.add('is-being-dragged');
    }

    if (pillDragState.hasMoved) {
      const pillWidth = pill.offsetWidth || 140;
      const pillHeight = pill.offsetHeight || 36;
      const maxLeft = Math.max(0, window.innerWidth - pillWidth - 4);
      const maxTop = Math.max(0, window.innerHeight - pillHeight - 4);

      const targetLeft = Math.max(4, Math.min(maxLeft, pillDragState.initialLeft + dx));
      const targetTop = Math.max(4, Math.min(maxTop, pillDragState.initialTop + dy));

      pill.style.position = 'fixed';
      pill.style.left = targetLeft + 'px';
      pill.style.top = targetTop + 'px';
      pill.style.bottom = 'auto';
      pill.style.right = 'auto';
      pill.style.transform = 'none';
    }
  };

  const onPointerUp = (e) => {
    if (!pillDragState.isDragging) return;
    pillDragState.isDragging = false;
    pill.classList.remove('is-being-dragged');
    try { pill.releasePointerCapture(e.pointerId); } catch(err) {}

    if (pillDragState.hasMoved) {
      pillDragState.suppressClickUntil = Date.now() + 300;
    }
  };

  pill.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}

function initMobileHandDrawerDrag() {
  initMobileHandPillDrag();
}

function resetMobileDrawerPosition() {
  // Pill position is maintained once user moves it to their preferred spot
}

function toggleMobileHandDrawer(forceState) {
  if (Date.now() < pillDragState.suppressClickUntil) {
    return;
  }
  const bottomBar = document.getElementById('player-bottom-bar');
  const backdrop = document.getElementById('mobile-hand-backdrop');
  if (!bottomBar) return;
  const shouldOpen = (forceState !== undefined) ? Boolean(forceState) : !bottomBar.classList.contains('drawer-open');
  if (shouldOpen) {
    bottomBar.classList.add('drawer-open');
    if (backdrop) backdrop.classList.add('active');
  } else {
    bottomBar.classList.remove('drawer-open');
    if (backdrop) backdrop.classList.remove('active');
  }
}

/* =========================================================================
   MOBILE TOUCH CARD SIFTING (Hand Cards)
   ========================================================================= */
let handTouchSift = {
  isSifting: false,
  activeIdx: -1,
  startX: 0,
  startY: 0,
  startTime: 0,
  hasMoved: false
};

function initMobileHandTouchSift() {
  const handBox = document.getElementById('player-hand-container');
  if (!handBox || handBox._touchSiftInit) return;
  handBox._touchSiftInit = true;

  const getHandCardFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest('.hand-card') : null;
  };

  const setSiftCard = (cardEl, touch) => {
    if (!cardEl) return;
    const idxStr = cardEl.dataset.handIndex;
    if (idxStr === undefined) return;
    const idx = parseInt(idxStr, 10);
    if (idx === handTouchSift.activeIdx) return;

    handTouchSift.activeIdx = idx;

    // Remove active class from other hand cards
    document.querySelectorAll('.hand-card.touch-sifting-card').forEach(c => c.classList.remove('touch-sifting-card'));
    cardEl.classList.add('touch-sifting-card');

    const renderedIdxRaw = cardEl.dataset.playerIndex ?? handBox.dataset.handPlayerIndex;
    const handPlayerIdx = (renderedIdxRaw !== undefined && renderedIdxRaw !== '')
      ? Number(renderedIdxRaw)
      : (onlineSession.active ? getLocalPlayerIndex() : getBottomPrimaryIndex());
    showArenaPreview({ clientX: touch.clientX, clientY: touch.clientY, currentTarget: cardEl }, handPlayerIdx, 'hand', idx);

    if (typeof AudioManager !== 'undefined' && typeof AudioManager.playHover === 'function') {
      AudioManager.playHover();
    }
  };

  const clearSift = () => {
    document.querySelectorAll('.hand-card.touch-sifting-card').forEach(c => c.classList.remove('touch-sifting-card'));
    handTouchSift.activeIdx = -1;
    handTouchSift.isSifting = false;
  };

  handBox.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length === 0) return;
    const touch = e.touches[0];
    handTouchSift.isSifting = true;
    handTouchSift.startX = touch.clientX;
    handTouchSift.startY = touch.clientY;
    handTouchSift.startTime = Date.now();
    handTouchSift.hasMoved = false;

    const cardEl = getHandCardFromPoint(touch.clientX, touch.clientY);
    if (cardEl) {
      setSiftCard(cardEl, touch);
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (!handTouchSift.isSifting || !e.touches || e.touches.length === 0) return;
    const touch = e.touches[0];
    const dist = Math.hypot(touch.clientX - handTouchSift.startX, touch.clientY - handTouchSift.startY);
    if (dist > 8) {
      handTouchSift.hasMoved = true;
    }

    const cardEl = getHandCardFromPoint(touch.clientX, touch.clientY);
    if (cardEl) {
      setSiftCard(cardEl, touch);
      if (e.cancelable) e.preventDefault();
    } else {
      const inHandBox = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('#player-hand-container');
      if (!inHandBox && handTouchSift.hasMoved) {
        clearSift();
        hideArenaPreview();
      }
    }
  }, { passive: false });

  const endTouch = (e) => {
    if (!handTouchSift.isSifting) return;
    const duration = Date.now() - handTouchSift.startTime;
    const wasQuickTap = !handTouchSift.hasMoved && duration < 320;
    const tappedIdx = handTouchSift.activeIdx;

    clearSift();

    if (wasQuickTap && tappedIdx >= 0) {
      const renderedIdxRaw = handBox.dataset.handPlayerIndex;
      const handPlayerIdx = (renderedIdxRaw !== undefined && renderedIdxRaw !== '')
        ? Number(renderedIdxRaw)
        : (onlineSession.active ? getLocalPlayerIndex() : getBottomPrimaryIndex());
      hideArenaPreview();
      if (gameState && gameState.flashSelectionState && typeof executeFlashSelectionChoice === 'function') {
        const fs = gameState.flashSelectionState;
        const matching = (fs.acts || []).filter(a => a.actionType === 'flash' && a.idx === tappedIdx);
        if (matching.length === 0) {
          showToast("That card is not a playable Flash card right now.");
          return;
        }
        toggleMobileHandDrawer(false);
        executeFlashSelectionChoice(matching);
        return;
      }
      openCardDetail(handPlayerIdx, 'hand', tappedIdx);
    }
  };

  window.addEventListener('touchend', endTouch, { passive: true });
  window.addEventListener('touchcancel', endTouch, { passive: true });
}

/* =========================================================================
   MOBILE CARD PREVIEW TOUCH-AND-HOLD MAGNIFIER LOUPE
   ========================================================================= */
let loupeState = {
  active: false,
  timer: null,
  targetImg: null,
  zoom: 2.5,
  radius: 77,
  startX: 0,
  startY: 0
};

function initCardMagnifierLoupe() {
  const loupe = document.getElementById('card-magnifier-loupe');
  if (!loupe || window._loupeInitialized) return;
  window._loupeInitialized = true;

  const getImgFromTarget = (target) => {
    if (!target) return null;
    if (target.tagName === 'IMG' && target.closest('#arena-hover-preview, #card-detail-modal, .fc-container, .scout-card, .clash-arena, .action-showcase-overlay')) {
      return target;
    }
    const container = target.closest('#arena-hover-preview, #card-detail-modal, .fc-container, .scout-card, .clash-arena, .action-showcase-overlay');
    if (container) {
      return container.querySelector('img.fc-card-full-img, .fc-card-art-frame img, img');
    }
    return null;
  };

  const updateLoupeAt = (clientX, clientY) => {
    if (!loupeState.active || !loupeState.targetImg) return;
    const img = loupeState.targetImg;
    const rect = img.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const loupeRadius = loupeState.radius;
    let loupeX = clientX;
    let loupeY = clientY - 95;

    // If near the top, float to the side instead so it stays completely on-screen
    if (loupeY - loupeRadius < 5) {
      loupeY = clientY;
      loupeX = (clientX < window.innerWidth / 2) ? clientX + 105 : clientX - 105;
    }
    loupeX = Math.max(loupeRadius + 5, Math.min(window.innerWidth - loupeRadius - 5, loupeX));
    loupeY = Math.max(loupeRadius + 5, Math.min(window.innerHeight - loupeRadius - 5, loupeY));

    loupe.style.left = `${loupeX}px`;
    loupe.style.top = `${loupeY}px`;

    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    const bgW = rect.width * loupeState.zoom;
    const bgH = rect.height * loupeState.zoom;

    const bgX = -(relX * loupeState.zoom - loupeRadius);
    const bgY = -(relY * loupeState.zoom - loupeRadius);

    loupe.style.backgroundSize = `${bgW}px ${bgH}px`;
    loupe.style.backgroundPosition = `${bgX}px ${bgY}px`;
  };

  const startLoupe = (img, clientX, clientY) => {
    if (!img) return;
    const src = img.currentSrc || img.src;
    if (!src) return;

    loupeState.active = true;
    loupeState.targetImg = img;
    loupe.style.backgroundImage = `url("${src}")`;
    loupe.classList.add('active');
    updateLoupeAt(clientX, clientY);

    if (navigator.vibrate) {
      try { navigator.vibrate(15); } catch(err) {}
    }
  };

  const stopLoupe = () => {
    if (loupeState.timer) {
      clearTimeout(loupeState.timer);
      loupeState.timer = null;
    }
    if (loupeState.active) {
      loupeState.active = false;
      loupeState.targetImg = null;
      loupe.classList.remove('active');
    }
  };

  document.addEventListener('pointerdown', (e) => {
    const img = getImgFromTarget(e.target);
    if (!img) return;

    loupeState.startX = e.clientX;
    loupeState.startY = e.clientY;

    if (loupeState.timer) clearTimeout(loupeState.timer);
    loupeState.timer = setTimeout(() => {
      startLoupe(img, e.clientX, e.clientY);
    }, 140);
  }, { passive: true });

  document.addEventListener('pointermove', (e) => {
    if (loupeState.timer && !loupeState.active) {
      const dist = Math.hypot(e.clientX - loupeState.startX, e.clientY - loupeState.startY);
      if (dist > 14) {
        clearTimeout(loupeState.timer);
        loupeState.timer = null;
      }
    }
    if (loupeState.active) {
      updateLoupeAt(e.clientX, e.clientY);
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false });

  document.addEventListener('pointerup', stopLoupe, { passive: true });
  document.addEventListener('pointercancel', stopLoupe, { passive: true });
}

function isFullscreenActive() {
  return Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement
  );
}

function toggleFullscreen() {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'LOREFALL_TOGGLE_FULLSCREEN' }, '*');
    }
  } catch(e) {}

  try {
    if (!isFullscreenActive()) {
      const docEl = document.documentElement;
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      } else if (docEl.mozRequestFullScreen) {
        docEl.mozRequestFullScreen();
      } else if (docEl.msRequestFullscreen) {
        docEl.msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    }
  } catch (err) {
    console.warn("Fullscreen toggle:", err);
  }
  setTimeout(updateFullscreenBtn, 120);
}

function updateFullscreenBtn() {
  const active = isFullscreenActive();
  const gameBtn = document.getElementById('btn-fullscreen-toggle');
  if (gameBtn) {
    gameBtn.innerHTML = active ? '🗗 Exit Full' : '⛶ Fullscreen';
    gameBtn.title = active ? 'Exit Fullscreen Mode' : 'Enter Fullscreen Mode';
  }
  const menuBtn = document.getElementById('btn-fullscreen-toggle-menu');
  if (menuBtn) {
    menuBtn.innerHTML = active ? '<span>🗗</span><span>Exit Full</span>' : '<span>⛶</span><span>Fullscreen</span>';
    menuBtn.title = active ? 'Exit Fullscreen Mode' : 'Enter Fullscreen Mode';
  }
  const bannerBtn = document.querySelector('#mobile-orientation-banner .mgb-action-btn');
  if (bannerBtn) {
    bannerBtn.innerHTML = active ? '<span>🗗</span><span>Exit Full</span>' : '<span>⛶</span><span>Fullscreen</span>';
    bannerBtn.title = active ? 'Exit Fullscreen Mode' : 'Enter Fullscreen Mode';
  }
}

['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach(evt => {
  document.addEventListener(evt, updateFullscreenBtn);
});
window.addEventListener('message', (ev) => {
  if (ev.data && ev.data.type === 'LOREFALL_FULLSCREEN_CHANGED') {
    setTimeout(updateFullscreenBtn, 80);
  }
});
let toastTimeout = null;
function showToast(m) {
  const t = document.getElementById('notification-banner');
  t.innerText = m;
  t.style.display = 'block';
  
  if (toastTimeout) clearTimeout(toastTimeout);
  
  // Trigger pop-in animation
  setTimeout(() => {
    t.style.transform = 'translate(-50%, -50%) scale(1)';
    t.style.opacity = '1';
  }, 10);

  // Pop-out and hide
  toastTimeout = setTimeout(() => {
    t.style.transform = 'translate(-50%, -50%) scale(0.8)';
    t.style.opacity = '0';
    setTimeout(() => { t.style.display = 'none'; }, 300);
  }, 1800);
}
function showModal(t, bHTML, acts) { document.getElementById('modal-title').innerText = t; document.getElementById('modal-body').innerHTML = bHTML; const c = document.getElementById('modal-actions'); c.innerHTML = ""; acts.forEach(a => { const b = document.createElement('button'); b.className = 'btn btn-primary'; b.innerText = a.text; b.onclick = a.action; c.appendChild(b); }); document.getElementById('game-modal').classList.add('active'); }
function closeModal() {
    document.getElementById('game-modal').classList.remove('active');
    if (typeof updateTutorialUI === 'function' && typeof tutorialState !== 'undefined' && tutorialState.active) {
        setTimeout(updateTutorialUI, 40);
    }
}
window.drawSpecificCard = function(pIdx, cardIdx) {
    closeModal();
    const p = gameState.players[pIdx];
    if (p.hand.length >= 10) { showToast("Hand limit (10) reached!"); return; }
    const c = p.deck.splice(cardIdx, 1)[0];
    p.hand.push(c);
    addLogEntry(`[TEST MODE] ${p.name} pulled <strong>${c.name}</strong> from their deck.`);
    renderAll();
};

function showDeckInspect(pIdx) { 
    if (gameState.gameMode !== "TEST") return;
    const targetIdx = (gameState.gameMode === "TEST" && pIdx === 0 && gameState.activePlayerIndex === 1) ? 1 : pIdx;
    const p = gameState.players[targetIdx]; 
    if (!p) return;
    let html = `<ul style="max-height:240px; overflow-y:auto; padding-left:16px;">`;
    html += p.deck.map((c, i) => `<li style="cursor:pointer; color:var(--mana); margin-bottom:6px; font-weight:bold; border-bottom:1px solid #1e293b; padding-bottom:4px;" onclick="drawSpecificCard(${targetIdx}, ${i})">+ Pull: ${c.name}</li>`).join("");
    html += `</ul>`;
    showModal(`Loot Deck — ${p.name} (Test Mode)`, html, [{ text: "Close", action: closeModal }]); 
}

function showDiscardInspect(pIdx) {
  const targetIdx = (gameState.gameMode === "TEST" && pIdx === 0 && gameState.activePlayerIndex === 1) ? 1 : pIdx;
  const p = gameState.players[targetIdx];
  if (!p) return;
  const pile = p.discard || [];
  let html = '';
  if (pile.length === 0) {
    html = `<div style="text-align:center; color:#94a3b8; padding:32px 12px; font-size:0.95rem;">
      <div style="font-size:2.2rem; margin-bottom:8px;">🗑️</div>
      The discard pile is currently empty.
    </div>`;
  } else {
    html = `<div style="max-height:360px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding-right:4px;">`;
    // Show newest first (reverse of discard array)
    const reversed = [...pile].map((c, origIdx) => ({ card: c, origIdx })).reverse();
    reversed.forEach(({ card, origIdx }) => {
      const artUrl = getCardArtUrl(card);
      const safeName = (card.name || '').replace(/'/g, "\\'");
      const rarityColor = card.rarity === 'Legendary' ? '#f59e0b' : (card.rarity === 'Rare' ? '#38bdf8' : (card.rarity === 'Uncommon' ? '#10b981' : '#cbd5e1'));
      const costBadge = card.manaCost !== undefined ? `<span style="background:rgba(56,189,248,0.2); border:1px solid #38bdf8; color:#38bdf8; padding:1px 6px; border-radius:4px; font-size:0.75rem;">${card.manaCost} Mana</span>` : (card.goldCost !== undefined ? `<span style="background:rgba(245,158,11,0.2); border:1px solid #f59e0b; color:#f59e0b; padding:1px 6px; border-radius:4px; font-size:0.75rem;">${card.goldCost} Gold</span>` : '');
      const typeBadge = `<span style="background:rgba(148,163,184,0.15); border:1px solid #64748b; color:#e2e8f0; padding:1px 6px; border-radius:4px; font-size:0.75rem;">${card.type || 'Card'}</span>`;
      const desc = (card.abilities || card.description || '').replace(/<[^>]*>/g, '');

      html += `
        <div style="display:flex; align-items:center; gap:12px; background:#0f172a; border:1px solid #334155; border-radius:8px; padding:8px 12px; transition:border-color 0.2s;">
          <img src="${artUrl}" alt="${safeName}" loading="lazy" decoding="async" onerror="handleCardArtError('${safeName}', this)" style="width:38px; height:52px; object-fit:cover; border-radius:4px; border:1px solid #475569; flex-shrink:0;">
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-weight:700; color:${rarityColor}; font-size:0.95rem;">${card.name}</span>
              ${costBadge}
              ${typeBadge}
            </div>
            <div style="font-size:0.75rem; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
              ${desc}
            </div>
          </div>
          <button class="btn btn-secondary" style="padding:4px 10px; font-size:0.75rem; flex-shrink:0;" onclick="closeModal(); openCardDetail(${pIdx}, 'discard', ${origIdx})">Inspect</button>
        </div>
      `;
    });
    html += `</div>`;
  }
  showModal(`${p.name}'s Discard Pile (${pile.length} Cards)`, html, [{ text: "Close", action: closeModal }]);
}

function showTokenInspect(pIdx) {
  const targetIdx = (gameState.gameMode === "TEST" && pIdx === 0 && gameState.activePlayerIndex === 1) ? 1 : pIdx;
  const p = gameState.players[targetIdx];
  if (!p) return;
  const tokens = p.tokens || [];
  let html = '';
  if (tokens.length === 0) {
    html = `<div style="text-align:center; color:#94a3b8; padding:32px 12px; font-size:0.95rem;">
      <div style="font-size:2.2rem; margin-bottom:8px;">🪙</div>
      No associated tokens found for this deck.
    </div>`;
  } else {
    html = `<div style="max-height:360px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding-right:4px;">`;
    tokens.forEach((card, idx) => {
      const artUrl = getCardArtUrl(card);
      const safeName = (card.name || card["Card Name"] || '').replace(/'/g, "\\'");
      const desc = (card.abilities || card.description || card["Abilities"] || '').replace(/<[^>]*>/g, '');
      const statLine = `${card.power !== undefined ? `⚔️ ${card.power} ` : ''}${card.attack ? `(${card.attack}) ` : ''}❤️ ${card.health || card.maxHealth || 3} 🏃 Dex ${card.dexterity !== undefined ? card.dexterity : 1}`;

      const isTestMode = gameState.gameMode === "TEST";
      const summonBtn = isTestMode ? `<button class="btn btn-primary" style="padding:4px 10px; font-size:0.75rem; flex-shrink:0;" onclick="closeModal(); spawnToken(gameState.players[${targetIdx}], '${safeName}', true);">Summon</button>` : '';

      html += `
        <div style="display:flex; align-items:center; gap:12px; background:#0f172a; border:1px solid #334155; border-radius:8px; padding:8px 12px; transition:border-color 0.2s;">
          <img src="${artUrl}" alt="${safeName}" loading="lazy" decoding="async" onerror="handleCardArtError('${safeName}', this)" style="width:38px; height:52px; object-fit:cover; border-radius:4px; border:1px solid #475569; flex-shrink:0;">
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-weight:700; color:#fbbf24; font-size:0.95rem;">${card.name || card["Card Name"]}</span>
              <span style="background:rgba(245,158,11,0.2); border:1px solid #f59e0b; color:#fef08a; padding:1px 6px; border-radius:4px; font-size:0.75rem;">Token Ally</span>
              <span style="font-size:0.75rem; color:#94a3b8; font-weight:600;">${statLine}</span>
            </div>
            <div style="font-size:0.75rem; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
              ${desc}
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-shrink:0;">
            ${summonBtn}
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }
  showModal(`${p.name}'s Tokens (${tokens.length})`, html, [{ text: "Close", action: closeModal }]);
}

function addLogEntry(text, fromNetwork = false) { 
  const p = document.getElementById('log-entries'); 
  const d = document.createElement('div'); 
  d.className = 'log-entry'; 
  d.innerHTML = text; 
  p.appendChild(d); 
  document.getElementById('combat-log-box').scrollTop = p.scrollHeight; 

  if (onlineSession.active && !fromNetwork) {
    sendOnlineBroadcast({ type: 'UI_LOG', text });
  }
}

function updatePhaseTracker() {
  const current = PHASES[gameState.currentPhaseIndex];
  ['mana', 'cmd', 'combat', 'end'].forEach(p => { const el = document.getElementById('phase-step-' + p); if (el) el.classList.toggle('active', current === p.toUpperCase() || (current === "COMMAND" && p === "cmd")); });

  const tradeBtn = document.getElementById('btn-trade');
  if (tradeBtn && gameState && gameState.players) {
    const myIdx = typeof getLocalPlayerIndex === 'function' ? getLocalPlayerIndex() : 0;
    const p = gameState.players[myIdx];
    const isMyTurn = typeof isPlayerActiveTurn === 'function' ? isPlayerActiveTurn(myIdx) : (gameState.activePlayerIndex === myIdx);
    const alreadyTraded = (typeof isTeamsMode === 'function' && isTeamsMode())
      ? Boolean(p && p.tradedThisTurn)
      : Boolean(gameState.tradedThisTurn);
    const hasTradeable = Boolean(p && !p.isAI && !p.isEliminated && Array.isArray(p.hand) && p.hand.some(c => c && c.type !== "Ally" && (c.tradeValue || c.goldCost)));
    const canTradeNow = Boolean(current === "END" && isMyTurn && !alreadyTraded && hasTradeable);
    tradeBtn.classList.toggle('trade-ready', canTradeNow);
  }
}

function updateStrikePips() { for (let s = 1; s <= 3; s++) { const el = document.getElementById("strike-pip-" + s); if (el) el.classList.toggle('filled', s > gameState.strikesUsed); } }

function toggleArenaTopMenu(forceState) {
  const dd = document.getElementById('arena-top-menu-dropdown');
  if (!dd) return;
  const shouldOpen = (forceState !== undefined) ? Boolean(forceState) : !dd.classList.contains('open');
  dd.classList.toggle('open', shouldOpen);
}

function toggleParentHeaderNav() {
  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage({ type: 'LOREFALL_TOGGLE_HEADER' }, '*'); } catch (e) {}
  }
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('arena-top-menu-wrap');
  const dd = document.getElementById('arena-top-menu-dropdown');
  if (dd && dd.classList.contains('open') && wrap && !wrap.contains(e.target)) {
    dd.classList.remove('open');
  }
});

(function initArenaMatchHeaderSync() {
  const gs = document.getElementById('game-screen');
  if (!gs) return;
  let lastInMatch = null;
  const syncParentMatchState = () => {
    const inMatch = gs.classList.contains('active');
    if (inMatch === lastInMatch) return;
    lastInMatch = inMatch;
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage({ type: 'LOREFALL_ARENA_IN_MATCH', inMatch }, '*'); } catch (e) {}
    }
  };
  const obs = new MutationObserver(syncParentMatchState);
  obs.observe(gs, { attributes: true, attributeFilter: ['class'] });
  syncParentMatchState();
})();

