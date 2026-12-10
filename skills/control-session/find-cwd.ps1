# Lists processes whose current directory contains $Needle (read-only).
# Use when a worktree folder will not delete (Device or resource busy).
# ASCII only: PowerShell 5.1 reads BOM-less .ps1 as ANSI.
param([Parameter(Mandatory=$true)][string]$Needle)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class CwdReader {
  [StructLayout(LayoutKind.Sequential)]
  struct PBI { public IntPtr r1; public IntPtr Peb; public IntPtr r2a; public IntPtr r2b; public IntPtr Pid; public IntPtr r3; }
  [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr h, int c, ref PBI p, int l, out int rl);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int a, bool i, int pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h, IntPtr a, byte[] b, int s, out IntPtr r);
  [DllImport("kernel32.dll")] static extern bool IsWow64Process(IntPtr h, out bool w);
  public static string Get(int pid) {
    IntPtr h = OpenProcess(0x0410, false, pid);
    if (h == IntPtr.Zero) return null;
    try {
      bool wow; IsWow64Process(h, out wow); if (wow) return "(32bit)";
      PBI p = new PBI(); int rl;
      if (NtQueryInformationProcess(h, 0, ref p, Marshal.SizeOf(p), out rl) != 0) return null;
      byte[] b = new byte[8]; IntPtr r;
      if (!ReadProcessMemory(h, p.Peb + 0x20, b, 8, out r)) return null;
      IntPtr pp = (IntPtr)BitConverter.ToInt64(b, 0);
      byte[] us = new byte[16];
      if (!ReadProcessMemory(h, pp + 0x38, us, 16, out r)) return null;
      int len = BitConverter.ToUInt16(us, 0);
      IntPtr buf = (IntPtr)BitConverter.ToInt64(us, 8);
      byte[] s = new byte[len];
      if (!ReadProcessMemory(h, buf, s, len, out r)) return null;
      return System.Text.Encoding.Unicode.GetString(s);
    } finally { CloseHandle(h); }
  }
}
'@
$denied = 0
foreach ($p in Get-Process) {
  $cwd = $null
  try { $cwd = [CwdReader]::Get($p.Id) } catch {}
  if ($null -eq $cwd) { $denied++ ; continue }
  if ($cwd -like "*$Needle*") { "{0} {1} cwd={2}" -f $p.Id, $p.ProcessName, $cwd }
}
"unreadable=$denied total=$((Get-Process).Count)"
