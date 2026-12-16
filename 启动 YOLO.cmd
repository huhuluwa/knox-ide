@echo off
setlocal
set "KNOX_YOLO=1"
set "exe=%LOCALAPPDATA%\Programs\Knox\Knox.exe"
if exist "%~dp0Knox.exe" set "exe=%~dp0Knox.exe"
if not exist "%exe%" (echo Install Knox first & pause & exit /b 1)
echo YOLO - opens trusted workspaces with automatic task approval in a separate profile.
start "" "%exe%" --user-data-dir "%APPDATA%\Knox-YOLO" --extensions-dir "%APPDATA%\Knox-YOLO\extensions" --disable-workspace-trust --new-window %*
