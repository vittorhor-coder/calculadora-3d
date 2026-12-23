Unicode true
!include MUI2.nsh
!include FileFunc.nsh
!ifndef VERSAO
  !error "Use: npm run montar"
!endif
Name "ProYou Lab"
OutFile "saida/Instalar-ProYou-Lab.exe"
InstallDir "$LOCALAPPDATA\Programs\ProYou Lab"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\ProYouLab"
!define MUI_ICON icone.ico
!define MUI_UNICON icone.ico
AutoCloseWindow true
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
VIProductVersion "${VERSAO}.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductName" "ProYou Lab"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileDescription" "Instalador do ProYou Lab"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileVersion" "${VERSAO}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "LegalCopyright" ""
Section
  nsExec::Exec 'taskkill /F /IM "Calculadora 3D.exe"'
  Pop $0
  nsExec::Exec 'taskkill /F /IM "ProYou Lab.exe"'
  Pop $0
  Sleep 1000
  SetOutPath "$INSTDIR"
  File /r "saida/win-unpacked/*.*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$DESKTOP\ProYou Lab.lnk" "$INSTDIR\ProYou Lab.exe"
  CreateShortcut "$SMPROGRAMS\ProYou Lab.lnk" "$INSTDIR\ProYou Lab.exe"
  ; Tira o programa antigo (Calculadora 3D). Os dados ficam em outra pasta e continuam.
  Delete "$DESKTOP\Calculadora 3D.lnk"
  Delete "$SMPROGRAMS\Calculadora 3D.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Calculadora 3D"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Calculadora3D"
  WriteRegStr HKCU "${UN}" "DisplayName" "ProYou Lab"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\ProYou Lab.exe"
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
  Exec '"$INSTDIR\ProYou Lab.exe"'
  fim:
SectionEnd
Section Uninstall
  nsExec::Exec 'taskkill /F /IM "ProYou Lab.exe"'
  Pop $0
  Sleep 500
  Delete "$DESKTOP\ProYou Lab.lnk"
  Delete "$SMPROGRAMS\ProYou Lab.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\ProYou Lab"
  DeleteRegKey HKCU "${UN}"
SectionEnd
