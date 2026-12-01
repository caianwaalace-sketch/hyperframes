// Personagem principal: cartoon de cabelo afro, desenhado em SVG e animado por "rig".
// Coordenadas locais: viewBox 0 0 400 620, pés em y≈610, centro horizontal em x=200.

export const RIG = {
  largura: 400,
  altura: 620,
  ombroE: [128, 350],
  ombroD: [272, 350],
  braco: 80, // ombro → cotovelo
  antebraco: 75, // cotovelo → centro da mão
  pescoco: [200, 315], // pivô da cabeça
};

const C = {
  contorno: "#1A1A1A",
  pele: "#8B5A3C",
  peleSombra: "#74472D",
  cabelo: "#2A1A12",
  cabeloLuz: "#4A3024",
  camisa: "#6D28D9",
  camisaLuz: "#8B5CF6",
  calca: "#1F2A44",
  tenis: "#FFFFFF",
  tenisFaixa: "#E63946",
  boca: "#4A1414",
  lingua: "#E45A6A",
  bochecha: "#E07A6B",
};

// Poses definidas pelo alvo de cada mão (cinemática inversa resolve os ângulos).
// dobra: "fora" = cotovelo para fora do corpo, "baixo" = cotovelo para baixo.
export const POSES = {
  idle: { E: [110, 508, "fora"], D: [290, 508, "fora"] },
  segurar: { E: [172, 448, "baixo"], D: [228, 448, "baixo"] },
  maosParaCima: { E: [48, 192, "fora"], D: [352, 192, "fora"] },
  ombros: { E: [28, 372, "baixo"], D: [372, 372, "baixo"] },
  barriga: { E: [178, 440, "baixo"], D: [226, 452, "baixo"] },
  pensar: { E: [110, 508, "fora"], D: [214, 300, "baixo"] },
  maosNoRosto: { E: [140, 272, "fora"], D: [260, 272, "fora"] },
  apontar_esq: { E: [-22, 300, "baixo"], D: [290, 508, "fora"] },
  apontar_dir: { E: [110, 508, "fora"], D: [422, 300, "baixo"] },
  apontar_frente: { E: [110, 508, "fora"], D: [338, 250, "baixo"] },
  comemorar: { E: [110, 508, "fora"], D: [332, 168, "fora"] },
  joinha: { E: [110, 508, "fora"], D: [338, 318, "baixo"] },
};

// Expressões: combinação de olhos, sobrancelhas e boca em repouso.
export const EXPRESSOES = {
  neutro: { olhos: "normal", sobr: "normal", boca: "sorriso", pupila: [0, 0] },
  feliz: { olhos: "feliz", sobr: "alta", boca: "risada", pupila: [0, 0] },
  chocado: { olhos: "arregalado", sobr: "alta", boca: "o", pupila: [0, 0] },
  triste: { olhos: "normal", sobr: "triste", boca: "triste", pupila: [0, 6] },
  pensativo: { olhos: "normal", sobr: "uma", boca: "reta", pupila: [-6, -7] },
  malandro: { olhos: "meio", sobr: "uma", boca: "canto", pupila: [5, 0] },
  bravo: { olhos: "normal", sobr: "brava", boca: "reta", pupila: [0, 0] },
};

export const OLHOS = ["normal", "feliz", "arregalado", "meio", "fechado"];
export const SOBRANCELHAS = ["normal", "alta", "triste", "uma", "brava"];
export const BOCAS = ["sorriso", "risada", "o", "triste", "reta", "canto", "aberta"];

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const norm = (a) => {
  let x = ((a + 180) % 360 + 360) % 360 - 180;
  return x === -180 ? 180 : x;
};

