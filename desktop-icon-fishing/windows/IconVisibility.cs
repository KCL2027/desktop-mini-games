using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

namespace Angler {
// Only borrow the visibility of the desktop list view. No icon positions, files,
// Explorer settings, registry values or wallpaper are written.
internal sealed class IconVisibility : IDisposable {
    delegate bool Visit(IntPtr hwnd,IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visit callback, IntPtr state);
    [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint process);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent,IntPtr after,string cls,string title);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,System.Text.StringBuilder text,int n);
    [DllImport("user32.dll")] internal static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hwnd,int cmd);
    static uint Owner(IntPtr h) {uint pid;GetWindowThreadProcessId(h,out pid);return pid;}
    internal static IntPtr DesktopList() {
        IntPtr result=IntPtr.Zero,shell=GetShellWindow();
        if(shell==IntPtr.Zero)return result;
        uint explorer=Owner(shell);
        EnumWindows(delegate(IntPtr root,IntPtr data) {
            if(Owner(root)!=explorer)return true;
            var name=new System.Text.StringBuilder(64);
            GetClassName(root,name,64);
            if(name.ToString()!="Progman" && name.ToString()!="WorkerW")return true;
            var view=FindWindowEx(root,IntPtr.Zero,"SHELLDLL_DefView",null);
            if(view==IntPtr.Zero)return true;
            var list=FindWindowEx(view,IntPtr.Zero,"SysListView32",null);
            if(list==IntPtr.Zero || Owner(list)!=explorer)return true;
            result=list;return false;
        },IntPtr.Zero);
        return result;
    }
    static bool Display(IntPtr h,bool show) {
        if(h==IntPtr.Zero || h!=DesktopList())return false;
        // Even if Explorer was slow to hide, queue a matching show in order.
        if(!ShowWindowAsync(h,show?8:0))return false;
        for(int i=0;i<35;i++) {
            if(IsWindowVisible(h)==show)return true;
            Thread.Sleep(12);
        }
        return false;
    }
    IntPtr borrowed;
    EventWaitHandle done;
    Process watcher;
    public bool Hide() {
        var list=DesktopList();
        if(list==IntPtr.Zero)return false;
        if(!IsWindowVisible(list))return true;
        // Start the recovery helper BEFORE making any visible change.
        string token="Local\\DesktopIconFishing-"+Guid.NewGuid().ToString("N");
        try {
            using(var ready=new EventWaitHandle(false,EventResetMode.ManualReset,token)) {
                done=new EventWaitHandle(false,EventResetMode.ManualReset,token+"-done");
                var command="--icon-watch "+Process.GetCurrentProcess().Id+" "+list.ToInt64()+" "+token;
                watcher=Process.Start(new ProcessStartInfo(System.Reflection.Assembly.GetExecutingAssembly().Location,command){
                    UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden});
                if(!ready.WaitOne(2500) || watcher.HasExited || DesktopList()!=list || !IsWindowVisible(list)) {
                    Dispose();return false;
                }
                borrowed=list;
                if(Display(list,false))return true;
            }
        } catch(Exception) { }
        Dispose();return false;
    }
    public void Dispose() {
        bool restored=borrowed==IntPtr.Zero || Display(borrowed,true);
        if(!restored && borrowed==DesktopList()) {
            // Explorer may just be busy. Put a show request behind any late hide.
            ShowWindowAsync(borrowed,8);
        }
        borrowed=IntPtr.Zero;
        if(done!=null) {
            if(restored)done.Set();
            done.Dispose();done=null;
        }
        if(watcher!=null){watcher.Dispose();watcher=null;}
    }
    public static int Watch(string[] args) {
        if(args.Length!=4)return 2;
        try {
            using(var parent=Process.GetProcessById(int.Parse(args[1])))
            using(var ready=EventWaitHandle.OpenExisting(args[3]))
            using(var closed=EventWaitHandle.OpenExisting(args[3]+"-done")) {
                IntPtr list=new IntPtr(long.Parse(args[2]));
                if(parent.HasExited || list==IntPtr.Zero || list!=DesktopList() || !IsWindowVisible(list))return 3;
                ready.Set();
                while(!parent.WaitForExit(300))if(closed.WaitOne(0))return 0;
                if(!closed.WaitOne(0))Display(list,true);
                return 0;
            }
        } catch(Exception) {return 4;}
    }
}
}
