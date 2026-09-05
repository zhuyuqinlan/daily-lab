# gRPC

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

gRPC 是基于 HTTP/2 与 Protobuf 的高性能 RPC：强类型契约（.proto）、四种流模式、多语言代码生成。浏览器不能直连（需网关转 REST/gRPC-Web），它主要活在服务间通信——但对前端工程师理解"API 的另一极"至关重要。

## 目标
完成本任务后，你将能够：
- 编写 .proto 契约并生成代码
- 实现 unary 与 streaming 调用（服务端/客户端/双向）
- 理解 Protobuf 编码与版本兼容原则
- 用 gRPC-Web 或网关让浏览器调用

## 功能需求
1. **契约与生成（proto/recipe.proto）**
   - 服务 RecipeService：GetRecipe（unary）/ListRecipes（server streaming）/UploadComments（client streaming）/Chat（bidi 简化版）
   - 代码生成（protoc/ts 插件）；生成产物的结构浏览
2. **服务端与客户端实现**
   - 四模式各实现并验证（Node 端到端）；流式的背压与结束语义
3. **Protobuf 实验（grpc-lab.md）**
   - 同数据 JSON vs Protobuf 的体积对比；编码原理（tag/length/varint）图解
   - 字段编号的兼容规则实验（新增字段/废弃 reserved 的前后版本互通）
4. **浏览器接入**
   - gRPC-Web（envoy 或 grpc-web 代理）最小配置调用 unary——限制记录（流式/ trailers）
5. **对比（grpc-vs-rest.md）**
   - 契约严格性/性能/流式/浏览器友好/生态五维对比与适用场景

## 输入
- 菜谱数据模型
- protoc + Node grpc 工具链

## 输出
- proto 契约、双端实现、实验与对比文档

## 约束
1. 字段编号一经使用不可复用（reserved 演示）
2. 流式实现必须有结束与错误处理语义
3. 体积对比控制变量（同数据同序列化次数）

## 性能要求
- Protobuf 体积 ≤JSON 的 60%（记录实测）

## 异常情况
- 生成代码与运行时库版本不匹配的报错
- 浏览器直连 gRPC 的失败原因（trailers 限制）
- 枚举未知值的前后兼容处理

## 验收标准
1. 四种流模式全部端到端可演示
2. 体积对比与编码图解完成
3. 兼容规则实验通过（新旧版本互通）
4. gRPC-Web 浏览器调用打通（unary）
5. 五维对比结论客观

## 测试要求
1. 四模式时序记录
2. 体积对比数据
3. 兼容性实验（改 proto 重连）

## 交付要求
1. proto/ + server + client
2. `grpc-lab.md`、`grpc-vs-rest.md`
3. gRPC-Web 配置

## 提示
- gRPC 的两个关键词："契约"（.proto 是编译期强制的 API 合同）与"流"（四种模式覆盖推拉组合）
- Protobuf 的体积魔法：字段编号+varint 替代字段名+文本——同一数据 JSON 的零头
- 字段编号是 Protobuf 的命根：改名没事，改编号/复用编号就是数据灾难——reserved 是后悔药
- 浏览器直连 gRPC 的墙是 trailers：gRPC-Web/网关是桥——这决定了它主要活在服务间
