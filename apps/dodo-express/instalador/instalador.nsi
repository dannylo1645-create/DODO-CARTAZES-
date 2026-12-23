; Instalador do Dodó Express (em Arquivos de Programas: o programa roda com privilégio, então sua pasta não pode ser alterável por qualquer um).
; makensis -DSEED=caminho/catalogo-inicial.zip -DCREDITOS=caminho/creditos.txt -DBIN=pasta-do-exe -DVERSION=1.2.3 [-DREDE=rede.json] -DOUT=saida.exe instalador.nsi
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DodoExpress"
!define RUN "Software\Microsoft\Windows\CurrentVersion\Run"

Name "Dodó Express"
OutFile "${OUT}"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
!define MUI_ICON "..\src\DodoExpress.App\icone.ico"
!define MUI_UNICON "..\src\DodoExpress.App\icone.ico"
!define MUI_FINISHPAGE_TITLE "Dodó Express instalado"
!define MUI_FINISHPAGE_TEXT "Use Alt + F para o hortifruti e Alt + C para o açougue. Ele abre sozinho junto com o Windows."
!define MUI_FINISHPAGE_RUN "$SYSDIR\schtasks.exe"
!define MUI_FINISHPAGE_RUN_PARAMETERS "/run /tn DodoExpressAbrir"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir agora"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"

!macro Pastas
  ${If} ${RunningX64}
    SetRegView 64
    StrCpy $INSTDIR "$PROGRAMFILES64\DodoExpress"
  ${Else}
    StrCpy $INSTDIR "$PROGRAMFILES\DodoExpress"
  ${EndIf}
!macroend

Function un.onInit
  !insertmacro Pastas
FunctionEnd

Function .onInit
  !insertmacro Pastas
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
  !ifdef REDE
    File "/oname=rede.json" "${REDE}"
  !endif
  ; O computador principal entrega esta cópia aos caixas.
  ${If} $EXEPATH != "$INSTDIR\instalador.exe"
    CopyFiles /SILENT "$EXEPATH" "$INSTDIR\instalador.exe"
  ${EndIf}
  File "/oname=creditos-das-fotos.txt" "${CREDITOS}"
  ; Versões 1.0 e 1.1: ficavam na pasta do usuário e abriam sem privilégio. O cadastro fica em outra pasta e não é tocado.
  DeleteRegValue HKCU "${RUN}" "DodoExpress"
  DeleteRegKey HKCU "${KEY}"
  Delete "$SMPROGRAMS\Dodó Express.lnk"
  Delete "$DESKTOP\Dodó Express.lnk"
  StrCpy $1 "$LOCALAPPDATA\Programs\DodoExpress"
  Delete "$1\DodoExpress.exe"
  Delete "$1\DodoExpress.exe.config"
  Delete "$1\DodoExpress.Core.dll"
  Delete "$1\catalogo-inicial.zip"
  Delete "$1\creditos-das-fotos.txt"
  Delete "$1\desinstalar.exe"
  RMDir "$1"
  SetShellVarContext all
  CreateShortcut "$SMPROGRAMS\Dodó Express.lnk" "$INSTDIR\DodoExpress.exe"
  CreateShortcut "$DESKTOP\Dodó Express.lnk" "$INSTDIR\DodoExpress.exe"
  ; Só na primeira instalação: depois vale o que foi escolhido na administração.
  ReadRegStr $0 HKLM "${KEY}" "UninstallString"
  StrCpy $1 ""
  ${If} $0 == ""
    StrCpy $1 " --primeira-vez"
  ${EndIf}
  ExecWait '"$INSTDIR\DodoExpress.exe" --registrar$1' $0
  ${If} $0 != 0
    MessageBox MB_ICONEXCLAMATION "O início automático do Dodó Express não foi configurado. Os detalhes estão em $INSTDIR\erro-instalacao.txt" /SD IDOK
  ${EndIf}
  WriteUninstaller "$INSTDIR\desinstalar.exe"
  WriteRegStr HKLM "${KEY}" "DisplayName" "Dodó Express"
  WriteRegStr HKLM "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${KEY}" "Publisher" "Comercial Dodó"
  WriteRegStr HKLM "${KEY}" "DisplayIcon" "$INSTDIR\DodoExpress.exe"
  WriteRegStr HKLM "${KEY}" "UninstallString" '"$INSTDIR\desinstalar.exe"'
SectionEnd

; Atualização pela rede (/S /ATUALIZAR): o programa fechou para se atualizar e volta sozinho, tenha dado certo ou não.
Function Reabrir
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/ATUALIZAR" $R1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\DodoExpress.exe" --tarefa --segundo-plano'
  ${EndIf}
FunctionEnd
Function .onInstSuccess
  Call Reabrir
FunctionEnd
Function .onInstFailed
  Call Reabrir
FunctionEnd

; O cadastro (%LOCALAPPDATA%\ComercialDodo\DodoExpress) fica no computador de propósito.
Section "Uninstall"
  nsExec::Exec 'taskkill /f /im DodoExpress.exe'
  Pop $0
  Sleep 500
  nsExec::Exec 'schtasks /delete /f /tn DodoExpress'
  Pop $0
  nsExec::Exec 'schtasks /delete /f /tn DodoExpressAbrir'
  Pop $0
  SetShellVarContext all
  DeleteRegKey HKLM "${KEY}"
  Delete "$SMPROGRAMS\Dodó Express.lnk"
  Delete "$DESKTOP\Dodó Express.lnk"
  Delete "$INSTDIR\DodoExpress.exe"
  Delete "$INSTDIR\DodoExpress.exe.config"
  Delete "$INSTDIR\DodoExpress.Core.dll"
  Delete "$INSTDIR\catalogo-inicial.zip"
  Delete "$INSTDIR\creditos-das-fotos.txt"
  Delete "$INSTDIR\erro-instalacao.txt"
  Delete "$INSTDIR\rede.json"
  Delete "$INSTDIR\instalador.exe"
  Delete "$INSTDIR\atualizacao.exe"
  nsExec::Exec 'netsh advfirewall firewall delete rule name=DodoExpress'
  Pop $0
  Delete "$INSTDIR\desinstalar.exe"
  RMDir "$INSTDIR"
SectionEnd
