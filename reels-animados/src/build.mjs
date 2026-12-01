#!/usr/bin/env node
// Gera um projeto HyperFrames (vídeo vertical 9:16) a partir de uma história em JSON.
// Uso: node src/build.mjs historias/minha-historia.json [--sem-musica] [--sem-sfx] [--refazer-voz]
//
// Etapas: narração (ElevenLabs, com tempo de cada palavra) → divisão em cenas → cenas animadas
// (personagem, objetos, números, câmera) → legendas destacadas → efeitos sonoros e trilha → index.html

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { svgPersonagem, resolverPose, RIG, EXPRESSOES } from "./personagem.mjs";
import { svgProp } from "./props.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..");
const W = 1080, H = 1920;
const API = "https://api.elevenlabs.io";

const args = process.argv.slice(2);
const arquivo = args.find((a) => !a.startsWith("--"));
if (!arquivo) {
  console.error("Uso: node src/build.mjs historias/<historia>.json");
  process.exit(1);
}
const flag = (f) => args.includes(f);
const historia = JSON.parse(fs.readFileSync(arquivo, "utf8"));
const slug = historia.slug || path.basename(arquivo, ".json");
const PROJ = path.join(RAIZ, "projetos", slug);
const ASSETS = path.join(PROJ, "assets");
const CACHE_SFX = path.join(RAIZ, "cache", "sfx");
fs.mkdirSync(path.join(PROJ, "compositions"), { recursive: true });
fs.mkdirSync(ASSETS, { recursive: true });
fs.mkdirSync(CACHE_SFX, { recursive: true });

const log = (...m) => console.log("•", ...m);
const r3 = (n) => Math.round(n * 1000) / 1000;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const normal = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}]/gu, "");

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function duracaoAudio(f) {
  return parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
}

async function postAudio(url, corpo, destino) {
  const r = await fetch(API + url, {
    method: "POST",
    headers: { "content-type": "application/json", "xi-api-key": process.env.ELEVENLABS_API_KEY || "proxy" },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error(`${url} → ${r.status} ${await r.text()}`);
  fs.writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
}

// ───────────────────────── 1. Narração com tempos por palavra ─────────────────────────
async function narracao() {
  const texto = historia.cenas.map((c) => c.texto.trim()).join(" ");
  const voz = historia.voz || {};
  const hash = crypto.createHash("sha1").update(JSON.stringify([texto, voz])).digest("hex").slice(0, 12);
  const fMp3 = path.join(ASSETS, "voz.mp3"), fJson = path.join(ASSETS, "voz.json");
  if (!flag("--refazer-voz") && fs.existsSync(fJson) && fs.existsSync(fMp3)) {
    const c = JSON.parse(fs.readFileSync(fJson, "utf8"));
    if (c.hash === hash) return c;
  }
  log("Gerando narração na ElevenLabs…");
  const r = await fetch(`${API}/v1/text-to-speech/${voz.id || "7lu3ze7orhWaNeSPowWx"}/with-timestamps`, {
    method: "POST",
    headers: { "content-type": "application/json", "xi-api-key": process.env.ELEVENLABS_API_KEY || "proxy" },
    body: JSON.stringify({
      text: texto,
      model_id: voz.modelo || "eleven_multilingual_v2",
      voice_settings: { stability: 0.38, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: voz.velocidade || 1.05 },
    }),
  });
  if (!r.ok) throw new Error(`TTS → ${r.status} ${await r.text()}`);
  const j = await r.json();
  fs.writeFileSync(fMp3, Buffer.from(j.audio_base64, "base64"));
  const a = j.alignment;
  const palavras = [];
  let atual = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) { if (atual) palavras.push(atual); atual = null; return; }
    if (!atual) atual = { text: "", start: a.character_start_times_seconds[i], end: 0 };
    atual.text += ch;
    atual.end = a.character_end_times_seconds[i];
  });
  if (atual) palavras.push(atual);
  const dados = { hash, palavras, duracao: duracaoAudio(fMp3) };
  fs.writeFileSync(fJson, JSON.stringify(dados, null, 1));
  return dados;
}

// ───────────────────────── 2. Efeitos sonoros e trilha ─────────────────────────
const SFX = {
  pop: "short cartoon bubble pop, clean, snappy",
  whoosh: "very short fast whoosh swish transition sound",
  cash: "cash register cha-ching coins, short",
  boing: "short cartoon spring boing jump sound",
  carimbo: "heavy rubber stamp thud impact, short",
  festa: "party horn and confetti pop celebration, short",
  foguete: "cartoon rocket launch whoosh upward, short",
};

