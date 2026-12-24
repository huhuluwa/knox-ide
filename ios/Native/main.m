#include <string.h>
#include <math.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreMedia/CoreMedia.h>
@import CoreHaptics;
@import CoreImage;
@import ImageIO;
#import <Vision/Vision.h>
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

// Local, opt-in hand input. Only the bundled main frame may use the bridge.
// Send a mirrored preview to the bundled page along with each pose, including
// empty poses. No microphone or disk recording is part of camera capture.
@interface KnoxHandCamera : NSObject <AVCaptureVideoDataOutputSampleBufferDelegate> {
    __weak WKWebView *_web;
    dispatch_queue_t _queue;
    dispatch_semaphore_t _delivery;
    // Main thread only
    Reply _pending;
    BOOL _active, _waitingForForeground, _opening;
    UIInterfaceOrientation _orientation;
    // Session and Vision are serialized on _queue.
    AVCaptureSession *_session;
    AVCaptureVideoDataOutput *_output;
    VNDetectHumanHandPoseRequest *_pose;
    CIContext *_preview;
    CGColorSpaceRef _previewRGB;
    NSUInteger _stream, _failed;
    double _last;
}
@property (atomic) NSUInteger ticket;
- (instancetype)initWithWeb:(WKWebView *)web;
- (NSDictionary *)status;
- (void)start:(Reply)reply;
- (void)stop:(NSString *)reason;
- (void)layout;
- (void)resign;
- (void)foreground;
@end

