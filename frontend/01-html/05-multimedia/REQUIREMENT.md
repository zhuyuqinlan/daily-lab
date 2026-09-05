# 多媒体

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

多媒体标签让页面有声有色：audio/video/picture/source/track。重点是"健壮的多媒体"：格式回退、无障碍（字幕/替代）、响应式（picture 按屏选图）。

## 目标
完成本任务后，你将能够：
- 正确嵌入音视频（含格式回退与控件）
- 用 picture/source 实现响应式图片与格式降级
- 为多媒体添加无障碍支持（track 字幕/长描述）
- 管理多媒体加载行为（preload/lazy）

## 功能需求
1. **视频教程页（recipes/cooking-video.html）**
   - video 标签：controls、多格式 source（mp4/webm 回退）、tracks（中文字幕 vtt，自制简易字幕）、poster 占位图
   - preload 策略说明与选择（metadata vs none 的取舍记录）
2. **响应式菜谱图（picture 实验）**
   - picture+source：小屏用裁剪图/大屏用横图（media 条件）；webm→mp4 同思路用于图片格式（avif/webp/jpg 回退链）
   - loading="lazy" 与 decoding="async" 应用到菜谱页长列表图片
3. **音频播客（audio 一例）**
   - audio controls + 多格式回退 + 无 JS 的播放降级提示（浏览器不支持时的标签内文案）
4. **实验（multimedia-lab.md）**
   - 断网/不支持格式的回退行为验证（DevTools 禁用某类型）
   - lazy 加载的网络面板观察（滚动到才加载的证据）
   - 字幕轨道的开关行为记录

## 输入
- 媒体素材（本地生成：小视频/音频/多尺寸图片，生成脚本或占位服务）
- vtt 字幕样例文件

## 输出
- 多媒体页面集、实验记录

## 约束
1. 纯 HTML 标签能力（零 JS 控制，控件用原生）
2. 全部媒体有文字替代方案（字幕/长描述/alt）
3. 回退链至少两级（avif/webp/jpg 或 webm/mp4）

## 性能要求
- 长列表图片 lazy 生效（网络面板证据：首屏外图片滚动前不加载）

## 异常情况
- 浏览器不支持 avif 时的回退验证（DevTools 协议伪装或选不支持该格式的场景）
- vtt 时间轴错误的常见问题记录
- autoplay 被浏览器策略拦截的现象记录（为何不用 autoplay）

## 验收标准
1. 视频/音频多格式回退链生效
2. picture 按屏切换正确（DevTools 设备模拟验证）
3. lazy 加载有网络面板证据
4. 字幕可用且时间轴正确
5. 全部媒体有无障碍替代

## 测试要求
1. 回退链验证记录
2. lazy 加载的网络截图
3. 字幕显示截图

## 交付要求
1. recipes/ 多媒体页面 + assets/
2. `multimedia-lab.md`
3. vtt 字幕文件

## 提示
- 回退链是多媒体的保险：source 从新格式排到老格式，浏览器自取所需
- lazy loading 是免费的性能：首屏外的图全部 lazy，网络面板会证明它的价值
- 字幕不是可选项：vtt 五分钟就能给视频加字幕，无障碍与静音场景（地铁里刷手机）双收益
- autoplay 的克制：被浏览器拦截是常态，尊重用户——想自动播就静音+手势触发（记录结论即可）
