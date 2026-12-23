Unicode true
!include MUI2.nsh
!include FileFunc.nsh
!ifndef VERSAO
  !error "Use: npm run montar"
!endif
Name "Calculadora 3D"
OutFile "saida/Instalar-Calculadora-3D.exe"
InstallDir "$LOCALAPPDATA\Programs\Calculadora 3D"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\Calculadora3D"
!define MUI_ICON icone.ico
!define MUI_UNICON icone.ico
AutoCloseWindow true
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
VIProductVersion "${VERSAO}.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductName" "Calculadora 3D"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileDescription" "Instalador da Calculadora 3D"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileVersion" "${VERSAO}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "LegalCopyright" ""
Section
  nsExec::Exec 'taskkill /F /IM "Calculadora 3D.exe"'
  Pop $0
  Sleep 1000
  SetOutPath "$INSTDIR"
  File /r "saida/win-unpacked/*.*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$DESKTOP\Calculadora 3D.lnk" "$INSTDIR\Calculadora 3D.exe"
  CreateShortcut "$SMPROGRAMS\Calculadora 3D.lnk" "$INSTDIR\Calculadora 3D.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Calculadora 3D"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Calculadora 3D.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
  ; Atualização ao fechar o programa (--updated sem --force-run): não reabre.
  ${GetParameters} $1
  ClearErrors
  ${GetOptions} $1 "--updated" $2
  IfErrors abre
  ClearErrors
  ${GetOptions} $1 "--force-run" $2
  IfErrors fim
  abre:
  Exec '"$INSTDIR\Calculadora 3D.exe"'
  fim:
SectionEnd
Section Uninstall
  nsExec::Exec 'taskkill /F /IM "Calculadora 3D.exe"'
  Pop $0
  Sleep 500
  Delete "$DESKTOP\Calculadora 3D.lnk"
  Delete "$SMPROGRAMS\Calculadora 3D.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Calculadora 3D"
  DeleteRegKey HKCU "${UN}"
SectionEnd
