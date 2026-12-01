# Reels Animados: storytelling cartoon em 9:16

Sistema para produzir vídeos verticais (Reels, TikTok, Shorts) no estilo "história curiosa da internet contada por um personagem cartoon": personagem de cabelo afro que reage a cada frase, legendas grandes com palavras coloridas, números e objetos surgindo na tela, câmera sempre em movimento.

Você escreve **uma história em JSON** (texto de cada cena e o que aparece nela). O sistema faz o resto:

1. **Narração** pela ElevenLabs, com o tempo exato de cada palavra.
2. **Cenas** cortadas na fala: cada cena dura exatamente o trecho narrado.
3. **Personagem** que fala (boca sincronizada), pisca, muda de expressão, mexe os braços, pula, treme e desmaia na palavra certa.
4. **Elementos visuais** que entram na palavra em que são citados: objetos, números contando, carimbos, janelas de fórum, gráficos, chuva de moedas e confete.
5. **Legendas** de 2 a 3 palavras, com as palavras-chave nas cores definidas.
6. **Sons**: whoosh nos cortes, pop em cada objeto, cha-ching nos números, boing nos pulos, e trilha de fundo.
7. **Render** em MP4 1080×1920 com HyperFrames.

```bash
./fazer-video.sh historias/pizza-bitcoin.json      # → projetos/pizza-bitcoin/video.mp4
```

Só gerar o projeto (para abrir no preview e ajustar antes do render):

```bash
NODE_USE_ENV_PROXY=1 node src/build.mjs historias/pizza-bitcoin.json
cd projetos/pizza-bitcoin && npx hyperframes preview
```

Opções: `--sem-musica`, `--sem-sfx`, `--refazer-voz` (a narração fica em cache até o texto mudar).

## A fórmula do roteiro

O que segura a retenção nesse formato:

| Parte | Tempo | O que faz | Exemplo |
| --- | --- | --- | --- |
| **Gancho** | 0 a 3 s | O resultado absurdo primeiro, com um número na tela já no quadro 0 | "Esse cara pagou mais de um bilhão de dólares… em duas pizzas." |
| **Contexto** | 3 a 9 s | Quem, quando, onde, em uma frase por cena | "Em 2010, um programador chamado Laszlo estava com fome." |
| **Virada** | 9 a 17 s | A decisão estranha e o detalhe que parece pequeno | "Na época, isso valia uns quarenta e um dólares." |
| **Explosão** | 17 a 23 s | A consequência, com o maior movimento do vídeo | "e aquelas pizzas passaram a valer mais de um bilhão." |
| **Fecho** | 23 a 27 s | O desfecho ou o fato curioso final | "E ele diz que não se arrepende." |
| **Pergunta** | últimos 3 s | Uma pergunta que puxa comentário | "E você? Teria comido a pizza? Comenta aí!" |

Regras de escrita:

- **Uma ideia por cena**, de 6 a 16 palavras (cerca de 2 a 4 s de fala). Se precisar de "e" para juntar duas imagens, são duas cenas.
- **Cada cena tem uma imagem nova**: um objeto, um número ou uma reação do personagem. Nunca duas cenas seguidas só com o personagem falando.
- **Escreva números por extenso** ("quarenta e um dólares"): a voz lê melhor, e o número aparece na tela como elemento.
- Total de **25 a 45 s**: de 8 a 12 cenas.
- Linguagem falada: "esse cara", "só que", "detalhe:", "resultado?".

## Formato da história (JSON)

```jsonc
{
  "titulo": "As pizzas de 1 bilhão de dólares",
  "slug": "pizza-bitcoin",                       // nome da pasta em projetos/
  "voz": { "id": "7lu3ze7orhWaNeSPowWx", "velocidade": 1.08 },   // Lucas, voz BR de social media
  "musica": "upbeat playful cartoon background music…",          // descrição em inglês
  "volumeMusica": 0.13,
  "cenas": [
    {
      "texto": "Esse cara pagou mais de um bilhão de dólares... em duas pizzas.",
      "destaques": { "bilhão": "amarelo", "pizzas": "vermelho" },   // cor da palavra na legenda
      "fundo": "#FFD23F",
      "padrao": "raios",                          // raios | bolinhas | grade
      "camera": "punch",                          // push | punch | pan
      "personagem": { "x": 540, "escala": 1, "expressao": "malandro", "pose": "segurar" },
      "expressoes": [{ "em": "bilhão", "e": "chocado" }],   // "em" = palavra que dispara
      "poses":      [{ "em": "pizzas", "p": "maosParaCima" }],
      "acoes":      [{ "em": "pizzas", "tipo": "pulo" }],
      "elementos": [
        { "tipo": "numero", "em": "Esse", "de": 0, "ate": 1000000000, "prefixo": "US$ ", "x": 540, "y": 440 },
        { "tipo": "prop", "svg": "caixaPizza", "em": "pizzas", "naMao": true, "tamanho": 230 }
      ]
    }
  ]
}
```

