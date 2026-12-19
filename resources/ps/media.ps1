# Control multimedia de Windows (SMTC). Uso: media.ps1 get | playpause | next | prev
param([Parameter(Mandatory = $true)][string]$Action)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  function Await($op, $type) {
    $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result
  }
  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
  $s = $mgr.GetCurrentSession()
  if (-not $s) { '{"available":false,"title":"","artist":"","playing":false}'; exit 0 }
  switch ($Action) {
    'playpause' { Await ($s.TryTogglePlayPauseAsync()) ([bool]) | Out-Null }
    'next' { Await ($s.TrySkipNextAsync()) ([bool]) | Out-Null }
    'prev' { Await ($s.TrySkipPreviousAsync()) ([bool]) | Out-Null }
  }
  if ($Action -ne 'get') { Start-Sleep -Milliseconds 350 }
  $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
  $playing = ($s.GetPlaybackInfo().PlaybackStatus -eq 'Playing')
  @{ available = $true; title = [string]$p.Title; artist = [string]$p.Artist; playing = $playing } | ConvertTo-Json -Compress
} catch { '{"available":false,"title":"","artist":"","playing":false}' }
