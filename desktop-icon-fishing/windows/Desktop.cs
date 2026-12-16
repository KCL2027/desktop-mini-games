using System;
using System.Text;
using System.IO;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Interop;

namespace Angler {
sealed class Tile {
    public BitmapSource Picture;
    public Tile(BitmapSource source) {
        int w=source.PixelWidth,h=source.PixelHeight;
        var temp=new FormatConvertedBitmap(source,PixelFormats.Bgra32,null,0);
        byte[] pixels=new byte[w*h*4];temp.CopyPixels(pixels,w*4,0);
        int l=w,r=-1,t=h,b=-1;
        for(int y=0;y<h;y++)for(int x=0;x<w;x++){
            if(pixels[(x+w*y)*4+3]<45)continue;
            l=Math.Min(l,x);r=Math.Max(r,x);t=Math.Min(t,y);b=Math.Max(b,y);
        }
        if(r<l)throw new InvalidDataException();
        Picture=new CroppedBitmap(source,new Int32Rect(l,t,r-l+1,b-t+1));Picture.Freeze();
    }
}
static class Desktop {
    // Read-only Shell interop. Only the methods we call have typed signatures.
    [ComImport,Guid("85CB6900-4D95-11CF-960C-0080C7F4EE85"),InterfaceType(ComInterfaceType.InterfaceIsDual)]
    interface IWindows {
        void Count(); void Item(); void Enum(); void Register(); void Pending(); void Revoke(); void Navigate(); void Activated();
        [return:MarshalAs(UnmanagedType.IDispatch)] object FindWindowSW(ref object a, ref object b, int kind, out int handle, int flags);
    }
    [ComImport,Guid("6D5140C1-7436-11CE-8034-00AA006009FA"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IProvider {
        [return:MarshalAs(UnmanagedType.Interface)] IBrowser QueryService(ref Guid id, ref Guid iid);
    }
    [ComImport,Guid("000214E2-0000-0000-C000-000000000046"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IBrowser {
        void Window(); void Help(); void Insert(); void SetMenu(); void Remove(); void Status(); void Modeless();
        void Translate(); void Browse(); void Stream(); void Control(); void Send();
        [return:MarshalAs(UnmanagedType.IUnknown)] object QueryActiveShellView();
    }
    [ComImport,Guid("CDE725B0-CCC9-4519-917E-325D72FAB4CE"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IView {
        void Mode(); void SetMode(); void Folder(); IntPtr Item(int i); int ItemCount(uint flags);
    }
    [ComImport,Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IImage { IntPtr GetImage(XY size, uint flags); }
    [StructLayout(LayoutKind.Sequential)] struct XY {public int X,Y;}
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Stock {
        public uint Size; public IntPtr Handle; public int SysIndex,Icon;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=260)] public string Path;
    }
    [DllImport("shell32.dll",PreserveSig=false)] static extern void SHCreateItemFromIDList(IntPtr pidl, ref Guid id, out IImage image);
    [DllImport("shell32.dll",CharSet=CharSet.Unicode,PreserveSig=false)] static extern void SHCreateItemFromParsingName(string path,IntPtr ctx,ref Guid id,out IImage image);
    [DllImport("shell32.dll")] static extern int SHGetStockIconInfo(int id, uint options, ref Stock data);
    [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
    public static string Source="Shell";
    static BitmapSource Icon(IImage factory) {
        IntPtr handle=IntPtr.Zero;
        try {
            handle=factory.GetImage(new XY{X=96,Y=96},4); // SIIGBF_ICONONLY, no document thumbnails
            var im=Imaging.CreateBitmapSourceFromHBitmap(handle,IntPtr.Zero,Int32Rect.Empty,BitmapSizeOptions.FromEmptyOptions());
            im.Freeze(); return im;
        } finally {if(handle!=IntPtr.Zero) DeleteObject(handle); Marshal.ReleaseComObject(factory);}
    }
    static void FromView(List<Tile> list) {
        var windows=(IWindows)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("9BA05972-F6A8-11CF-A442-00A0C90A8F39")));
        object a=0,b=0; int handle;
        var provider=(IProvider)windows.FindWindowSW(ref a,ref b,8,out handle,1);
        Guid service=new Guid("4C96BE40-915C-11CF-99D3-00AA004AE837"), browser=typeof(IBrowser).GUID;
        var view=(IView)provider.QueryService(ref service,ref browser).QueryActiveShellView();
        int count=view.ItemCount(2);
        for(int i=0;i<count && list.Count<40;i++) {
            IntPtr pidl=IntPtr.Zero;
            try {
                pidl=view.Item(i);
                if(pidl==IntPtr.Zero) continue;
                IImage factory; Guid iid=typeof(IImage).GUID;
                SHCreateItemFromIDList(pidl,ref iid,out factory);
                list.Add(new Tile(Icon(factory)));
            } catch(Exception) { /* a stale or inaccessible shortcut */ }
            finally {if(pidl!=IntPtr.Zero) Marshal.FreeCoTaskMem(pidl);}
        }
    }
    public static List<Tile> Read() {
        var list=new List<Tile>();
        try {FromView(list);} catch(Exception e) { Source="Folders ("+e.GetType().Name+" "+e.HResult.ToString("X")+")"; }
        if(list.Count==0) {
            if(Source=="Shell") Source="Folders";
            foreach(var folder in new[]{Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.CommonDesktopDirectory}) {
                try {
                    var dir=Environment.GetFolderPath(folder);
                    if(String.IsNullOrEmpty(dir)) continue;
                    foreach(string path in Directory.EnumerateFileSystemEntries(dir)) {
                        if(list.Count>=40) break;
                        try {
                            if((File.GetAttributes(path)&(FileAttributes.Hidden|FileAttributes.System))!=0) continue;
                            IImage factory; Guid iid=typeof(IImage).GUID;
                            SHCreateItemFromParsingName(path,IntPtr.Zero,ref iid,out factory);
                            list.Add(new Tile(Icon(factory)));
                        } catch(Exception) {}
                    }
                } catch(IOException) {} catch(UnauthorizedAccessException) {}
            }
        }
        if(list.Count!=0) return list;
        Source="Stock"; return Samples();
    }
    public static List<Tile> Samples() {
        var list=new List<Tile>();
        foreach(int id in new[]{3,71,13,32,100,106,40,72,47,105,73,94,16,1,96,22}) {
            Stock data=new Stock(); data.Size=(uint)Marshal.SizeOf(data);
            if(SHGetStockIconInfo(id,0x100,ref data)!=0 || data.Handle==IntPtr.Zero) continue;
            try {
                var icon=Imaging.CreateBitmapSourceFromHIcon(data.Handle, Int32Rect.Empty,BitmapSizeOptions.FromEmptyOptions());
                list.Add(new Tile(icon));
            } catch(InvalidDataException) {} finally {DestroyIcon(data.Handle);}
        }
        return list;
    }
}
}
