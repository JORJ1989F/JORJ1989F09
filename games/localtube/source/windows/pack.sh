#!/bin/bash
# Makes both Windows downloads: the setup exe and the zip that runs without installing. Produced by Jack Orville Rose Jr
# Needs Node 22, zip and makensis (apt install nsis). First: npm i
set -e; cd "$(dirname "$0")"; node build.mjs win32
rm -rf out; mkdir -p out/locatube-Windows; mv packed/locatube-win32-x64 out/locatube-Windows/locatube
makensis -V2 -DSRC="$PWD/out/locatube-Windows/locatube" -DOUT="$PWD/out/locatube-Setup.exe" setup.nsi
cp kit/* out/locatube-Windows/; (cd out && zip -q -r -9 locatube-Windows.zip locatube-Windows); ls -la out
