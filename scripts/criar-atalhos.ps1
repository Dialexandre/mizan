# Cria o aplicativo "Mizan" na Área de Trabalho e no menu Iniciar (ícone ⚖️, janela própria).
#   powershell -ExecutionPolicy Bypass -File scripts\criar-atalhos.ps1           → cria
#   powershell -ExecutionPolicy Bypass -File scripts\criar-atalhos.ps1 -Remover  → remove
param([switch]$Remover)
$raiz = Split-Path $PSScriptRoot -Parent
$destinos = @(
  (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Mizan.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Mizan.lnk')
)
if ($Remover) {
  $destinos | ForEach-Object { Remove-Item $_ -ErrorAction SilentlyContinue }
  Write-Output 'Atalhos do Mizan removidos.'
  exit 0
}
$sh = New-Object -ComObject WScript.Shell
foreach ($d in $destinos) {
  $l = $sh.CreateShortcut($d)
  $l.TargetPath = 'wscript.exe'
  $l.Arguments = '"' + (Join-Path $PSScriptRoot 'abrir-mizan.vbs') + '"'
  $l.WorkingDirectory = $raiz
  $l.IconLocation = (Join-Path $raiz 'assets\mizan.ico') + ',0'
  $l.Description = 'Mizan - pese antes de comprar'
  $l.Save()
  Write-Output "criado: $d"
}
