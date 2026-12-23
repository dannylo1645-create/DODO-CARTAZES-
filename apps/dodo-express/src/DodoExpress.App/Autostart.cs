using System;
using System.Diagnostics;
using System.IO;
using System.Security;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

namespace DodoExpress.App
{
    /// <summary>
    /// O PDV roda como administrador, e o Windows só deixa digitar nele quem está no mesmo nível. Duas tarefas agendadas,
    /// criadas pelo instalador, abrem o Dodó Express com o nível mais alto do usuário, sem confirmação a cada vez:
    /// uma ao entrar no Windows e outra quando alguém abre pelo atalho da área de trabalho.
    /// </summary>
    internal static class Autostart
    {
        private const string StartTask = "DodoExpress", OpenTask = "DodoExpressAbrir";

        /// <summary>Aberto por uma das tarefas: já está no nível mais alto que este usuário tem.</summary>
        public const string FromTask = "--tarefa";

        public static bool IsAdministrator => Native.IntegrityOf((uint)Process.GetCurrentProcess().Id) >= Native.HighIntegrity;

        public static bool Enabled
        {
            get => Schtasks("/query /tn " + StartTask);
            set
            {
                if (!IsAdministrator) throw new Core.CatalogException("Para mudar o início automático, abra o Dodó Express como administrador.");
                if (value) Register(StartTask, true);
                else if (!Schtasks("/delete /f /tn " + StartTask)) throw new Core.CatalogException("Não consegui desligar o início automático.");
            }
        }

        /// <summary>Chamado pelo instalador. Na atualização, respeita quem desligou o início automático.</summary>
        public static void RegisterTasks(bool firstInstall)
        {
            Register(OpenTask, false);
            if (firstInstall || Enabled) Register(StartTask, true);
        }

        /// <summary>Reabre pela tarefa. Falso se o programa não foi instalado ou a tarefa não existe.</summary>
        public static bool OpenByTask()
        {
            if (!IsInstalled) return false;
            Native.AllowSetForegroundWindow(-1);   // a janela aberta pela tarefa pode vir para a frente
            return Schtasks("/run /tn " + OpenTask);
        }

        /// <summary>Em Arquivos de Programas, e não rodando de uma pasta qualquer.</summary>
        public static bool IsInstalled
        {
            get
            {
                var programs = Environment.GetEnvironmentVariable("ProgramW6432") ?? Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
                return Application.ExecutablePath.StartsWith(programs + "\\", StringComparison.OrdinalIgnoreCase);
            }
        }

        /// <summary>No computador principal, deixa os caixas da mesma rede (e só dela) chegarem ao Dodó Express.</summary>
        public static void OpenFirewall()
        {
            Run("netsh.exe", "advfirewall firewall delete rule name=DodoExpress");
            foreach (var protocol in new[] { "TCP", "UDP" })
                if (!Run("netsh.exe", "advfirewall firewall add rule name=DodoExpress dir=in action=allow remoteip=localsubnet protocol=" + protocol + " localport=" + Core.StoreConfig.Port))
                    throw new Core.CatalogException("Não consegui liberar a rede para os outros caixas. " + _output);
        }

        /// <summary>Uma cópia aberta sem privilégio (versão antiga) não consegue digitar no PDV: fecha para esta assumir.</summary>
        public static bool CloseWeakerCopy()
        {
            using (var own = Process.GetCurrentProcess())
            {
                var level = Native.IntegrityOf((uint)own.Id);
                var closed = false;
                foreach (var other in Process.GetProcessesByName(own.ProcessName))
                    using (other)
                    {
                        var theirs = Native.IntegrityOf((uint)other.Id);
                        if (other.Id == own.Id || other.SessionId != own.SessionId || theirs < 0 || theirs >= level) continue;
                        try { other.Kill(); closed = true; }
                        catch (Exception e) when (e is InvalidOperationException || e is System.ComponentModel.Win32Exception) { }
                    }
                return closed;
            }
        }

        /// <summary>As versões 1.0 e 1.1 iniciavam sem privilégio pela chave Run de cada usuário.</summary>
        public static void RemoveOldStart()
        {
            using (var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true)) key?.DeleteValue("DodoExpress", false);
        }

        private static void Register(string name, bool atLogon)
        {
            // Por XML porque o schtasks sozinho não abre na bateria, encerra em 72 h e usa prioridade baixa.
            // S-1-5-32-545 = grupo Usuários: vale para quem estiver no caixa. GRGX deixa qualquer um deles abrir pela tarefa.
            var xml = $@"<?xml version=""1.0"" encoding=""UTF-16""?>
<Task version=""1.2"" xmlns=""http://schemas.microsoft.com/windows/2004/02/mit/task"">
  <RegistrationInfo><Author>Comercial Dodó</Author><SecurityDescriptor>D:(A;;FA;;;BA)(A;;FA;;;SY)(A;;GRGX;;;BU)</SecurityDescriptor></RegistrationInfo>
  <Triggers>{(atLogon ? "<LogonTrigger><Enabled>true</Enabled></LogonTrigger>" : "")}</Triggers>
  <Principals><Principal id=""Author""><GroupId>S-1-5-32-545</GroupId><RunLevel>HighestAvailable</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>4</Priority>
  </Settings>
  <Actions Context=""Author""><Exec>
    <Command>{SecurityElement.Escape(Application.ExecutablePath)}</Command>
    <Arguments>{FromTask}{(atLogon ? " --segundo-plano" : "")}</Arguments>
  </Exec></Actions>
</Task>";
            var file = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, name + ".xml");
            try
            {
                File.WriteAllText(file, xml, Encoding.Unicode);
                if (!Schtasks("/create /f /tn " + name + " /xml \"" + file + "\""))
                    throw new Core.CatalogException("Não consegui configurar o início automático do Dodó Express. " + _output);
            }
            finally { File.Delete(file); }
        }

        private static string _output = "";

        private static bool Schtasks(string arguments) => Run("schtasks.exe", arguments);

        private static bool Run(string program, string arguments)
        {
            using (var p = Process.Start(new ProcessStartInfo(program, arguments) { CreateNoWindow = true, UseShellExecute = false, RedirectStandardError = true }))
            {
                _output = p.StandardError.ReadToEnd().Trim();
                p.WaitForExit();
                return p.ExitCode == 0;
            }
        }
    }
}
