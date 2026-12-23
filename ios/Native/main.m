#include <string.h>
#import <dispatch/dispatch.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

typedef void (^Reply)(id, NSString *);
static NSString *str(id x) { return [x isKindOfClass:NSString.class] ? x : nil; }
static NSFileManager *fm(void) { return NSFileManager.defaultManager; }
static const NSUInteger limit = 2*1024*1024;
static NSError *failure(NSString *reason) {
    return [NSError errorWithDomain:@"Knox" code:1 userInfo:@{NSLocalizedDescriptionKey:reason}];
}
static BOOL component(NSString *s) {
    return s.length && ![s isEqual:@"."] && ![s isEqual:@".."] &&
      [s rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location==NSNotFound &&
      ![s containsString:@"/"] && ![s containsString:@":"] && ![s containsString:@"\\"];
}
// Walk from a user-authorized directory only. Reject even dangling symlinks.
static NSURL *child(NSURL *base, NSString *relative) {
    if (!relative || relative.length>2048) return nil;
    if (relative.length==0) return base;
    NSURL *url=base;
    for (NSString *s in [relative componentsSeparatedByString:@"/"]) {
        if (!component(s)) return nil;
        url=[url URLByAppendingPathComponent:s];
        if ([fm() destinationOfSymbolicLinkAtPath:url.path error:nil]) return nil;
    }
    return url;
}
static NSData *readBytes(NSURL *url, NSError **error) {
    NSDictionary *info=[fm() attributesOfItemAtPath:url.path error:error];
    if (!info) return nil;
    if (![info.fileType isEqual:NSFileTypeRegular] || info.fileSize>limit) {
        *error=failure(@"请打开不超过 2 MB 的 UTF-8 文本文件。"); return nil;
    }
    return [NSData dataWithContentsOfURL:url options:0 error:error];
}
static NSString *decode(NSData *bytes,NSError **error) {
    if (!bytes) return nil;
    if (bytes.length>limit || (bytes.length && memchr(bytes.bytes,0,bytes.length))) {
        *error=failure(@"不支持二进制文件或大于 2 MB 的文本。"); return nil;
    }
    NSString *s=[[NSString alloc] initWithData:bytes encoding:NSUTF8StringEncoding];
    if (!s) *error=failure(@"请先将文件转换为 UTF-8 编码。");
    return s;
}
static id accessItem(NSString *op, NSURL *url, NSDictionary *body, NSError **error) {
    if ([op isEqual:@"list"]) {
        NSArray *urls=[fm() contentsOfDirectoryAtURL:url includingPropertiesForKeys:@[NSURLIsDirectoryKey,NSURLIsSymbolicLinkKey] options:0 error:error];
        if (!urls) return nil;
        NSMutableArray *items=[NSMutableArray array];
        for (NSURL *u in urls) {
            if (!component(u.lastPathComponent)) continue;
            if ([u.lastPathComponent isEqual:@".DS_Store"]) continue;
            NSDictionary *info=[u resourceValuesForKeys:@[NSURLIsDirectoryKey,NSURLIsSymbolicLinkKey] error:nil];
            if (info && ![info[NSURLIsSymbolicLinkKey] boolValue])
                [items addObject:@{@"name":u.lastPathComponent,@"dir":info[NSURLIsDirectoryKey] ?: @NO}];
        }
        return items;
    }
    if ([op isEqual:@"read"]) {
        NSData *bytes=readBytes(url,error);
        NSString *s=decode(bytes,error);
        if (!s) return nil;
        BOOL bom=bytes.length>=3 && !memcmp(bytes.bytes,"\xef\xbb\xbf",3);
        if (bom && [s hasPrefix:@"\uFEFF"]) s=[s substringFromIndex:1];
        return @{@"source":s,@"bom":@(bom)};
    }
    if ([op isEqual:@"mkdir"]) {
        return [fm() createDirectoryAtURL:url withIntermediateDirectories:NO attributes:nil error:error]?@YES:nil;
    }
    NSString *source=str(body[@"source"]);
    if (!source) { *error=failure(@"缺少文件内容。"); return nil; }
    BOOL bom=[body[@"bom"] boolValue];
    NSData *bytes=[(bom?[@"\uFEFF" stringByAppendingString:source]:source) dataUsingEncoding:NSUTF8StringEncoding];
    if (bytes.length>limit) { *error=failure(@"文件超过 2 MB，不能保存。"); return nil; }
    BOOL update=[op isEqual:@"save"];
    if (update) {
        NSData *old=readBytes(url,error);
        if (!old) return nil;
        NSString *previous=str(body[@"previous"]);
        NSData *expected=[(bom?[@"\uFEFF" stringByAppendingString:previous?:@""]:previous) dataUsingEncoding:NSUTF8StringEncoding];
        if (!previous || ![old isEqualToData:expected]) {
            *error=failure(@"文件已被外部修改。请将编辑内容另存为新文件，再重新打开原文件。");return nil;
        }
    }
    if (![bytes writeToURL:url options:update?NSDataWritingAtomic:NSDataWritingWithoutOverwriting error:error]) return nil;
    NSData *check=readBytes(url,error);
    if (![check isEqualToData:bytes]) { if (!*error) *error=failure(@"保存后回读内容不一致。"); return nil; }
    return @YES;
}
static id io(NSURL *root, NSDictionary *body, NSError **error) {
    NSString *path=str(body[@"path"]), *op=str(body[@"op"]);
    NSURL *target=child(root,path);
    if (!target || (!path.length && ![op isEqual:@"list"])) { *error=failure(@"无效的文件路径。");return nil; }
    NSFileCoordinator *coord=[[NSFileCoordinator alloc] initWithFilePresenter:nil];
    __block NSError *failureError=nil;
    __block id result=nil;
    void (^accessor)(NSURL *)=^(NSURL *actual) {
        if (!child(root,path)) { failureError=failure(@"无法访问符号链接。");return; }
        result=accessItem(op,actual,body,&failureError);
    };
    if ([op isEqual:@"read"] || [op isEqual:@"list"])
        [coord coordinateReadingItemAtURL:target options:0 error:error byAccessor:accessor];
    else
        [coord coordinateWritingItemAtURL:target options:0 error:error byAccessor:accessor];
    if (failureError) *error=failureError;
    return result;
}

@interface KnoxController : UIViewController <WKScriptMessageHandlerWithReply,WKNavigationDelegate,UIDocumentPickerDelegate,NSURLSessionTaskDelegate>
@property (nonatomic,strong) WKWebView *web;
@property (nonatomic,strong) NSURL *home, *root, *entry, *exportDir;
@property (nonatomic,strong) dispatch_queue_t files;
@property (nonatomic,copy) Reply pending;
@property (nonatomic,copy) NSString *operation;
@property (nonatomic) BOOL scoped;
@end

@implementation KnoxController
- (void)viewDidLoad {
    [super viewDidLoad];
    self.overrideUserInterfaceStyle=UIUserInterfaceStyleDark;
    self.view.backgroundColor=[UIColor colorWithRed:13/255.0 green:18/255.0 blue:24/255.0 alpha:1];
    self.files=dispatch_queue_create("app.knoxide.files",DISPATCH_QUEUE_SERIAL);
    self.home=[fm() URLsForDirectory:NSDocumentDirectory inDomains:NSUserDomainMask].firstObject;
    self.root=self.home;
    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    [config.userContentController addScriptMessageHandlerWithReply:self contentWorld:WKContentWorld.pageWorld name:@"knox"];
    self.web=[[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    self.web.navigationDelegate=self;
    self.web.opaque=NO;
    self.web.backgroundColor=self.view.backgroundColor;
    self.web.scrollView.scrollEnabled=NO;
    self.web.scrollView.contentInsetAdjustmentBehavior=UIScrollViewContentInsetAdjustmentNever;
    self.web.translatesAutoresizingMaskIntoConstraints=NO;
    [self.view addSubview:self.web];
    UILayoutGuide *safe=self.view.safeAreaLayoutGuide;
    [NSLayoutConstraint activateConstraints:@[
        [self.web.topAnchor constraintEqualToAnchor:safe.topAnchor],
        [self.web.leadingAnchor constraintEqualToAnchor:safe.leadingAnchor],
        [self.web.trailingAnchor constraintEqualToAnchor:safe.trailingAnchor],
        [self.web.bottomAnchor constraintEqualToAnchor:self.view.keyboardLayoutGuide.topAnchor]
    ]];
    self.entry=[NSBundle.mainBundle URLForResource:@"index" withExtension:@"html" subdirectory:@"Web"];
    [self.web loadFileURL:self.entry allowingReadAccessToURL:self.entry.URLByDeletingLastPathComponent];
}
- (UIStatusBarStyle)preferredStatusBarStyle {return UIStatusBarStyleLightContent;}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))answer {
    NSURL *url=action.request.URL;
    BOOL allow=action.targetFrame && (action.targetFrame.isMainFrame ?
        (url.isFileURL && [url.path isEqual:self.entry.path]) :
        ([url.absoluteString isEqual:@"about:srcdoc"] || [url.absoluteString isEqual:@"about:blank"]));
    answer(allow?WKNavigationActionPolicyAllow:WKNavigationActionPolicyCancel);
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    [self resetRoot];
    [web loadFileURL:self.entry allowingReadAccessToURL:self.entry.URLByDeletingLastPathComponent];
}
- (void)resetRoot {
    if (self.scoped) [self.root stopAccessingSecurityScopedResource];
    self.scoped=NO;self.root=self.home;
}
- (void)shutdown {
    [self.web.configuration.userContentController removeScriptMessageHandlerForName:@"knox" contentWorld:WKContentWorld.pageWorld];
    [self resetRoot];
}
- (void)finishPicker:(id)value error:(NSString *)error {
    Reply reply=self.pending;
    self.pending=nil;
    if (self.exportDir) { [fm() removeItemAtURL:self.exportDir error:nil]; self.exportDir=nil; }
    if (reply) reply(value,error);
}
- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)picker { [self finishPicker:nil error:@"已取消"]; }
- (void)documentPicker:(UIDocumentPickerViewController *)picker didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls {
    NSURL *u=urls.firstObject;
    if ([self.operation isEqual:@"export"]) { [self finishPicker:@YES error:nil];return; }
    if (!u) { [self finishPicker:nil error:@"没有选中文件"];return; }
    if ([self.operation isEqual:@"folder"]) {
        BOOL scoped=[u startAccessingSecurityScopedResource];
        dispatch_async(self.files,^{
            NSError *error=nil;
            id items=io(u,@{@"op":@"list",@"path":@""},&error);
            dispatch_async(dispatch_get_main_queue(),^{
                if (items) {
                    [self resetRoot];self.root=u;self.scoped=scoped;
                    [self finishPicker:u.lastPathComponent error:nil];
                } else {
                    if (scoped) [u stopAccessingSecurityScopedResource];
                    [self finishPicker:nil error:error.localizedDescription?:@"目录授权失败"];
                }
            });
        });
        return;
    }
    dispatch_async(self.files,^{
        NSError *error=nil;
        id obj=accessItem(@"read",u,@{},&error);
        dispatch_async(dispatch_get_main_queue(),^{
            [self finishPicker:obj?@{@"name":u.lastPathComponent,@"source":obj[@"source"],@"bom":obj[@"bom"]}:nil error:error.localizedDescription];
        });
    });
}
- (void)picker:(NSDictionary *)body reply:(Reply)reply {
    if (self.pending) {reply(nil,@"请先完成文件选择。");return;}
    NSString *op=body[@"op"];
    self.operation=op; self.pending=reply;
    UIDocumentPickerViewController *picker;
    if ([op isEqual:@"export"]) {
        NSString *name=str(body[@"name"]), *source=str(body[@"source"]);
        if (!component(name) || !source) { [self finishPicker:nil error:@"文件名或内容无效。"]; return; }
        self.exportDir=[[NSURL fileURLWithPath:NSTemporaryDirectory() isDirectory:YES] URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
        NSError *error=nil;
        NSURL *u=[self.exportDir URLByAppendingPathComponent:name];
        if (![fm() createDirectoryAtURL:self.exportDir withIntermediateDirectories:NO attributes:nil error:&error] ||
            !accessItem(@"create",u,body,&error)) { [self finishPicker:nil error:error.localizedDescription];return; }
        picker=[[UIDocumentPickerViewController alloc] initForExportingURLs:@[u] asCopy:YES];
    } else {
        BOOL folder=[op isEqual:@"folder"];
        picker=[[UIDocumentPickerViewController alloc] initForOpeningContentTypes:@[folder?UTTypeFolder:UTTypeData] asCopy:!folder];
    }
    picker.delegate=self;
    [self presentViewController:picker animated:YES completion:nil];
}
// Use only the endpoint explicitly supplied by the user. Never forward a key on redirect.
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request completionHandler:(void (^)(NSURLRequest *))completion {
    completion(nil);
}
- (void)ask:(NSDictionary *)body reply:(Reply)reply {
    NSURL *url=[NSURL URLWithString:str(body[@"url"])?:@""];
    NSString *key=str(body[@"key"]), *model=str(body[@"model"]), *query=str(body[@"query"]);
    if (![url.scheme.lowercaseString isEqual:@"https"] || !url.host.length || url.user || url.password ||
        url.fragment || url.query || !model.length || !query.length || query.length>120000 ||
        [key rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location!=NSNotFound) {
        reply(nil,@"请检查 HTTPS 接口、模型、密钥和输入长度。");return;
    }
    NSMutableURLRequest *r=[NSMutableURLRequest requestWithURL:url];
    r.HTTPMethod=@"POST"; r.timeoutInterval=90;
    [r setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    if (key.length) [r setValue:[@"Bearer " stringByAppendingString:key] forHTTPHeaderField:@"Authorization"];
    BOOL responses=[url.path hasSuffix:@"/responses"];
    NSDictionary *payload=responses?@{@"model":model,@"input":query,@"store":@NO}:
        @{@"model":model,@"messages":@[@{@"role":@"user",@"content":query}]};
    r.HTTPBody=[NSJSONSerialization dataWithJSONObject:payload options:0 error:nil];
    NSURLSession *session=[NSURLSession sessionWithConfiguration:NSURLSessionConfiguration.ephemeralSessionConfiguration delegate:self delegateQueue:NSOperationQueue.mainQueue];
    [[session dataTaskWithRequest:r completionHandler:^(NSData *d, NSURLResponse *resp, NSError *err) {
        NSInteger status=[(NSHTTPURLResponse *)resp statusCode];
        if (err || status<200 || status>=300 || d.length>4000000) {
            reply(nil,err.localizedDescription?:[NSString stringWithFormat:@"请求未完成（HTTP %ld），请核对接口、模型和额度。",(long)status]);return;
        }
        id json=d?[NSJSONSerialization JSONObjectWithData:d options:0 error:nil]:nil;
        NSString *output=nil;
        if ([json isKindOfClass:NSDictionary.class]) {
            if (responses && [json[@"output"] isKindOfClass:NSArray.class]) {
                for (id part in json[@"output"]) {
                    if (![part isKindOfClass:NSDictionary.class] || ![part[@"content"] isKindOfClass:NSArray.class]) continue;
                    for (id item in part[@"content"]) if ([item isKindOfClass:NSDictionary.class] && str(item[@"text"]))
                        output=[(output?:@"") stringByAppendingString:item[@"text"]];
                }
            } else if ([json[@"choices"] isKindOfClass:NSArray.class]) {
                id choice=[json[@"choices"] firstObject];
                if ([choice isKindOfClass:NSDictionary.class] && [choice[@"message"] isKindOfClass:NSDictionary.class])
                    output=str(choice[@"message"][@"content"]);
            }
        }
        reply(output,output.length?nil:@"接口没有返回可显示的文字。");
    }] resume];
    [session finishTasksAndInvalidate];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(Reply)reply {
    if (!message.frameInfo.isMainFrame || !self.web.URL.isFileURL || ![self.web.URL.path isEqual:self.entry.path] ||
        ![message.body isKindOfClass:NSDictionary.class]) { reply(nil,@"请求来源无效。");return; }
    NSDictionary *body=message.body;
    NSString *op=str(body[@"op"]);
    if ([@[@"folder",@"import",@"export"] containsObject:op]) { [self picker:body reply:reply];return; }
    if ([op isEqual:@"home"]) { [self resetRoot];reply(@"Knox IDE",nil);return; }
    if ([op isEqual:@"ask"]) { [self ask:body reply:reply];return; }
    if ([op isEqual:@"boot"]) {
        NSString *stage=@"";
#if TARGET_OS_SIMULATOR
        stage=NSProcessInfo.processInfo.environment[@"KNOX_TEST"]?:@"";
#endif
        reply(@{@"stage":stage},nil);return;
    }
    if (![@[@"list",@"read",@"save",@"create",@"mkdir"] containsObject:op]) {reply(nil,@"不支持此操作。");return;}
    NSURL *root=self.root;
    dispatch_async(self.files,^{
        NSError *err=nil;
        id result=io(root,body,&err);
        dispatch_async(dispatch_get_main_queue(),^{ reply(result,result?nil:(err.localizedDescription?:@"文件操作失败。")); });
    });
}
@end
@interface SceneDelegate : UIResponder<UIWindowSceneDelegate>
@property (nonatomic,strong) UIWindow *window;
@end
@implementation SceneDelegate
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    self.window=[[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window.rootViewController=[KnoxController new];
    [self.window makeKeyAndVisible];
}
- (void)sceneDidEnterBackground:(UIScene *)scene {
    KnoxController *c=(KnoxController *)self.window.rootViewController;
    [c.web evaluateJavaScript:@"window.knoxFlush?.()" completionHandler:nil];
}
- (void)sceneDidDisconnect:(UIScene *)scene { [(KnoxController *)self.window.rootViewController shutdown]; }
@end
@interface AppDelegate : UIResponder<UIApplicationDelegate>
@end
@implementation AppDelegate
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options { return YES; }
@end
int main(int argc,char *argv[]) {
    @autoreleasepool { return UIApplicationMain(argc,argv,nil,NSStringFromClass(AppDelegate.class)); }
}
