#!/usr/bin/env bash
set -euo pipefail
adb install apks/Festival-Caixa.apk
adb install apks/Festival-Administrador.apk
for app in caixa admin; do
  pkg="br.edu.etelvina.festival.$app"
  adb shell am start -W -n "$pkg/br.edu.etelvina.festival.FestivalActivity"
  found=0
  for attempt in $(seq 1 18); do
    adb shell uiautomator dump /sdcard/festival.xml >/dev/null || true
    adb shell cat /sdcard/festival.xml > /tmp/festival-ui.xml || true
    match='Prato completo'; [[ $app != admin ]] || match='Entrar com código'
    if grep -Fiq "$match" /tmp/festival-ui.xml; then found=1; break; fi
    sleep 2
  done
  if [[ $found != 1 ]]; then
    cat /tmp/festival-ui.xml | head -c 10000
    exit 1
  fi
  echo "Tela inicial de $app verificada no Android."
done
