import { COURSES, COURSE_LABELS } from '../../constants';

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

export function buildStartFormHtml(prevName: string, prevCourse: string, prevEmail: string): string {
  const courseOptions = buildCourseOptions(prevCourse);

  return `
    <div style="width:340px;max-width:340px;padding:18px 16px;box-sizing:border-box;border-radius:18px;background:rgba(4,10,20,.86);border:1px solid rgba(141,179,75,.16);backdrop-filter:blur(6px);color:#ddecc8;font-family:Arial,sans-serif;display:flex;flex-direction:column;gap:10px">
      <p style="margin:0;font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:rgba(141,179,75,.9)">Iniciar run</p>

      <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
        Nome
        <input id="playerName" type="text" maxlength="24" placeholder="Seu nome" value="${escAttr(prevName)}"
          style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:14px;outline:none;width:100%;box-sizing:border-box">
      </label>

      <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
        Curso
        <select id="playerCourse"
          style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:#0d1624;color:#ddecc8;font-size:14px;outline:none;appearance:none;width:100%;box-sizing:border-box">
          ${courseOptions}
        </select>
      </label>

      <label style="display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(221,236,200,.55)">
        E-mail <span style="font-size:10px;font-weight:400;text-transform:none">(opcional)</span>
        <input id="playerEmail" type="email" placeholder="voce@exemplo.com" value="${escAttr(prevEmail)}"
          style="border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 13px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:14px;outline:none;width:100%;box-sizing:border-box">
      </label>

      <p id="startError" style="font-size:12px;color:#ff8a8a;margin:0;display:none"></p>

      <button id="startBtn"
        style="padding:13px 16px;background:linear-gradient(160deg,#9ec654,#7aa23c);color:#07110c;border:none;border-radius:13px;font-weight:800;font-size:14px;cursor:pointer;width:100%">
        ▶ Iniciar
      </button>
    </div>
  `;
}

export function buildGameOverHtml(params: {
  score: number;
  playerName: string;
  duration: number;
  course: string;
  isPersonalBest: boolean;
  prevEmail: string;
}): string {
  const { score, playerName, duration, course, isPersonalBest, prevEmail } = params;

  const bestBadge = isPersonalBest
    ? `<div style="display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;background:rgba(141,179,75,.14);border:1px solid rgba(141,179,75,.28);color:#b8de6b;font-size:13px;font-weight:700;align-self:flex-start">🏆 Novo recorde pessoal!</div>`
    : '';

  const courseLabel = COURSE_LABELS[course as keyof typeof COURSE_LABELS] ?? course;

  return `
    <div style="width:380px;max-width:380px;color:#ddecc8;font-family:Arial,sans-serif;display:flex;flex-direction:column;gap:10px;padding:20px 16px;box-sizing:border-box;border-radius:18px;background:rgba(4,10,20,.90);border:1px solid rgba(141,179,75,.16);backdrop-filter:blur(6px)">
      <p style="font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:rgba(141,179,75,.9);margin:0">FIM DA RUN</p>

      <div style="font-size:48px;font-weight:900;line-height:1;background:linear-gradient(135deg,#b8de6b,#8db34b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">${score.toLocaleString('pt-BR')}</div>
      <p style="font-size:13px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:-6px 0 0">pontos</p>

      ${bestBadge}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px">
        <div style="padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06)">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:rgba(221,236,200,.45)">Jogador</div>
          <div style="font-size:14px;font-weight:700;color:#ddecc8;margin-top:4px">${escAttr(playerName)}</div>
        </div>

        <div style="padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06)">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:rgba(221,236,200,.45)">Duração</div>
          <div style="font-size:14px;font-weight:700;color:#ddecc8;margin-top:4px">${duration}s</div>
        </div>
      </div>

      <div style="padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06)">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:rgba(221,236,200,.45)">Curso</div>
        <div style="font-size:14px;font-weight:700;color:#ddecc8;margin-top:4px">${escAttr(courseLabel)}</div>
      </div>

      <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:2px 0">

      <div id="savingSection" style="display:flex;flex-direction:column;gap:8px">
        <p id="savingStatus" style="font-size:13px;color:#b5d0a0;margin:0">Salvando score...</p>
      </div>

      <div id="resultSection" style="display:none;flex-direction:column;gap:10px">
        <div id="rankNum" style="font-size:40px;font-weight:900;color:#b8de6b;line-height:1"></div>
        <p id="rankLabel" style="font-size:12px;color:rgba(221,236,200,.45);text-transform:uppercase;letter-spacing:.1em;margin:-4px 0 0;display:none">posição no ranking geral</p>

        <div id="verifySection" style="display:none;flex-direction:column;gap:8px;background:rgba(141,179,75,.06);border:1px solid rgba(141,179,75,.14);border-radius:14px;padding:12px 14px">
          <p style="font-size:13px;font-weight:800;color:rgba(184,222,107,.9);margin:0">Entrar no ranking UFOP</p>
          <p style="font-size:12px;color:rgba(221,236,200,.5);margin:0;line-height:1.5">Verifique um e-mail <strong style="color:#b8de6b">@ufop.edu.br</strong> para o ranking institucional.</p>

          <input id="verifyEmail" type="email" placeholder="voce@ufop.edu.br" value="${escAttr(prevEmail)}"
            style="border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px 12px;background:rgba(255,255,255,.04);color:#ddecc8;font-size:13px;outline:none;width:100%;box-sizing:border-box">

          <p id="verifyError" style="font-size:12px;color:#ff8a8a;margin:0;display:none"></p>

          <button id="verifyBtn"
            style="padding:9px 14px;background:rgba(255,255,255,.06);color:#ddecc8;border:1px solid rgba(255,255,255,.1);border-radius:13px;font-weight:700;font-size:12px;cursor:pointer;width:100%">
            Enviar link de verificação
          </button>
        </div>

        <p id="verifySent" style="font-size:13px;color:#8db34b;font-weight:700;display:none">✓ Link enviado! Verifique seu e-mail.</p>

        <a href="/leaderboard"
          style="padding:13px 16px;background:linear-gradient(160deg,#9ec654,#7aa23c);color:#07110c;border:none;border-radius:13px;font-weight:800;font-size:14px;cursor:pointer;width:100%;box-sizing:border-box;text-align:center;display:block;text-decoration:none">
          Ver leaderboard
        </a>
      </div>

      <p id="saveError" style="font-size:12px;color:#ff8a8a;margin:0;display:none"></p>

      <hr style="border:none;border-top:1px solid rgba(141,179,75,.1);margin:2px 0">

      <button id="restartBtn"
        style="padding:11px 16px;background:rgba(255,255,255,.06);color:#ddecc8;border:1px solid rgba(255,255,255,.1);border-radius:13px;font-weight:700;font-size:13px;cursor:pointer;width:100%">
        ↺ Jogar de novo
      </button>
    </div>
  `;
}