@implementation KnoxHandCamera
- (instancetype)initWithWeb:(WKWebView *)web {
    if ((self=[super init])) {
        _web=web;
        _queue=dispatch_queue_create("app.knoxide.hand",DISPATCH_QUEUE_SERIAL);
        _delivery=dispatch_semaphore_create(1);
    }
    return self;
}
- (AVCaptureDevice *)front {
    return [AVCaptureDevice defaultDeviceWithDeviceType:AVCaptureDeviceTypeBuiltInWideAngleCamera
                                              mediaType:AVMediaTypeVideo position:AVCaptureDevicePositionFront];
}
- (NSDictionary *)status {
    NSString *name=@"restricted";
    switch ([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo]) {
        case AVAuthorizationStatusAuthorized: name=@"authorized"; break;
        case AVAuthorizationStatusNotDetermined: name=@"notDetermined"; break;
        case AVAuthorizationStatusDenied: name=@"denied"; break;
        default: break;
    }
    return @{@"available":@([self front]!=nil),@"active":@(_active),@"starting":@(_pending!=nil),@"authorization":name};
}
- (void)releaseSession {
    if (!_session) return;
    [NSNotificationCenter.defaultCenter removeObserver:self name:nil object:_session];
    [_output setSampleBufferDelegate:nil queue:NULL];
    // stopRunning also cancels the system's automatic restart after an interruption.
    [_session stopRunning];
    _session=nil; _output=nil; _pose=nil; _preview=nil;
    if (_previewRGB) { CGColorSpaceRelease(_previewRGB); _previewRGB=NULL; }
}
- (void)report:(NSDictionary *)event finished:(void (^)(id,NSError *))done {
    WKWebView *web=_web;
    NSData *data=[NSJSONSerialization dataWithJSONObject:event options:0 error:NULL];
    if (!web || !data) {if (done) done(nil,nil); return;}
    NSString *json=[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    [web evaluateJavaScript:[NSString stringWithFormat:@"window.KnoxHandFrame?.(%@);void 0",json]
         completionHandler:done];
}
- (void)stop:(NSString *)reason {
    BOOL notify=_active && reason.length>0;
    self.ticket++;
    _active=NO; _waitingForForeground=NO; _opening=NO;
    Reply pending=_pending; _pending=nil;
    dispatch_async(_queue, ^{ [self releaseSession]; });
    if (pending) pending(nil,reason?:@"已取消相机启动。");
    if (notify) [self report:@{@"points":@[],@"t":@0,@"error":reason} finished:nil];
}
- (void)fail:(NSString *)reason ticket:(NSUInteger)ticket {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (ticket==self.ticket) [self stop:reason];
    });
}
- (void)interrupted:(NSNotification *)note {
    dispatch_async(_queue, ^{
        if (note.object==self->_session) [self fail:@"相机已中断。请返回游戏，手动重新开启。" ticket:self->_stream];
    });
}
// This rotation API is available on iOS 16. For a data output it rotates the
// actual frames so Vision can always interpret them as upright.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
- (BOOL)orient:(UIInterfaceOrientation)orientation {
    AVCaptureConnection *c=[_output connectionWithMediaType:AVMediaTypeVideo];
    if (!c.isVideoOrientationSupported) return NO;
    switch (orientation) {
        case UIInterfaceOrientationLandscapeLeft: c.videoOrientation=AVCaptureVideoOrientationLandscapeLeft; break;
        case UIInterfaceOrientationLandscapeRight: c.videoOrientation=AVCaptureVideoOrientationLandscapeRight; break;
        case UIInterfaceOrientationPortraitUpsideDown: c.videoOrientation=AVCaptureVideoOrientationPortraitUpsideDown; break;
        default: c.videoOrientation=AVCaptureVideoOrientationPortrait; break;
    }
    if (c.isVideoMirroringSupported) { c.automaticallyAdjustsVideoMirroring=NO; c.videoMirrored=NO; }
    return YES;
}
#pragma clang diagnostic pop
- (void)layout {
    UIInterfaceOrientation next=_web.window.windowScene.interfaceOrientation;
    if (next==UIInterfaceOrientationUnknown || next==_orientation) return;
    _orientation=next;
    if (!_opening && !_active) return;
    NSUInteger ticket=self.ticket;
    dispatch_async(_queue, ^{
        if (self->_stream==ticket && self.ticket==ticket) [self orient:next];
    });
}
- (void)open:(NSUInteger)ticket orientation:(UIInterfaceOrientation)orientation {
    if (self.ticket!=ticket) return;
    AVCaptureDevice *camera=[self front];
    if (!camera) { [self fail:@"此设备没有可用前置相机，请切换触控模式。" ticket:ticket];return; }
    NSError *error=nil;
    AVCaptureDeviceInput *input=[AVCaptureDeviceInput deviceInputWithDevice:camera error:&error];
    AVCaptureSession *session=[AVCaptureSession new];
    if (!input || ![session canAddInput:input]) {
        [self fail:error.localizedDescription?:@"无法读取前置相机。" ticket:ticket];
        return;
    }
    [session addInput:input];
    if ([session canSetSessionPreset:AVCaptureSessionPreset640x480]) session.sessionPreset=AVCaptureSessionPreset640x480;
    AVCaptureVideoDataOutput *output=[AVCaptureVideoDataOutput new];
    output.alwaysDiscardsLateVideoFrames=YES;
    if (![session canAddOutput:output]) { [self fail:@"设备无法提供相机画面。" ticket:ticket];return; }
    [session addOutput:output];
    _stream=ticket; _session=session; _output=output; _last=-1; _failed=0;
    if (![self orient:orientation]) { [self fail:@"相机不支持屏幕方向调整。" ticket:ticket];return; }
    _pose=[VNDetectHumanHandPoseRequest new]; _pose.maximumHandCount=1;
    _preview=[CIContext contextWithOptions:@{kCIContextCacheIntermediates:@NO}];
    _previewRGB=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    if (!_preview || !_previewRGB) { [self fail:@"无法建立相机预览，请重试。" ticket:ticket];return; }
    [output setSampleBufferDelegate:self queue:_queue];
    for (NSString *name in @[AVCaptureSessionWasInterruptedNotification,AVCaptureSessionRuntimeErrorNotification,AVCaptureSessionDidStopRunningNotification])
        [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(interrupted:) name:name object:session];
    if (self.ticket!=ticket) { [self releaseSession]; return; }
    [session startRunning];
    if (!session.isRunning || session.isInterrupted) { [self fail:@"相机被占用或无法启动。请退出分屏后重试。" ticket:ticket];return; }
    dispatch_async(dispatch_get_main_queue(), ^{
        if (self.ticket!=ticket || !self->_pending) return;
        self->_opening=NO; self->_active=YES;
        Reply pending=self->_pending; self->_pending=nil;
        pending(@{@"ok":@YES},nil);
    });
}
- (void)foreground {
    if (!_pending || !_waitingForForeground || _opening) return;
    UIWindowScene *scene=_web.window.windowScene;
    if (!scene || scene.activationState!=UISceneActivationStateForegroundActive) return;
    _waitingForForeground=NO;
    _opening=YES;
    UIInterfaceOrientation orientation=scene.interfaceOrientation;
    _orientation=orientation;
    NSUInteger ticket=self.ticket;
    dispatch_async(_queue, ^{ [self open:ticket orientation:orientation]; });
}
- (void)resign {
    // The system's first permission prompt temporarily deactivates the scene.
    if (_active || _opening) [self stop:@"已暂停相机。请在游戏中手动重新开启。"];
}
- (void)start:(Reply)reply {
    if (_active) { reply(@{@"ok":@YES},nil); return; }
    if (_pending) { reply(nil,@"相机正在启动。");return; }
    if (!_web.window.windowScene || _web.window.windowScene.activationState!=UISceneActivationStateForegroundActive) {
        reply(nil,@"请在应用前台开启相机。");return;
    }
    if (![self front]) { reply(nil,@"未找到前置相机，模拟器或无相机设备可使用触控模式。");return; }
    _pending=reply;
    NSUInteger ticket=self.ticket+1; self.ticket=ticket;
    void (^permission)(BOOL)=^(BOOL allowed) {
        dispatch_async(dispatch_get_main_queue(), ^{
            if (self.ticket!=ticket) return;
            if (!allowed) { [self stop:@"没有相机权限。可在系统设置中允许 Knox 使用相机，或用触控模式。"];return; }
            self->_waitingForForeground=YES;
            [self foreground];
        });
    };
    AVAuthorizationStatus status=[AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo];
    if (status==AVAuthorizationStatusNotDetermined)
        [AVCaptureDevice requestAccessForMediaType:AVMediaTypeVideo completionHandler:permission];
    else permission(status==AVAuthorizationStatusAuthorized);
}
- (NSArray *)points:(VNHumanHandPoseObservation *)hand mirrored:(BOOL)mirrored {
    if (!hand) return @[];
    NSArray *joints=@[
        VNHumanHandPoseObservationJointNameWrist,
        VNHumanHandPoseObservationJointNameThumbCMC, VNHumanHandPoseObservationJointNameThumbMP,
        VNHumanHandPoseObservationJointNameThumbIP, VNHumanHandPoseObservationJointNameThumbTip,
        VNHumanHandPoseObservationJointNameIndexMCP, VNHumanHandPoseObservationJointNameIndexPIP,
        VNHumanHandPoseObservationJointNameIndexDIP, VNHumanHandPoseObservationJointNameIndexTip,
        VNHumanHandPoseObservationJointNameMiddleMCP, VNHumanHandPoseObservationJointNameMiddlePIP,
        VNHumanHandPoseObservationJointNameMiddleDIP, VNHumanHandPoseObservationJointNameMiddleTip,
        VNHumanHandPoseObservationJointNameRingMCP, VNHumanHandPoseObservationJointNameRingPIP,
        VNHumanHandPoseObservationJointNameRingDIP, VNHumanHandPoseObservationJointNameRingTip,
        VNHumanHandPoseObservationJointNameLittleMCP, VNHumanHandPoseObservationJointNameLittlePIP,
        VNHumanHandPoseObservationJointNameLittleDIP, VNHumanHandPoseObservationJointNameLittleTip
    ];
    NSMutableArray *points=[NSMutableArray arrayWithCapacity:joints.count];
    NSUInteger count=0;
    for (NSString *joint in joints) {
        VNRecognizedPoint *point=[hand recognizedPointForJointName:joint error:NULL];
        if (!point || point.confidence<0.25f || !isfinite(point.x) || !isfinite(point.y) ||
            point.x<0 || point.x>1 || point.y<0 || point.y>1) {
            [points addObject:NSNull.null]; continue;
        }
        // Vision uses a lower-left origin. Mirror horizontally once for selfie input.
        [points addObject:@[@(mirrored?point.x:1-point.x), @(1-point.y)]];
        count++;
    }
    if (count<8 || points[0]==NSNull.null || points[8]==NSNull.null) return @[];
    return points;
}
// AVCapture has already rotated this buffer upright. Match points:mirrored:
// exactly and keep the whole frame so calibration and the overlay agree.
- (NSString *)previewJPEG:(CMSampleBufferRef)buffer mirrored:(BOOL)mirrored {
    CVImageBufferRef pixels=CMSampleBufferGetImageBuffer(buffer);
    if (!pixels || !_previewRGB) return nil;
    CIImage *image=[CIImage imageWithCVPixelBuffer:pixels];
    CGRect bounds=image.extent;
    CGFloat w=CGRectGetWidth(bounds), h=CGRectGetHeight(bounds);
    if (w<=0 || h<=0) return nil;
    CGFloat scale=MIN(1.0,480.0/MAX(w,h));
    CGFloat width=MAX(1,round(w*scale)), height=MAX(1,round(h*scale));
    CGFloat sx=(mirrored?1:-1)*width/w, sy=height/h;
    CGAffineTransform transform=CGAffineTransformMake(sx,0,0,sy,
        (mirrored?0:width)-sx*CGRectGetMinX(bounds),-sy*CGRectGetMinY(bounds));
    image=[[image imageByApplyingTransform:transform] imageByCroppingToRect:CGRectMake(0,0,width,height)];
    NSDictionary *options=@{(__bridge NSString *)kCGImageDestinationLossyCompressionQuality:@0.68};
    NSData *data=[_preview JPEGRepresentationOfImage:image colorSpace:_previewRGB options:options];
    if (!data.length) return nil;
    return [@"data:image/jpeg;base64," stringByAppendingString:[data base64EncodedStringWithOptions:0]];
}
- (void)captureOutput:(AVCaptureOutput *)output didOutputSampleBuffer:(CMSampleBufferRef)buffer fromConnection:(AVCaptureConnection *)connection {
    @autoreleasepool {
        NSUInteger ticket=_stream;
        if (_output!=output || self.ticket!=ticket) return;
        double now=1000.0*CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(buffer));
        if (!isfinite(now) || (now>=_last && now-_last<30)) return;
        if (dispatch_semaphore_wait(_delivery,DISPATCH_TIME_NOW)!=0) return;
        _last=now;
        VNImageRequestHandler *handler=[[VNImageRequestHandler alloc] initWithCMSampleBuffer:buffer options:@{}];
        NSError *error=nil;
        BOOL ok=[handler performRequests:@[_pose] error:&error];
        _failed=ok?0:_failed+1;
        if (_failed>=6) {
            [self fail:error.localizedDescription?:@"暂时无法识别手部，请再试一次。" ticket:ticket];
            dispatch_semaphore_signal(_delivery);
            return;
        }
        BOOL mirrored=connection.isVideoMirrored;
        NSArray *points=ok?[self points:_pose.results.firstObject mirrored:mirrored]:@[];
        // Backpressure covers Vision, JPEG and JS. Never queue old preview
        // images during calibration, or reuse a previous frame if a hand exits.
        NSString *jpeg=[self previewJPEG:buffer mirrored:mirrored];
        if (!jpeg) {
            [self fail:@"相机预览生成失败，请重新开启相机。" ticket:ticket];
            dispatch_semaphore_signal(_delivery);
            return;
        }
        CMFormatDescriptionRef format=CMSampleBufferGetFormatDescription(buffer);
        double aspect=1.0;
        if (format) {
            CMVideoDimensions dimensions=CMVideoFormatDescriptionGetDimensions(format);
            if (dimensions.width>0 && dimensions.height>0) aspect=(double)dimensions.width/dimensions.height;
        }
        dispatch_semaphore_t gate=_delivery;
        dispatch_async(dispatch_get_main_queue(), ^{
            if (self.ticket!=ticket || !self->_active) {dispatch_semaphore_signal(gate);return;}
            [self report:@{@"points":points,@"t":@(now),@"aspect":@(aspect),@"jpeg":jpeg} finished:^(id value,NSError *jsError){
                dispatch_semaphore_signal(gate);
            }];
        });
    }
}
@end

