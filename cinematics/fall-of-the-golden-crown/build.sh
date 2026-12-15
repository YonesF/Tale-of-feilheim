#!/bin/sh
# One command: "The Fall of the Golden Crown", the opening film of Tale of Feiliheim
# (style: Dark Fantasy Cel Anime, a variation of Lemo-Opuscar's 80s Cel Anime; see style/STYLE.md)
#   sh build.sh                       rebuild everything: voice, speech check, score, mix, subtitles, picture, the master,
#                                     the poster, and the game's copies of the film
#   AUDIO_ONLY=1 sh build.sh          rebuild only the sound and put it into the existing films (no frame render)
#   NO_GAME=1 sh build.sh             leave the game's copies alone
# Needs the Lemo-Opuscar library (LIB below) with its core and voice tiers (setup.sh deps voice) and the VSCO 2 CE and
# VCSL samples (tools/fetch.sh instruments vsco2ce; tools/fetch.sh instruments vcsl), Node, Python (the library's
# .venv) and ffmpeg 7 or newer. Working files go to out/ (ignored by git).
LIB=${LIB:-/c/Users/Danie/lemo-opuscar}
set -e
export LIB
HERE=$(cd "$(dirname "$0")" && pwd)                                   # this film's folder
GAME=$(cd "$HERE/../.." && pwd)                                       # the game's repository
GAME_FILM="$GAME/src/film"                                            # where the game imports the film from (src/game/systems/opening.ts)
NAME=fall-of-the-golden-crown
FPS=24
POSTER=8.4                                                            # the poster frame (seconds): the dawn panorama's last framing, Aurelheim
                                                                      # whole under the sun, the title drawn over its sky (?poster=1)
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the Lemo-Opuscar library folder"; exit 1; }
PY="$LIB/.venv/bin/python"; [ -x "$PY" ] || PY="$LIB/.venv/Scripts/python.exe"
OUT="$HERE/out"; mkdir -p "$OUT"
export LEMO_FETCH=0                                                   # the sample libraries are already in the library
cd "$LIB"

# 1. voice: the locked Gemini performance, every line checked by Whisper
"$PY" "$HERE/voice/conform.py"
"$PY" core/tts/asr_check.py "$HERE/voice/lines.json" "$OUT/voice" --lang en --model small.en || {
  [ "$?" = 1 ] || exit 1
  echo "Review isolated transcriptions against the full mix below" >&2
}

# 2. the original score (sampled CC0 instruments) -> out/audio/score.wav
"$PY" "$HERE/audio/score.py" --stems

# 3. the mix: exports the picture's sound events itself (out/audio/events.json), then voice + score + foley and
#    ambience with ducking -> out/audio/mix.wav (-16 LUFS, -3.7 dBTP), with a speech check
"$PY" "$HERE/audio/mix.py" --asr

"$PY" -c 'import json,sys; r=json.load(open(sys.argv[1])); sys.exit(0 if r["asr"] and all(r["checks"].values()) else "Review failed mix checks before publishing")' "$OUT/audio/mix.json"
"$PY" -B "$HERE/audio/deliver.py" --sheet
if [ "${AUDIO_ONLY:-0}" = 1 ]; then
  "$PY" -B "$HERE/audio/deliver.py"
  exit 0
fi

# 4. Use the locked VTT for the standalone captions and the game's text track.
cd "$HERE"
node tools/paint.mjs
"$PY" tools/publish.py
if [ -z "$NO_GAME" ]; then cp subtitles_en.vtt "$GAME_FILM/opening.en.vtt"; fi
