// Keep the personal token in the login keychain. The extension gets an HTTP
// result, never the token. Only the bundled extension host can request it.
#import <Foundation/Foundation.h>
#import <Security/Security.h>
#import <libproc.h>
#import <unistd.h>

#ifdef NOX_TEST
#define SERVICE @"app.knox.tests.openai-06"
#else
#define SERVICE @"app.noxlyre.desktop.openai"
#endif

static int writeJSON(NSDictionary *record) {
    NSData *data=[NSJSONSerialization dataWithJSONObject:record options:0 error:NULL];
    fwrite(data.bytes, 1, data.length, stdout);
    putchar('\n');
    return 0;
}
static int fail(NSString *message) {return writeJSON(@{@"error":message});}
static BOOL inApp(void) {
#ifdef NOX_TEST
    return YES;
#else
    char buffer[PROC_PIDPATHINFO_MAXSIZE];
    if(proc_pidpath(getppid(),buffer,sizeof(buffer))<=0)return NO;
    NSString *parent=[NSString stringWithUTF8String:buffer];
    NSString *contents=NSBundle.mainBundle.executablePath.stringByDeletingLastPathComponent.stringByDeletingLastPathComponent;
    return [contents.lastPathComponent isEqual:@"Contents"] &&
           [parent hasPrefix:[contents stringByAppendingString:@"/Frameworks/"]] &&
           [parent.lastPathComponent hasPrefix:@"Knox Helper"];
#endif
}

@interface Direct : NSObject <NSURLSessionTaskDelegate>
@end
@implementation Direct
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task
 willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request
 completionHandler:(void (^)(NSURLRequest *))finish {finish(nil);}
@end

static int sendRequest(NSDictionary *item) {
    NSData *input=[NSFileHandle.fileHandleWithStandardInput readDataToEndOfFile];
    NSDictionary *args=[NSJSONSerialization JSONObjectWithData:input options:0 error:NULL];
    if(![args isKindOfClass:NSDictionary.class])return fail(@"请求格式错误。");
    NSString *route=args[@"route"];
    if(![route isKindOfClass:NSString.class] ||
       ![[NSPredicate predicateWithFormat:@"SELF MATCHES %@",@"models|responses(/resp_[a-zA-Z0-9_-]+(/cancel)?)?"] evaluateWithObject:route])
        return fail(@"只允许 OpenAI 模型和回复接口。");
    BOOL post=[route isEqual:@"responses"] || [route hasSuffix:@"/cancel"];
    NSMutableURLRequest *req=[NSMutableURLRequest requestWithURL:[NSURL URLWithString:[@"https://api.openai.com/v1/" stringByAppendingString:route]]];
    if(post){
        if(![args[@"body"] isKindOfClass:NSDictionary.class])return fail(@"缺少请求内容。");
        req.HTTPMethod=@"POST";
        req.HTTPBody=[NSJSONSerialization dataWithJSONObject:args[@"body"] options:0 error:NULL];
        [req setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    }
    NSMutableDictionary *query=[item mutableCopy];
    query[(__bridge id)kSecReturnData]=@YES;
    CFTypeRef value=NULL;
    OSStatus status=SecItemCopyMatching((__bridge CFDictionaryRef)query,&value);
    if(status!=errSecSuccess)return fail(@"无法读取砺石的 OpenAI 钥匙串项目，请解锁或重新设置。");
    NSString *key=[[NSString alloc] initWithData:CFBridgingRelease(value) encoding:NSUTF8StringEncoding];
    [req setValue:[@"Bearer " stringByAppendingString:key] forHTTPHeaderField:@"Authorization"];
    NSURLSessionConfiguration *config=NSURLSessionConfiguration.ephemeralSessionConfiguration;
    config.HTTPShouldSetCookies=NO;
    config.URLCache=nil;
    config.URLCredentialStorage=nil;
    config.timeoutIntervalForRequest=900;
    NSURLSession *session=[NSURLSession sessionWithConfiguration:config delegate:[Direct new] delegateQueue:nil];
    dispatch_semaphore_t done=dispatch_semaphore_create(0);
    __block NSDictionary *result;
    [[session dataTaskWithRequest:req completionHandler:^(NSData *data,NSURLResponse *response,NSError *error){
        NSHTTPURLResponse *r=(NSHTTPURLResponse *)response;
        if(error||!r)result=@{@"error":@"未能连接 OpenAI，请检查网络。"};
        else if(r.statusCode>=300&&r.statusCode<400)result=@{@"error":@"已拒绝服务重定向。"};
        else {
            NSString *body=[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]?:@"";
            result=@{@"status":@(r.statusCode),@"type":r.MIMEType?:@"application/json",
                     @"body":[body stringByReplacingOccurrencesOfString:key withString:@"[已隐藏]"]};
        }
        dispatch_semaphore_signal(done);
    }] resume];
    dispatch_semaphore_wait(done,DISPATCH_TIME_FOREVER);
    [session finishTasksAndInvalidate];
    return writeJSON(result);
}

int main(int argc,const char **argv) {
    @autoreleasepool {
        if(argc!=2)return fail(@"需要操作名称。");
        NSString *action=[NSString stringWithUTF8String:argv[1]];
        NSMutableDictionary *item=[@{(__bridge id)kSecClass:(__bridge id)kSecClassGenericPassword,
            (__bridge id)kSecAttrService:SERVICE,(__bridge id)kSecAttrAccount:@"personal"} mutableCopy];
        if([action isEqual:@"has"]){
            OSStatus status=SecItemCopyMatching((__bridge CFDictionaryRef)item,NULL);
            return writeJSON(@{@"saved":@(status==errSecSuccess),@"status":@(status)});
        }
        BOOL setup=[action isEqual:@"setup"];
        if(!setup&&!inApp())return fail(@"请在砺石中操作。");
        if([action isEqual:@"request"])return sendRequest(item);
        OSStatus status=errSecParam;
        if([action isEqual:@"remove"]){
            status=SecItemDelete((__bridge CFDictionaryRef)item);
            if(status==errSecItemNotFound)status=errSecSuccess;
        }else if(setup||[action isEqual:@"update"]){
            if(setup){puts("INPUT_READY");fflush(stdout);}
            char line[512]={0};
            if(!fgets(line,sizeof(line),stdin))return fail(@"缺少密钥。");
            line[strcspn(line,"\r\n")]=0;
            NSString *key=[NSString stringWithUTF8String:line];
            if(![[NSPredicate predicateWithFormat:@"SELF MATCHES %@",@"sk-[a-zA-Z0-9_-]{20,480}"] evaluateWithObject:key])
                return fail(@"请检查 OpenAI 密钥格式。");
            NSData *value=[key dataUsingEncoding:NSUTF8StringEncoding];
            if(!setup)status=SecItemUpdate((__bridge CFDictionaryRef)item,(__bridge CFDictionaryRef)@{(__bridge id)kSecValueData:value});
            if(setup||status==errSecItemNotFound){
                item[(__bridge id)kSecValueData]=value;
                item[(__bridge id)kSecAttrLabel]=@"砺石 · OpenAI";
                status=SecItemAdd((__bridge CFDictionaryRef)item,NULL);
            }
        }
        return writeJSON(@{@"saved":@(status==errSecSuccess),@"status":@(status)});
    }
}
