import { emit, on, state } from '../core/state.js';

const lights = { AMBER: '暖琥珀', PARTY: '彩灯派对', DEEP_BLUE: '深空蓝' };
const presets = Object.keys(lights);
const chromeIdleMs = 3000;
const hintDurationMs = 4000;

const icons = {
  gravity: '<ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-32 12 12)"/><circle cx="12" cy="12" r="2"/>',
  preview: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z"/><path class="sound-on" d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/><path class="sound-off" d="m16 9 5 6m0-6-5 6"/>',
  settings: '<path d="m10 3-.6 2.2-1.8 1L5.4 5.6 3.5 9l1.6 1.6v2.8L3.5 15l1.9 3.4 2.2-.6 1.8 1L10 21h4l.6-2.2 1.8-1 2.2.6 1.9-3.4-1.6-1.6v-2.8L20.5 9l-1.9-3.4-2.2.6-1.8-1L14 3z"/><circle cx="12" cy="12" r="3"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
}

const styles = `
  #artemis-interface {
    --ink: #f7f3ee;
    --muted: #c3bac0;
    --amber: #ffca91;
    --rose: #e88ca5;
    --line: rgba(227, 235, 255, 0.14);
    position: fixed;
    inset: 0;
    z-index: 1;
    color: var(--ink);
    font: 14px/1.5 "Segoe UI", "Microsoft YaHei UI", system-ui, sans-serif;
    pointer-events: none;
  }
  #artemis-interface *, #artemis-interface *::before, #artemis-interface *::after {
    box-sizing: border-box;
  }
  #artemis-interface [hidden] { display: none; }
  .artemis-preview-fade {
    position: absolute;
    inset: 0;
    z-index: 4;
    pointer-events: none;
    background: #080710;
    opacity: 0;
  }
  #artemis-interface[data-preview="false"] .artemis-preview-fade {
    transition: opacity 150ms ease-out;
  }
  #artemis-interface button {
    font: inherit;
    cursor: pointer;
    color: inherit;
  }
  #artemis-interface :focus-visible {
    outline: 2px solid var(--amber);
    outline-offset: 3px;
  }
  .artemis-welcome {
    position: absolute;
    inset: 0;
    display: grid;
    align-items: center;
    padding: clamp(22px, 7vw, 116px);
    background: linear-gradient(90deg, rgba(9, 11, 18, 0.87), rgba(11, 14, 24, 0.18));
    backdrop-filter: blur(7px);
    opacity: 1;
    transition: opacity 360ms ease;
    pointer-events: auto;
    overflow: auto;
  }
  .artemis-welcome.is-leaving { opacity: 0; pointer-events: none; }
  .artemis-card {
    width: min(100%, 560px);
    padding: clamp(26px, 4vw, 55px);
    border: 1px solid var(--line);
    border-radius: 24px;
    background: linear-gradient(145deg, rgba(26, 24, 32, 0.92), rgba(11, 17, 28, 0.75));
    box-shadow: 0 25px 90px rgba(2, 5, 11, 0.44);
  }
  .artemis-card h1 {
    margin: 0;
    font-size: clamp(29px, 5.1vw, 60px);
    line-height: 1.17;
    font-weight: 680;
    letter-spacing: 0.02em;
  }
  .artemis-card h1 span {
    display: block;
    color: var(--rose);
    font-size: 0.6em;
    font-weight: 540;
    margin-top: 0.3em;
  }
  .artemis-subtitle {
    margin: 16px 0 0;
    color: #d7a6b1;
    font: 500 11px/1.4 Georgia, serif;
    letter-spacing: .18em;
  }
  .artemis-card dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 22px;
    color: var(--muted);
    margin: 28px 0;
    padding-top: 20px;
    border-top: 1px solid var(--line);
    font-size: 13px;
  }
  .artemis-card dt { color: var(--ink); }
  .artemis-card dd { margin: 0; }
  #artemis-interface .artemis-board {
    border: 0;
    border-radius: 10px;
    padding: 11px 31px;
    background: var(--amber);
    color: #24140f;
    font-weight: 700;
    letter-spacing: 0.11em;
  }
  #artemis-interface .artemis-board:hover { background: #ffddb9; }
  .artemis-panel {
    --gutter: clamp(11px, 2vw, 26px);
    position: absolute;
    inset: 0;
  }
  .artemis-gravity-edge {
    position: absolute;
    inset: 0;
    border: 1px solid rgba(151, 218, 255, 0.31);
    border-radius: 10px;
    box-shadow: inset 0 0 24px rgba(91, 180, 252, 0.15), inset 0 0 64px rgba(104, 180, 255, 0.07);
    opacity: 0;
    transition: opacity 650ms ease;
    pointer-events: none;
  }
  .artemis-panel[data-gravity="true"] .artemis-gravity-edge { opacity: 1; }
  .artemis-top {
    position: absolute;
    inset: var(--gutter) var(--gutter) auto;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    opacity: 1;
    transition: opacity 420ms ease;
  }
  .artemis-top[data-dimmed="true"] { opacity: 0.25; }
  .artemis-watermark {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: rgba(250, 247, 244, 0.65);
    font: 350 12px/1.3 "Segoe UI", "Microsoft YaHei UI", system-ui, sans-serif;
    letter-spacing: 0.035em;
    text-shadow: 0 1px 5px rgba(0, 0, 0, 0.36);
    white-space: nowrap;
  }
  .artemis-state-dot {
    width: 4px;
    height: 4px;
    flex: 0 0 4px;
    border-radius: 50%;
    background: var(--rose);
    box-shadow: 0 0 5px rgba(232, 140, 165, .53);
  }
  .artemis-state-dot[data-state="space"] {
    background: #d9a3b7;
    box-shadow: 0 0 6px rgba(217, 163, 183, .54);
  }
  .artemis-state-dot[data-state="gravity"] {
    background: #efb6c3;
    box-shadow: 0 0 8px rgba(232, 140, 165, .70);
  }
  .artemis-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .artemis-tools { position: relative; }
  .artemis-icons {
    display: flex;
    gap: 7px;
    pointer-events: auto;
  }
  #artemis-interface .artemis-icon {
    position: relative;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 50%;
    background: rgba(12, 14, 20, 0.28);
    backdrop-filter: blur(8px);
    color: rgba(246, 246, 250, 0.72);
    transition: color 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
  }
  #artemis-interface .artemis-icon:hover,
  #artemis-interface .artemis-icon:focus-visible,
  #artemis-interface .artemis-icon[aria-expanded="true"] {
    color: #fff;
    border-color: rgba(227, 235, 255, 0.38);
  }
  #artemis-interface .artemis-icon[data-action="gravity"][aria-pressed="true"] {
    color: #c9eaff;
    border-color: rgba(154, 213, 255, 0.48);
    box-shadow: 0 0 11px rgba(126, 200, 255, 0.25);
  }
  #artemis-interface .artemis-icon[data-action="preview"][aria-pressed="true"] {
    color: #eab3c0;
    border-color: rgba(232, 140, 165, 0.50);
    box-shadow: 0 0 10px rgba(232, 140, 165, 0.22);
  }
  .artemis-panel[data-preview="true"] .artemis-reticle,
  .artemis-panel[data-preview="true"] .artemis-action-hint { display: none; }
  .artemis-icon svg {
    width: 15px;
    height: 15px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.45;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .artemis-icon .sound-off,
  .artemis-icon[aria-pressed="true"] .sound-on { display: none; }
  .artemis-icon[aria-pressed="true"] .sound-off { display: inline; }
  .artemis-tooltip {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 1;
    padding: 4px 7px;
    border-radius: 5px;
    background: rgba(14, 17, 25, 0.86);
    color: var(--ink);
    font-size: 11px;
    opacity: 0;
    visibility: hidden;
    white-space: nowrap;
    pointer-events: none;
    transition: opacity 140ms ease, visibility 140ms;
  }
  .artemis-icon:focus-visible .artemis-tooltip { opacity: 1; visibility: visible; }
  @media (hover: hover) {
    .artemis-icon:hover .artemis-tooltip { opacity: 1; visibility: visible; }
  }
  .artemis-tools[data-open="true"] .artemis-tooltip { visibility: hidden; }
  .artemis-drawer {
    position: absolute;
    top: calc(100% + 9px);
    right: 0;
    width: min(278px, calc(100vw - 2 * var(--gutter)));
    max-height: calc(100dvh - 72px);
    overflow: auto;
    scrollbar-width: thin;
    padding: 12px;
    border: 1px solid var(--line);
    border-radius: 13px;
    background: rgba(15, 18, 27, 0.72);
    backdrop-filter: blur(18px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
    opacity: 0;
    visibility: hidden;
    transform: translateY(-5px);
    transition: opacity 220ms ease, transform 220ms ease, visibility 220ms;
  }
  .artemis-tools[data-open="true"] .artemis-drawer {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
    pointer-events: auto;
  }
  .artemis-controls { display: grid; gap: 4px; }
  #artemis-interface .artemis-control {
    width: 100%;
    min-height: 30px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 7px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--ink);
    font-size: 12px;
    text-align: left;
  }
  #artemis-interface .artemis-control:hover,
  #artemis-interface .artemis-shots button:hover { background: rgba(211, 225, 254, 0.10); }
  .artemis-control > :last-child { color: #c3d2e5; }
  .artemis-shots {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
    padding: 3px 0;
  }
  #artemis-interface .artemis-shots button {
    min-height: 28px;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: transparent;
    font-size: 11px;
    white-space: nowrap;
  }
  .artemis-drawer kbd {
    color: #c3d2e5;
    font: 10px ui-monospace, monospace;
  }
  .artemis-drawer output {
    padding: 2px 7px;
    color: #c3d2e5;
    font: 11px ui-monospace, monospace;
  }
  .artemis-sensitivity {
    display: grid;
    gap: 5px;
    padding: 6px 7px;
    font-size: 12px;
  }
  .artemis-sensitivity input { width: 100%; margin: 0; accent-color: #b7d7ff; }
  .artemis-keys {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 10px;
    margin: 7px 0 0;
    padding: 9px 7px 0;
    border-top: 1px solid var(--line);
    color: #c6ccd8;
    font-size: 11px;
  }
  .artemis-keys dd { margin: 0; }
  .artemis-reticle {
    position: absolute;
    left: 50%;
    top: 50%;
    display: grid;
    justify-items: center;
    transform: translate(-50%, -50%);
  }
  .artemis-reticle[hidden] { display: none; }
  .artemis-reticle::before {
    content: "";
    width: 4px;
    height: 4px;
    background: rgba(255, 245, 231, 0.48);
    border-radius: 50%;
    box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
    transition: transform 160ms ease, background 160ms ease;
  }
  .artemis-reticle::after {
    content: "";
    position: absolute;
    width: 16px;
    height: 16px;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background:
      linear-gradient(currentColor, currentColor) center top / 1px 4px no-repeat,
      linear-gradient(currentColor, currentColor) center bottom / 1px 4px no-repeat,
      linear-gradient(currentColor, currentColor) left center / 4px 1px no-repeat,
      linear-gradient(currentColor, currentColor) right center / 4px 1px no-repeat;
    color: rgba(255, 245, 231, 0.6);
  }
  .artemis-reticle[data-target="true"]::before { transform: scale(2); background: var(--rose); }
  .artemis-action-hint {
    position: absolute;
    left: clamp(min(118px, 50%), var(--hint-x, 50%), max(50%, calc(100% - 118px)));
    top: clamp(16px, calc(var(--hint-y, 50%) + 23px), calc(100% - 55px));
    width: max-content;
    max-width: min(222px, calc(100% - 24px));
    padding: 6px 10px;
    border: 1px solid rgba(235, 190, 174, .27);
    border-radius: 8px;
    background: rgba(16, 13, 19, .75);
    color: #f4dbcc;
    text-align: center;
    font-size: 12px;
    opacity: 0;
    transform: translate(-50%, 3px);
    transition: opacity 120ms ease, transform 120ms ease;
    pointer-events: none;
  }
  .artemis-action-hint[data-visible="true"] {
    opacity: 1;
    transform: translate(-50%, 0);
  }
  .artemis-shortcuts {
    position: absolute;
    bottom: max(var(--gutter), env(safe-area-inset-bottom));
    left: 50%;
    transform: translateX(-50%);
    width: max-content;
    max-width: calc(100% - var(--gutter) * 2);
    margin: 0;
    color: rgba(248, 244, 240, 0.55);
    font-size: 11px;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.42);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: opacity 550ms ease;
  }
  .artemis-shortcuts[data-expired="true"] { opacity: 0; }
  .artemis-track {
    position: absolute;
    bottom: calc(max(var(--gutter), env(safe-area-inset-bottom)) + 28px);
    left: 50%;
    transform: translate(-50%, 5px);
    max-width: calc(100% - var(--gutter) * 2);
    margin: 0;
    color: var(--amber);
    font-size: 13px;
    text-align: center;
    text-shadow: 0 1px 6px #100c07;
    overflow-wrap: anywhere;
    opacity: 0;
    transition: opacity 250ms ease, transform 250ms ease;
  }
  .artemis-track.is-visible { opacity: 1; transform: translate(-50%, 0); }
  .artemis-gift {
    position: absolute;
    bottom: calc(max(var(--gutter), env(safe-area-inset-bottom)) + 63px);
    left: 50%;
    transform: translate(-50%, 9px);
    width: min(370px, calc(100% - var(--gutter) * 2));
    padding: 12px 19px;
    border: 1px solid rgba(240, 186, 117, 0.25);
    border-radius: 12px;
    background: rgba(25, 18, 19, 0.69);
    backdrop-filter: blur(12px);
    box-shadow: 0 5px 24px rgba(16, 10, 11, 0.24);
    text-align: center;
    opacity: 0;
    visibility: hidden;
    transition: opacity 380ms ease, transform 380ms ease, visibility 0s linear 380ms;
  }
  .artemis-gift.is-visible {
    opacity: 1;
    visibility: visible;
    transform: translate(-50%, 0);
    transition-delay: 0s;
  }
  .artemis-gift strong {
    color: var(--amber);
    font-size: 15px;
    letter-spacing: 0.08em;
    overflow-wrap: anywhere;
  }
  .artemis-gift p {
    margin: 4px 0 0;
    color: #efe1d5;
    font-size: 12px;
    overflow-wrap: anywhere;
  }
  @media (max-width: 480px) {
    .artemis-welcome {
      align-items: end;
      background: linear-gradient(0deg, rgba(9, 11, 18, 0.82), rgba(11, 14, 24, 0.16));
    }
    .artemis-card dl { gap: 6px 13px; margin-block: 20px; padding-top: 14px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .artemis-welcome, .artemis-top, .artemis-icon, .artemis-tooltip, .artemis-gravity-edge,
    .artemis-drawer, .artemis-shortcuts, .artemis-track, .artemis-gift, .artemis-action-hint, .artemis-reticle::before {
      transition-duration: 0.01ms;
      transition-delay: 0s;
    }
  }
`;

