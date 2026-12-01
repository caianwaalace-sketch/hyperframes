#!/usr/bin/env bash
# Uso: ./fazer-video.sh historias/minha-historia.json
# Gera narração + cenas + legendas + sons, valida e renderiza projetos/<slug>/video.mp4
set -euo pipefail
cd "$(dirname "$0")"
HIST="${1:?Uso: ./fazer-video.sh historias/<historia>.json}"
SLUG=$(node -e 'const h=require(process.argv[1]);console.log(h.slug||require("path").basename(process.argv[1],".json"))' "$(realpath "$HIST")")
HF="node $(pwd)/../skills/hyperframes/scripts/plugin-cli.mjs"

NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1 node src/build.mjs "$HIST" "${@:2}"
cd "projetos/$SLUG"
$HF lint
$HF check
$HF render -q delivery -o video.mp4 --quiet
echo "Pronto: projetos/$SLUG/video.mp4"
