using Microsoft.Web.WebView2.Core;
using System;
using System.IO;
using System.Threading.Tasks;

namespace Angler {
internal sealed partial class LakeWindow {
    // --verify uses a new profile and Windows stock icons, never the real desktop.
    async Task Check(string label, string expression) {
        var result = await web.ExecuteScriptAsync("Boolean(" + expression + ")");
        if (result != "true") throw new InvalidDataException(label + ": " + result);
        File.AppendAllText(Path.Combine(root,"checks.txt"), "OK  " + label + Environment.NewLine);
    }
    async Task Shot(string name) {
        await Task.Delay(350);
        using (var f = new FileStream(Path.Combine(root, name + ".png"), FileMode.CreateNew))
            await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
    }
    async Task LayoutCheck(bool small) {
        for (int i=0; i<50; i++) {
            if (mini == small && (await web.ExecuteScriptAsync("document.body.classList.contains('mini')")) == (small?"true":"false")) return;
            await Task.Delay(60);
        }
        throw new InvalidOperationException("Could not switch the native window");
    }
    async Task Verify() {
        await Check("loaded", "document.title.includes('桌面图标钓鱼') && document.querySelector('#loading').hidden");
        await Check("stock icons", "Fishery.species.length>Fishery.builtin && LakeDesktop.icons.length>0");
        await Check("fresh save", "document.querySelector('#total').innerText==='0'");
        await Shot("lake");
        await web.ExecuteScriptAsync("window.skipMs+=23600");
        await Shot("swim");
        await web.ExecuteScriptAsync("document.querySelector('#cast').click()");
        await Check("manual cast", "document.querySelector('#cast').disabled");
        await web.ExecuteScriptAsync("window.skipMs+=8400");
        await Task.Delay(450);
        await Check("one catch credited", "document.querySelector('#total').innerText==='1' && Number(document.querySelector('#coins').innerText)>0");
        await web.ExecuteScriptAsync("document.querySelector('#miss').click();window.skipMs+=8600");
        await Task.Delay(450);
        await Check("replay awards nothing", "JSON.parse(localStorage.getItem(Outfitter.key)).total===1");
        ready = false;
        web.Reload();
        for (int i=0; !ready && i<150; i++) await Task.Delay(100);
        await Check("saved catch after reload", "document.querySelector('#total').innerText==='1'");
        await web.ExecuteScriptAsync("document.querySelector('#auto').click()");
        await LayoutCheck(true);
        await Check("idle and small", "document.querySelector('#auto').getAttribute('aria-pressed')==='true' && innerWidth<=480");
        await Shot("mini");
        await web.ExecuteScriptAsync("document.querySelector('#pop').click()");
        await LayoutCheck(false);
        await Check("idle and full", "document.querySelector('#auto').getAttribute('aria-pressed')==='true' && innerWidth>480");
        await web.ExecuteScriptAsync("window.skipMs+=19000");
        await Task.Delay(450);
        await Check("idle catch survives resizing", "JSON.parse(localStorage.getItem(Outfitter.key)).total===2");
        await web.ExecuteScriptAsync("document.querySelector('#manual').click();document.querySelector('#options').click()");
        await Check("manual and settings", "!document.querySelector('#prefs').hidden && document.querySelector('#manual').getAttribute('aria-pressed')==='true' && document.querySelector('#icons img').naturalWidth>0");
        await Shot("icons");
        await web.ExecuteScriptAsync("document.querySelector('#returnLake').click();document.querySelector('#store').click()");
        await Check("shop", "!document.querySelector('#shop').hidden");
        await Shot("shop");
        await web.ExecuteScriptAsync("document.querySelector('#exit').click();document.querySelector('#journal').click()");
        await Shot("journal");
        await Check("journal", "!document.querySelector('#field').hidden");
        if (borrowed || !sample) throw new InvalidOperationException("Unexpected desktop state");
        ExitCode = 0;
        BeginInvoke(new Action(Close));
    }
}
}
