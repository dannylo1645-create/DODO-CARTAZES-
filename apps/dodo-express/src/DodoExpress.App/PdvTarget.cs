using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>
    /// A janela (e o campo) em que o operador estava ao apertar o atalho, e a digitação do código nela.
    /// Nunca envia Enter. Se não der para confirmar que o foco voltou ao mesmo lugar, não digita nada.
    /// </summary>
    internal sealed class PdvTarget
    {
        private static readonly string[] ShellClasses = { "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd" };

        private readonly uint _process;
        private readonly IntPtr _focus;

        public IntPtr Window { get; }

        private PdvTarget(IntPtr window, uint process)
        {
            Window = window;
            _process = process;
            _focus = Native.FocusOf(window);
        }

        /// <summary>Nulo quando não há um programa que possa receber o código.</summary>
        public static PdvTarget? Capture(Settings settings)
        {
            var window = Native.GetForegroundWindow();
            if (window == IntPtr.Zero) return null;
            var name = new StringBuilder(64);
            Native.GetClassName(window, name, name.Capacity);
            if (ShellClasses.Contains(name.ToString())) return null;
            Native.GetWindowThreadProcessId(window, out var process);
            var own = Process.GetCurrentProcess().Id;
            // Das nossas janelas, só o PDV simulado do modo de teste recebe código.
            if (process == own) return System.Windows.Forms.Control.FromHandle(window) is TestForm ? new PdvTarget(window, process) : null;
            if (settings.PdvProcess != "" && !string.Equals(ProcessName(process), settings.PdvProcess, StringComparison.OrdinalIgnoreCase)) return null;
            return new PdvTarget(window, process);
        }

        public static string ProcessName(uint id)
        {
            try { using (var p = Process.GetProcessById((int)id)) return p.ProcessName; }
            catch (Exception e) when (e is ArgumentException || e is InvalidOperationException) { return ""; }
        }

        private static uint OwnProcess { get { using (var p = Process.GetCurrentProcess()) return (uint)p.Id; } }

        /// <summary>Uma linha para fotografar quando algo não funciona num caixa.</summary>
        public string Diagnosis() =>
            "PDV: " + ProcessName(_process) + ", nível " + Level(_process) + ". Dodó Express: nível " + Level(OwnProcess) + ", versão " + System.Windows.Forms.Application.ProductVersion + ".";

        private static string Level(uint process)
        {
            var level = Native.IntegrityOf(process);
            return level < 0 ? "não lido" : level >= 0x4000 ? "sistema" : level >= Native.HighIntegrity ? "administrador" : "comum";
        }

        /// <summary>Devolve o foco ao PDV. Chamar enquanto a janela do Dodó Express ainda está ativa.</summary>
        public void Activate()
        {
            if (Native.IsWindow(Window) && !Native.IsIconic(Window)) Native.SetForegroundWindow(Window);
        }

        /// <summary>Devolve nulo se o código foi digitado, ou o motivo de não ter sido.</summary>
        public async Task<string?> TypeAsync(string code, Settings settings)
        {
            if (!Native.IsWindow(Window)) return "A janela do PDV foi fechada.";
            var ours = Native.IntegrityOf(OwnProcess);
            var theirs = Native.IntegrityOf(_process);
            if (theirs > ours || (theirs < 0 && ours < Native.HighIntegrity))
                return "O PDV está aberto como administrador. Em Administração > Configurações, use \"Abrir como administrador\".";

            for (var i = 0; !IsReady(); i++)
            {
                if (i == 50) return "Não consegui voltar ao campo do PDV.";
                if (i % 10 == 5) RestoreFocus();
                await Task.Delay(20);
            }

            var keys = code.Select(c => (int)c).ToList();   // '0'..'9' são os próprios códigos virtuais
            if (settings.CursorMode == "home") keys.Add(Native.VK_HOME);
            else if (settings.CursorMode == "setas") keys.AddRange(Enumerable.Repeat(Native.VK_LEFT, code.Length));

            // Um único envio não deixa que teclas do operador entrem no meio do código.
            if (settings.KeyDelayMs == 0) return Send(keys) ? null : "O Windows bloqueou a digitação do código.";
            for (var i = 0; i < keys.Count; i++)
            {
                if (!IsReady()) return "O PDV perdeu o foco durante a digitação. Confira o campo.";
                if (!Send(new[] { keys[i] })) return "O Windows bloqueou a digitação. Confira o campo.";
                await Task.Delay(settings.KeyDelayMs);
            }
            return null;
        }

        private bool IsReady() =>
            Native.GetForegroundWindow() == Window && (_focus == IntPtr.Zero || Native.FocusOf(Window) == _focus);

        private void RestoreFocus()
        {
            var ours = Native.GetCurrentThreadId();
            var theirs = Native.GetWindowThreadProcessId(Window, out _);
            var attached = ours != theirs && Native.AttachThreadInput(ours, theirs, true);
            try
            {
                Native.BringWindowToTop(Window);
                Native.SetForegroundWindow(Window);
                if (_focus != IntPtr.Zero && Native.IsWindow(_focus)) Native.SetFocus(_focus);
            }
            finally { if (attached) Native.AttachThreadInput(ours, theirs, false); }
        }

        private static bool Send(IReadOnlyList<int> keys)
        {
            var inputs = new List<Native.Input>();
            foreach (var key in keys)
            {
                // Sem a marca "estendida", a seta seria lida como o 4 do teclado numérico.
                var flags = key == Native.VK_LEFT || key == Native.VK_HOME ? Native.KEYEVENTF_EXTENDEDKEY : 0;
                var scan = (ushort)Native.MapVirtualKey((uint)key, 0);
                foreach (var up in new[] { 0u, Native.KEYEVENTF_KEYUP })
                    inputs.Add(new Native.Input
                    {
                        Type = 1,
                        Data = new Native.InputUnion { Keyboard = new Native.KeyboardInput { Key = (ushort)key, Scan = scan, Flags = flags | up } },
                    });
            }
            return Native.SendInput((uint)inputs.Count, inputs.ToArray(), Marshal.SizeOf(typeof(Native.Input))) == inputs.Count;
        }
    }
}
