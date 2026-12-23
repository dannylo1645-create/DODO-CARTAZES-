using System;
using System.Collections.Generic;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>Atalhos que funcionam em qualquer programa.</summary>
    internal sealed class Hotkeys : NativeWindow, IDisposable
    {
        public event Action<string>? Pressed;

        public Hotkeys() => CreateHandle(new CreateParams());

        /// <summary>Registra os atalhos e devolve os que outro programa já está usando.</summary>
        public List<string> Apply(Settings s)
        {
            Release();
            var refused = new List<string>();
            if (!Native.RegisterHotKey(Handle, 1, (uint)s.HortifrutiModifiers | Native.MOD_NOREPEAT, (uint)s.HortifrutiKey)) refused.Add(Describe(s.HortifrutiModifiers, s.HortifrutiKey));
            if (!Native.RegisterHotKey(Handle, 2, (uint)s.AcougueModifiers | Native.MOD_NOREPEAT, (uint)s.AcougueKey)) refused.Add(Describe(s.AcougueModifiers, s.AcougueKey));
            return refused;
        }

        /// <summary>Solta os atalhos (usado enquanto a administração captura um atalho novo).</summary>
        public void Release()
        {
            Native.UnregisterHotKey(Handle, 1);
            Native.UnregisterHotKey(Handle, 2);
        }

        public static string Describe(int modifiers, int key) =>
            ((modifiers & Settings.ModControl) != 0 ? "Ctrl + " : "") +
            ((modifiers & Settings.ModAlt) != 0 ? "Alt + " : "") +
            ((modifiers & Settings.ModShift) != 0 ? "Shift + " : "") +
            new KeysConverter().ConvertToString((Keys)key);

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == Native.WM_HOTKEY) Pressed?.Invoke((int)m.WParam == 2 ? Category.Acougue : Category.Hortifruti);
            else base.WndProc(ref m);
        }

        public void Dispose()
        {
            Release();
            DestroyHandle();
        }
    }
}