// The original Files bridge only handles small UTF-8 documents. Keep movies
// separate and bound both message size and total bytes. The UI calls this
// function after recording stops and the user chooses Save.
static NSString *const movieScript=
@"(() => {"
@" const send = x => window.webkit.messageHandlers.knox.postMessage(x);"
@" const encode = b => new Promise((ok,fail) => {"
@"   const reader = new FileReader();"
@"   reader.onload = () => ok(reader.result.split(',')[1]);"
@"   reader.onerror = reader.onabort = () => fail(new Error('读取实录失败'));"
@"   reader.readAsDataURL(b);"
@" });"
@" window.KnoxExportVideo = async (blob,name) => {"
@"   if (!(blob instanceof Blob) || !blob.size) throw new Error('还没有可以导出的实录');"
@"   const type = blob.type.split(';')[0].trim().toLowerCase();"
@"   const suffix = type === 'video/webm' ? 'webm' : type === 'video/mp4' ? 'mp4' : '';"
@"   if (!suffix) throw new Error('仅支持 MP4 或 WebM 实录');"
@"   const base = String(name || '云岫试剑-实录').replace(/[.](mp4|webm)$/i,'');"
@"   const token = await send({op:'movieStart',name:base+'.'+suffix,size:blob.size});"
@"   try {"
@"     const n = 384*1024;"
@"     for (let offset=0;offset<blob.size;offset+=n) {"
@"       const data = await encode(blob.slice(offset,offset+n));"
@"       await send({op:'movieChunk',token,offset,data});"
@"     }"
@"     return await send({op:'movieSave',token});"
@"   } catch (error) {"
@"     await send({op:'movieCancel',token}).catch(() => {});"
@"     throw error;"
@"   }"
@" };"
@"})();";

