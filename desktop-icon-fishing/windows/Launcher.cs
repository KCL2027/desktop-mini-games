using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("桌面图标钓鱼")]
[assembly: AssemblyProduct("Desktop Icon Fishing")]
[assembly: AssemblyVersion("0.6.0.0")]
[assembly: AssemblyFileVersion("0.6.0.0")]
[assembly: AssemblyInformationalVersion("0.6.0")]

namespace Angler {
internal static class Launcher {
    public const string Title = "桌面图标钓鱼";
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

    public static Stream Open(string resource) {
        return Assembly.GetExecutingAssembly().GetManifestResourceStream(resource);
    }
    static byte[] Bytes(string resource) {
        using (var s = Open(resource))
        using (var buffer = new MemoryStream()) {
            s.CopyTo(buffer);
            return buffer.ToArray();
        }
    }
    static Assembly Resolve(object sender, ResolveEventArgs args) {
        return new AssemblyName(args.Name).Name == "Microsoft.Web.WebView2.Core"
            ? Assembly.Load(Bytes("core.dll")) : null;
    }
    static string Digest(Stream stream) {
        using (var sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "");
    }
    // The native x64 loader needs a file. Never load a modified cached copy.
    static string PrepareLoader(string root) {
        string expected;
        using (var s = Open("loader.dll")) expected = Digest(s);
        string bin = Path.Combine(root, "bin", expected.Substring(0,16));
        Directory.CreateDirectory(bin);
        string path = Path.Combine(bin, "WebView2Loader.dll");
        if (!File.Exists(path)) {
            string tmp = Path.Combine(bin, Path.GetRandomFileName());
            try {
                using (var src = Open("loader.dll"))
                using (var dest = new FileStream(tmp, FileMode.CreateNew, FileAccess.Write))
                    src.CopyTo(dest);
                File.Move(tmp, path);
            } finally { if (File.Exists(tmp)) File.Delete(tmp); }
        }
        using (var s = File.OpenRead(path)) {
            if (Digest(s) != expected) throw new IOException("加载组件校验失败，请关闭游戏后移除损坏的文件。\n" + path);
        }
        return bin;
    }
    [STAThread] static int Main(string[] args) {
        if (args.Length > 0 && args[0] == "--icon-watch") return IconVisibility.Watch(args);
        bool test = args.Length == 2 && args[0] == "--verify";
        bool sample = test || (args.Length == 1 && args[0] == "--sample");
        string root = test ? Path.GetFullPath(args[1]) :
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DesktopIconFishing");
        if (test && (Directory.Exists(root) || File.Exists(root))) return 2;
        try {
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); }
            catch (EntryPointNotFoundException) { SetProcessDPIAware(); }
            bool first;
            using (var guard = new Mutex(true, @"Local\DesktopIconFishing-" + (test ? Guid.NewGuid().ToString("N") : "game"), out first)) {
                if (!first) { MessageBox.Show("游戏已打开，请切回湖畔窗口。", Title); return 0; }
                Directory.CreateDirectory(root);
                AppDomain.CurrentDomain.AssemblyResolve += Resolve;
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                return Run(root, PrepareLoader(root), sample, test);
            }
        } catch (Exception ex) {
            if (test) File.WriteAllText(Path.Combine(root, "error.txt"), ex.ToString());
            else MessageBox.Show(ex.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static int Run(string root, string bin, bool sample, bool test) {
        using (var game = new LakeWindow(root, bin, sample, test)) {
            Application.Run(game);
            return game.ExitCode;
        }
    }
}
}
