using System;
using System.Diagnostics;
using System.Windows.Forms;
using Microsoft.Win32;

namespace DodoExpress.App
{
    /// <summary>
    /// Início junto com o Windows. Normalmente pela chave Run do usuário; quando o Dodó Express precisa rodar como
    /// administrador (porque o PDV roda), por uma tarefa agendada, que não pede confirmação a cada logon.
    /// </summary>
    internal static class Autostart
    {
        private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string Name = "DodoExpress";

        public static bool IsAdministrator => Native.IsElevated((uint)Process.GetCurrentProcess().Id);

        public static bool Enabled
        {
            get
            {
                using (var key = Registry.CurrentUser.OpenSubKey(RunKey))
                    if (key?.GetValue(Name) != null) return true;
                return Schtasks("/query /tn " + Name);
            }
            set
            {
                using (var key = Registry.CurrentUser.CreateSubKey(RunKey))
                {
                    if (value && !IsAdministrator) key.SetValue(Name, "\"" + Application.ExecutablePath + "\" --segundo-plano");
                    else key.DeleteValue(Name, false);
                }
                if (value && IsAdministrator)
                {
                    if (!Schtasks("/create /f /sc onlogon /rl highest /tn " + Name + " /tr \"\\\"" + Application.ExecutablePath + "\\\" --segundo-plano\""))
                        throw new Core.CatalogException("Não consegui configurar o início automático como administrador.");
                }
                else if (Schtasks("/query /tn " + Name) && !Schtasks("/delete /f /tn " + Name))
                    throw new Core.CatalogException("Para mudar o início automático, abra o Dodó Express como administrador.");
            }
        }

        private static bool Schtasks(string arguments)
        {
            using (var p = Process.Start(new ProcessStartInfo("schtasks.exe", arguments) { CreateNoWindow = true, UseShellExecute = false }))
            {
                p.WaitForExit();
                return p.ExitCode == 0;
            }
        }
    }
}