// File operations are serialized on KnoxController.files. A movie has a
// single-use token and a temporary directory which is removed on cancellation
// or after the system Files picker has copied the completed movie.
@interface KnoxMovie : NSObject
@property (nonatomic,copy) NSString *token;
@property (nonatomic,strong) NSURL *dir, *url;
@property (nonatomic,strong) NSFileHandle *file;
@property (nonatomic) NSUInteger expected, written;
- (BOOL)accept:(NSDictionary *)body error:(NSError **)error;
- (void)discard;
@end

@implementation KnoxMovie
- (void)discard {
    [self.file closeAndReturnError:NULL];
    self.file=nil;
    if (self.dir) [fm() removeItemAtURL:self.dir error:NULL];
}
- (BOOL)accept:(NSDictionary *)body error:(NSError **)error {
    NSString *op=str(body[@"op"]);
    if ([op isEqual:@"movieStart"]) {
        NSString *name=str(body[@"name"]);
        NSNumber *size=body[@"size"];
        if (!component(name) || name.length>100 || ![@[@"mp4",@"webm"] containsObject:name.pathExtension] ||
            ![size isKindOfClass:NSNumber.class] || size.longLongValue<12 || size.longLongValue>256*1024*1024) {
            *error=failure(@"请导出不超过 256 MB 的 MP4 或 WebM 录像。"); return NO;
        }
        self.expected=size.unsignedIntegerValue;
        self.dir=[fm().temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
        self.url=[self.dir URLByAppendingPathComponent:name];
        if (![fm() createDirectoryAtURL:self.dir withIntermediateDirectories:NO attributes:nil error:error] ||
            ![NSData.data writeToURL:self.url options:NSDataWritingWithoutOverwriting|NSDataWritingFileProtectionComplete error:error]) return NO;
        self.file=[NSFileHandle fileHandleForWritingToURL:self.url error:error];
        return self.file!=nil;
    }
    if (!self.file) { *error=failure(@"实录导出已结束。");return NO; }
    if ([op isEqual:@"movieChunk"]) {
        NSString *base64=str(body[@"data"]);
        NSNumber *offset=body[@"offset"];
        if (![offset isKindOfClass:NSNumber.class] || offset.unsignedIntegerValue!=self.written ||
            !base64.length || base64.length>512*1024) {
            *error=failure(@"实录分段顺序或长度不符。");return NO;
        }
        NSData *chunk=[[NSData alloc] initWithBase64EncodedString:base64 options:0];
        if (!chunk.length || chunk.length>self.expected-self.written) {
            *error=failure(@"实录分段数据不完整。");return NO;
        }
        if (!self.written) {
            const unsigned char *bytes=chunk.bytes;
            BOOL mp4=[self.url.pathExtension isEqual:@"mp4"];
            const unsigned char ebml[]={0x1a,0x45,0xdf,0xa3};
            if (chunk.length<12 || (mp4?memcmp(bytes+4,"ftyp",4):memcmp(bytes,ebml,4))) {
                *error=failure(@"实录格式与文件后缀不匹配。");return NO;
            }
        }
        if (![self.file writeData:chunk error:error]) return NO;
        self.written+=chunk.length;
        return YES;
    }
    if (![op isEqual:@"movieSave"] || self.written!=self.expected) {
        *error=failure(@"实录尚未完整写入。");return NO;
    }
    if (![self.file closeAndReturnError:error]) return NO;
    self.file=nil;
    return YES;
}
@end

@interface KnoxController : UIViewController <WKScriptMessageHandlerWithReply,WKNavigationDelegate,UIDocumentPickerDelegate,NSURLSessionTaskDelegate>
@property (nonatomic,strong) WKWebView *web;
@property (nonatomic,strong) KnoxMovie *movie;
@property (nonatomic,strong) KnoxHandCamera *hands;
@property (nonatomic) BOOL impactSupported;
@property (nonatomic) NSTimeInterval nextImpact, nextBlast;
@property (nonatomic) NSUInteger impactTicket;
@property (nonatomic,strong) UIImpactFeedbackGenerator *slice, *blast, *echo, *restore;
@property (nonatomic,strong) NSURL *home, *root, *entry, *exportDir;
@property (nonatomic,strong) dispatch_queue_t files;
@property (nonatomic,copy) Reply pending;
@property (nonatomic,copy) NSString *operation;
@property (nonatomic) BOOL scoped;
@end

@implementation KnoxController
- (void)cancelMovie {
    KnoxMovie *movie=self.movie;
    self.movie=nil;
    if (movie) dispatch_async(self.files, ^{ [movie discard]; });
}
- (void)exportMovie:(NSDictionary *)body reply:(Reply)reply {
    NSString *op=str(body[@"op"]);
    BOOL starting=[op isEqual:@"movieStart"];
    if (starting) {
        if (self.movie || self.pending || self.presentedViewController) {reply(nil,@"请先完成当前的文件操作。");return;}
        self.movie=[KnoxMovie new];
        self.movie.token=NSUUID.UUID.UUIDString;
    } else if (![self.movie.token isEqual:str(body[@"token"])]) {
        reply(nil,@"本次实录导出已结束。");return;
    }
    if ([op isEqual:@"movieCancel"]) { [self cancelMovie];reply(@YES,nil);return; }
    KnoxMovie *movie=self.movie;
    dispatch_async(self.files,^{
        NSError *error=nil;
        BOOL ok=[movie accept:body error:&error];
        dispatch_async(dispatch_get_main_queue(),^{
            if (movie!=self.movie) { reply(nil,@"实录导出已取消。");return; }
            if (!ok) {
                [self cancelMovie];
                reply(nil,error.localizedDescription?:@"无法写入实录，请检查剩余空间。");return;
            }
            if (![op isEqual:@"movieSave"]) { reply(starting?movie.token:@YES,nil);return; }
            if (!self.view.window || self.view.window.windowScene.activationState!=UISceneActivationStateForegroundActive ||
                self.pending || self.presentedViewController) {
                [self cancelMovie];reply(nil,@"请在前台重新选择保存实录。");return;
            }
            // Transfer ownership of the completed file to the picker delegate.
            self.movie=nil;
            self.operation=@"export"; self.pending=reply; self.exportDir=movie.dir;
            UIDocumentPickerViewController *picker=[[UIDocumentPickerViewController alloc] initForExportingURLs:@[movie.url] asCopy:YES];
            picker.delegate=self;
            [self presentViewController:picker animated:YES completion:nil];
        });
    });
}
- (BOOL)canImpact {
    UIWindowScene *scene=self.web.window.windowScene;
    return self.impactSupported && scene && scene.activationState==UISceneActivationStateForegroundActive &&
        UIApplication.sharedApplication.applicationState==UIApplicationStateActive;
}
- (void)gameImpact:(NSString *)kind reply:(Reply)reply {
    if (!kind || ![@[@"probe",@"cancel",@"bomb",@"fruit",@"hurt",@"heal"] containsObject:kind]) {
        reply(nil,@"不支持的触感类型。");return;
    }
    reply(@{@"ok":@YES,@"supported":@(self.impactSupported)},nil);
    // Closing the game or muting haptics must also discard any pending echo.
    if ([kind isEqual:@"cancel"]) { self.impactTicket++;return; }
    if ([kind isEqual:@"probe"] || ![self canImpact]) return;
    NSTimeInterval now=NSProcessInfo.processInfo.systemUptime;
    if ([kind isEqual:@"bomb"]) {
        // A blast takes priority over a fruit hit in the same stroke.
        if (now<self.nextBlast) return;
        self.nextBlast=now+.55;self.nextImpact=now+.28;
        [self.blast impactOccurred];
        [self.echo prepare];
        NSUInteger ticket=++_impactTicket;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,110*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
            if (ticket==self.impactTicket && [self canImpact] && NSProcessInfo.processInfo.systemUptime-now<.24)
                [self.echo impactOccurred];
        });
        return;
    }
    if (now<self.nextImpact) return;
    self.nextImpact=now+.08;
    if ([kind isEqual:@"fruit"]) [self.slice impactOccurred];
    else if ([kind isEqual:@"heal"]) [self.restore impactOccurred];
    else [self.echo impactOccurred];
}
- (void)viewDidLoad {
    [super viewDidLoad];
    self.overrideUserInterfaceStyle=UIUserInterfaceStyleDark;
    self.view.backgroundColor=[UIColor colorWithRed:13/255.0 green:18/255.0 blue:24/255.0 alpha:1];
    self.files=dispatch_queue_create("app.knoxide.files",DISPATCH_QUEUE_SERIAL);
    self.home=[fm() URLsForDirectory:NSDocumentDirectory inDomains:NSUserDomainMask].firstObject;
    self.root=self.home;
    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    config.allowsInlineMediaPlayback=YES;
    config.mediaTypesRequiringUserActionForPlayback=WKAudiovisualMediaTypeAudio;
    [config.userContentController addScriptMessageHandlerWithReply:self contentWorld:WKContentWorld.pageWorld name:@"knox"];
    [config.userContentController addUserScript:[[WKUserScript alloc] initWithSource:movieScript injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    self.web=[[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    self.impactSupported=[CHHapticEngine capabilitiesForHardware].supportsHaptics;
    if (self.impactSupported) {
        self.slice=[[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleLight];
        self.blast=[[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleHeavy];
        self.echo=[[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleMedium];
        self.restore=[[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleSoft];
    }
    self.hands=[[KnoxHandCamera alloc] initWithWeb:self.web];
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
- (void)viewDidLayoutSubviews {
    [super viewDidLayoutSubviews];
    [self.hands layout];
}
- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)navigation {
    [self cancelMovie];
    self.impactTicket++;
    [self.hands stop:nil];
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
    [self cancelMovie];
    [self.hands stop:nil];
    [self resetRoot];
    [web loadFileURL:self.entry allowingReadAccessToURL:self.entry.URLByDeletingLastPathComponent];
}
- (void)resetRoot {
    if (self.scoped) [self.root stopAccessingSecurityScopedResource];
    self.scoped=NO;self.root=self.home;
}
- (void)shutdown {
    [self cancelMovie];
    self.impactTicket++;
    [self.hands stop:nil];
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
    if (self.pending || self.movie) {reply(nil,@"请先完成当前的文件操作。");return;}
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
    if ([@[@"movieStart",@"movieChunk",@"movieSave",@"movieCancel"] containsObject:op]) { [self exportMovie:body reply:reply];return; }
    if ([@[@"folder",@"import",@"export"] containsObject:op]) { [self picker:body reply:reply];return; }
    if ([op isEqual:@"handStatus"]) { reply([self.hands status],nil);return; }
    if ([op isEqual:@"handStart"]) { [self.hands start:reply];return; }
    if ([op isEqual:@"handStop"]) { [self.hands stop:nil];reply(@{@"ok":@YES},nil);return; }
    if ([op isEqual:@"gameImpact"]) { [self gameImpact:str(body[@"kind"]) reply:reply];return; }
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
- (void)sceneDidBecomeActive:(UIScene *)scene {
    [((KnoxController *)self.window.rootViewController).hands foreground];
}
- (void)sceneWillResignActive:(UIScene *)scene {
    ((KnoxController *)self.window.rootViewController).impactTicket++;
    [((KnoxController *)self.window.rootViewController).hands resign];
}
- (void)sceneDidEnterBackground:(UIScene *)scene {
    [((KnoxController *)self.window.rootViewController).hands stop:@"应用已进入后台，相机已关闭。"];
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
