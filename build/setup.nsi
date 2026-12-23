Unicode True
RequestExecutionLevel user
!include "MUI2.nsh"
!define NAME "Knox IDE"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Knox"
Name "${NAME}"
OutFile "${DEST}/Knox-1.0.5-win-x64-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Knox"
Icon "${SOURCE}/resources/app/resources/win32/code.ico"
UninstallIcon "${SOURCE}/resources/app/resources/win32/code.ico"
SetCompressor /SOLID zlib
VIProductVersion "1.0.5.0"
VIAddVersionKey "ProductName" "Knox IDE"
VIAddVersionKey "FileDescription" "Knox IDE 安装程序"
VIAddVersionKey "FileVersion" "1.0.5"
VIAddVersionKey "ProductVersion" "1.0.5"
VIAddVersionKey "LegalCopyright" "Knox IDE contributors"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Knox.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Section
  SetOutPath "$INSTDIR"
  File /r "${SOURCE}/*"
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\Knox.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.0.5"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Knox.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\${NAME}.lnk"
  !include "${DEST}/remove.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
