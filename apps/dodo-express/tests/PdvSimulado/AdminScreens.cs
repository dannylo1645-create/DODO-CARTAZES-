using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows.Forms;
using DodoExpress.App;
using DodoExpress.Core;

/// <summary>Abre as telas da administração com produtos fictícios e salva uma imagem de cada uma.</summary>
internal static class AdminScreens
{
    public static int Capture(string folder)
    {
        Directory.CreateDirectory(folder);
        Environment.SetEnvironmentVariable("DODO_EXPRESS_DADOS", Path.Combine(Path.GetTempPath(), "dodo-telas-" + Guid.NewGuid().ToString("N")));
        Application.EnableVisualStyles();
        using (var wake = new EventWaitHandle(false, EventResetMode.AutoReset))
        using (var app = new TrayApp(wake, true))
        {
            for (var i = 1; i <= 30; i++) app.Catalog.Save(new Product { Name = "Produto teste " + i, Code = (900 + i).ToString(), Active = i % 9 != 0, Unit = "KG" });
            app.Catalog.AddPending(new PendingItem { Code = "999", Note = "Confirmar o nome" });
            var admin = new AdminForm(app);
            admin.Show();
            var tabs = admin.Controls.OfType<TabControl>().Single();
            for (var i = 0; i < tabs.TabCount; i++)
            {
                tabs.SelectedIndex = i;
                Save(admin, Path.Combine(folder, "admin-" + i + ".jpg"));
            }
            var dialog = new ProductDialog(app.Catalog, app.Catalog.List(null, "").First());
            dialog.Show();
            Save(dialog, Path.Combine(folder, "admin-produto.jpg"));
            var test = new TestForm("Alt + F", "Alt + C");
            test.Show();
            Save(test, Path.Combine(folder, "admin-teste.jpg"));
        }
        return 0;
    }

    private static void Save(Form form, string path)
    {
        form.Refresh();
        Application.DoEvents();
        using (var image = new Bitmap(form.Width, form.Height))
        {
            form.DrawToBitmap(image, new Rectangle(Point.Empty, form.Size));
            image.Save(path, ImageFormat.Jpeg);
        }
    }
}
