using System;
using System.ComponentModel;
using System.Runtime.InteropServices;

/// <summary>Abre um programa no nível comum, como o Windows faz quando ninguém escolhe "Executar como administrador".</summary>
internal static class Unprivileged
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct StartupInfo
    {
        public int Size;
        public string? Reserved, Desktop, Title;
        public int X, Y, Width, Height, XChars, YChars, Fill, Flags;
        public short Show, Reserved2;
        public IntPtr Reserved3, Input, Output, Error;
    }

    [StructLayout(LayoutKind.Sequential)] private struct ProcessInfo { public IntPtr Process, Thread; public int ProcessId, ThreadId; }
    [StructLayout(LayoutKind.Sequential)] private struct Label { public IntPtr Sid; public uint Attributes; }

    [DllImport("kernel32.dll")] private static extern IntPtr GetCurrentProcess();
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool DuplicateTokenEx(IntPtr token, uint access, IntPtr attributes, int level, int type, out IntPtr copy);
    [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)] private static extern bool ConvertStringSidToSid(string text, out IntPtr sid);
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool SetTokenInformation(IntPtr token, int kind, ref Label value, int size);
    [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "CreateProcessAsUserW")]
    private static extern bool CreateProcessAsUser(IntPtr token, string? app, System.Text.StringBuilder command, IntPtr process, IntPtr thread,
        bool inherit, uint flags, IntPtr environment, string? folder, ref StartupInfo startup, out ProcessInfo info);

    public static int Start(string exe, string arguments)
    {
        const uint maximumAllowed = 0x02000000;
        Ensure(OpenProcessToken(GetCurrentProcess(), maximumAllowed, out var own));
        Ensure(DuplicateTokenEx(own, maximumAllowed, IntPtr.Zero, 2, 1, out var token));
        Ensure(ConvertStringSidToSid("S-1-16-8192", out var medium));
        var label = new Label { Sid = medium, Attributes = 0x20 };
        Ensure(SetTokenInformation(token, 25, ref label, Marshal.SizeOf(typeof(Label)) + 12));
        var startup = new StartupInfo { Size = Marshal.SizeOf(typeof(StartupInfo)) };
        Ensure(CreateProcessAsUser(token, null, new System.Text.StringBuilder("\"" + exe + "\" " + arguments), IntPtr.Zero, IntPtr.Zero, false, 0, IntPtr.Zero, null, ref startup, out _));
        return 0;
    }

    private static void Ensure(bool ok) { if (!ok) throw new Win32Exception(); }
}