A chave `"em"` é sempre uma palavra (ou o começo dela) do `texto` da própria cena: o elemento ou a reação acontece no instante em que a voz a fala. Sem `"em"`, acontece no início da cena.

### Personagem

| Campo | Valores |
| --- | --- |
| `expressao` / `expressoes[].e` | `neutro`, `feliz`, `chocado`, `triste`, `pensativo`, `malandro`, `bravo` |
| `pose` / `poses[].p` | `idle`, `segurar`, `maosParaCima`, `ombros`, `barriga`, `pensar`, `maosNoRosto`, `apontar_esq`, `apontar_dir`, `apontar_frente`, `comemorar`, `joinha` |
| `acoes[].tipo` | `pulo`, `tremer`, `agachar`, `desmaiar`, `zoomRosto` |
| `x`, `escala` | posição horizontal (540 = centro) e tamanho (1 = padrão) |

Sem configurar nada, ele já fala com a boca sincronizada, pisca, respira, balança a cabeça e gesticula.

### Elementos

| `tipo` | Para quê | Campos principais |
| --- | --- | --- |
| `prop` | objeto cartoon | `svg`, `x`, `y`, `tamanho`, `anim` (`pop`, `drop`, `slideL`, `slideR`, `spin`, `voo`), `idle` (`flutuar`, `balancar`, `pulsar`, `girarPonteiro`), `rot`, `naMao`, `sai` |
| `numero` | valor contando | `de`, `ate`, `prefixo`, `sufixo`, `duracao`, `cor` |
| `texto` | frase de impacto | `texto`, `estilo` (`carimbo`, `etiqueta`, `grande`), `cor`, `fundoTexto`, `largura` |
| `janela` | post, fórum, site | `titulo`, `linhas` (entram uma a uma) |
| `grafico` | algo subindo | `largura`, `altura`, `cor` |
| `balao` | fala ou pensamento | `estilo: "pensamento"`, `svg` ou `texto` |
| `chuva` | moedas ou notas caindo | `svg`, `quantidade` |
| `confete` | comemoração | `quantidade` |

Objetos (`svg`) disponíveis: `pizza`, `caixaPizza`, `bitcoin`, `laptop`, `calendario` (com `texto`), `relogio`, `dinheiro`, `interrogacao`, `exclamacao`, `foguete`, `comentario`, `coracao`, `fogo`, `celular`, `estrela`, `lampada`, `trofeu`, `caveira`. Para criar mais, adicione um desenho em `src/props.mjs` (viewBox 200×200, contorno `#1A1A1A` de 7 px, cores chapadas).

### Layout da tela (1080×1920)

- **Topo (y 250 a 650)**: números, carimbos, títulos e objetos principais.
- **Laterais (x < 270 ou x > 810, y 400 a 900)**: objetos secundários, ao lado do cabelo.
- **Centro**: o personagem, com o rosto em y ≈ 1000 a 1130.
- **Legendas**: terminam em y = 1330, acima da área dos botões do app.
- Nada importante acima de y = 170 nem abaixo de y = 1330 (interface do TikTok e do Reels).

## Gerando roteiros com IA

Peça ao Claude: *"Escreva uma história no formato de `reels-animados/README.md` sobre <tema>, seguindo a fórmula do roteiro, e salve em `historias/<slug>.json`."* Com o README como contrato, ele escolhe expressões, poses, objetos e palavras-gatilho por cena. Depois rode `./fazer-video.sh` e revise os quadros.

## Estrutura

```
reels-animados/
  fazer-video.sh          # gera, valida e renderiza
  historias/*.json        # suas histórias
  src/build.mjs           # narração → cenas → legendas → sons → index.html
  src/personagem.mjs      # personagem (SVG, poses por cinemática inversa, expressões)
  src/props.mjs           # biblioteca de objetos
  src/vendor/gsap.min.js  # GSAP local (o render não depende de CDN)
  cache/sfx/              # efeitos sonoros gerados uma vez e reutilizados
  projetos/<slug>/        # projeto HyperFrames gerado (index.html, compositions/, assets/)
```

## Requisitos

- Node 22+, FFmpeg, Chrome (o HyperFrames usa o navegador para renderizar).
- ElevenLabs: chave em `ELEVENLABS_API_KEY`. A trilha usa `/v1/music` quando a chave tem essa permissão; sem ela, gera um loop pelo `/v1/sound-generation`.
