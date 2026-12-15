# =====================================================================
# Cria os atalhos do app "Minhas Atividades" no Windows (Área de Trabalho e Menu Iniciar).
# O atalho abre o site publicado numa janela própria do Edge (modo app: sem barra de endereço
# nem abas), com nome e ícone do app. Usa o perfil padrão do Edge — os mesmos dados/sessão.
# Uso: clique direito > "Executar com o PowerShell"  (ou: powershell -ExecutionPolicy Bypass -File criar-atalho.ps1)
# =====================================================================
$ErrorActionPreference = 'Stop'

$url   = 'https://douglassistemas2010.github.io/cvale/'
$nome  = 'Minhas Atividades'
$icone = Join-Path (Split-Path $PSScriptRoot -Parent) 'icons\minhas-atividades.ico'

$edge = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge não encontrado.' }
if (-not (Test-Path $icone)) { throw "Ícone não encontrado: $icone" }

$shell   = New-Object -ComObject WScript.Shell
$destinos = @(
    [Environment]::GetFolderPath('Desktop'),
    [Environment]::GetFolderPath('Programs')   # Menu Iniciar do usuário
)
foreach ($pasta in $destinos) {
    $caminho = Join-Path $pasta "$nome.lnk"
    $atalho = $shell.CreateShortcut($caminho)
    $atalho.TargetPath       = $edge
    $atalho.Arguments        = "--app=$url --profile-directory=Default"
    $atalho.IconLocation     = "$icone,0"
    $atalho.Description      = 'Minhas Atividades — GECLI Funcional (gestão de demandas)'
    $atalho.WorkingDirectory = Split-Path $edge
    $atalho.Save()
    Write-Host "Atalho criado: $caminho"
}
