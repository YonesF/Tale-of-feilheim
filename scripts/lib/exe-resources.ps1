# Puts an icon and version details into a Windows program file (T-130, D-110), through Windows' own UpdateResource.
# scripts/desktop.ts makes the parts (win-resources.ts) and runs this. -Parts holds <type>-<id>.bin files: 3 an icon's
# image, 14 its directory, 16 the version details.
param(
  [Parameter(Mandatory)][string]$Exe,
  [Parameter(Mandatory)][string]$Parts
)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;

public static class ExeResources {
  [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern IntPtr BeginUpdateResource(string file, bool deleteExisting);
  [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern bool UpdateResource(IntPtr update, IntPtr type, IntPtr name, ushort language, byte[] data, uint size);
  [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern bool EndUpdateResource(IntPtr update, bool discard);

  public static void Put(string exe, string folder) {
    IntPtr update = BeginUpdateResource(exe, false);
    if (update == IntPtr.Zero) throw new Win32Exception();
    bool done = false;
    try {
      foreach (string file in Directory.GetFiles(folder, "*.bin")) {
        string[] name = Path.GetFileNameWithoutExtension(file).Split('-');
        byte[] data = File.ReadAllBytes(file);
        // 1033: English, the language Electron's own icon and details are stored under, so these take their place.
        if (!UpdateResource(update, (IntPtr)int.Parse(name[0]), (IntPtr)int.Parse(name[1]), 1033, data, (uint)data.Length)) throw new Win32Exception();
      }
      done = true;
    } finally {
      if (!EndUpdateResource(update, !done) && done) throw new Win32Exception();
    }
  }
}
'@

[ExeResources]::Put($Exe, $Parts)
