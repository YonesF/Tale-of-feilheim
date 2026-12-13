#!/bin/sh
# One command: "The Fall of the Golden Crown", the opening film of Tale of Feiliheim
# (style: Dark Fantasy Cel Anime, a variation of Lemo-Opuscar's 80s Cel Anime; see style/STYLE.md)
#   sh build.sh                       rebuild everything: voice, speech check, score, mix, subtitles, picture, the master,
#                                     the poster, and the game's copies of the film
#   STOP_BEFORE_VIDEO=1 sh build.sh   stop after the sound and the subtitles (no frame render)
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

# 1. voice: the narrator (an original blend of two Kokoro voices), every line checked by Whisper
"$PY" "$HERE/voice/tts_blend.py" "$HERE/voice/lines.json" "$OUT/voice"
"$PY" core/tts/asr_check.py "$HERE/voice/lines.json" "$OUT/voice" --lang en --model small.en

# 2. the original score (sampled CC0 instruments) -> out/audio/score.wav
"$PY" "$HERE/audio/score.py"

# 3. the mix: exports the picture's sound events itself (out/audio/events.json), then voice + score + foley and
#    ambience with ducking -> out/audio/mix.wav (-16 LUFS, -3.7 dBTP; mux.sh adds a plain +2 dB), with a speech check
"$PY" "$HERE/audio/mix.py" --asr

# 4. subtitles, exactly as the page shows them: out/subs/cues.json -> subtitles_en.srt and subtitles_en.vtt
node "$HERE/tools/cues.mjs" "$HERE" "$OUT/subs"
"$PY" core/render/srt.py "$OUT/subs/cues.json" "$HERE/subtitles_en.srt"
cp "$OUT/subs/subtitles_en.vtt" "$HERE/subtitles_en.vtt"

[ -n "$STOP_BEFORE_VIDEO" ] && { echo "stopped before the picture (STOP_BEFORE_VIDEO)"; exit 0; }

# 5. picture, twice: with the subtitles burned in (the film on its own) and clean (the game draws its own captions)
node core/render/video.mjs "$HERE" --fps $FPS --workers 3 --out "$OUT/video-subs.mp4"
node core/render/video.mjs "$HERE" --fps $FPS --workers 3 --q nosub=1 --out "$OUT/video-clean.mp4"

# 6. masters: two-pass loudness to -14 LUFS, true peak under -1 dBTP; no extra grain (the finish has its own)
LEMO_COLOR=bt709 sh core/render/mux.sh "$OUT/video-subs.mp4" "$OUT/audio/mix.wav" "$HERE/$NAME.mp4" $FPS 0
LEMO_COLOR=bt709 sh core/render/mux.sh "$OUT/video-clean.mp4" "$OUT/audio/mix.wav" "$OUT/master-clean.mp4" $FPS 0

# 7. the poster: one frame with the film's title, no subtitles
node core/render/still.mjs "$HERE" $POSTER --q 'poster=1&nosub=1' --out "$OUT/still" --prefix poster_
cp "$OUT/still/poster_$POSTER.jpg" "$HERE/poster.jpg"

[ -n "$NO_GAME" ] && { echo "done (NO_GAME: the game's copies were left alone)"; exit 0; }

# 8. the game's copies, from the clean master: VP9/Opus WebM first (CRF 31; in the encoding test VMAF 94.8 mean
#    against the master at about 30 MB, with no banding in the night skies), H.264/AAC MP4 as the fallback (CRF 24, about
#    the same quality; web-optimised), a light poster (1280 px wide), the captions. Both keep the master's BT.709 tags.
mkdir -p "$GAME_FILM"
TAGS="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -hide_banner -loglevel error -y -i "$OUT/master-clean.mp4" -c:v libvpx-vp9 -b:v 0 -crf 31 -row-mt 1 -tile-columns 2 \
  -auto-alt-ref 1 -lag-in-frames 25 -deadline good -cpu-used 2 -pix_fmt yuv420p $TAGS -c:a libopus -b:a 128k "$OUT/opening.webm"
ffmpeg -hide_banner -loglevel error -y -i "$OUT/master-clean.mp4" -c:v libx264 -preset slow -crf 24 -profile:v high -pix_fmt yuv420p \
  $TAGS -c:a copy -movflags +faststart "$OUT/opening.mp4"
ffmpeg -hide_banner -loglevel error -y -i "$HERE/poster.jpg" -vf scale=1280:-2 -q:v 4 "$OUT/opening-poster.jpg"
cp "$OUT/opening.webm" "$GAME_FILM/opening.webm"
cp "$OUT/opening.mp4" "$GAME_FILM/opening.mp4"
cp "$OUT/opening-poster.jpg" "$GAME_FILM/opening-poster.jpg"
cp "$HERE/subtitles_en.vtt" "$GAME_FILM/opening.en.vtt"
ls -l "$GAME_FILM"
echo "done: $HERE/$NAME.mp4"
