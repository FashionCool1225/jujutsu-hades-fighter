// Main UI Controller: Title Screen, Character Select, Hades Banter Dialogues, Battle HUD, Arcade Mode

import { CHARACTERS, CHARACTER_ORDER, getPreFightBanter } from './data/characters.js';
import { FightingGame } from './game.js';
import { sound } from './audio.js';

const screens = {
  title: document.getElementById('screen-title'),
  select: document.getElementById('screen-select'),
  battle: document.getElementById('screen-battle'),
};

const state = {
  mode: '1p', // '1p' | 'arcade' | '2p'
  difficulty: 'grade1',
  p1Id: 'gojo',
  p2Id: 'sukuna',
  arcadeQueue: [],
  arcadeIndex: 0,
  dialogueLines: [],
  dialogueIdx: 0,
  inBattle: false,
};

const canvas = document.getElementById('battle-canvas');
let cutinTimeout = null;

const game = new FightingGame(canvas, {
  onHudUpdate: updateBattleHud,
  onRoundBanner: showRoundBanner,
  onHideBanner: hideRoundBanner,
  onDomainCutIn: showDomainCutIn,
  onMatchOver: showVictoryScreen,
});

function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle('active', k === name);
  });
  state.inBattle = name === 'battle';
  document.getElementById('btn-pause').classList.toggle('hidden', !state.inBattle);
}

/* ==================== AUDIO & MODAL CONTROLS ==================== */
document.getElementById('btn-bgm').addEventListener('click', (e) => {
  const on = sound.toggleBgm();
  e.currentTarget.textContent = on ? '♪ BGM: 开' : '♪ BGM: 关';
});

document.getElementById('btn-mute').addEventListener('click', (e) => {
  const muted = sound.toggleMute();
  e.currentTarget.textContent = muted ? '🔇 音效: 关' : '🔊 音效: 开';
});

const modalControls = document.getElementById('modal-controls');
function openControlsModal(isPause = false) {
  document.getElementById('modal-title').textContent = isPause ? '战斗暂停 · 操作指南' : '操作指南与战斗机制';
  document.getElementById('btn-modal-quit').classList.toggle('hidden', !isPause);
  modalControls.classList.remove('hidden');
}

function closeControlsModal() {
  modalControls.classList.add('hidden');
  if (state.inBattle && game.paused) {
    game.togglePause();
  }
}

document.getElementById('btn-pause').addEventListener('click', () => {
  if (!state.inBattle) return;
  const paused = game.togglePause();
  if (paused) openControlsModal(true);
  else modalControls.classList.add('hidden');
});

document.getElementById('btn-close-modal').addEventListener('click', closeControlsModal);
document.getElementById('btn-modal-resume').addEventListener('click', closeControlsModal);
document.getElementById('btn-modal-quit').addEventListener('click', () => {
  modalControls.classList.add('hidden');
  game.stop();
  showScreen('select');
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && state.inBattle) {
    const dlgVisible = !document.getElementById('dialogue-overlay').classList.contains('hidden');
    if (dlgVisible) {
      finishDialogueAndStartBattle();
      return;
    }
    const paused = game.togglePause();
    if (paused) openControlsModal(true);
    else modalControls.classList.add('hidden');
  }
});

/* ==================== TITLE SCREEN ==================== */
document.querySelectorAll('#screen-title .hades-btn').forEach((btn) => {
  btn.addEventListener('mouseenter', () => sound.playUiHover());
  btn.addEventListener('click', () => {
    sound.playUiConfirm();
    sound.startBgm();
    const act = btn.dataset.action;
    if (act === 'open-controls') {
      openControlsModal(false);
      return;
    }
    if (act === 'mode-1p') state.mode = '1p';
    else if (act === 'mode-arcade') state.mode = 'arcade';
    else if (act === 'mode-2p') state.mode = '2p';
    openCharacterSelect();
  });
});

/* ==================== CHARACTER SELECT ==================== */
function openCharacterSelect() {
  const titleEl = document.getElementById('select-mode-title');
  const subEl = document.getElementById('select-mode-sub');
  const diffWrap = document.getElementById('difficulty-wrap');
  const p2Tag = document.getElementById('p2-slot-tag');
  const hint = document.getElementById('select-turn-hint');

  if (state.mode === '2p') {
    titleEl.textContent = '本地双人 · 正邪对决';
    subEl.textContent = '两位玩家各选一名角色，同屏一决胜负';
    diffWrap.classList.add('hidden');
    p2Tag.textContent = 'PLAYER 2 · 对手';
    hint.textContent = '使用卡片下方 [P1] / [P2] 按钮自由搭配正反派阵营';
  } else if (state.mode === 'arcade') {
    titleEl.textContent = '涉谷连战 · 街机模式';
    subEl.textContent = '选择正派挑战全部反派，或化身反派横扫咒术高专！';
    diffWrap.classList.remove('hidden');
    p2Tag.textContent = 'BOSS 1 · 首战宿敌';
    hint.textContent = '点击任意角色作为 P1，系统自动匹配敌对阵营连战！';
  } else {
    titleEl.textContent = '正邪单挑 · 1P VS AI';
    subEl.textContent = '正派 咒术高专 VS 反派 咒灵阵营';
    diffWrap.classList.remove('hidden');
    p2Tag.textContent = 'OPPONENT · AI 宿敌';
    hint.textContent = '点击角色卡设为 P1，或点击 [P2] 指定任意 AI 宿敌';
  }

  renderRoster();
  updateSelectPreviews();
  showScreen('select');
}

