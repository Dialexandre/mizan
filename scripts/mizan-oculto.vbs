' Liga o servidor do Mizan sem janela (usado no início do Windows).
' Log em .cache\servidor.log. Para desligar: Gerenciador de Tarefas > node.exe, ou desligar-mizan.cmd
Set fso = CreateObject("Scripting.FileSystemObject")
raiz = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(raiz & "\.cache") Then fso.CreateFolder(raiz & "\.cache")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = raiz
sh.Run "cmd /c node scripts\servidor.mjs >> .cache\servidor.log 2>&1", 0, False
