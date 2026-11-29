# Liga/desliga o Mizan automático ao entrar no Windows (atalho na pasta Inicializar do seu usuário).
#   powershell -ExecutionPolicy Bypass -File scripts\autoiniciar.ps1          → ativa
#   powershell -ExecutionPolicy Bypass -File scripts\autoiniciar.ps1 -Remover → desativa
param([switch]$Remover)
$atalho = Join-Path ([Environment]::GetFolderPath('Startup')) 'Mizan.lnk'
if ($Remover) {
  Remove-Item $atalho -ErrorAction SilentlyContinue
  Write-Output "Mizan não liga mais sozinho."
  exit 0
}
$vbs = Join-Path $PSScriptRoot 'mizan-oculto.vbs'
$sh = New-Object -ComObject WScript.Shell
$lnk = $sh.CreateShortcut($atalho)
$lnk.TargetPath = 'wscript.exe'
$lnk.Arguments = '"' + $vbs + '"'
$lnk.WorkingDirectory = Split-Path $PSScriptRoot -Parent
$lnk.Description = 'Mizan - busca ao vivo'
$lnk.Save()
Write-Output "Mizan vai ligar sozinho ao entrar no Windows ($atalho)."
