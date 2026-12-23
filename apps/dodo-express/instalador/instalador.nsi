; Instalador do Dodó Express (por usuário, sem pedir senha de administrador).
; makensis -DSEED=caminho/catalogo-inicial.zip -DCREDITOS=caminho/creditos.txt -DBIN=pasta-do-exe -DOUT=saida.exe instalador.nsi
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DodoExpress"
!define RUN "Software\Microsoft\Windows\CurrentVersion\Run"
!define VERSION "1.0.0"

Name "Dodó Express"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\DodoExpress"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "..\src\DodoExpress.App\icone.ico"
!define MUI_UNICON "..\src\DodoExpress.App\icone.ico"
!define MUI_FINISHPAGE_TITLE "Dodó Express instalado"
!define MUI_FINISHPAGE_TEXT "Use Alt + F para o hortifruti e Alt + C para o açougue. Ele abre sozinho junto com o Windows."
!define MUI_FINISHPAGE_RUN "$INSTDIR\DodoExpress.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir agora"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"

Function .onInit
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
  ${If} $0 < 394802
    MessageBox MB_ICONSTOP "Este Windows precisa do .NET Framework 4.6.2 ou mais novo. Instale-o pelo site da Microsoft e abra este instalador de novo." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section
  ; Atualização: fecha a versão aberta para poder trocar os arquivos.
  nsExec::Exec 'taskkill /f /im DodoExpress.exe'
  Pop $0
  Sleep 500
  SetOutPath "$INSTDIR"
  File "${BIN}\DodoExpress.exe"
  File "${BIN}\DodoExpress.exe.config"
  File "${BIN}\DodoExpress.Core.dll"
  File "/oname=catalogo-inicial.zip" "${SEED}"
  File "/oname=creditos-das-fotos.txt" "${CREDITOS}"
  CreateShortcut "$SMPROGRAMS\Dodó Express.lnk" "$INSTDIR\DodoExpress.exe"
  CreateShortcut "$DESKTOP\Dodó Express.lnk" "$INSTDIR\DodoExpress.exe"
  ; Só na primeira instalação: depois vale o que foi escolhido na administração.
  ReadRegStr $0 HKCU "${KEY}" "UninstallString"
  ${If} $0 == ""
    WriteRegStr HKCU "${RUN}" "DodoExpress" '"$INSTDIR\DodoExpress.exe" --segundo-plano'
  ${EndIf}
  WriteUninstaller "$INSTDIR\desinstalar.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Dodó Express"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "Comercial Dodó"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\DodoExpress.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\desinstalar.exe"'
SectionEnd

; O cadastro (%LOCALAPPDATA%\ComercialDodo\DodoExpress) fica no computador de propósito.
Section "Uninstall"
  nsExec::Exec 'taskkill /f /im DodoExpress.exe'
  Pop $0
  Sleep 500
  nsExec::Exec 'schtasks /delete /f /tn DodoExpress'
  Pop $0
  DeleteRegValue HKCU "${RUN}" "DodoExpress"
  DeleteRegKey HKCU "${KEY}"
  Delete "$SMPROGRAMS\Dodó Express.lnk"
  Delete "$DESKTOP\Dodó Express.lnk"
  Delete "$INSTDIR\DodoExpress.exe"
  Delete "$INSTDIR\DodoExpress.exe.config"
  Delete "$INSTDIR\DodoExpress.Core.dll"
  Delete "$INSTDIR\catalogo-inicial.zip"
  Delete "$INSTDIR\creditos-das-fotos.txt"
  Delete "$INSTDIR\desinstalar.exe"
  RMDir "$INSTDIR"
SectionEnd
