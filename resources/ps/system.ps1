# Consultas del sistema para Nexu Dock. Cada accion imprime JSON por stdout.
# Uso: system.ps1 -Action bluetooth | network | tray | windows | focus -Value <pid>
param(
  [Parameter(Mandatory = $true)][string]$Action,
  [int]$Value = 0
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

# Claves de propiedades de dispositivo (DEVPKEY) de Windows.
$KeyConnected = '{83DA6326-97A6-4088-9453-A1923F573B29} 15'
$KeyBattery   = '{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2'

function Get-Prop($instanceId, $key) {
  $p = Get-PnpDeviceProperty -InstanceId $instanceId -KeyName $key -ErrorAction SilentlyContinue
  if ($p) { return $p.Data } else { return $null }
}

switch ($Action) {
  'bluetooth' {
    $result = @()
    # Sin -PresentOnly: los emparejados desconectados tambien aparecen (con connected = false).
    # Solo dispositivos reales (DEV_), no servicios ni adaptadores.
    $devices = Get-PnpDevice -ErrorAction SilentlyContinue |
      Where-Object { $_.FriendlyName -and $_.InstanceId -match '^BTH(ENUM|LE)\\DEV_' }
    foreach ($d in $devices) {
      $connected = [bool](Get-Prop $d.InstanceId $KeyConnected)
      $battery = Get-Prop $d.InstanceId $KeyBattery
      $result += [pscustomobject]@{
        name      = [string]$d.FriendlyName
        connected = $connected
        battery   = if ($null -ne $battery) { [int]$battery } else { $null }
      }
    }
    # Un mismo dispositivo puede aparecer varias veces (perfiles); se deduplica por nombre.
    $result = $result | Sort-Object name, @{Expression = 'connected'; Descending = $true} | Group-Object name | ForEach-Object { $_.Group[0] }
    ConvertTo-Json -InputObject @($result) -Depth 3 -Compress
  }
  'network' {
    $adapter = Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up' | Select-Object -First 1
    $type = 'ninguna'
    $detail = 'Sin conexion'
    $connected = $false
    if ($adapter) {
      $connected = $true
      $type = 'otra'
      $detail = $adapter.Name
      if ($adapter.PhysicalMediaType -match '802\.11' -or $adapter.Name -match 'Wi-?Fi|Wireless|WLAN') {
        $type = 'wifi'
        $ssid = (netsh wlan show interfaces) | Select-String '^\s+SSID\s+:\s+(.+)$' | Select-Object -First 1
        if ($ssid) { $detail = $ssid.Matches[0].Groups[1].Value.Trim() } else { $detail = 'Wi-Fi' }
      } elseif ($adapter.Name -match 'Ethernet|Local') {
        $type = 'ethernet'
        $detail = 'Ethernet'
      }
    }
    ConvertTo-Json -InputObject ([pscustomobject]@{ connected = $connected; type = $type; detail = $detail }) -Compress
  }
  'tray' {
    # Apps con icono en la bandeja. IsPromoted = 1 significa visible en la barra de tareas.
    $result = @()
    # Solo cuentan los iconos de apps que estan en ejecucion ahora (el registro conserva apps ya cerradas).
    $running = @{}
    Get-Process -ErrorAction SilentlyContinue | ForEach-Object { $running[$_.ProcessName.ToLower()] = $true }
    Get-ChildItem 'HKCU:\Control Panel\NotifyIconSettings' -ErrorAction SilentlyContinue | ForEach-Object {
      $p = Get-ItemProperty $_.PSPath
      $name = if ($p.InitialTooltip) { [string]$p.InitialTooltip } else { [System.IO.Path]::GetFileNameWithoutExtension([string]$p.ExecutablePath) }
      $leaf = [System.IO.Path]::GetFileNameWithoutExtension([string]$p.ExecutablePath).ToLower()
      if ($name -and $leaf -and $running.ContainsKey($leaf)) {
        $result += [pscustomobject]@{
          name     = $name
          path     = [string]$p.ExecutablePath
          promoted = ([int]$p.IsPromoted -eq 1)
        }
      }
    }
    $result = $result | Sort-Object path -Unique | Sort-Object name
    ConvertTo-Json -InputObject @($result) -Depth 3 -Compress
  }
  'windows' {
    $result = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -and $_.MainWindowHandle -ne 0 } |
      ForEach-Object { $p = $null; try { $p = $_.Path } catch {}; [pscustomobject]@{ pid = $_.Id; name = $_.ProcessName; title = $_.MainWindowTitle; path = $p } }
    ConvertTo-Json -InputObject @($result) -Depth 3 -Compress
  }
  'focus' {
    Add-Type -Namespace NexuWin -Name U -MemberDefinition '[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);'
    $proc = Get-Process -Id ([int]$Value) -ErrorAction SilentlyContinue
    $ok = $false
    if ($proc -and $proc.MainWindowHandle -ne 0) {
      if ([NexuWin.U]::IsIconic($proc.MainWindowHandle)) { [void][NexuWin.U]::ShowWindow($proc.MainWindowHandle, 9) }
      $shell = New-Object -ComObject WScript.Shell
      [void]$shell.AppActivate([int]$Value)
      $ok = [NexuWin.U]::SetForegroundWindow($proc.MainWindowHandle)
    }
    ConvertTo-Json -InputObject ([pscustomobject]@{ ok = [bool]$ok }) -Compress
  }
  default { throw "Accion no valida: $Action" }
}
