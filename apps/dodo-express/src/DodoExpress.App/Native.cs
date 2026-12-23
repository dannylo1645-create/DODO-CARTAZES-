using System;
using System.Runtime.InteropServices;
using System.Text;

namespace DodoExpress.App
{
    internal static class Native
    {
        public const int WM_HOTKEY = 0x0312, WM_SYSCOMMAND = 0x0112, SC_KEYMENU = 0xF100, EM_SETCUEBANNER = 0x1501;
        public const int VK_LBUTTON = 1, VK_RETURN = 0x0D, VK_SHIFT = 0x10, VK_CONTROL = 0x11, VK_MENU = 0x12,
            VK_ESCAPE = 0x1B, VK_HOME = 0x24, VK_LEFT = 0x25, VK_LWIN = 0x5B, VK_RWIN = 0x5C;
        public const uint MOD_NOREPEAT = 0x4000;
        public const uint KEYEVENTF_EXTENDEDKEY = 1, KEYEVENTF_KEYUP = 2;

        [StructLayout(LayoutKind.Sequential)]
        public struct Rect { public int Left, Top, Right, Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        public struct GuiThreadInfo
        {
            public int Size, Flags;
            public IntPtr Active, Focus, Capture, MenuOwner, MoveSize, Caret;
            public Rect CaretRect;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MouseInput { public int X, Y; public uint Data, Flags, Time; public IntPtr Extra; }

        [StructLayout(LayoutKind.Sequential)]
        public struct KeyboardInput { public ushort Key, Scan; public uint Flags, Time; public IntPtr Extra; }

        [StructLayout(LayoutKind.Explicit)]
        public struct InputUnion
        {
            // MouseInput é o maior membro: define o tamanho que o Windows espera.
            [FieldOffset(0)] public MouseInput Mouse;
            [FieldOffset(0)] public KeyboardInput Keyboard;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct Input { public uint Type; public InputUnion Data; }

        [DllImport("user32.dll", SetLastError = true)] public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint modifiers, uint key);
        [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr hWnd, int id);
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int processId);
        [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern IntPtr SetFocus(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool EnableWindow(IntPtr hWnd, bool enable);
        [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
        [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint from, uint to, bool attach);
        [DllImport("user32.dll")] public static extern bool GetGUIThreadInfo(uint thread, ref GuiThreadInfo info);
        [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint count, Input[] inputs, int size);
        [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint code, uint mapType);
        [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int key);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder name, int max);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr hWnd, int message, IntPtr wParam, string lParam);
        [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
        [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint access, bool inherit, uint processId);
        [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr handle);
        [DllImport("advapi32.dll")] public static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
        [DllImport("advapi32.dll")] public static extern bool GetTokenInformation(IntPtr token, int kind, IntPtr value, int size, out int needed);
        [DllImport("advapi32.dll")] public static extern IntPtr GetSidSubAuthority(IntPtr sid, uint index);
        [DllImport("advapi32.dll")] public static extern IntPtr GetSidSubAuthorityCount(IntPtr sid);

        [StructLayout(LayoutKind.Sequential)] private struct LastInput { public int Size; public uint Time; }
        [DllImport("user32.dll")] private static extern bool GetLastInputInfo(ref LastInput info);

        /// <summary>Segundos desde o último toque no teclado, mouse ou tela.</summary>
        public static int IdleSeconds()
        {
            var info = new LastInput { Size = Marshal.SizeOf(typeof(LastInput)) };
            return GetLastInputInfo(ref info) ? (int)(unchecked((uint)Environment.TickCount - info.Time) / 1000) : 0;
        }

        public static bool IsDown(int key) => (GetAsyncKeyState(key) & 0x8000) != 0;

        public static IntPtr FocusOf(IntPtr window)
        {
            var info = new GuiThreadInfo { Size = Marshal.SizeOf(typeof(GuiThreadInfo)) };
            return GetGUIThreadInfo(GetWindowThreadProcessId(window, out _), ref info) ? info.Focus : IntPtr.Zero;
        }

        public const int HighIntegrity = 0x3000;   // administrador; 0x2000 = comum, 0x4000 = sistema

        /// <summary>
        /// Nível do processo, ou -1 se o Windows não deixa ler. Teclas enviadas a um programa de nível maior que o nosso
        /// são descartadas em silêncio.
        /// </summary>
        public static int IntegrityOf(uint processId)
        {
            const uint queryLimited = 0x1000, tokenQuery = 8;
            const int tokenIntegrityLevel = 25;
            var process = OpenProcess(queryLimited, false, processId);
            if (process == IntPtr.Zero) return -1;
            try
            {
                if (!OpenProcessToken(process, tokenQuery, out var token)) return -1;
                var label = Marshal.AllocHGlobal(256);
                try
                {
                    if (!GetTokenInformation(token, tokenIntegrityLevel, label, 256, out _)) return -1;
                    var sid = Marshal.ReadIntPtr(label);
                    return Marshal.ReadInt32(GetSidSubAuthority(sid, (uint)(Marshal.ReadByte(GetSidSubAuthorityCount(sid)) - 1)));
                }
                finally { Marshal.FreeHGlobal(label); CloseHandle(token); }
            }
            finally { CloseHandle(process); }
        }
    }
}
