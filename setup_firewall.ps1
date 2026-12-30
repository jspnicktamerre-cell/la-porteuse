# ==============================================================================
# La Porteuse — Configuration du Pare-feu Windows pour le LAN (Colyseus 0.18)
# A executer dans PowerShell en tant qu'Administrateur.
# Autorise les connexions TCP entrantes sur le port du serveur sur le reseau PRIVE (Wi-Fi maison).
# ==============================================================================
param(
    [int]$Port = 8765
)

$RuleName = "La Porteuse - Serveur LAN Colyseus (TCP $Port)"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator
)

if (-not $isAdmin) {
    Write-Host "[ERREUR] Execute ce script dans PowerShell en tant qu'Administrateur." -ForegroundColor Red
    Write-Host "Exemple : clic droit sur PowerShell -> 'Executer en tant qu'administrateur', puis :"
    Write-Host "  powershell -ExecutionPolicy Bypass -File .\setup_firewall.ps1 -Port $Port"
    exit 1
}

$existing = Get-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue
if ($existing) {
    Remove-NetFirewallRule -DisplayName $RuleName
    Write-Host "Ancienne regle supprimee : $RuleName" -ForegroundColor Yellow
}

New-NetFirewallRule `
    -DisplayName $RuleName `
    -Direction Inbound `
    -Action Allow `
    -Protocol TCP `
    -LocalPort $Port `
    -Profile Private `
    -Description "Autorise les PC et telephones du meme Wi-Fi local (profil Prive) a rejoindre le serveur multijoueur Colyseus de La Porteuse." | Out-Null

Write-Host "[OK] Regle Pare-feu ajoutee pour TCP $Port (Profil reseau Prive)." -ForegroundColor Green
Write-Host "Si ton Wi-Fi est configure en 'Public', passe-le en 'Prive' dans Parametres Windows -> Reseau et Internet -> Wi-Fi."
