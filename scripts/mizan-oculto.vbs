' Liga o servidor do Mizan sem janela (usado no início do Windows).
' Se o servidor cair, ele volta sozinho em 3 segundos. Log em .cache\servidor.log.
' Para desligar de verdade: desligar-mizan.cmd
Set fso = CreateObject("Scripting.FileSystemObject")
raiz = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(raiz & "\.cache") Then fso.CreateFolder(raiz & "\.cache")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = raiz
sh.Run "cmd /c title mizan-servidor & for /l %i in () do (node scripts\servidor.mjs >> .cache\servidor.log 2>&1 & timeout /t 3 /nobreak >nul)", 0, False
