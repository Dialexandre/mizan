' Abre o Mizan como aplicativo: liga o servidor se estiver desligado e abre uma janela própria
' (Chrome ou Edge em modo app, sem abas nem barra de endereço). Usado pelo atalho da Área de Trabalho.
Option Explicit
Dim fso, sh, raiz, url, i, navegador, caminhos, c
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
raiz = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
url = "http://localhost:5180"

Function Ligado()
  On Error Resume Next
  Dim x : Set x = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  x.setTimeouts 1000, 1000, 1500, 1500
  x.Open "GET", url & "/api/status", False
  x.Send
  Ligado = (Err.Number = 0 And x.Status = 200)
  On Error GoTo 0
End Function

If Not Ligado() Then
  sh.Run "wscript """ & raiz & "\scripts\mizan-oculto.vbs""", 0, False
  For i = 1 To 30
    WScript.Sleep 500
    If Ligado() Then Exit For
  Next
End If

caminhos = Array( _
  sh.ExpandEnvironmentStrings("%ProgramFiles%\Google\Chrome\Application\chrome.exe"), _
  sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"), _
  sh.ExpandEnvironmentStrings("%LocalAppData%\Google\Chrome\Application\chrome.exe"), _
  sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"), _
  sh.ExpandEnvironmentStrings("%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"))
navegador = ""
For Each c In caminhos
  If fso.FileExists(c) Then navegador = c : Exit For
Next

If navegador = "" Then
  sh.Run url
Else
  sh.Run """" & navegador & """ --app=" & url & " --window-size=1440,920", 1, False
End If
