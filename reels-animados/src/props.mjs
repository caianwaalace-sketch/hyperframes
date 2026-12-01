// Biblioteca de objetos cartoon (viewBox 0 0 200 200, contorno grosso, cores chapadas).
// Para adicionar um objeto novo: crie uma entrada aqui e use "svg": "<nome>" na história.

const k = "#1A1A1A";
const s = `stroke="${k}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const PROPS = {
  pizza: () => `
    <path d="M100 18 L178 170 Q100 196 22 170 Z" fill="#F4A940" ${s}/>
    <path d="M36 160 Q100 182 164 160 L152 138 Q100 156 48 138 Z" fill="#FFD166"/>
    <path d="M100 38 L160 152 Q100 172 40 152 Z" fill="#FFD166"/>
    <circle cx="96" cy="88" r="13" fill="#E63946" ${s}/><circle cx="76" cy="132" r="13" fill="#E63946" ${s}/>
    <circle cx="124" cy="128" r="13" fill="#E63946" ${s}/><circle cx="104" cy="112" r="5" fill="#2A9D8F"/>
    <circle cx="66" cy="110" r="5" fill="#2A9D8F"/><circle cx="138" cy="102" r="5" fill="#2A9D8F"/>
    <path d="M22 170 Q100 196 178 170" fill="none" ${s}/>`,
  caixaPizza: () => `
    <path d="M18 70 L100 42 L182 70 L100 98 Z" fill="#F1E0C5" ${s}/>
    <path d="M18 70 L18 120 L100 150 L100 98 Z" fill="#D9BF94" ${s}/>
    <path d="M182 70 L182 120 L100 150 L100 98 Z" fill="#E8D2AC" ${s}/>
    <path d="M18 100 L18 150 L100 180 L182 150 L182 120 L100 150 L18 120" fill="#D9BF94" ${s}/>
    <ellipse cx="100" cy="70" rx="34" ry="12" fill="#E63946" stroke="${k}" stroke-width="5"/>
    <text data-layout-ignore x="100" y="76" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="16" fill="#fff">PIZZA</text>`,
  bitcoin: () => `
    <circle cx="100" cy="104" r="80" fill="#C77700" ${s}/>
    <circle cx="100" cy="96" r="80" fill="#F7931A" ${s}/>
    <circle cx="100" cy="96" r="62" fill="none" stroke="#FFC46B" stroke-width="6"/>
    <text data-layout-ignore x="100" y="128" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="92" fill="#fff" stroke="${k}" stroke-width="4">₿</text>`,
  laptop: () => `
    <rect x="34" y="34" width="132" height="92" rx="10" fill="#2B2D42" ${s}/>
    <rect x="46" y="46" width="108" height="68" rx="4" fill="#7FD1FF"/>
    <path d="M58 64 L100 64 M58 80 L130 80 M58 96 L112 96" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <path d="M14 136 L186 136 L170 160 L30 160 Z" fill="#8D99AE" ${s}/>`,
  calendario: (o = {}) => `
    <rect x="22" y="34" width="156" height="148" rx="16" fill="#fff" ${s}/>
    <path d="M22 50 Q22 34 38 34 L162 34 Q178 34 178 50 L178 76 L22 76 Z" fill="#E63946" ${s}/>
    <rect x="52" y="18" width="14" height="34" rx="7" fill="#fff" ${s}/><rect x="134" y="18" width="14" height="34" rx="7" fill="#fff" ${s}/>
    <text data-layout-ignore x="100" y="150" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="${String(o.texto || "").length > 4 ? 42 : 52}" fill="${k}">${esc(o.texto || "")}</text>`,
  relogio: () => `
    <circle cx="100" cy="104" r="78" fill="#fff" ${s}/>
    <circle cx="100" cy="104" r="64" fill="none" stroke="#E6E6E6" stroke-width="6"/>
    ${[0, 90, 180, 270].map((a) => `<rect x="96" y="34" width="8" height="16" fill="${k}" transform="rotate(${a} 100 104)"/>`).join("")}
    <g class="ponteiro"><line x1="100" y1="104" x2="100" y2="54" stroke="#E63946" stroke-width="8" stroke-linecap="round"/></g>
    <line x1="100" y1="104" x2="132" y2="104" stroke="${k}" stroke-width="9" stroke-linecap="round"/>
    <circle cx="100" cy="104" r="9" fill="${k}"/>`,
  dinheiro: () => `
    <rect x="22" y="70" width="156" height="84" rx="8" fill="#5FB86B" ${s} transform="rotate(-8 100 112)"/>
    <rect x="22" y="58" width="156" height="84" rx="8" fill="#85D88F" ${s}/>
    <circle cx="100" cy="100" r="24" fill="#5FB86B" stroke="${k}" stroke-width="5"/>
    <text data-layout-ignore x="100" y="112" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="34" fill="${k}">$</text>`,
  interrogacao: () => `
    <text data-layout-ignore x="100" y="170" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="190" fill="#FFE600" stroke="${k}" stroke-width="8" paint-order="stroke">?</text>`,
  exclamacao: () => `
    <text data-layout-ignore x="100" y="170" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="190" fill="#E63946" stroke="${k}" stroke-width="8" paint-order="stroke">!</text>`,
  foguete: () => `
    <g transform="rotate(35 100 100)">
      <path d="M100 10 Q140 50 136 120 L64 120 Q60 50 100 10 Z" fill="#fff" ${s}/>
      <circle cx="100" cy="70" r="16" fill="#7FD1FF" ${s}/>
      <path d="M64 96 L40 136 L68 128 Z M136 96 L160 136 L132 128 Z" fill="#E63946" ${s}/>
      <path d="M76 124 Q100 196 124 124 Z" fill="#FF9F1C" ${s}/>
      <path d="M88 126 Q100 166 112 126 Z" fill="#FFE600"/>
    </g>`,
  comentario: () => `
    <path d="M24 40 Q24 24 40 24 L160 24 Q176 24 176 40 L176 120 Q176 136 160 136 L84 136 L48 172 L54 136 L40 136 Q24 136 24 120 Z" fill="#fff" ${s}/>
    <circle cx="66" cy="80" r="11" fill="${k}"/><circle cx="100" cy="80" r="11" fill="${k}"/><circle cx="134" cy="80" r="11" fill="${k}"/>`,
  coracao: () => `
    <path d="M100 172 C30 120 16 80 40 50 C62 24 92 34 100 60 C108 34 138 24 160 50 C184 80 170 120 100 172 Z" fill="#E63946" ${s}/>
    <path d="M52 66 Q60 52 74 52" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`,
  fogo: () => `
    <path d="M100 14 C126 56 168 74 160 128 C154 168 126 186 100 186 C70 186 40 166 40 124 C40 92 62 80 70 54 C84 74 82 92 92 96 C100 70 92 40 100 14 Z" fill="#FF6B1A" ${s}/>
    <path d="M100 96 C116 120 136 130 128 158 C122 176 78 178 72 152 C68 132 86 124 92 106 Z" fill="#FFE600"/>`,
  celular: () => `
    <rect x="52" y="12" width="96" height="176" rx="18" fill="#2B2D42" ${s}/>
    <rect x="62" y="34" width="76" height="128" rx="6" fill="#fff"/>
    <rect x="70" y="46" width="60" height="22" rx="8" fill="#E63946"/><rect x="70" y="78" width="46" height="14" rx="6" fill="#D0D0D0"/>
    <rect x="70" y="100" width="56" height="14" rx="6" fill="#D0D0D0"/><circle cx="100" cy="174" r="6" fill="#8D99AE"/>`,
  estrela: () => `
    <path d="M100 14 L124 72 L186 76 L138 116 L154 178 L100 144 L46 178 L62 116 L14 76 L76 72 Z" fill="#FFE600" ${s}/>`,
  lampada: () => `
    <path d="M100 18 C56 18 34 52 40 86 C44 110 66 122 70 146 L130 146 C134 122 156 110 160 86 C166 52 144 18 100 18 Z" fill="#FFE600" ${s}/>
    <rect x="70" y="146" width="60" height="34" rx="8" fill="#8D99AE" ${s}/>
    <path d="M86 112 L100 84 L114 112" fill="none" stroke="${k}" stroke-width="6" stroke-linecap="round"/>`,
  trofeu: () => `
    <path d="M56 26 L144 26 L140 90 Q100 130 60 90 Z" fill="#FFC43D" ${s}/>
    <path d="M56 40 Q18 40 26 72 Q34 96 64 96 M144 40 Q182 40 174 72 Q166 96 136 96" fill="none" ${s}/>
    <rect x="86" y="112" width="28" height="34" fill="#FFC43D" ${s}/><rect x="56" y="146" width="88" height="30" rx="6" fill="#8D5524" ${s}/>`,
  caveira: () => `
    <path d="M100 20 C52 20 30 54 34 92 C36 116 52 126 58 134 L58 166 L142 166 L142 134 C148 126 164 116 166 92 C170 54 148 20 100 20 Z" fill="#F5F5F5" ${s}/>
    <circle cx="74" cy="96" r="18" fill="${k}"/><circle cx="126" cy="96" r="18" fill="${k}"/>
    <path d="M100 116 L90 136 L110 136 Z" fill="${k}"/><path d="M80 166 L80 150 M100 166 L100 150 M120 166 L120 150" ${s}/>`,
};

export function svgProp(nome, opcoes = {}) {
  const f = PROPS[nome];
  if (!f) throw new Error(`Objeto desconhecido: "${nome}". Disponíveis: ${Object.keys(PROPS).join(", ")}`);
  return `<svg viewBox="0 0 200 200" width="100%" height="100%" overflow="visible" xmlns="http://www.w3.org/2000/svg">${f(opcoes)}</svg>`;
}