export function createHud({ captureScreenshot }) {
  const style = document.createElement('style');
  style.textContent = styles;
  document.head.append(style);

  const root = document.createElement('div');
  root.id = 'artemis-interface';
  root.innerHTML = `
    <section class="artemis-welcome" role="dialog" aria-modal="true" aria-labelledby="artemis-title">
      <div class="artemis-card">
        <h1 id="artemis-title">万里阳光号 <span>· 幽灵公主圣诞舱</span></h1>
        <p class="artemis-subtitle">GRAND LINE · HORO HORO XMAS</p>
        <dl aria-label="操作图例">
          <dt>移动 / 舱内冲刺</dt><dd>WASD / Shift</dd>
          <dt>转头 / 交互</dt><dd>按住左键拖动 / 左键单击</dd>
          <dt>切换锁鼠</dt><dd>F</dd>
          <dt>出舱 / 回舱</dt><dd>向前经过舷窗 / R</dd>
          <dt>深空升降 / 横滚</dt><dd>空格、Shift / Q、C</dd>
          <dt>预设机位</dt><dd>1、2、3</dd>
          <dt>自动预览</dt><dd>P</dd>
          <dt>纯净拍照</dt><dd>H</dd>
        </dl>
        <button class="artemis-board" type="button">登船</button>
      </div>
    </section>
    <div class="artemis-panel" hidden>
      <div class="artemis-gravity-edge" aria-hidden="true"></div>
      <div class="artemis-top" data-dimmed="false">
        <div class="artemis-watermark">
          <span class="artemis-state-dot" aria-hidden="true"></span>
          <span>万里阳光号 · 幽灵公主圣诞舱</span>
          <span class="artemis-sr" data-mode role="status"></span>
        </div>
        <div class="artemis-tools" data-open="false">
          <nav class="artemis-icons" aria-label="快捷操作">
            <button class="artemis-icon" type="button" data-action="gravity" aria-label="失重" aria-keyshortcuts="G">
              ${icon('gravity')}<span class="artemis-tooltip" aria-hidden="true">失重 · G</span>
            </button>
            <button class="artemis-icon" type="button" data-action="mute" aria-label="静音">
              ${icon('sound')}<span class="artemis-tooltip" aria-hidden="true">静音</span>
            </button>
            <button class="artemis-icon" type="button" data-action="preview" aria-label="自动预览"
              aria-keyshortcuts="P" aria-pressed="false">
              ${icon('preview')}<span class="artemis-tooltip" aria-hidden="true">自动预览 · P</span>
            </button>
            <button class="artemis-icon" type="button" data-action="drawer" aria-label="控制面板"
              aria-controls="artemis-drawer" aria-expanded="false" aria-keyshortcuts="Tab">
              ${icon('settings')}<span class="artemis-tooltip" aria-hidden="true">控制面板 · Tab</span>
            </button>
          </nav>
          <section class="artemis-drawer" id="artemis-drawer" aria-label="控制面板" inert>
            <div class="artemis-controls">
              <button class="artemis-control" type="button" data-action="lighting">
                <span>灯光预设</span><span><span data-light></span> <kbd>L</kbd></span>
              </button>
              <button class="artemis-control" type="button" data-action="return"><span>返回舱内</span><kbd>R</kbd></button>
              <button class="artemis-control" type="button" data-action="wireframe" aria-keyshortcuts="E V" aria-pressed="false">
                <span>工程线框</span><span><span data-wireframe>关闭</span> <kbd>E / V</kbd></span>
              </button>
              <div class="artemis-shots" role="group" aria-label="预设机位">
                <button type="button" data-shot="1"><kbd>1</kbd> 舷窗</button>
                <button type="button" data-shot="2"><kbd>2</kbd> 圣诞树</button>
                <button type="button" data-shot="3"><kbd>3</kbd> 黑胶角</button>
              </div>
              <button class="artemis-control" type="button" data-action="quality"><span>画质</span><span data-quality></span></button>
              <button class="artemis-control" type="button" data-action="deck-reflection" aria-pressed="true">
                <span>地板倒影</span><span data-deck-reflection>开启</span>
              </button>
              <button class="artemis-control" type="button" data-action="screenshot"><span>保存截图</span><span>PNG</span></button>
              <button class="artemis-control" type="button" data-action="fps" aria-pressed="true">
                <span>性能读数</span><span data-fps-state>开启</span>
              </button>
              <output aria-label="帧率与绘制次数" aria-live="off">— FPS · — Draw Calls</output>
              <label class="artemis-sensitivity">鼠标灵敏度
                <input type="range" min="0.25" max="2.5" step="0.05" value="1" />
              </label>
              <button class="artemis-control" type="button" data-action="photo"><span>纯净模式</span><kbd>H</kbd></button>
            </div>
            <dl class="artemis-keys" aria-label="快捷键">
              <dt>移动 / 舱内冲刺</dt><dd>WASD / Shift</dd>
              <dt>转头 / 交互</dt><dd>按住左键拖动 / 左键单击</dd>
              <dt>锁鼠 / 释放</dt><dd>F / F 或 Esc</dd>
              <dt>出舱 / 回舱</dt><dd>向前经过舷窗 / R</dd>
              <dt>升降 / 横滚</dt><dd>空格、Shift / Q、C</dd>
              <dt>机位</dt><dd>1、2、3</dd>
              <dt>失重 / 灯光</dt><dd>G / L</dd>
              <dt>黑胶换碟</dt><dd>N / 拖放 MP3 或 OGG</dd>
              <dt>面板 / 纯净模式</dt><dd>Tab / H</dd>
            </dl>
          </section>
        </div>
      </div>
      <div class="artemis-reticle" aria-hidden="true"></div>
      <div class="artemis-action-hint" aria-hidden="true" data-visible="false"></div>
      <p class="artemis-shortcuts" aria-hidden="true"></p>
      <p class="artemis-track" role="status"></p>
      <aside class="artemis-gift" role="status" aria-atomic="true">
        <strong data-gift-title></strong>
        <p data-gift-message></p>
      </aside>
    </div>
    <div class="artemis-preview-fade" aria-hidden="true"></div>
  `;
  document.body.append(root);

  const find = selector => root.querySelector(selector);
  const welcome = find('.artemis-welcome');
  const panel = find('.artemis-panel');
  const chrome = find('.artemis-top');
  const tools = find('.artemis-tools');
  const drawer = find('.artemis-drawer');
  const drawerButton = find('[data-action="drawer"]');
  const shortcuts = find('.artemis-shortcuts');
  const trackToast = find('.artemis-track');
  const giftCard = find('.artemis-gift');
  const giftTitle = find('[data-gift-title]');
  const giftMessage = find('[data-gift-message]');
  const status = find('[data-mode]');
  const statusDot = find('.artemis-state-dot');
  const reticle = find('.artemis-reticle');
  const actionHint = find('.artemis-action-hint');
  const fps = find('output');
  const fpsButton = find('[data-action="fps"]');
  const fpsState = find('[data-fps-state]');
  const gravityButton = find('[data-action="gravity"]');
  const wireframeButton = find('[data-action="wireframe"]');
  const wireframeLabel = find('[data-wireframe]');
  const qualityButton = find('[data-action="quality"]');
  const qualityLabel = find('[data-quality]');
  const reflectionButton = find('[data-action="deck-reflection"]');
  const reflectionLabel = find('[data-deck-reflection]');
  const lightLabel = find('[data-light]');
  const muteButton = find('[data-action="mute"]');
  const muteTooltip = muteButton.querySelector('.artemis-tooltip');
  const previewButton = find('[data-action="preview"]');
  const previewFade = find('.artemis-preview-fade');
  const previewTooltip = previewButton.querySelector('.artemis-tooltip');
  let boarded = false;
  let boardedAt = 0;
  let hintExpired = false;
  let mouseLocked = false;
  let drawerOpen = false;
  let pointerNearTools = false;
  let idleDimmed = false;
  let lastPointer = performance.now();
  let revealedUntil = 0;
  let hoverHint = null;
  let windowHint = '';
  let turning = false;
  let frameStart = lastPointer;
  let frames = 0;
  let toastTimer;
  let giftTimer;
  let shownGift;

  function updateChrome(time) {
    if (time - lastPointer >= chromeIdleMs) idleDimmed = true;
    const canDim = !drawerOpen && !pointerNearTools && time >= revealedUntil;
    const dimmed = String(canDim && (mouseLocked || idleDimmed));
    if (chrome.dataset.dimmed !== dimmed) chrome.dataset.dimmed = dimmed;
  }

  function revealChrome() {
    lastPointer = performance.now();
    idleDimmed = false;
    revealedUntil = lastPointer + chromeIdleMs;
    updateChrome(lastPointer);
  }

  function setDrawer(open) {
    if (drawerOpen === open) return;
    drawerOpen = open;
    if (!open && drawer.contains(document.activeElement)) drawerButton.focus({ preventScroll: true });
    drawer.inert = !open;
    tools.dataset.open = open;
    drawerButton.setAttribute('aria-expanded', open);
    if (open && document.pointerLockElement) document.exitPointerLock();
    revealChrome();
  }

  function sync() {
    const inSpace = state.mode === 'IN_SPACE';
    const low = state.quality === 'LOW';
    if (state.hudHidden) setDrawer(false);
    panel.hidden = !boarded || state.hudHidden;
    panel.dataset.preview = state.autoPreview;
    root.dataset.preview = state.autoPreview;
    const modeLabel = inSpace ? '深空飞行' : '舱内漫游';
    const statusNotes = [modeLabel];
    if (state.autoPreview) statusNotes.push('自动预览');
    if (state.zeroGravity) statusNotes.push('失重激活');
    if (state.wireframe) statusNotes.push('工程线框');
    status.textContent = statusNotes.join('，');
    statusDot.dataset.state = state.zeroGravity ? 'gravity' : inSpace ? 'space' : 'cabin';
    gravityButton.setAttribute('aria-pressed', state.zeroGravity);
    panel.dataset.gravity = state.zeroGravity;
    wireframeButton.hidden = state.autoPreview;
    wireframeButton.setAttribute('aria-pressed', state.wireframe);
    wireframeLabel.textContent = state.wireframe ? '开启' : '关闭';
    muteButton.setAttribute('aria-pressed', state.audioMuted);
    const muteLabel = state.audioMuted ? '取消静音' : '静音';
    muteButton.setAttribute('aria-label', muteLabel);
    muteTooltip.textContent = muteLabel;
    const previewLabel = state.autoPreview ? '退出自动预览' : '自动预览';
    previewButton.setAttribute('aria-pressed', state.autoPreview);
    previewButton.setAttribute('aria-label', previewLabel);
    previewTooltip.textContent = previewLabel + ' · P';
    qualityLabel.textContent = low ? '流畅' : '标准';
    qualityButton.setAttribute('aria-pressed', low);
    reflectionButton.setAttribute('aria-pressed', state.deckReflection);
    reflectionLabel.textContent = state.deckReflection ? '开启' : '关闭';
    lightLabel.textContent = lights[state.lightingPreset];
    const steering = mouseLocked ? 'F 释放鼠标' : '左键拖动转头 · F 锁鼠';
    shortcuts.textContent = `WASD 移动 · ${steering} · Tab 控制面板`;
    updateReticle();
  }

  function updateReticle() {
    reticle.hidden = !mouseLocked;
    reticle.dataset.target = Boolean(hoverHint || windowHint);
    const message = !turning && !state.autoPreview ? hoverHint?.label || windowHint : '';
    const anchor = mouseLocked ? null : hoverHint?.anchor;
    if (message) actionHint.textContent = message;
    actionHint.style.setProperty('--hint-x', anchor ? `${anchor.x}px` : '50%');
    actionHint.style.setProperty('--hint-y', anchor ? `${anchor.y}px` : '50%');
    actionHint.dataset.visible = Boolean(message);
  }

  function board() {
    if (boarded) return;
    boarded = true;
    boardedAt = performance.now();
    revealChrome();
    welcome.classList.add('is-leaving');
    welcome.inert = true;
    window.setTimeout(() => welcome.remove(), 380);
    sync();
    emit('audio:unlock');
    emit('navigation:board');
  }

  function trackPointer(event) {
    if (!boarded || mouseLocked) return;
    lastPointer = performance.now();
    pointerNearTools = event.clientX >= window.innerWidth - 175 && event.clientY <= 94;
    if (pointerNearTools) idleDimmed = false;
    updateChrome(lastPointer);
  }

  const actions = {
    gravity: () => { state.zeroGravity = !state.zeroGravity; },
    wireframe: () => {
      if (!state.autoPreview) state.wireframe = !state.wireframe;
    },
    lighting: () => {
      const current = presets.indexOf(state.lightingPreset);
      state.lightingPreset = presets[(current + 1) % presets.length];
    },
    return: () => emit('navigation:return'),
    quality: () => { state.quality = state.quality === 'HIGH' ? 'LOW' : 'HIGH'; },
    'deck-reflection': () => { state.deckReflection = !state.deckReflection; },
    mute: () => { state.audioMuted = !state.audioMuted; },
    preview: () => emit('navigation:preview'),
    drawer: () => setDrawer(!drawerOpen),
    screenshot: captureScreenshot,
    photo: () => { state.hudHidden = !state.hudHidden; },
    fps: () => {
      fps.hidden = !fps.hidden;
      fpsButton.setAttribute('aria-pressed', !fps.hidden);
      fpsState.textContent = fps.hidden ? '关闭' : '开启';
    },
  };

  find('.artemis-board').addEventListener('click', board);
  welcome.addEventListener('keydown', event => {
    if (event.code === 'Tab') event.preventDefault();
  });
  find('input').addEventListener('input', event => {
    emit('navigation:sensitivity', event.currentTarget.valueAsNumber);
  });
  for (const button of root.querySelectorAll('[data-action]')) {
    button.addEventListener('click', event => {
      actions[button.dataset.action]();
      if (event.detail) button.blur();
    });
  }
  for (const button of drawer.querySelectorAll('[data-shot]')) {
    button.addEventListener('click', event => {
      const key = button.dataset.shot;
      // 机位按钮与数字键共用现有控制器的选镜入口。
      document.dispatchEvent(new KeyboardEvent('keydown', { key, code: `Digit${key}` }));
      if (event.detail) button.blur();
    });
  }
  for (const key of ['mode', 'autoPreview', 'zeroGravity', 'wireframe', 'lightingPreset', 'quality', 'deckReflection', 'audioMuted', 'hudHidden']) {
    on(key, sync);
  }
  on('navigation:lock', value => {
    mouseLocked = value;
    hoverHint = null;
    pointerNearTools = false;
    if (mouseLocked) revealedUntil = 0;
    else revealChrome();
    updateChrome(performance.now());
    sync();
  });
  on('navigation:dragging', value => {
    turning = value;
    if (turning) hoverHint = null;
    updateReticle();
  });
  on('preview:fade', value => { previewFade.style.opacity = value; });
  on('navigation:window', label => {
    windowHint = label;
    updateReticle();
  });
  function showToast(message) {
    trackToast.textContent = message;
    trackToast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => trackToast.classList.remove('is-visible'), 2800);
  }

  function hideGiftCard() {
    window.clearTimeout(giftTimer);
    shownGift = undefined;
    giftCard.classList.remove('is-visible');
  }

  on('gift:reveal', ({ id, title, message }) => {
    window.clearTimeout(giftTimer);
    shownGift = id;
    giftTitle.textContent = title;
    giftMessage.textContent = message;
    giftCard.classList.add('is-visible');
    giftTimer = window.setTimeout(hideGiftCard, 5000);
  });
  on('gift:repack', id => {
    if (id === shownGift) hideGiftCard();
  });
  on('audio:track', track => showToast(track.title));
  on('audio:notice', showToast);
  on('props:notice', showToast);
  on('interaction:hover', target => {
    hoverHint = target;
    updateReticle();
  });

  document.addEventListener('keydown', event => {
    if (!boarded || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Escape') {
      setDrawer(false);
      revealChrome();
      return;
    }
    if (event.code === 'Tab' && !event.shiftKey && !state.hudHidden && !drawer.contains(event.target)) {
      event.preventDefault();
      setDrawer(!drawerOpen);
      if (drawerOpen) drawerButton.focus({ preventScroll: true });
      else drawerButton.blur();
      return;
    }
    if (event.code === 'ArrowDown' && event.target === drawerButton && drawerOpen) {
      event.preventDefault();
      drawer.querySelector('button').focus();
      return;
    }
    if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (event.code === 'KeyG') actions.gravity();
    if (event.code === 'KeyE' || event.code === 'KeyV') actions.wireframe();
    if (event.code === 'KeyL') actions.lighting();
    if (event.code === 'KeyH') actions.photo();
  });
  document.addEventListener('pointermove', trackPointer);
  document.addEventListener('pointerdown', trackPointer);
  document.documentElement.addEventListener('pointerleave', () => { pointerNearTools = false; });

  function update(time, drawCalls) {
    frames++;
    const elapsed = time - frameStart;
    if (elapsed >= 600) {
      if (drawerOpen && !fps.hidden) {
        fps.value = `${Math.round(frames * 1000 / elapsed)} FPS · ${drawCalls} Draw Calls`;
      }
      frameStart = time;
      frames = 0;
    }
    if (!boarded) return;
    updateChrome(time);
    if (!hintExpired && time - boardedAt >= hintDurationMs) {
      hintExpired = true;
      shortcuts.dataset.expired = 'true';
    }
  }

  sync();
  find('.artemis-board').focus({ preventScroll: true });
  return { update };
}
