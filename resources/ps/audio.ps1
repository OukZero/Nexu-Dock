# Control del volumen de salida predeterminado mediante Core Audio.
# Uso: audio.ps1 get | set <0-100> | mute <0|1>
param(
  [Parameter(Mandatory = $true)][string]$Action,
  [int]$Value = 0
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f0(); int f1(); int f2(); int f3();
  int SetMasterVolumeLevelScalar(float fLevel, IntPtr pguidEventContext);
  int f5();
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int f7(); int f8(); int f9(); int f10();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, IntPtr pguidEventContext);
  int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int f0();
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorComObject { }

public static class NexuAudio {
  static IAudioEndpointVolume Endpoint() {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
    IMMDevice device;
    // eRender = 0, eMultimedia = 1
    Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    object obj;
    // CLSCTX_ALL = 23
    Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, IntPtr.Zero, out obj));
    return (IAudioEndpointVolume)obj;
  }
  public static float GetVolume() {
    float v; Marshal.ThrowExceptionForHR(Endpoint().GetMasterVolumeLevelScalar(out v)); return v;
  }
  public static void SetVolume(float v) {
    Marshal.ThrowExceptionForHR(Endpoint().SetMasterVolumeLevelScalar(v, IntPtr.Zero));
  }
  public static bool GetMute() {
    bool m; Marshal.ThrowExceptionForHR(Endpoint().GetMute(out m)); return m;
  }
  public static void SetMute(bool m) {
    Marshal.ThrowExceptionForHR(Endpoint().SetMute(m, IntPtr.Zero));
  }
}
"@

switch ($Action) {
  'get' {
    $v = [NexuAudio]::GetVolume()
    $m = [NexuAudio]::GetMute()
    @{ volume = [int][math]::Round($v * 100); muted = $m } | ConvertTo-Json -Compress
  }
  'set' {
    $clamped = [math]::Max(0, [math]::Min(100, $Value))
    [NexuAudio]::SetVolume([float]($clamped / 100))
    @{ volume = $clamped; muted = [NexuAudio]::GetMute() } | ConvertTo-Json -Compress
  }
  'mute' {
    [NexuAudio]::SetMute($Value -ne 0)
    @{ volume = [int][math]::Round([NexuAudio]::GetVolume() * 100); muted = ($Value -ne 0) } | ConvertTo-Json -Compress
  }
  default { throw "Accion no valida: $Action" }
}