document.getElementById('btn-back-title').addEventListener('click', () => {
  sound.playUiConfirm();
  showScreen('title');
});

document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playUiHover();
    state.difficulty = btn.dataset.diff;
    document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

function renderRoster() {
  const heroesEl = document.getElementById('roster-heroes');
  const villainsEl = document.getElementById('roster-villains');
  heroesEl.innerHTML = '';
  villainsEl.innerHTML = '';

  CHARACTER_ORDER.forEach((id) => {
    const ch = CHARACTERS[id];
    const tile = document.createElement('div');
    tile.className = 'roster-tile';
    if (state.p1Id === id) tile.classList.add('selected-p1');
    if (state.p2Id === id) tile.classList.add('selected-p2');

    tile.innerHTML = `
      <img src="${ch.portrait}" alt="${ch.name}" />
      <div class="roster-tile-foot">
        <span class="roster-tile-name">${ch.name}</span>
        <div class="roster-tile-btns">
          <button class="pick-pill p1" data-slot="p1">P1</button>
          <button class="pick-pill p2" data-slot="p2">P2</button>
        </div>
      </div>
    `;

    tile.addEventListener('mouseenter', () => sound.playUiHover());
    tile.addEventListener('click', (e) => {
      const pill = e.target.closest('.pick-pill');
      sound.playUiConfirm();
      if (pill && pill.dataset.slot === 'p2' && state.mode !== 'arcade') {
        state.p2Id = id;
      } else {
        state.p1Id = id;
        // Automatically pair opposing faction for authentic Hero vs Villain clash!
        if (state.mode === 'arcade' || CHARACTERS[state.p2Id].faction === ch.faction) {
          state.p2Id = ch.faction === 'hero' ? 'mahito' : 'yuji';
          if (state.mode !== 'arcade') {
            state.p2Id = ch.faction === 'hero' ? 'sukuna' : 'gojo';
          }
        }
      }
      renderRoster();
      updateSelectPreviews();
    });

    if (ch.faction === 'hero') heroesEl.appendChild(tile);
    else villainsEl.appendChild(tile);
  });
}

function updateSelectPreviews() {
  const fillCard = (prefix, charId, wantFace) => {
    const ch = CHARACTERS[charId];
    const imgEl = document.getElementById(`${prefix}-preview-img`);
    imgEl.src = ch.portrait;
    const shouldFlip = ch.portraitFacing && ch.portraitFacing !== wantFace;
    imgEl.style.transform = shouldFlip ? 'scaleX(-1)' : '';
    document.getElementById(`${prefix}-faction`).textContent = ch.factionLabel;
    document.getElementById(`${prefix}-name`).textContent = ch.name;
    document.getElementById(`${prefix}-title`).textContent = ch.title;
    const skillsBox = document.getElementById(`${prefix}-skills`);
    skillsBox.innerHTML = `
      <div class="skill-row">
        <strong>[${ch.skills.special1.key}] ${ch.skills.special1.name}</strong>
        <span>${ch.skills.special1.desc}</span>
      </div>
      <div class="skill-row">
        <strong>[${ch.skills.special2.key}] ${ch.skills.special2.name}</strong>
        <span>${ch.skills.special2.desc}</span>
      </div>
      <div class="skill-row">
        <strong>[${ch.skills.ultimate.key}] ${ch.skills.ultimate.name}</strong>
        <span>${ch.skills.ultimate.desc}</span>
      </div>
    `;
  };
  fillCard('p1', state.p1Id, 'right');
  fillCard('p2', state.p2Id, 'left');
}

document.getElementById('btn-start-fight').addEventListener('click', () => {
  sound.playUiConfirm();
  if (state.mode === 'arcade') {
    const p1Faction = CHARACTERS[state.p1Id].faction;
    state.arcadeQueue = p1Faction === 'hero' ? ['mahito', 'sukuna'] : ['yuji', 'gojo'];
    state.arcadeIndex = 0;
    state.p2Id = state.arcadeQueue[0];
  }
  launchMatchWithDialogue();
});

