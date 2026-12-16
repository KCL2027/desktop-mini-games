using Microsoft.Web.WebView2.Core;
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Windows.Media.Imaging;

namespace Angler {
internal sealed partial class LakeWindow : Form {
    // The virtual origin only serves embedded resources, including on reload.
    const string Origin = "https://lake.invalid/";
    const string StartPage = Origin + "index.html";
    readonly string root, loader;
    readonly bool sample, test;
    readonly IconVisibility icons = new IconVisibility();
    CoreWebView2Environment environment;
    CoreWebView2Controller controller;
    CoreWebView2 web;
    bool ready, mini, active, borrowed, quitting;
    Point? lastPosition;
    internal int ExitCode = 1;

    readonly Timer dragging = new Timer { Interval = 16 };
    Point dragOffset;

    internal LakeWindow(string dataPath, string bin, bool samplesOnly, bool verify) {
        root = dataPath;
        loader = bin;
        sample = samplesOnly;
        test = verify;
        Text = Launcher.Title;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.FromArgb(12,48,51);
        if (test) { Opacity = 0; ShowInTaskbar = false; }
        SetLayout(false, Screen.FromPoint(Cursor.Position));
        dragging.Tick += delegate {
            if (!mini || Control.MouseButtons != MouseButtons.Left) { dragging.Stop(); return; }
            Point mouse = Cursor.Position;
            var area = Screen.FromPoint(mouse).WorkingArea;
            Location = new Point(Math.Max(area.Left, Math.Min(area.Right - Width, mouse.X - dragOffset.X)),
                Math.Max(area.Top, Math.Min(area.Bottom - Height, mouse.Y - dragOffset.Y)));
        };
        Activated += delegate { active = true; RefreshIcons(); };
        Deactivate += delegate { active = false; RefreshIcons(); };
        Resize += delegate {
            if (controller != null) {
                controller.IsVisible = WindowState != FormWindowState.Minimized;
                if (controller.IsVisible) controller.Bounds = ClientRectangle;
            }
            RefreshIcons();
        };
        Move += delegate { if (controller != null) controller.NotifyParentWindowPositionChanged(); };
        Microsoft.Win32.SystemEvents.DisplaySettingsChanged += DisplaysChanged;
    }
    void DisplaysChanged(object sender, EventArgs e) {
        if (!IsHandleCreated || quitting) return;
        BeginInvoke(new Action(delegate {
            if (!quitting) SetLayout(mini, Screen.FromHandle(Handle));
        }));
    }
    void SetLayout(bool small, Screen screen) {
        if (mini) lastPosition = Location;
        mini = small;
        TopMost = small && !test;
        if (small) {
            var area = screen.WorkingArea;
            float scale = 1;
            if (!test) using (var g = CreateGraphics()) scale = g.DpiX / 96f;
            int w = Math.Min((int)(480 * scale), Math.Min(area.Width, area.Height * 16 / 9));
            int h = w * 9 / 16;
            Point pos = lastPosition ?? new Point(area.Right - w - 22, area.Bottom - h - 22);
            Bounds = new Rectangle(Math.Max(area.Left, Math.Min(area.Right - w, pos.X)),
                Math.Max(area.Top, Math.Min(area.Bottom - h, pos.Y)), w, h);
        } else {
            Bounds = test ? new Rectangle(0,0,1280,720) : screen.Bounds;
        }
        RefreshIcons();
    }
    void RefreshIcons() {
        bool need = !sample && ready && active && !mini && !quitting && WindowState != FormWindowState.Minimized;
        if (need && !borrowed) borrowed = icons.Hide();
        else if (!need && borrowed) { icons.Dispose(); borrowed = false; }
    }
    string DesktopScript() {
        var urls = new HashSet<string>();
        foreach (var tile in sample ? Desktop.Samples() : Desktop.Read()) {
            try {
                var png = new PngBitmapEncoder();
                png.Frames.Add(BitmapFrame.Create(tile.Picture));
                using (var m = new MemoryStream()) {
                    png.Save(m);
                    urls.Add("'data:image/png;base64," + Convert.ToBase64String(m.ToArray()) + "'");
                }
            } catch (InvalidOperationException) { }
        }
        // Only PNGs enter the game. The names and paths never enter the renderer.
        return "window.LakeDesktop={icons:[" + String.Join(",", urls) + "]};";
    }
    void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e) {
        var url = e.Request.Uri;
        if (url.StartsWith("blob:" + Origin, StringComparison.Ordinal) || url.StartsWith("data:", StringComparison.Ordinal)) return;
        Stream stream = null;
        string mime = null;
        if (url.StartsWith(Origin, StringComparison.Ordinal)) {
            string path = url.Substring(Origin.Length);
            if (path == "index.html") mime = "text/html; charset=utf-8";
            else if (path == "style.css") mime = "text/css; charset=utf-8";
            else if (path.EndsWith(".js")) mime = "application/javascript; charset=utf-8";
            else if (path.StartsWith("art/") && path.EndsWith(".png")) { mime = "image/png"; path = path.Substring(4); }
            if (mime != null && !path.Contains("/")) stream = Launcher.Open(path);
        }
        e.Response = stream == null
            ? environment.CreateWebResourceResponse(Stream.Null, 404, "Not Found", "Content-Type: text/plain")
            : environment.CreateWebResourceResponse(stream, 200, "OK", "Content-Type: " + mime +
                "\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; img-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    }
    void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
        if (quitting || e.Source != StartPage) return;
        switch (e.TryGetWebMessageAsString()) {
            case "ready":
                ready = true;
                if (!test) ExitCode = 0;
                web.PostWebMessageAsString(mini ? "mini" : "full");
                RefreshIcons();
                break;
            case "mini": case "full":
                bool small = e.TryGetWebMessageAsString() == "mini";
                SetLayout(small, Screen.FromHandle(Handle));
                web.PostWebMessageAsString(small ? "mini" : "full");
                break;
            case "drag":
                if (mini && !test && Control.MouseButtons == MouseButtons.Left) {
                    dragOffset = PointToClient(Cursor.Position);
                    dragging.Start();
                }
                break;
            case "close": BeginInvoke(new Action(Close)); break;
        }
    }
    protected override async void OnShown(EventArgs e) {
        base.OnShown(e);
        try {
            CoreWebView2Environment.SetLoaderDllFolderPath(loader);
            environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(root,"profile"), null);
            if (quitting) return;
            controller = await environment.CreateCoreWebView2ControllerAsync(Handle);
            if (quitting) { controller.Close(); return; }
            controller.Bounds = ClientRectangle;
            controller.DefaultBackgroundColor = BackColor;
            controller.IsVisible = true;
            controller.AllowExternalDrop = false;
            web = controller.CoreWebView2;
            web.Settings.AreDefaultContextMenusEnabled = false;
            web.Settings.AreBrowserAcceleratorKeysEnabled = false;
            web.Settings.AreDevToolsEnabled = false;
            web.Settings.IsStatusBarEnabled = false;
            web.Settings.IsZoomControlEnabled = false;
            web.Settings.IsPinchZoomEnabled = false;
            web.Settings.IsSwipeNavigationEnabled = false;
            web.Settings.AreHostObjectsAllowed = false;
            web.NewWindowRequested += (s,a) => a.Handled = true;
            web.PermissionRequested += (s,a) => a.State = CoreWebView2PermissionState.Deny;
            web.NavigationStarting += (s,a) => a.Cancel = a.Uri != StartPage;
            web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            web.WebResourceRequested += Serve;
            web.WebMessageReceived += Receive;
            web.ProcessFailed += (s,a) => {
                if (!quitting && (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                    a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited))
                    Fail(new InvalidOperationException("湖畔窗口意外关闭，请重新打开游戏。"));
            };
            await web.AddScriptToExecuteOnDocumentCreatedAsync(DesktopScript());
            if (quitting) return;
            if (test) await web.AddScriptToExecuteOnDocumentCreatedAsync(
                "Math.random=()=>0.01;const now=performance.now.bind(performance);window.skipMs=0;performance.now=()=>now()+window.skipMs;");
            web.Navigate(StartPage);
            if (!test) controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
            for (int i=0; !ready && !quitting && i<300; i++) await System.Threading.Tasks.Task.Delay(100);
            if (quitting) return;
            if (!ready) throw new TimeoutException("湖畔未能载入，请重新启动游戏。");
            if (test) await Verify();
        } catch (Exception ex) { if (!quitting) Fail(ex); }
    }
    void Fail(Exception ex) {
        ExitCode = 1;
        ready = false;
        RefreshIcons();
        if (test) File.WriteAllText(Path.Combine(root,"error.txt"),ex.ToString());
        else {
            string note = ex is WebView2RuntimeNotFoundException ?
                "请先安装 Microsoft Edge WebView2 运行时，再重新打开游戏。\nhttps://developer.microsoft.com/microsoft-edge/webview2/" : ex.Message;
            MessageBox.Show(this, note, Launcher.Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        BeginInvoke(new Action(Close));
    }
    protected override void OnFormClosing(FormClosingEventArgs e) {
        quitting = true;
        dragging.Dispose();
        Microsoft.Win32.SystemEvents.DisplaySettingsChanged -= DisplaysChanged;
        icons.Dispose();
        borrowed = false;
        if (controller != null) { controller.Close(); controller = null; }
        base.OnFormClosing(e);
    }
}
}