async function garantirSfx(nome) {
  const f = path.join(CACHE_SFX, `${nome}.mp3`);
  if (!fs.existsSync(f)) {
    log(`Gerando efeito sonoro "${nome}"…`);
    await postAudio("/v1/sound-generation", { text: SFX[nome], duration_seconds: nome === "festa" || nome === "foguete" ? 1.6 : 0.8, prompt_influence: 0.6 }, f);
  }
  const dst = path.join(ASSETS, "sfx", `${nome}.mp3`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(f, dst);
  return duracaoAudio(dst);
}

// Retorna a lista de trechos de trilha [{ src, dur }] que cobrem o vídeo.
async function garantirMusica(dur) {
  const f = path.join(ASSETS, "musica.mp3");
  const fMeta = f + ".txt";
  const chave = `${historia.musica}|${Math.ceil(dur)}`;
  if (fs.existsSync(f) && fs.existsSync(fMeta) && fs.readFileSync(fMeta, "utf8").startsWith(chave)) {
    return { arquivo: "assets/musica.mp3", dur: duracaoAudio(f), loop: fs.readFileSync(fMeta, "utf8").endsWith("|loop") };
  }
  log("Gerando trilha de fundo…");
  try {
    await postAudio("/v1/music", { prompt: historia.musica, music_length_ms: Math.ceil(dur + 1) * 1000, force_instrumental: true }, f);
    fs.writeFileSync(fMeta, chave);
    return { arquivo: "assets/musica.mp3", dur: duracaoAudio(f), loop: false };
  } catch (e) {
    console.warn("  /v1/music indisponível nesta chave; usando um loop de efeitos sonoros como trilha.");
  }
  try {
    await postAudio("/v1/sound-generation", { text: `${historia.musica}, seamless loop`, duration_seconds: 22, prompt_influence: 0.5 }, f);
    fs.writeFileSync(fMeta, chave + "|loop");
    return { arquivo: "assets/musica.mp3", dur: duracaoAudio(f), loop: true };
  } catch (e) {
    console.warn("  trilha indisponível:", e.message.slice(0, 160));
    return null;
  }
}

// ───────────────────────── 3. Cenas ─────────────────────────
const CORES = { amarelo: "#FFE600", vermelho: "#FF4D4D", verde: "#3CFF6E", azul: "#4DC9FF", rosa: "#FF7AD9", laranja: "#FF9F1C", branco: "#FFFFFF" };

function padraoCss(tipo, fundo) {
  const clara = "rgba(255,255,255,0.22)", escura = "rgba(0,0,0,0.07)";
  if (tipo === "raios") return `background: repeating-conic-gradient(from 0deg at 50% 50%, ${clara} 0deg 10deg, transparent 10deg 20deg);`;
  if (tipo === "bolinhas") return `background-image: radial-gradient(${clara} 14px, transparent 15px); background-size: 90px 90px;`;
  if (tipo === "grade") return `background-image: linear-gradient(${escura} 4px, transparent 4px), linear-gradient(90deg, ${escura} 4px, transparent 4px); background-size: 120px 120px;`;
  return "";
}

const fmtNum = (v) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function montarCena(cena, i, palavrasCena, dur, sfxEventos, inicioGlobal) {
  const id = `c${i + 1}`;
  const P = cena.personagem || {};
  const escala = 1.55 * (P.escala || 1);
  const px = P.x ?? 540;
  const pesY = 1640; // linha do chão
  const boxW = 520 * escala, boxH = 700 * escala;
  const pLeft = px - 260 * escala, pTop = pesY - (610 + 70) * escala;
  const local = (lx, ly) => [(lx + 60) * escala, (ly + 70) * escala]; // coords do personagem → px dentro da caixa
  const tl = [];
  const T = (s) => tl.push(s);
  const sfx = (t, nome, vol = 0.5) => sfxEventos.push({ t: inicioGlobal + Math.max(0, t), nome, vol });

  const quando = (chave, padrao = 0.15) => {
    if (chave == null) return padrao;
    const alvo = normal(chave);
    const w = palavrasCena.find((p) => normal(p.text).startsWith(alvo)) || palavrasCena.find((p) => normal(p.text).includes(alvo));
    if (!w) { console.warn(`  [${id}] palavra "${chave}" não encontrada; usando ${padrao}s`); return padrao; }
    return Math.max(0.05, w.start);
  };

  // ── Linha do tempo de expressões e poses
  const exprs = [{ t: 0, e: P.expressao || "neutro" }, ...(cena.expressoes || []).map((x) => ({ t: quando(x.em) - 0.08, e: x.e }))].sort((a, b) => a.t - b.t);
  const poses = [{ t: 0, p: P.pose || "idle" }, ...(cena.poses || []).map((x) => ({ t: quando(x.em) - 0.12, p: x.p }))].sort((a, b) => a.t - b.t);
  const exprEm = (t) => { let e = exprs[0].e; for (const x of exprs) if (x.t <= t) e = x.e; return EXPRESSOES[e] || EXPRESSOES.neutro; };
  const poseEm = (t) => { let p = poses[0].p; for (const x of poses) if (x.t <= t) p = x.p; return p; };

  const html = [];
  const sel = (s) => `"#${id}-${s}"`;

  // ── Fundo
  html.push(`<div class="fundo" style="background:${cena.fundo || "#FFD23F"}"></div>`);
  html.push(`<div class="padrao" id="${id}-padrao" style="${padraoCss(cena.padrao, cena.fundo)}"></div>`);
  if (cena.padrao === "raios") T(`tl.fromTo(${sel("padrao")}, { rotation: 0 }, { rotation: ${r3(dur * 9)}, duration: ${r3(dur)}, ease: "none" }, 0);`);
  else if (cena.padrao) T(`tl.fromTo(${sel("padrao")}, { x: 0, y: 0 }, { x: ${r3(-dur * 30)}, y: ${r3(-dur * 30)}, duration: ${r3(dur)}, ease: "none" }, 0);`);

  // ── Câmera (3 camadas: entrada, deriva, impactos)
  const entrada = i % 2 === 0 ? "zoom" : "chicote";
  if (entrada === "zoom") T(`tl.fromTo(${sel("cam1")}, { scale: 1.35, rotation: -3 }, { scale: 1, rotation: 0, duration: 0.38, ease: "power3.out" }, 0);`);
  else T(`tl.fromTo(${sel("cam1")}, { x: 700, skewX: -12 }, { x: 0, skewX: 0, duration: 0.32, ease: "power4.out" }, 0);`);
  if (i > 0) sfx(-0.05, "whoosh", 0.35);
  const cam = cena.camera || "push";
  if (cam === "pan") T(`tl.fromTo(${sel("cam2")}, { x: 36, scale: 1.04 }, { x: -36, scale: 1.08, duration: ${r3(dur)}, ease: "none" }, 0);`);
  else T(`tl.fromTo(${sel("cam2")}, { scale: 1 }, { scale: 1.08, duration: ${r3(dur)}, ease: "none" }, 0);`);
  const impactos = [];
  if (cam === "punch") {
    const destaques = Object.keys(cena.destaques || {});
    const alvo = destaques.length ? quando(destaques[0]) : 0.6;
    impactos.push(alvo);
  }
  for (const a of cena.acoes || []) if (a.tipo === "tremer") impactos.push(quando(a.em));
  const zooms = (cena.acoes || []).filter((a) => a.tipo === "zoomRosto").map((a) => quando(a.em));
  for (let k = impactos.length - 1; k >= 0; k--) if (zooms.some((z) => Math.abs(z - impactos[k]) < 1.5)) impactos.splice(k, 1);
  let ultimoImpacto = -1;
  for (const t of impactos.sort((a, b) => a - b)) {
    if (t - ultimoImpacto < 0.7) continue;
    ultimoImpacto = t;
    T(`tl.fromTo(${sel("cam3")}, { scale: 1 }, { scale: 1.13, duration: 0.09, ease: "power2.out" }, ${r3(t - 0.02)});`);
    T(`tl.fromTo(${sel("cam3")}, { scale: 1.13 }, { scale: 1, duration: 0.5, ease: "power2.inOut" }, ${r3(t + 0.07)});`);
  }

  // ── Personagem
  const pid = `${id}-p`;
  const ombroY = pTop + local(0, 300)[1];
  T(`tl.fromTo(${sel("p-take")}, { scaleY: 0.8, scaleX: 1.1 }, { scaleY: 1, scaleX: 1, duration: 0.45, ease: "elastic.out(1, 0.45)" }, 0.02);`);
  const ciclo = 1.3, rep = Math.max(1, Math.floor(dur / ciclo) * 2 - 1);
  T(`tl.fromTo(${sel("p-resp")}, { scaleY: 1 }, { scaleY: 1.018, duration: ${ciclo / 2}, ease: "sine.inOut", yoyo: true, repeat: ${rep} }, 0);`);

  // Estados do rosto (olhos, sobrancelhas, boca) com piscadas e fala sincronizada
  const r = rng(i * 977 + 13);
  const piscadas = [];
  for (let t = 0.6 + r() * 0.8; t < dur - 0.2; t += 2.2 + r() * 1.6) piscadas.push(t);
  const bocaAberta = (t) => palavrasCena.some((w) => {
    if (t < w.start || t >= w.end) return false;
    const fase = (t - w.start) % 0.16;
    return fase < 0.09;
  });
  const marcas = new Set([0]);
  for (const w of palavrasCena) for (let t = w.start; t < w.end; t += 0.16) { marcas.add(r3(t)); marcas.add(r3(Math.min(t + 0.09, w.end))); }
  for (const w of palavrasCena) marcas.add(r3(w.end));
  for (const p of piscadas) { marcas.add(r3(p)); marcas.add(r3(p + 0.1)); }
  for (const e of exprs) marcas.add(r3(Math.max(0, e.t)));
  const estado = (t) => {
    const ex = exprEm(t);
    const pisc = ex.olhos !== "feliz" && piscadas.some((p) => t >= p && t < p + 0.1);
    return { olhos: pisc ? "fechado" : ex.olhos, sobr: ex.sobr, boca: bocaAberta(t) ? "aberta" : ex.boca };
  };
  let ant = estado(0);
  for (const t of [...marcas].filter((t) => t > 0 && t < dur).sort((a, b) => a - b)) {
    const e = estado(t + 0.001);
    for (const g of ["olhos", "sobr", "boca"]) {
      if (e[g] !== ant[g]) {
        T(`tl.set("#${pid}-${g}-${ant[g]}", { opacity: 0 }, ${t}); tl.set("#${pid}-${g}-${e[g]}", { opacity: 1 }, ${t});`);
      }
    }
    ant = e;
  }
  // Pupilas e "take" a cada troca de expressão
  T(`tl.set("#${pid}-corpo .pup", { x: ${exprEm(0).pupila[0]}, y: ${exprEm(0).pupila[1]} }, 0);`);
  for (const x of exprs.slice(1)) {
    const ex = EXPRESSOES[x.e] || EXPRESSOES.neutro;
    T(`tl.to("#${pid}-corpo .pup", { x: ${ex.pupila[0]}, y: ${ex.pupila[1]}, duration: 0.15, ease: "power2.out" }, ${r3(x.t)});`);
    T(`tl.fromTo(${sel("p-take")}, { scaleY: 0.9, scaleX: 1.06 }, { scaleY: 1, scaleX: 1, duration: 0.4, ease: "elastic.out(1, 0.5)" }, ${r3(x.t)});`);
  }

  // Poses (braços por cinemática inversa)
  let poseAnt = resolverPose(poses[0].p);
  for (const x of poses.slice(1)) {
    const nova = resolverPose(x.p);
    for (const lado of ["E", "D"]) {
      const S = lado === "E" ? RIG.ombroE : RIG.ombroD;
      const Ey = S[1] + RIG.braco;
      T(`tl.fromTo("#${pid}-braco${lado}", { attr: { transform: "rotate(${poseAnt[lado].a} ${S[0]} ${S[1]})" } }, { attr: { transform: "rotate(${nova[lado].a} ${S[0]} ${S[1]})" }, duration: 0.28, ease: "back.out(1.7)" }, ${r3(x.t)});`);
      T(`tl.fromTo("#${pid}-ante${lado}", { attr: { transform: "rotate(${poseAnt[lado].b} ${S[0]} ${Ey})" } }, { attr: { transform: "rotate(${nova[lado].b} ${S[0]} ${Ey})" }, duration: 0.32, ease: "back.out(1.7)" }, ${r3(x.t + 0.03)});`);
    }
    poseAnt = nova;
  }
  // Gestos enquanto fala em pose neutra + cabeça balançando
  let inc = 0, cabAnt = 0;
  palavrasCena.forEach((w, k) => {
    if (k % 3 === 0) {
      inc = k % 6 === 0 ? 4 : -4;
      T(`tl.fromTo("#${pid}-cabeca", { attr: { transform: "rotate(${cabAnt} ${RIG.pescoco[0]} ${RIG.pescoco[1]})" } }, { attr: { transform: "rotate(${inc} ${RIG.pescoco[0]} ${RIG.pescoco[1]})" }, duration: 0.22, ease: "power2.out" }, ${r3(w.start)});`);
      cabAnt = inc;
    }
    if (k % 4 === 2 && poseEm(w.start) === "idle") {
      const lado = k % 8 === 2 ? "D" : "E";
      const S = lado === "E" ? RIG.ombroE : RIG.ombroD;
      const Ey = S[1] + RIG.braco;
      const base = poseAnt && resolverPose("idle")[lado].b;
      const gesto = lado === "D" ? base + 70 : base - 70;
      T(`tl.fromTo("#${pid}-ante${lado}", { attr: { transform: "rotate(${base} ${S[0]} ${Ey})" } }, { attr: { transform: "rotate(${r3(gesto)} ${S[0]} ${Ey})" }, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1 }, ${r3(w.start)});`);
    }
  });

  // Ações do corpo
  for (const a of cena.acoes || []) {
    const t = r3(quando(a.em));
    if (a.tipo === "pulo") {
      T(`tl.fromTo(${sel("p-acao")}, { y: 0 }, { y: -130, duration: 0.22, ease: "power2.out" }, ${t});`);
      T(`tl.fromTo(${sel("p-acao")}, { y: -130 }, { y: 0, duration: 0.2, ease: "power2.in" }, ${r3(t + 0.22)});`);
      T(`tl.fromTo(${sel("p-take")}, { scaleY: 0.82, scaleX: 1.1 }, { scaleY: 1, scaleX: 1, duration: 0.45, ease: "elastic.out(1, 0.4)" }, ${r3(t + 0.42)});`);
      sfx(t, "boing", 0.3);
    } else if (a.tipo === "tremer") {
      T(`tl.fromTo(${sel("p-acao")}, { x: -14 }, { x: 14, duration: 0.05, ease: "none", yoyo: true, repeat: 9 }, ${t});`);
      T(`tl.set(${sel("p-acao")}, { x: 0 }, ${r3(t + 0.5)});`);
    } else if (a.tipo === "agachar") {
      T(`tl.fromTo(${sel("p-acao")}, { scaleY: 1, y: 0 }, { scaleY: 0.9, y: 24, duration: 0.25, ease: "power2.out" }, ${t});`);
      T(`tl.fromTo(${sel("p-acao")}, { scaleY: 0.9, y: 24 }, { scaleY: 1, y: 0, duration: 0.35, ease: "back.out(2)" }, ${r3(t + 1)});`);
    } else if (a.tipo === "desmaiar") {
      T(`tl.fromTo(${sel("p-acao")}, { rotation: 0, y: 0 }, { rotation: -78, y: 60, duration: 0.6, ease: "bounce.out" }, ${r3(t + 0.2)});`);
      sfx(t + 0.5, "carimbo", 0.4);
    } else if (a.tipo === "zoomRosto") {
      const [fx, fy] = local(200, 230);
      const ox = pLeft + fx, oy = pTop + fy;
      T(`tl.set(${sel("cam3")}, { transformOrigin: "${r3(ox)}px ${r3(oy)}px" }, ${r3(t - 0.01)});`);
      T(`tl.fromTo(${sel("cam3")}, { scale: 1 }, { scale: 1.45, duration: 0.14, ease: "power3.out" }, ${t});`);
      T(`tl.fromTo(${sel("cam3")}, { scale: 1.45 }, { scale: 1, duration: 0.4, ease: "power2.inOut" }, ${r3(t + 0.9)});`);
      T(`tl.set(${sel("cam3")}, { transformOrigin: "540px 960px" }, ${r3(t + 1.31)});`);
    }
  }

  // ── Elementos
  const elsAtras = [], elsMao = [], elsFrente = [];
  (cena.elementos || []).forEach((el, n) => {
    const eid = `${id}-e${n}`;
    const t0 = r3(Math.max(0.05, quando(el.em) - 0.05));
    const tamanho = el.tamanho || 180;
    const rot = el.rot || 0;
    let x = el.x ?? 540, y = el.y ?? 480;
    let destino = elsAtras;
    if (el.naMao) {
      const pose = resolverPose(poseEm(t0 + 0.2));
      const [ex, ey] = pose.E.mao, [dx, dy] = pose.D.mao;
      const junto = Math.hypot(ex - dx, ey - dy) < 120;
      const [hx, hy] = junto ? [(ex + dx) / 2, (ey + dy) / 2] : [dx, dy];
      [x, y] = local(hx, hy - 10);
      destino = elsMao;
    }
    if (el.tipo === "chuva" || el.tipo === "confete") destino = elsFrente;

    const camadas = (inner, w = tamanho, h = tamanho, extra = "") =>
      `<div class="pos" style="left:${r3(x)}px;top:${r3(y)}px"><div class="ctr" style="width:${w}px;height:${h === "auto" ? "auto" : h + "px"};${extra}"><div class="in" id="${eid}"><div class="idle" id="${eid}-idle">${inner}</div></div></div></div>`;
    const sumir = (tFim) => {
      T(`tl.to("#${eid}", { scale: 0, opacity: 0, duration: 0.18, ease: "power2.in" }, ${r3(tFim)});`);
    };
    const tSai = el.sai ? quando(el.sai) - 0.1 : null;
    const fimIdle = tSai ?? dur;
    const idle = () => {
      const d = Math.max(0.3, fimIdle - t0 - 0.5);
      if (el.idle === "flutuar") T(`tl.fromTo("#${eid}-idle", { y: 0 }, { y: -20, duration: 0.8, ease: "sine.inOut", yoyo: true, repeat: ${Math.max(1, Math.floor(d / 0.8))} }, ${r3(t0 + 0.5)});`);
      if (el.idle === "balancar") T(`tl.fromTo("#${eid}-idle", { rotation: -9 }, { rotation: 9, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: ${Math.max(1, Math.floor(d / 0.5))} }, ${r3(t0 + 0.4)});`);
      if (el.idle === "pulsar") T(`tl.fromTo("#${eid}-idle", { scale: 1 }, { scale: 1.08, duration: 0.4, ease: "sine.inOut", yoyo: true, repeat: ${Math.max(1, Math.floor(d / 0.4))} }, ${r3(t0 + 0.4)});`);
      if (el.idle === "girarPonteiro") T(`tl.fromTo("#${eid} .ponteiro", { rotation: 0 }, { rotation: ${Math.round(d * 540)}, svgOrigin: "100 104", duration: ${r3(d)}, ease: "none" }, ${r3(t0 + 0.3)});`);
    };
    const entrar = (anim = "pop") => {
      if (anim === "pop") T(`tl.fromTo("#${eid}", { opacity: 1, scale: 0, rotation: ${rot - 25} }, { opacity: 1, scale: 1, rotation: ${rot}, duration: 0.38, ease: "back.out(2.4)" }, ${t0});`);
      else if (anim === "drop") T(`tl.fromTo("#${eid}", { opacity: 1, y: -900, rotation: ${rot} }, { opacity: 1, y: 0, rotation: ${rot}, duration: 0.6, ease: "bounce.out" }, ${t0});`);
      else if (anim === "slideL") T(`tl.fromTo("#${eid}", { opacity: 1, x: -800, rotation: ${rot - 30} }, { opacity: 1, x: 0, rotation: ${rot}, duration: 0.42, ease: "back.out(1.6)" }, ${t0});`);
      else if (anim === "slideR") T(`tl.fromTo("#${eid}", { opacity: 1, x: 800, rotation: ${rot + 30} }, { opacity: 1, x: 0, rotation: ${rot}, duration: 0.42, ease: "back.out(1.6)" }, ${t0});`);
      else if (anim === "spin") T(`tl.fromTo("#${eid}", { opacity: 1, scale: 0, rotation: ${rot - 360} }, { opacity: 1, scale: 1, rotation: ${rot}, duration: 0.55, ease: "back.out(1.8)" }, ${t0});`);
      else if (anim === "voo") T(`tl.fromTo("#${eid}", { opacity: 0, x: -500, y: 700, scale: 0.6 }, { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.7, ease: "power3.out" }, ${t0});`);
      else if (anim === "carimbo") {
        T(`tl.fromTo("#${eid}", { opacity: 0, scale: 2.8, rotation: ${rot + 12} }, { opacity: 1, scale: 1, rotation: ${rot}, duration: 0.2, ease: "power4.in" }, ${t0});`);
        T(`tl.fromTo(${sel("cam3")}, { x: -10, y: 6 }, { x: 0, y: 0, duration: 0.3, ease: "elastic.out(1, 0.3)" }, ${r3(t0 + 0.2)});`);
      }
      if (tSai != null) sumir(tSai);
      idle();
    };

    if (el.tipo === "prop") {
      destino.push(camadas(svgProp(el.svg, el)));
      entrar(el.anim || "pop");
      sfx(t0, el.svg === "foguete" ? "foguete" : "pop", 0.35);
    } else if (el.tipo === "texto") {
      const estilo = el.estilo || "etiqueta";
      const w = el.largura || 900;
      const cor = el.cor || "#1A1A1A";
      const css = estilo === "carimbo"
        ? `color:${cor};border:12px solid ${cor};background:rgba(255,255,255,0.92);border-radius:28px;padding:6px 34px;`
        : estilo === "etiqueta"
          ? `color:${cor};background:${el.fundoTexto || "#FFE600"};border:7px solid #1A1A1A;border-radius:22px;padding:14px 30px;box-shadow:0 10px 0 #1A1A1A;`
          : `color:${cor};-webkit-text-stroke:14px #1A1A1A;paint-order:stroke fill;`;
      destino.push(camadas(`<div class="txt" style="font-size:${el.tamanho || 90}px;${css}">${esc(el.texto)}</div>`, w, "auto", "display:flex;justify-content:center;"));
      entrar(estilo === "carimbo" ? "carimbo" : el.anim || "pop");
      sfx(t0 + (estilo === "carimbo" ? 0.18 : 0), estilo === "carimbo" ? "carimbo" : "pop", 0.4);
    } else if (el.tipo === "numero") {
      const w = el.largura || 900;
      const maior = (el.prefixo || "") + fmtNum(Math.max(Math.abs(el.de || 0), Math.abs(el.ate))) + (el.sufixo || "");
      const fsNum = Math.min(el.tamanho || 110, Math.floor(w / (maior.length * 0.66)));
      destino.push(camadas(`<div class="num" id="${eid}-n" style="font-size:${fsNum}px;color:${el.cor || "#1B9E3E"}">${esc((el.prefixo || "") + fmtNum(el.de || 0) + (el.sufixo || ""))}</div>`, w, "auto", "display:flex;justify-content:center;"));
      entrar("pop");
      const dConta = Math.min(el.duracao || 1.3, Math.max(0.4, dur - t0 - 0.4));
      T(`(function(){ const o = { v: ${el.de || 0} }; const n = document.querySelector("#${eid}-n");
        tl.fromTo(o, { v: ${el.de || 0} }, { v: ${el.ate}, duration: ${r3(dConta)}, ease: "power2.out",
          onUpdate: () => { n.textContent = ${JSON.stringify(el.prefixo || "")} + String(Math.round(o.v)).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ".") + ${JSON.stringify(el.sufixo || "")}; } }, ${r3(t0 + 0.1)}); })();`);
      T(`tl.fromTo("#${eid}-idle", { scale: 1 }, { scale: 1.15, duration: 0.12, ease: "power2.out", yoyo: true, repeat: 1 }, ${r3(t0 + 0.1 + dConta)});`);
      sfx(t0 + 0.1 + dConta - 0.15, "cash", 0.45);
    } else if (el.tipo === "janela") {
      const w = el.largura || 560;
      const linhas = (el.linhas || []).map((l, k) => `<div class="jl" id="${eid}-l${k}">${esc(l)}</div>`).join("");
      destino.push(camadas(`<div class="janela"><div class="jbar"><i></i><i></i><i></i><span>${esc(el.titulo || "")}</span></div><div class="jcorpo">${linhas}</div></div>`, w, "auto"));
      entrar("pop");
      (el.linhas || []).forEach((_, k) => {
        T(`tl.fromTo("#${eid}-l${k}", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.25, ease: "back.out(2)" }, ${r3(t0 + 0.35 + k * 0.5)});`);
        sfx(t0 + 0.35 + k * 0.5, "pop", 0.2);
      });
      sfx(t0, "pop", 0.35);
    } else if (el.tipo === "grafico") {
      const w = el.largura || 760, h = el.altura || 420;
      const rr = rng(i * 31 + n);
      const pts = [];
      const N = 14;
      for (let k = 0; k <= N; k++) {
        const fx = k / N;
        const base = Math.pow(fx, 3.2);
        const ruido = k > 0 && k < N ? (rr() - 0.5) * 0.12 : 0;
        pts.push([30 + fx * (w - 60), h - 40 - Math.min(1, Math.max(0, base + ruido)) * (h - 90)]);
      }
      const d = "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join(" L");
      const area = `${d} L${(w - 30).toFixed(1)} ${h - 40} L30 ${h - 40} Z`;
      const cor = el.cor || "#3CFF6E";
      destino.push(camadas(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" overflow="visible">
        <rect x="0" y="0" width="${w}" height="${h}" rx="26" fill="rgba(0,0,0,0.35)" stroke="#1A1A1A" stroke-width="7"/>
        <path d="M30 ${h - 40} L${w - 30} ${h - 40}" stroke="rgba(255,255,255,0.5)" stroke-width="5"/>
        <path id="${eid}-area" d="${area}" fill="${cor}" opacity="0"/>
        <path id="${eid}-linha" d="${d}" pathLength="1" fill="none" stroke="${cor}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="1" opacity="0"/>
        <circle id="${eid}-pt" cx="${pts[N][0].toFixed(1)}" cy="${pts[N][1].toFixed(1)}" r="18" fill="#fff" stroke="#1A1A1A" stroke-width="6" opacity="0"/>
      </svg>`, w, h));
      entrar("pop");
      T(`tl.set("#${eid}-linha", { opacity: 1 }, ${r3(t0 + 0.26)});`);
      T(`tl.fromTo("#${eid}-linha", { attr: { "stroke-dashoffset": 1 } }, { attr: { "stroke-dashoffset": 0 }, duration: 1.4, ease: "power2.in" }, ${r3(t0 + 0.25)});`);
      T(`tl.fromTo("#${eid}-area", { opacity: 0 }, { opacity: 0.25, duration: 0.5 }, ${r3(t0 + 1.2)});`);
      T(`tl.fromTo("#${eid}-pt", { opacity: 0, scale: 0, svgOrigin: "${pts[N][0].toFixed(1)} ${pts[N][1].toFixed(1)}" }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(3)" }, ${r3(t0 + 1.6)});`);
      sfx(t0, "pop", 0.3);
    } else if (el.tipo === "balao") {
      const w = el.tamanho || 220;
      const pensamento = el.estilo === "pensamento";
      const conteudo = el.svg ? `<div style="position:absolute;inset:18%">${svgProp(el.svg, el)}</div>` : `<div class="btxt">${esc(el.texto || "")}</div>`;
      const forma = pensamento
        ? `<svg viewBox="0 0 200 160" width="100%" height="100%" overflow="visible"><path d="M50 130 C10 130 8 84 38 76 C26 40 70 18 92 36 C108 8 160 14 162 50 C196 54 196 108 160 114 C156 140 112 146 96 128 C82 144 58 142 50 130 Z" fill="#fff" stroke="#1A1A1A" stroke-width="7"/></svg>`
        : `<svg viewBox="0 0 200 160" width="100%" height="100%" overflow="visible"><path d="M30 20 L170 20 Q186 20 186 36 L186 110 Q186 126 170 126 L80 126 L44 156 L52 126 L30 126 Q14 126 14 110 L14 36 Q14 20 30 20 Z" fill="#fff" stroke="#1A1A1A" stroke-width="7"/></svg>`;
      destino.push(camadas(`<div style="position:absolute;inset:0">${forma}</div>${conteudo}`, w, Math.round(w * 0.8)));
      if (pensamento) {
        const [cx, cy] = [pLeft + local(200, 0)[0], pTop + local(200, 0)[1]];
        [0.25, 0.5, 0.75].forEach((f, k) => {
          const bx = x + (cx - x) * f, by = y + w * 0.35 + (cy - y - w * 0.35) * f;
          const rb = 26 - k * 7;
          destino.push(`<div class="pos" style="left:${r3(bx)}px;top:${r3(by)}px"><div class="ctr" style="width:${rb * 2}px;height:${rb * 2}px"><div class="in bolha" id="${eid}-b${k}"></div></div></div>`);
          T(`tl.fromTo("#${eid}-b${k}", { opacity: 1, scale: 0 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(3)" }, ${r3(t0 + (2 - k) * 0.08)});`);
        });
      }
      T(`tl.fromTo("#${eid}", { opacity: 1, scale: 0 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2.2)" }, ${r3(t0 + 0.24)});`);
      sfx(t0 + 0.2, "pop", 0.35);
    } else if (el.tipo === "chuva") {
      const q = el.quantidade || 8;
      const rr = rng(i * 101 + n * 7);
      for (let k = 0; k < q; k++) {
        const kx = 80 + rr() * 920, tk = r3(t0 + k * 0.12 + rr() * 0.1), rotk = Math.round((rr() - 0.5) * 720);
        const tam = Math.round((el.tamanho || 110) * (0.75 + rr() * 0.5));
        destino.push(`<div class="pos" style="left:${r3(kx)}px;top:-160px"><div class="ctr" style="width:${tam}px;height:${tam}px"><div class="in" id="${eid}-${k}">${svgProp(el.svg, el)}</div></div></div>`);
        T(`tl.fromTo("#${eid}-${k}", { opacity: 1, y: 0, rotation: 0 }, { opacity: 1, y: 2250, rotation: ${rotk}, duration: ${r3(1.5 + rr() * 0.6)}, ease: "power1.in" }, ${tk});`);
      }
      sfx(t0, "cash", 0.45);
    } else if (el.tipo === "confete") {
      const q = el.quantidade || 24;
      const rr = rng(i * 59 + n * 3);
      const cores = ["#FFE600", "#FF4D4D", "#3CFF6E", "#4DC9FF", "#FF7AD9", "#FF9F1C"];
      for (let k = 0; k < q; k++) {
        const ang = rr() * Math.PI * 2, dist = 260 + rr() * 380;
        const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 260;
        const rotK = Math.round(rr() * 540);
        destino.push(`<div class="pos" style="left:540px;top:820px"><div class="ctr" style="width:28px;height:44px"><div class="in conf" id="${eid}-${k}" style="background:${cores[k % cores.length]}"></div></div></div>`);
        T(`tl.fromTo("#${eid}-${k}", { opacity: 1, x: 0, y: 0, rotation: 0, scale: 0 }, { opacity: 1, x: ${r3(dx)}, y: ${r3(dy)}, rotation: ${rotK}, scale: 1, duration: 0.55, ease: "power3.out" }, ${t0});`);
        const rotF = rotK;
        T(`tl.fromTo("#${eid}-${k}", { x: ${r3(dx)}, y: ${r3(dy)}, rotation: ${rotF} }, { x: ${r3(dx)}, y: ${r3(dy + 900)}, rotation: ${rotF + 360}, duration: 1.6, ease: "power1.in" }, ${r3(t0 + 0.55)});`);
      }
      sfx(t0, "festa", 0.4);
    }
  });

  const [svgW, svgH] = [boxW, boxH];
  const sombraY = pesY - 6;
  html.push(`<div class="cam" id="${id}-cam1"><div class="cam" id="${id}-cam2"><div class="cam" id="${id}-cam3">
    <div class="sombra" style="left:${r3(px - 170 * escala)}px;top:${r3(sombraY - 14 * escala)}px;width:${r3(340 * escala)}px;height:${r3(40 * escala)}px"></div>
    <div class="camada">${elsAtras.join("\n")}</div>
    <div class="pers" style="left:${r3(pLeft)}px;top:${r3(pTop)}px;width:${r3(svgW)}px;height:${r3(svgH)}px">
      <div class="pw" id="${id}-p-acao"><div class="pw" id="${id}-p-take"><div class="pw" id="${id}-p-resp">${svgPersonagem(pid, { expressao: exprs[0].e, pose: poses[0].p })}</div>
      ${elsMao.join("\n")}</div></div>
    </div>
    <div class="camada">${elsFrente.join("\n")}</div>
  </div></div></div>`);

  // Saída rápida no fim de cada cena (o corte acontece no movimento)
  if (dur > 0.6) T(`tl.to(${sel("cam1")}, { scale: 1.06, duration: 0.12, ease: "power2.in" }, ${r3(dur - 0.12)});`);

  const cssPersOrigem = `${r3(boxW / 2)}px ${r3(local(0, 610)[1])}px`;
  return {
    id,
    html: `<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; font-family: "Montserrat", sans-serif; }
    [data-composition-id="${id}"] .fundo, [data-composition-id="${id}"] .cam, [data-composition-id="${id}"] .camada { position: absolute; inset: 0; }
    [data-composition-id="${id}"] .cam { transform-origin: 540px 960px; }
    [data-composition-id="${id}"] .padrao { position: absolute; left: -760px; top: -340px; width: 2600px; height: 2600px; }
    [data-composition-id="${id}"] .pers { position: absolute; }
    [data-composition-id="${id}"] .pw { position: absolute; inset: 0; transform-origin: ${cssPersOrigem}; }
    [data-composition-id="${id}"] .sombra { position: absolute; border-radius: 50%; background: rgba(0,0,0,0.18); }
    [data-composition-id="${id}"] .pos { position: absolute; width: 0; height: 0; }
    [data-composition-id="${id}"] .ctr { position: absolute; transform: translate(-50%, -50%); }
    [data-composition-id="${id}"] .in, [data-composition-id="${id}"] .idle { position: relative; width: 100%; height: 100%; }
    [data-composition-id="${id}"] .txt { font-weight: 900; text-transform: uppercase; text-align: center; line-height: 1.02; letter-spacing: -1px; }
    [data-composition-id="${id}"] .num { font-weight: 900; white-space: nowrap; text-align: center; -webkit-text-stroke: 16px #1A1A1A; paint-order: stroke fill; text-shadow: 0 10px 0 #1A1A1A; letter-spacing: -2px; }
    [data-composition-id="${id}"] .janela { background: #fff; border: 7px solid #1A1A1A; border-radius: 26px; box-shadow: 0 14px 0 #1A1A1A; overflow: hidden; }
    [data-composition-id="${id}"] .jbar { background: #1A1A1A; padding: 14px 20px; display: flex; gap: 10px; align-items: center; }
    [data-composition-id="${id}"] .jbar i { width: 20px; height: 20px; border-radius: 50%; background: #FF5F57; display: block; }
    [data-composition-id="${id}"] .jbar i:nth-child(2) { background: #FEBC2E; } [data-composition-id="${id}"] .jbar i:nth-child(3) { background: #28C840; }
    [data-composition-id="${id}"] .jbar span { color: #fff; font-weight: 700; font-size: 30px; margin-left: 12px; }
    [data-composition-id="${id}"] .jcorpo { padding: 24px 30px 30px; display: flex; flex-direction: column; gap: 16px; }
    [data-composition-id="${id}"] .jl { font-weight: 800; font-size: 40px; color: #1A1A1A; background: #F1F1F1; border-radius: 14px; padding: 12px 18px; }
    [data-composition-id="${id}"] .btxt { position: absolute; inset: 12% 10% 26%; display: flex; align-items: center; justify-content: center; text-align: center; font-weight: 900; font-size: 40px; color: #1A1A1A; }
    [data-composition-id="${id}"] .bolha { background: #fff; border: 6px solid #1A1A1A; border-radius: 50%; box-sizing: border-box; }
    [data-composition-id="${id}"] .conf { border: 4px solid #1A1A1A; border-radius: 6px; box-sizing: border-box; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}" data-layout-allow-overflow data-layout-allow-overlap>
    ${html.join("\n    ")}
  </div>
  <script>
    (function () {
      const tl = gsap.timeline({ paused: true });
      ${baseline(tl).join("\n      ")}
      window.__timelines["${id}"] = tl;
    })();
  </script>
</template>
`,
  };
}

// Vários fromTo no mesmo alvo: só o mais cedo renderiza imediatamente (estado estável ao buscar quadros).
function lerObjeto(str, i) {
  let prof = 0, j = i;
  for (; j < str.length; j++) { if (str[j] === "{") prof++; else if (str[j] === "}" && --prof === 0) return j + 1; }
  return -1;
}
function baseline(linhas) {
  const info = linhas.map((l, n) => {
    const m = /^tl\.fromTo\(([^,]+), \{/.exec(l);
    if (!m) return null;
    const iFrom = m[0].length - 1, fFrom = lerObjeto(l, iFrom);
    const iTo = l.indexOf("{", fFrom), fTo = lerObjeto(l, iTo);
    const pos = parseFloat(l.slice(fTo).replace(/^,\s*/, ""));
    return { n, alvo: m[1], iTo, pos };
  });
  const primeiro = {};
  for (const x of info) if (x && (!(x.alvo in primeiro) || x.pos < primeiro[x.alvo].pos)) primeiro[x.alvo] = x;
  return linhas.map((l, n) => {
    const x = info[n];
    if (!x || primeiro[x.alvo] === x) return l;
    return l.slice(0, x.iTo + 1) + " immediateRender: false," + l.slice(x.iTo + 1);
  });
}

// ───────────────────────── 4. Legendas ─────────────────────────
function montarLegendas(palavras, destaquesGlobais, dur) {
  const grupos = [];
  let g = [];
  palavras.forEach((w, k) => {
    g.push({ ...w, k });
    const prox = palavras[k + 1];
    const chars = g.map((x) => x.text).join(" ").length;
    const pontuacao = /[.,!?:;…]$/.test(w.text);
    const pausa = prox ? prox.start - w.end > 0.22 : true;
    if (g.length >= 3 || pontuacao || pausa || chars > 14 || (prox && chars + prox.text.length > 17)) { grupos.push(g); g = []; }
  });
  if (g.length) grupos.push(g);

  const html = [], tl = [];
  grupos.forEach((gr, n) => {
    const ini = r3(Math.max(0.05, gr[0].start - 0.06));
    const prox = grupos[n + 1];
    const fim = r3(Math.min(prox ? prox[0].start - 0.06 : dur, gr[gr.length - 1].end + 0.9));
    const gid = `lg${n}`;
    const spans = gr.map((w) => {
      const cor = destaquesGlobais.get(w.k);
      const limpa = w.text.replace(/^[«"“(]+|[»"”).,!?:;…]+$/g, "");
      return `<span class="w" id="lw${w.k}"${cor ? ` style="color:${cor}"` : ""}>${esc(limpa || w.text)}</span>`;
    }).join(" ");
    const len = gr.map((w) => w.text).join(" ").length;
    const fs = len > 14 ? 84 : len > 10 ? 96 : 110;
    html.push(`<div class="grupo" id="${gid}" style="font-size:${fs}px">${spans}</div>`);
    tl.push(`tl.set("#${gid}", { visibility: "visible" }, ${ini});`);
    tl.push(`tl.fromTo("#${gid}", { opacity: 1, scale: 0.72, y: 22 }, { opacity: 1, scale: 1, y: 0, duration: 0.16, ease: "back.out(2.6)" }, ${ini});`);
    gr.forEach((w) => {
      tl.push(`tl.fromTo("#lw${w.k}", { scale: 1.22 }, { scale: 1, duration: 0.22, ease: "power2.out" }, ${r3(Math.max(ini, w.start))});`);
    });
    tl.push(`tl.to("#${gid}", { opacity: 0, duration: 0.06, ease: "power2.in" }, ${r3(fim - 0.06)});`);
    tl.push(`tl.set("#${gid}", { opacity: 0, visibility: "hidden" }, ${fim});`);
  });

  return `<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; }
    [data-composition-id="legendas"] .grupo {
      position: absolute; left: 110px; right: 110px; bottom: 590px; text-align: center;
      font-family: "Montserrat", sans-serif; font-weight: 900; text-transform: uppercase; line-height: 1.05;
      color: #fff; -webkit-text-stroke: 18px #111; paint-order: stroke fill; letter-spacing: -1px;
      text-shadow: 0 9px 0 #111; overflow: visible; transform-origin: 50% 50%; visibility: hidden;
    }
    [data-composition-id="legendas"] .w { display: inline-block; transform-origin: 50% 70%; margin: 0 0.24em; }
  </style>
  <div id="root" data-composition-id="legendas" data-width="${W}" data-height="${H}">
    ${html.join("\n    ")}
  </div>
  <script>
    (function () {
      const tl = gsap.timeline({ paused: true });
      ${baseline(tl).join("\n      ")}
      window.__timelines["legendas"] = tl;
    })();
  </script>
</template>
`;
}

// ───────────────────────── 5. Montagem ─────────────────────────
async function main() {
  const voz = await narracao();
  const P = voz.palavras;
  // Divide as palavras da narração entre as cenas (pela contagem de palavras de cada texto)
  let cursor = 0;
  const porCena = historia.cenas.map((c) => {
    const n = c.texto.trim().split(/\s+/).length;
    const ws = P.slice(cursor, cursor + n);
    cursor += n;
    return ws;
  });
  if (cursor !== P.length) console.warn(`  aviso: ${P.length} palavras na narração, ${cursor} no roteiro`);

  const inicios = porCena.map((ws, i) => (i === 0 ? 0 : r3(Math.max(0, ws[0].start - 0.1))));
  const total = r3(P[P.length - 1].end + 1.2);
  const fins = inicios.map((s, i) => (i + 1 < inicios.length ? inicios[i + 1] : total));

  // Destaques: índice global da palavra → cor
  const destaques = new Map();
  let base = 0;
  historia.cenas.forEach((c, i) => {
    const d = c.destaques || {};
    const chaves = Object.entries(d).map(([k, v]) => [normal(k), CORES[v] || v]);
    porCena[i].forEach((w, k) => {
      const nw = normal(w.text);
      const hit = chaves.find(([k2]) => nw === k2);
      if (hit) destaques.set(base + k, hit[1]);
    });
    base += porCena[i].length;
  });

  const sfxEventos = [];
  const cenas = historia.cenas.map((c, i) => {
    const s = inicios[i], dur = r3(fins[i] - s);
    const ws = porCena[i].map((w) => ({ text: w.text, start: r3(w.start - s), end: r3(w.end - s) }));
    const cena = montarCena(c, i, ws, dur, sfxEventos, s);
    fs.writeFileSync(path.join(PROJ, "compositions", `${cena.id}.html`), cena.html);
    return { ...cena, start: s, dur };
  });
  fs.writeFileSync(path.join(PROJ, "compositions", "legendas.html"), montarLegendas(P, destaques, total));
  log(`${cenas.length} cenas, ${P.length} palavras, ${total.toFixed(1)}s`);

  // Áudio
  const audios = [`<audio id="voz" class="clip" src="assets/voz.mp3" data-start="0" data-duration="${r3(voz.duracao)}" data-track-index="3" data-volume="1"></audio>`];
  if (!flag("--sem-musica") && historia.musica) {
    const m = await garantirMusica(total);
    if (m) {
      const vol = historia.volumeMusica ?? 0.13;
      let t = 0, k = 0;
      while (t < total - 0.1) {
        const d = r3(Math.min(m.dur - (m.loop ? 0.05 : 0), total - t));
        audios.push(`<audio id="musica${k}" class="clip" src="${m.arquivo}" data-start="${r3(t)}" data-duration="${d}" data-track-index="${4 + (k % 2)}" data-volume="${vol}"></audio>`);
        t += d; k++;
        if (!m.loop) break;
      }
    }
  }
  if (!flag("--sem-sfx")) {
    const dur = {};
    for (const nome of new Set(sfxEventos.map((e) => e.nome))) dur[nome] = await garantirSfx(nome);
    const trilhas = []; // fim de cada trilha de efeitos
    sfxEventos.sort((a, b) => a.t - b.t).forEach((e, k) => {
      const d = Math.min(dur[e.nome], total - e.t);
      if (d <= 0.05) return;
      let tr = trilhas.findIndex((fim) => fim <= e.t);
      if (tr < 0) { tr = trilhas.length; trilhas.push(0); }
      trilhas[tr] = e.t + d;
      audios.push(`<audio id="sfx${k}" class="clip" src="assets/sfx/${e.nome}.mp3" data-start="${r3(e.t)}" data-duration="${r3(d)}" data-track-index="${6 + tr}" data-volume="${e.vol}"></audio>`);
    });
  }

  const hosts = cenas.map((c) => `<div id="${c.id}" data-composition-id="${c.id}" data-composition-src="compositions/${c.id}.html" data-start="${c.start}" data-duration="${c.dur}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>`);
  const index = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>${esc(historia.titulo || slug)}</title>
    <script src="assets/gsap.min.js"></script>
    <style>
      html, body { margin: 0; padding: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #111; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: #111; }
      #root > [data-composition-id] { position: absolute; inset: 0; }
      #legendas { z-index: 10; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="${W}" data-height="${H}">
      ${hosts.join("\n      ")}
      <div id="legendas" data-composition-id="legendas" data-composition-src="compositions/legendas.html" data-start="0" data-duration="${total}" data-track-index="2" data-track-kind="captions" data-width="${W}" data-height="${H}"></div>
      ${audios.join("\n      ")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
  fs.copyFileSync(path.join(AQUI, "vendor", "gsap.min.js"), path.join(ASSETS, "gsap.min.js"));
  fs.writeFileSync(path.join(PROJ, "index.html"), index);
  fs.writeFileSync(path.join(PROJ, "roteiro-cronometrado.txt"), cenas.map((c, i) => `${String(i + 1).padStart(2, "0")}  ${c.start.toFixed(2)}s → ${(c.start + c.dur).toFixed(2)}s  ${historia.cenas[i].texto}`).join("\n") + "\n");
  log(`Projeto gerado em ${path.relative(process.cwd(), PROJ)}/`);
}

main().catch((e) => { console.error(e); process.exit(1); });