// Cinemática inversa de 2 ossos. Retorna { a, b, mao } (graus, rotação SVG horária).
export function resolverBraco(lado, alvo) {
  const S = lado === "E" ? RIG.ombroE : RIG.ombroD;
  const [tx, ty, dobra] = alvo;
  const L1 = RIG.braco, L2 = RIG.antebraco;
  let dx = tx - S[0], dy = ty - S[1];
  let d = Math.hypot(dx, dy);
  const dMax = L1 + L2 - 0.5, dMin = Math.abs(L1 - L2) + 1;
  const dc = Math.min(Math.max(d, dMin), dMax);
  const base = Math.atan2(dy, dx);
  const A = Math.acos((L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc));
  const cand = [base + A, base - A].map((ang) => ({ ang, E: [S[0] + L1 * Math.cos(ang), S[1] + L1 * Math.sin(ang)] }));
  let esc;
  if (dobra === "baixo") esc = cand[0].E[1] >= cand[1].E[1] ? cand[0] : cand[1];
  else esc = lado === "E" ? (cand[0].E[0] <= cand[1].E[0] ? cand[0] : cand[1]) : (cand[0].E[0] >= cand[1].E[0] ? cand[0] : cand[1]);
  const E = esc.E;
  const T = [S[0] + (dx / d) * dc, S[1] + (dy / d) * dc];
  const beta = Math.atan2(T[1] - E[1], T[0] - E[0]);
  const a = norm(deg(esc.ang) - 90);
  const b = norm(deg(beta) - 90 - a);
  return { a: +a.toFixed(2), b: +b.toFixed(2), mao: T };
}

export function resolverPose(nome) {
  const p = POSES[nome] || POSES.idle;
  return { E: resolverBraco("E", p.E), D: resolverBraco("D", p.D) };
}

function braco(id, lado, pose) {
  const S = lado === "E" ? RIG.ombroE : RIG.ombroD;
  const Ex = S[0], Ey = S[1] + RIG.braco;
  const Hy = Ey + RIG.antebraco;
  const { a, b } = pose[lado];
  return `
  <g id="${id}-braco${lado}" transform="rotate(${a} ${S[0]} ${S[1]})">
    <line x1="${S[0]}" y1="${S[1]}" x2="${Ex}" y2="${Ey}" stroke="${C.contorno}" stroke-width="46" stroke-linecap="round"/>
    <line x1="${S[0]}" y1="${S[1]}" x2="${Ex}" y2="${Ey}" stroke="${C.camisa}" stroke-width="32" stroke-linecap="round"/>
    <g id="${id}-ante${lado}" transform="rotate(${b} ${Ex} ${Ey})">
      <line x1="${Ex}" y1="${Ey}" x2="${Ex}" y2="${Hy - 6}" stroke="${C.contorno}" stroke-width="36" stroke-linecap="round"/>
      <line x1="${Ex}" y1="${Ey}" x2="${Ex}" y2="${Hy - 6}" stroke="${C.pele}" stroke-width="22" stroke-linecap="round"/>
      <circle cx="${Ex}" cy="${Ey + 4}" r="17" fill="${C.camisa}" stroke="${C.contorno}" stroke-width="6"/>
      <circle cx="${Ex}" cy="${Hy}" r="21" fill="${C.pele}" stroke="${C.contorno}" stroke-width="6"/>
    </g>
  </g>`;
}

const afroCirculos = [
  [200, 72, 102], [112, 108, 70], [288, 108, 70], [88, 168, 46], [312, 168, 46],
  [140, 42, 62], [260, 42, 62], [200, 18, 60], [70, 128, 40], [330, 128, 40],
];

function camada(id, nome, grupo, visivel, conteudo) {
  return `<g id="${id}-${grupo}-${nome}" opacity="${visivel ? 1 : 0}">${conteudo}</g>`;
}

