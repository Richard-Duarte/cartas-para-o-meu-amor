#!/bin/sh
# Baixa as amostras (cerca de 2 GB) na versão exata usada aqui. Uso: sh baixa_bancos.sh
# Programas: apt install fdkaac ffmpeg fluidsynth fluid-soundfont-gm · pip install -r requirements.txt
set -e
B="${TRILHAS_BANCOS:-$(cd "$(dirname "$0")" && pwd)/bancos}"
mkdir -p "$B"
baixa() { # pasta repositório versão [caminhos...]
  [ -d "$B/$1/.git" ] || git clone -q --filter=blob:none --no-checkout "https://github.com/$2.git" "$B/$1"
  d="$B/$1"; v="$3"; shift 3
  git -C "$d" config gc.auto 0
  git -C "$d" checkout -q "$v" -- "${@:-.}"
}
baixa salamander sfzinstruments/SalamanderGrandPiano 3382bf9496bba2486f5ab0de55a264d1dfc38404
baixa vsco sgossner/VSCO-2-CE 440300901dfe9275fd84e0b7763af1f8443ae62e LICENSE Strings Woodwinds/Flute
baixa vcsl sgossner/VCSL c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e LICENSE "Idiophones/Struck Idiophones"
baixa tonejs nbrosowsky/tonejs-instruments 622c2f1c32c8cfce4158ddc3eb26e518ddef37e5 LICENSE.md sample-source-info.txt samples/guitar-acoustic