/* ==================== HADES PRE-FIGHT DIALOGUE ==================== */
const dlgOverlay = document.getElementById('dialogue-overlay');

function launchMatchWithDialogue() {
  showScreen('battle');
  document.getElementById('victory-overlay').classList.add('hidden');
  document.getElementById('domain-cutin').classList.add('hidden');
  document.getElementById('round-banner').classList.add('hidden');

  const arcadeLabel = document.getElementById('hud-arcade-stage');
  if (state.mode === 'arcade') {
    arcadeLabel.textContent = `涉谷连战 ${state.arcadeIndex + 1}/${state.arcadeQueue.length}`;
    arcadeLabel.classList.remove('hidden');
  } else {
    arcadeLabel.classList.add('hidden');
  }

  // Update controls hint strip for 1P vs 2P
  const strip = document.getElementById('battle-controls-strip');
  strip.textContent =
    state.mode === '2p'
      ? 'P1: WASD+J/K/L+U/I/O  |  P2: 方向键+Num1/2/3(或N/M/,)+Num4/5/6(或B/V/.)'
      : 'P1: [A/D] 移动 · [W] 跳跃 · [S] 防御/弹反 · [J] 轻击三连 · [K] 重击 · [L] 瞬步 · [U/I] 术式 · [O/Space] 领域展开';

  // Render static backdrop behind dialogue by previewing the stage
  game.resize();
  game.previewStage(state.p1Id, state.p2Id);
  const c1 = CHARACTERS[state.p1Id];
  const c2 = CHARACTERS[state.p2Id];
  const dlgLeft = document.getElementById('dlg-left-img');
  const dlgRight = document.getElementById('dlg-right-img');
  dlgLeft.src = c1.portrait;
  dlgRight.src = c2.portrait;
  dlgLeft.classList.toggle('flip-x', c1.portraitFacing === 'left');
  dlgRight.classList.toggle('flip-x', c2.portraitFacing === 'right');

  state.dialogueLines = getPreFightBanter(state.p1Id, state.p2Id);
  state.dialogueIdx = 0;
  dlgOverlay.classList.remove('hidden');
  renderDialogueLine();
}

function renderDialogueLine() {
  const line = state.dialogueLines[state.dialogueIdx];
  if (!line) {
    finishDialogueAndStartBattle();
    return;
  }
  const ch = CHARACTERS[line.speaker];
  document.getElementById('dlg-speaker').textContent = ch.name;
  document.getElementById('dlg-faction').textContent = ch.factionLabel;
  document.getElementById('dlg-text').textContent = line.text;

  document.getElementById('dlg-left-img').classList.toggle('speaking', line.side === 'left');
  document.getElementById('dlg-right-img').classList.toggle('speaking', line.side === 'right');
}

function advanceDialogue() {
  if (dlgOverlay.classList.contains('hidden')) return;
  sound.playUiHover();
  state.dialogueIdx++;
  if (state.dialogueIdx >= state.dialogueLines.length) {
    finishDialogueAndStartBattle();
  } else {
    renderDialogueLine();
  }
}

function finishDialogueAndStartBattle() {
  dlgOverlay.classList.add('hidden');
  sound.playUiConfirm();
  game.startMatch({
    mode: state.mode,
    p1Id: state.p1Id,
    p2Id: state.p2Id,
    difficulty: state.difficulty,
  });
}

dlgOverlay.addEventListener('click', (e) => {
  if (e.target.id === 'btn-skip-dlg') {
    finishDialogueAndStartBattle();
  } else {
    advanceDialogue();
  }
});

window.addEventListener('keydown', (e) => {
  if (!dlgOverlay.classList.contains('hidden') && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    advanceDialogue();
  }
});