// SVG completo do personagem para uma cena. `id` prefixa todos os ids (únicos na página).
export function svgPersonagem(id, { expressao = "neutro", pose = "idle" } = {}) {
  const ex = EXPRESSOES[expressao] || EXPRESSOES.neutro;
  const P = resolverPose(pose);
  const k = C.contorno;

  const olhos = {
    normal: `
      <ellipse cx="165" cy="228" rx="21" ry="25" fill="#fff" stroke="${k}" stroke-width="5"/>
      <ellipse cx="235" cy="228" rx="21" ry="25" fill="#fff" stroke="${k}" stroke-width="5"/>
      <g class="pup"><circle cx="167" cy="232" r="10" fill="${k}"/><circle cx="237" cy="232" r="10" fill="${k}"/>
      <circle cx="171" cy="228" r="3.5" fill="#fff"/><circle cx="241" cy="228" r="3.5" fill="#fff"/></g>`,
    arregalado: `
      <ellipse cx="163" cy="224" rx="28" ry="33" fill="#fff" stroke="${k}" stroke-width="5"/>
      <ellipse cx="237" cy="224" rx="28" ry="33" fill="#fff" stroke="${k}" stroke-width="5"/>
      <g class="pup"><circle cx="163" cy="226" r="7" fill="${k}"/><circle cx="237" cy="226" r="7" fill="${k}"/></g>`,
    feliz: `
      <path d="M143 236 Q165 208 187 236" fill="none" stroke="${k}" stroke-width="8" stroke-linecap="round"/>
      <path d="M213 236 Q235 208 257 236" fill="none" stroke="${k}" stroke-width="8" stroke-linecap="round"/>`,
    meio: `
      <ellipse cx="165" cy="230" rx="21" ry="21" fill="#fff" stroke="${k}" stroke-width="5"/>
      <ellipse cx="235" cy="230" rx="21" ry="21" fill="#fff" stroke="${k}" stroke-width="5"/>
      <g class="pup"><circle cx="167" cy="236" r="10" fill="${k}"/><circle cx="237" cy="236" r="10" fill="${k}"/></g>
      <path d="M141 230 Q165 205 189 230 Z" fill="${C.pele}" stroke="${k}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M211 230 Q235 205 259 230 Z" fill="${C.pele}" stroke="${k}" stroke-width="5" stroke-linejoin="round"/>`,
    fechado: `
      <path d="M145 232 Q165 240 185 232" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round"/>
      <path d="M215 232 Q235 240 255 232" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round"/>`,
  };

  const sobr = {
    normal: `<path d="M143 193 Q165 182 187 190" /><path d="M213 190 Q235 182 257 193" />`,
    alta: `<path d="M143 178 Q165 164 187 174" /><path d="M213 174 Q235 164 257 178" />`,
    triste: `<path d="M145 194 Q168 192 187 180" /><path d="M213 180 Q232 192 255 194" />`,
    uma: `<path d="M143 194 Q165 188 187 194" /><path d="M213 176 Q235 162 257 178" />`,
    brava: `<path d="M145 180 Q168 186 189 198" /><path d="M211 198 Q232 186 255 180" />`,
  };

  const bocas = {
    sorriso: `<path d="M176 268 Q200 290 224 268" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round"/>`,
    risada: `<path d="M166 262 Q200 312 234 262 Z" fill="${C.boca}" stroke="${k}" stroke-width="6" stroke-linejoin="round"/>
             <path d="M172 266 L228 266 L224 276 L176 276 Z" fill="#fff"/>
             <ellipse cx="200" cy="292" rx="13" ry="6" fill="${C.lingua}"/>`,
    o: `<ellipse cx="200" cy="282" rx="17" ry="22" fill="${C.boca}" stroke="${k}" stroke-width="6"/>
        <ellipse cx="200" cy="292" rx="9" ry="6" fill="${C.lingua}"/>`,
    triste: `<path d="M178 288 Q200 266 222 288" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round"/>`,
    reta: `<path d="M182 279 L218 279" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round"/>`,
    canto: `<path d="M178 280 Q206 288 226 266" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round"/>`,
    aberta: `<path d="M176 268 Q200 306 224 268 Q200 262 176 268 Z" fill="${C.boca}" stroke="${k}" stroke-width="6" stroke-linejoin="round"/>
             <ellipse cx="200" cy="288" rx="11" ry="5" fill="${C.lingua}"/>`,
  };

  const afroContorno = afroCirculos.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.cabelo}" stroke="${k}" stroke-width="14"/>`).join("");
  const afroPreench = afroCirculos.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.cabelo}"/>`).join("");
  const cachos = [[120, 70], [170, 30], [240, 34], [290, 82], [96, 150], [304, 150], [200, 70], [150, 110], [252, 112], [210, 0]]
    .map(([x, y]) => `<path d="M${x - 12} ${y + 4} q6 -12 12 0 q6 12 12 0" fill="none" stroke="${C.cabeloLuz}" stroke-width="5" stroke-linecap="round"/>`).join("");

  return `
<svg viewBox="-60 -70 520 700" width="100%" height="100%" overflow="visible" xmlns="http://www.w3.org/2000/svg">
  <g id="${id}-corpo">
    <!-- pernas -->
    <path d="M136 470 L146 588 L192 588 L199 482 Z" fill="${C.calca}" stroke="${k}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M201 482 L208 588 L254 588 L264 470 Z" fill="${C.calca}" stroke="${k}" stroke-width="7" stroke-linejoin="round"/>
    <rect x="126" y="580" width="72" height="32" rx="15" fill="${C.tenis}" stroke="${k}" stroke-width="7"/>
    <rect x="202" y="580" width="72" height="32" rx="15" fill="${C.tenis}" stroke="${k}" stroke-width="7"/>
    <path d="M140 596 L184 596 M216 596 L260 596" stroke="${C.tenisFaixa}" stroke-width="6" stroke-linecap="round"/>
    <!-- tronco -->
    <rect x="182" y="300" width="36" height="40" fill="${C.peleSombra}" stroke="${k}" stroke-width="7"/>
    <path d="M118 346 Q200 318 282 346 L292 484 Q200 500 108 484 Z" fill="${C.camisa}" stroke="${k}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M170 336 Q200 360 230 336" fill="none" stroke="${k}" stroke-width="6" stroke-linecap="round"/>
    <path d="M190 352 L186 410 M210 352 L214 410" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <circle cx="186" cy="414" r="5" fill="#fff"/><circle cx="214" cy="414" r="5" fill="#fff"/>
    <path d="M150 440 Q200 452 250 440" fill="none" stroke="${C.camisaLuz}" stroke-width="6" stroke-linecap="round"/>
    <!-- cabeça -->
    <g id="${id}-cabeca" transform="rotate(0 ${RIG.pescoco[0]} ${RIG.pescoco[1]})">
      <g>${afroContorno}${afroPreench}${cachos}</g>
      <circle cx="110" cy="232" r="19" fill="${C.pele}" stroke="${k}" stroke-width="6"/>
      <circle cx="290" cy="232" r="19" fill="${C.pele}" stroke="${k}" stroke-width="6"/>
      <ellipse cx="200" cy="222" rx="91" ry="98" fill="${C.pele}" stroke="${k}" stroke-width="7"/>
      <path d="M112 170 Q200 120 288 170 Q300 120 200 96 Q100 120 112 170 Z" fill="${C.cabelo}"/>
      <path d="M112 170 Q200 124 288 170" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="142" cy="262" rx="16" ry="9" fill="${C.bochecha}" opacity="0.55"/>
      <ellipse cx="258" cy="262" rx="16" ry="9" fill="${C.bochecha}" opacity="0.55"/>
      <path d="M197 240 Q188 258 202 260" fill="none" stroke="${k}" stroke-width="5" stroke-linecap="round"/>
      ${OLHOS.map((o) => camada(id, o, "olhos", o === ex.olhos, olhos[o])).join("")}
      <g fill="none" stroke="${k}" stroke-width="9" stroke-linecap="round">
        ${SOBRANCELHAS.map((s) => camada(id, s, "sobr", s === ex.sobr, sobr[s])).join("")}
      </g>
      ${BOCAS.map((b) => camada(id, b, "boca", b === ex.boca, bocas[b])).join("")}
    </g>
    ${braco(id, "E", P)}
    ${braco(id, "D", P)}
  </g>
</svg>`;
}
