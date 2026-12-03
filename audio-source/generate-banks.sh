#!/usr/bin/env bash
# Ferramenta de desenvolvimento, não necessária no ZIP da feira.
# Exige git, CMake 3.24+, g++ com C++17, make, Flex/Bison e m4 no Linux.
set -euo pipefail
repo_dir="$(cd "$(dirname "$0")/.." && pwd)"
build_root="${1:-$repo_dir/work/audio-generator}"
mkdir -p "$build_root"
if [ ! -d "$build_root/upstream/.git" ]; then git clone https://github.com/Vangardo/engine-sim-unity-audio.git "$build_root/upstream"; fi
git -C "$build_root/upstream" checkout --detach 77080ca72765e72123038b916af9950e29793728
if ! git -C "$build_root/upstream" diff --quiet; then echo 'Use uma pasta limpa para o gerador.' >&2; exit 1; fi
git -C "$build_root/upstream" apply "$repo_dir/audio-source/linux-generator.patch"
cmake -S "$build_root/upstream" -B "$build_root/build" -DFLEX_EXECUTABLE="$(command -v flex)" -DBISON_EXECUTABLE="$(command -v bison)" '-DCMAKE_CXX_FLAGS=-D__forceinline=inline -include cstring -include cstdlib -include cmath -include algorithm -fpermissive' -DCMAKE_BUILD_TYPE=Release
cmake --build "$build_root/build" -j4
for id in atlas-i4 v12-60; do
  python3 - "$repo_dir" "$build_root" "$id" <<'PY'
import pathlib,re,sys
repo,work,profile=map(pathlib.Path,sys.argv[1:]);name=str(profile)
s=(repo/'audio-source'/f'{name}.mr').read_text()
s=re.sub(r'filename: "[^"]+-ir.wav"',lambda _: 'filename: "'+str(repo/'audio-source'/f'{name}-ir.wav')+'"',s)
(work/f'{name}.mr').write_text(s)
PY
  if [ "$id" = atlas-i4 ]; then idle=850; rpms=850,1500,2500,4000,6000; else idle=750; rpms=750,1500,2500,4000,5700; fi
  "$build_root/upstream/bin/EngineAudioGenerator" --preset "$build_root/$id.mr" --runtime-root "$build_root/upstream/ThirdParty/engine-sim-runtime" --entry enginelab_engine --output "$repo_dir/public/audio/$id" --module-id "$id" --name "EngineLab $id" --force-idle-rpm "$idle" --rpms "$rpms" --loads 0,0.5,1 --stabilize 1.6 --capture 2.6
 done
