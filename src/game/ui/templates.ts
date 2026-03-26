import { COURSES, COURSE_LABELS } from '../../lib/constants';

export function escAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildCourseOptions(selected: string): string {
  return COURSES.map(
    (course) =>
      `<option value="${course}"${course === selected ? ' selected' : ''}>${COURSE_LABELS[course]}</option>`
  ).join('');
}

export function buildGameOverHtml(params: {
  score: number;
  duration: number;
  isPersonalBest: boolean;
  prevName: string;
  prevCourse: string;
  prevEmail: string;
  uiScale: number;
  sceneWidth: number;
  cardWidth: number;
  cardMaxHeight: number;
}): string {
  const {
    score,
    duration,
    isPersonalBest,
    prevName,
    prevCourse,
    prevEmail,
    uiScale,
    sceneWidth,
    cardWidth,
    cardMaxHeight
  } = params;

  const px = (value: number, min = 0, max = Number.POSITIVE_INFINITY) => {
    const scaled = Math.round(value * uiScale);
    return Math.min(Math.max(scaled, min), max);
  };

  const bestBadge = isPersonalBest
    ? `<div style="display:inline-flex;align-items:center;gap:${px(6)}px;padding:${px(6)}px ${px(14)}px;border-radius:999px;background:rgba(141,179,75,.14);border:1px solid rgba(141,179,75,.28);color:#b8de6b;font-size:${px(13)}px;font-weight:700;align-self:flex-start">🏆 Novo recorde pessoal!</div>`
    : '';

  const courseOptions = buildCourseOptions(prevCourse);

  return `
    <div style="width:${sceneWidth}px;display:flex;justify-content:center;pointer-events:none">
      <div style="width:${cardWidth}px;max-width:${cardWidth}px;max-height:${cardMaxHeight}px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;color:#ddecc8;font-family:Arial,sans-serif;display:flex;flex-direction:column;gap:${px(10)}px;padding:${px(20)}px ${px(16)}px;box-sizing:border-box;border-radius:${px(18)}px;background:rgba(4,10,20,.90);border:1px solid rgba(141,179,75,.16);backdrop-filter:blur(6px);pointer-events:auto">
      <p style="font-size:${px(11)}px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:rgba(141,179,75,.9);margin:0">FIM DA RUN</p>

      <div style="font-size:${px(48)}px;font-weight:900;line-height:1;background:linear-gradient(135deg,#b8de6b,#8db34b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">${score.toLocaleString('pt-BR')}</div>
      <p style="font-size:${px(13)}px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:${-px(6)}px 0 0">pontos · ${duration}s</p>

      ${bestBadge}

      <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:${px(2)}px 0">

      <div id="playerForm" style="display:flex;flex-direction:column;gap:${px(8)}px">
        <p style="margin:0;font-size:${px(11)}px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:rgba(141,179,75,.9)">Salvar score</p>

        <label style="display:flex;flex-direction:column;gap:${px(4)}px;font-size:${px(11)}px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
          Nome
          <input id="playerName" type="text" maxlength="24" placeholder="Seu nome" value="${escAttr(prevName)}"
            style="border:1px solid rgba(255,255,255,.08);border-radius:${px(10)}px;padding:${px(11)}px ${px(14)}px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:${px(15)}px;outline:none;width:100%;box-sizing:border-box">
        </label>

        <label style="display:flex;flex-direction:column;gap:${px(4)}px;font-size:${px(11)}px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
          Curso
          <select id="playerCourse"
            style="border:1px solid rgba(255,255,255,.08);border-radius:${px(10)}px;padding:${px(11)}px ${px(14)}px;background:#0d1624;color:#ddecc8;font-size:${px(15)}px;outline:none;appearance:none;width:100%;box-sizing:border-box">
            ${courseOptions}
          </select>
        </label>

        <label style="display:flex;flex-direction:column;gap:${px(4)}px;font-size:${px(11)}px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
          E-mail <span style="font-size:${px(10)}px;font-weight:400;text-transform:none">(opcional — para ranking UFOP)</span>
          <input id="playerEmail" type="email" placeholder="voce@exemplo.com" value="${escAttr(prevEmail)}"
            style="border:1px solid rgba(255,255,255,.08);border-radius:${px(10)}px;padding:${px(11)}px ${px(14)}px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:${px(15)}px;outline:none;width:100%;box-sizing:border-box">
        </label>

        <p id="formError" style="font-size:${px(12)}px;color:#ff8a8a;margin:0;display:none"></p>

        <button id="submitBtn"
          style="padding:${px(12)}px ${px(16)}px;background:linear-gradient(160deg,#9ec654,#7aa23c);color:#07110c;border:none;border-radius:${px(13)}px;font-weight:800;font-size:${px(15)}px;cursor:pointer;width:100%">
          Salvar score
        </button>
      </div>

      <div id="savingSection" style="display:none;flex-direction:column;gap:${px(8)}px">
        <p style="font-size:${px(13)}px;color:#b5d0a0;margin:0">Salvando score...</p>
      </div>

      <div id="resultSection" style="display:none;flex-direction:column;gap:${px(10)}px">
        <div id="rankNum" style="font-size:${px(40)}px;font-weight:900;color:#b8de6b;line-height:1"></div>
        <p id="rankLabel" style="font-size:${px(12)}px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:${-px(4)}px 0 0;display:none">posição no ranking geral</p>

        <div id="verifySection" style="display:none;flex-direction:column;gap:${px(8)}px;background:rgba(141,179,75,.06);border:1px solid rgba(141,179,75,.14);border-radius:${px(14)}px;padding:${px(12)}px ${px(14)}px">
          <p style="font-size:${px(13)}px;font-weight:800;color:rgba(184,222,107,.9);margin:0">Entrar no ranking UFOP</p>
          <p style="font-size:${px(12)}px;color:rgba(221,236,200,.5);margin:0;line-height:1.5">Verifique um e-mail <strong style="color:#b8de6b">@ufop.edu.br</strong> para o ranking institucional.</p>

          <input id="verifyEmail" type="email" placeholder="voce@ufop.edu.br" value="${escAttr(prevEmail)}"
            style="border:1px solid rgba(255,255,255,.08);border-radius:${px(10)}px;padding:${px(11)}px ${px(14)}px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:${px(15)}px;outline:none;width:100%;box-sizing:border-box">

          <p id="verifyError" style="font-size:${px(12)}px;color:#ff8a8a;margin:0;display:none"></p>

          <button id="verifyBtn"
            style="padding:${px(10)}px ${px(14)}px;background:rgba(255,255,255,.06);color:#ddecc8;border:1px solid rgba(255,255,255,.1);border-radius:${px(13)}px;font-weight:700;font-size:${px(13)}px;cursor:pointer;width:100%">
            Enviar link de verificação
          </button>
        </div>

        <p id="verifySent" style="font-size:${px(13)}px;color:#8db34b;font-weight:700;display:none">✓ Link enviado! Verifique seu e-mail.</p>

        <a href="/leaderboard"
          style="padding:${px(13)}px ${px(16)}px;background:linear-gradient(160deg,#9ec654,#7aa23c);color:#07110c;border:none;border-radius:${px(13)}px;font-weight:800;font-size:${px(15)}px;cursor:pointer;width:100%;box-sizing:border-box;text-align:center;display:block;text-decoration:none">
          Ver leaderboard
        </a>
      </div>

      <p id="saveError" style="font-size:${px(12)}px;color:#ff8a8a;margin:0;display:none"></p>

      <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:${px(2)}px 0">

      <button id="restartBtn"
        style="padding:${px(11)}px ${px(16)}px;background:rgba(255,255,255,.06);color:#ddecc8;border:1px solid rgba(255,255,255,.1);border-radius:${px(13)}px;font-weight:700;font-size:${px(14)}px;cursor:pointer;width:100%">
        ↺ Jogar de novo
      </button>
      </div>
    </div>
  `;
}
