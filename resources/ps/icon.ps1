param(
  [Parameter(Mandatory = $true)][string]$Path,
  [int]$Size = 128
)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

[StructLayout(LayoutKind.Sequential)]
public struct NSIZE { public int cx; public int cy; }

[ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IShellItemImageFactory {
  [PreserveSig] int GetImage(NSIZE size, int flags, out IntPtr phbm);
}

public static class IconNative {
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  public static extern void SHCreateItemFromParsingName(string path, IntPtr pbc, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory ppv);
  public static IntPtr Get(string path, int size) {
    Guid iid = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b");
    IShellItemImageFactory f;
    SHCreateItemFromParsingName(path, IntPtr.Zero, ref iid, out f);
    NSIZE sz; sz.cx = size; sz.cy = size;
    IntPtr h;
    int hr = f.GetImage(sz, 0x5, out h);
    if (hr != 0) throw new Exception("GetImage fallo: " + hr);
    return h;
  }
  [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr h);
  [StructLayout(LayoutKind.Sequential)]
  public struct BITMAP { public int bmType; public int bmWidth; public int bmHeight; public int bmWidthBytes; public short bmPlanes; public short bmBitsPixel; public IntPtr bmBits; }
  [DllImport("gdi32.dll")] public static extern int GetObject(IntPtr h, int cb, out BITMAP bm);
  [DllImport("gdi32.dll")] public static extern int GetObject(IntPtr h, int cb, byte[] buf);
  // biHeight > 0 en el DIBSECTION = filas de abajo hacia arriba.
  public static bool BottomUp(IntPtr h) {
    byte[] buf = new byte[104];
    int n = GetObject(h, 104, buf);
    if (n < 104) return false;
    return BitConverter.ToInt32(buf, 40) > 0;
  }
}
"@

$h = [IconNative]::Get($Path, $Size)

$bm = New-Object IconNative+BITMAP
[IconNative]::GetObject($h, [Runtime.InteropServices.Marshal]::SizeOf($bm), [ref]$bm) | Out-Null
# El mapa de bits del shell trae canal alfa premultiplicado: se lee tal cual para conservar la transparencia.
$copy = New-Object System.Drawing.Bitmap $bm.bmWidth, $bm.bmHeight, $bm.bmWidthBytes, 'Format32bppPArgb', $bm.bmBits
if ([IconNative]::BottomUp($h)) { $copy.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipY) }
$ms = New-Object System.IO.MemoryStream
$copy.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
[IconNative]::DeleteObject($h) | Out-Null
@{ png = [Convert]::ToBase64String($ms.ToArray()) } | ConvertTo-Json -Compress
