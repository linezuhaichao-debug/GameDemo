@echo off
pushd "%~dp0"
node serve.mjs --lan
popd
pause