/* ==================== BATTLE HUD & CUT-INS ==================== */
function updateBattleHud(snap) {
  document.getElementById('hud-round').textContent = `第 ${snap.roundNumber} 回合`;
  document.getElementById('hud-timer').textContent = String(snap.roundTimer).padStart(2, '0');

  [0, 1].forEach((idx) => {
    const prefix = idx === 0 ? 'hud-p1' : 'hud-p2';
    const f = snap.fighters[idx];
    const imgEl = document.getElementById(`${prefix}-img`);
    imgEl.src = f.portrait;
    const chCfg = CHARACTERS[f.charId];
    const wantFace = idx === 0 ? 'right' : 'left';
    imgEl.style.transform = chCfg.portraitFacing && chCfg.portraitFacing !== wantFace ? 'scaleX(-1)' : '';
    document.getElementById(`${prefix}-name`).textContent = f.name;

    const hpPct = Math.max(0, (f.hp / f.maxHp) * 100);
    const trailPct = Math.max(0, (f.displayHp / f.maxHp) * 100);
    document.getElementById(`${prefix}-hp`).style.width = `${hpPct}%`;
    document.getElementById(`${prefix}-hp-trail`).style.width = `${trailPct}%`;

    const enPct = Math.min(100, Math.max(0, f.energy));
    const enFill = document.getElementById(`${prefix}-energy`);
    enFill.style.width = `${enPct}%`;
    enFill.classList.toggle('full', enPct >= 100);
    document.getElementById(`${prefix}-energy-text`).textContent =
      enPct >= 100 ? '★ 领域展开就绪 [O/Space]' : `咒力 ${Math.floor(enPct)}%`;

    // Round Win Gems
    const gems = document.querySelectorAll(`#${prefix}-wins .gem`);
    gems.forEach((g, gIdx) => g.classList.toggle('won', gIdx < snap.wins[idx]));

    // Skill Ready Pills
    const skillsEl = document.getElementById(`${prefix}-skills`);
    skillsEl.innerHTML = `
      <span class="skill-pill ${f.sp1Ready ? 'ready' : ''}">[U] ${f.skills.special1.name}</span>
      <span class="skill-pill ${f.sp2Ready ? 'ready' : ''}">[I] ${f.skills.special2.name}</span>
      <span class="skill-pill ${f.ultReady ? 'ult-ready' : ''}">[O] 领域</span>
    `;

    // Combo Counter
    const comboEl = document.getElementById(`${prefix}-combo`);
    if (f.comboDealt >= 2) {
      comboEl.textContent = `${f.comboDealt} HITS!`;
      comboEl.classList.remove('hidden');
    } else {
      comboEl.classList.add('hidden');
    }
  });
}

function showRoundBanner(title, sub) {
  document.getElementById('banner-title').textContent = title;
  document.getElementById('banner-sub').textContent = sub;
  document.getElementById('round-banner').classList.remove('hidden');
}

function hideRoundBanner() {
  document.getElementById('round-banner').classList.add('hidden');
}

function showDomainCutIn(charConfig) {
  const cutin = document.getElementById('domain-cutin');
  document.getElementById('cutin-img').src = charConfig.portrait;
  document.getElementById('cutin-quote').textContent = charConfig.domainQuote;
  document.getElementById('cutin-name').textContent = `${charConfig.name} · ${charConfig.enName}`;
  cutin.classList.remove('hidden');
  if (cutinTimeout) clearTimeout(cutinTimeout);
  cutinTimeout = setTimeout(() => {
    cutin.classList.add('hidden');
  }, 1150);
}

/* ==================== VICTORY & ARCADE PROGRESSION ==================== */
function showVictoryScreen(winnerSlot, winnerFighter) {
  const ch = winnerFighter.config;
  const overlay = document.getElementById('victory-overlay');
  document.getElementById('vic-img').src = ch.portrait;
  document.getElementById('vic-name').textContent = ch.name;
  document.getElementById('vic-quote').textContent = ch.victoryQuote;

  const isArcadeWin =
    state.mode === 'arcade' &&
    winnerSlot === 0 &&
    state.arcadeIndex < state.arcadeQueue.length - 1;

  const isArcadeClear =
    state.mode === 'arcade' &&
    winnerSlot === 0 &&
    state.arcadeIndex === state.arcadeQueue.length - 1;

  document.getElementById('vic-badge').textContent = isArcadeClear
    ? '★ 涉谷连战制霸 · GRAND VICTORY ★'
    : winnerSlot === 0
      ? 'PLAYER 1 胜 利 · VICTORY'
      : state.mode === '2p'
        ? 'PLAYER 2 胜 利 · VICTORY'
        : '宿 敌 获 胜 · DEFEAT';

  document.getElementById('btn-vic-next').classList.toggle('hidden', !isArcadeWin);
  overlay.classList.remove('hidden');
}

document.getElementById('btn-vic-next').addEventListener('click', () => {
  sound.playUiConfirm();
  state.arcadeIndex++;
  state.p2Id = state.arcadeQueue[state.arcadeIndex];
  launchMatchWithDialogue();
});

document.getElementById('btn-vic-rematch').addEventListener('click', () => {
  sound.playUiConfirm();
  document.getElementById('victory-overlay').classList.add('hidden');
  game.startMatch({
    mode: state.mode,
    p1Id: state.p1Id,
    p2Id: state.p2Id,
    difficulty: state.difficulty,
  });
});

document.getElementById('btn-vic-select').addEventListener('click', () => {
  sound.playUiConfirm();
  game.stop();
  document.getElementById('victory-overlay').classList.add('hidden');
  openCharacterSelect();
});

document.getElementById('btn-vic-title').addEventListener('click', () => {
  sound.playUiConfirm();
  game.stop();
  document.getElementById('victory-overlay').classList.add('hidden');
  showScreen('title');
});
