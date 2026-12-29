; The one-file installer. Produced by Jack Orville Rose Jr
Unicode true
!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
Name "locatube"
Caption "locatube setup"
BrandingText "Produced by Jack Orville Rose Jr"
OutFile "${OUT}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "2.0.0.0"
VIAddVersionKey ProductName "locatube"
VIAddVersionKey FileDescription "locatube setup"
VIAddVersionKey CompanyName "Jack Orville Rose Jr"
VIAddVersionKey LegalCopyright "Produced by Jack Orville Rose Jr"
VIAddVersionKey FileVersion "2.0.0"
!define KEY "Software\locatube"
!define ARP "Software\Microsoft\Windows\CurrentVersion\Uninstall\locatube"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_DIRECTORYPAGE_TEXT_TOP "locatube goes in the folder this setup file is in, unless you pick another one."
!define MUI_FINISHPAGE_RUN "$INSTDIR\locatube.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open locatube now"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; Only ever clears a folder that is named locatube and holds this program.
!macro CLEAR DIR
  ${GetFileName} "${DIR}" $1
  ${If} $1 == "locatube"
  ${AndIf} ${FileExists} "${DIR}\locatube.exe"
  ${AndIf} ${FileExists} "${DIR}\resources\app\web\player.js"
    RMDir /r "${DIR}"
  ${EndIf}
!macroend

Function .onInit
  ${If} $INSTDIR == ""
    StrCpy $INSTDIR "$EXEDIR\locatube"
  ${EndIf}
FunctionEnd
Function .onVerifyInstDir
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "locatube"
    Abort
  ${EndIf}
FunctionEnd

InstallDir ""
Section
  nsExec::Exec 'taskkill /im locatube.exe /f'
  Pop $0
  Sleep 700
  DetailPrint "Taking out any earlier version"
  ReadRegStr $2 HKCU "${KEY}" InstallDir
  ${If} $2 != ""
    !insertmacro CLEAR "$2"
  ${EndIf}
  !insertmacro CLEAR "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall locatube.exe"
  WriteRegStr HKCU "${KEY}" InstallDir "$INSTDIR"
  CreateShortcut "$DESKTOP\locatube.lnk" "$INSTDIR\locatube.exe"
  CreateShortcut "$SMPROGRAMS\locatube.lnk" "$INSTDIR\locatube.exe"
  WriteRegStr HKCU "${ARP}" DisplayName "locatube"
  WriteRegStr HKCU "${ARP}" DisplayVersion "2.0.0"
  WriteRegStr HKCU "${ARP}" Publisher "Jack Orville Rose Jr"
  WriteRegStr HKCU "${ARP}" DisplayIcon "$INSTDIR\locatube.exe"
  WriteRegStr HKCU "${ARP}" InstallLocation "$INSTDIR"
  WriteRegStr HKCU "${ARP}" UninstallString '"$INSTDIR\Uninstall locatube.exe"'
  WriteRegDWORD HKCU "${ARP}" NoModify 1
  WriteRegDWORD HKCU "${ARP}" NoRepair 1
SectionEnd

Section Uninstall
  nsExec::Exec 'taskkill /im locatube.exe /f'
  Pop $0
  Sleep 700
  Delete "$DESKTOP\locatube.lnk"
  Delete "$SMPROGRAMS\locatube.lnk"
  !insertmacro CLEAR "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegKey HKCU "${ARP}"
  ${IfNot} ${Silent}
    MessageBox MB_YESNO|MB_DEFBUTTON2 "Also forget your folder list, favorites and places in videos? Your videos are not touched either way." IDNO keep
    ${If} ${FileExists} "$APPDATA\locatube\library.json"
      RMDir /r "$APPDATA\locatube"
    ${EndIf}
    keep:
  ${EndIf}
SectionEnd
