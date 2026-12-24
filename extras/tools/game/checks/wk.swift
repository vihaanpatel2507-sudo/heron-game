// Safari's own engine in a small window of ours: loads a page, runs a script in it, prints what comes back, saves a picture
import Cocoa
import WebKit
let A=CommandLine.arguments,url=A[1],js=try! String(contentsOfFile:A[2],encoding:.utf8),png=A[3],limit=Double(A.count>4 ? A[4]:"50")!
class D:NSObject,WKNavigationDelegate,WKScriptMessageHandler{
 var w:WKWebView!
 func userContentController(_ c:WKUserContentController,didReceive m:WKScriptMessage){print("page: \(String(describing:m.body).prefix(700))");fflush(stdout)}
 func webView(_ v:WKWebView,didFinish n:WKNavigation!){v.callAsyncJavaScript(js,arguments:[:],in:nil,in:.page){r in
   switch r{case .success(let x):print("result: \(x)");case .failure(let e):print("failed: \((e as NSError).userInfo)")}
   let c=WKSnapshotConfiguration();v.takeSnapshot(with:c){i,e in if let t=i?.tiffRepresentation,let b=NSBitmapImageRep(data:t),let p=b.representation(using:.jpeg,properties:[.compressionFactor:0.88]){try? p.write(to:URL(fileURLWithPath:png))}else{print("no picture \(String(describing:e))")};exit(0)}}}
 func webView(_ v:WKWebView,didFail n:WKNavigation!,withError e:Error){print("load failed \(e)");exit(1)}
 func webView(_ v:WKWebView,didFailProvisionalNavigation n:WKNavigation!,withError e:Error){print("load failed \(e)");exit(1)}
 func webViewWebContentProcessDidTerminate(_ v:WKWebView){print("web process ended");exit(1)}}
let app=NSApplication.shared;app.setActivationPolicy(.accessory);let d=D(),c=WKWebViewConfiguration();c.websiteDataStore = .nonPersistent();c.userContentController.add(d,name:"log")
c.preferences.setValue(true,forKey:"allowFileAccessFromFileURLs")
c.userContentController.addUserScript(WKUserScript(source:"for(const k of['error','warn'])console[k]=(f=>(...a)=>{try{webkit.messageHandlers.log.postMessage(k+': '+a.map(x=>x&&x.stack||String(x)).join(' ').slice(0,600))}catch{}f.apply(console,a)})(console[k]);addEventListener('error',e=>webkit.messageHandlers.log.postMessage('ERR '+(e.message||e.target?.src||e.type)+' '+(e.error?.stack||'')));addEventListener('unhandledrejection',e=>webkit.messageHandlers.log.postMessage('REJ '+(e.reason?.stack||e.reason)+' '+(e.reason?.message||'')));",injectionTime:.atDocumentStart,forMainFrameOnly:true))
let win=NSWindow(contentRect:NSRect(x:0,y:0,width:1280,height:720),styleMask:[.borderless],backing:.buffered,defer:false);win.alphaValue=0.02;win.ignoresMouseEvents=true;win.level=NSWindow.Level(rawValue:-1);win.collectionBehavior=[.canJoinAllSpaces,.stationary]
d.w=WKWebView(frame:win.contentView!.bounds,configuration:c);d.w.navigationDelegate=d;win.contentView!.addSubview(d.w);win.orderBack(nil)
let u=URL(string:url)!;if u.isFileURL{d.w.loadFileURL(u,allowingReadAccessTo:u.deletingLastPathComponent())}else{d.w.load(URLRequest(url:u))}
DispatchQueue.main.asyncAfter(deadline:.now()+limit){print("too slow");exit(2)}
app.run()
