---
title: Java 程序员落地 AI：Spring AI、LangChain4j 与编码 Agent 实践
updated: '2026-12-30'
description: Spring AI 1.1/2.x 版本线选择、ChatClient 与流式 Flux、Advisor 责任链与 RAG/记忆拦截器、@Tool 与 ToolContext、BeanOutputConverter、pgvector VectorStore、Spring AI Alibaba、LangChain4j 1.x、Java+Python AI 微服务 SSE 协作与编码 Agent 工程流。
---

# Java 程序员落地 AI：Spring AI、LangChain4j 与编码 Agent 实践

对 Java 后端开发者和 GIS 开发者而言，落地 AI 最大的误区是「做 AI 就必须抛弃 Java 转写 Python」。真实的企业生产架构往往是双栈协同：**Java 业务系统继续做权限认证（Spring Security/Sa-Token）、事务一致性、PostGIS 空间数据管理与高并发业务接口；AI 编排层视团队能力二选一或组合**——能完全在 Java 内闭环的简单 RAG 与工具调用直接放 Spring AI，重度依赖前沿 Python 生态（多模态模型微调、复杂图算法、最新 Agent 框架）的算法模块封装成独立的 Python AI 微服务。

本篇先讲透 Java 原生方案 Spring AI 与 LangChain4j，再讲 Spring AI Alibaba、Java ↔ Python 微服务协作架构，最后给出用 OpenCode / Claude Code 类终端编码 Agent 规范大型项目开发的实战方法论。前置基础见 [Spring AI 框架简介](/ai/rag-agent#frameworks) 与 [AI 工程化基础](/ai/rag-agent#production)。

## Spring AI 版本线与依赖选择 {#spring-ai-version}

截至 2026 年底，Spring AI 存在两条并行维护的主线，选错依赖起点会直接导致 Boot 版本冲突编译不过：

| Spring AI 主线 | 对应 Spring Boot / Spring Framework | 适用场景 | 依赖与 API 特点 |
| --- | --- | --- | --- |
| **1.1.x**（如 `1.1.8`） | Spring Boot **3.x**（如 `3.5.x`）、Spring Framework 6.2、Java 17+ | 存量 Spring Boot 3 生产项目、大量现有教程与企业内部脚手架仍跑在 Boot 3 上 | 经典 `starter` 坐标与包结构，资料最丰富，API 与 2.x 核心用法高度一致 |
| **2.1.x**（当前最新稳定线，如 `2.1.1`；2.0 基于 Boot 4.0/4.1） | Spring Boot **4.x**（4.0/4.1+）、Spring Framework 7、Jackson 3 | 新项目、升级 Spring Boot 4 的团队 | `ChatClient`、`@Tool`、`VectorStore`、Advisor 核心模型延续，但工具内部循环类名为 **`ToolCallingAdvisor`**（1.1 部分文档曾叫 `ToolCallAdvisor`），部分扩展包坐标与包名有调整 |

> **版本核实习惯**：Spring AI 迭代很快，写项目前先查 [Spring AI 官方 Reference](https://docs.spring.io/spring-ai/reference/) 页面左上角的稳定版提示与 Maven Central 版本元数据（`https://repo1.maven.org/maven2/org/springframework/ai/spring-ai-bom/maven-metadata.xml`）。本仓库其余笔记若展示 1.0/1.1 写法，注意核对当前项目的 BOM 版本。

### Maven BOM 与 Starter 坐标

务必在 `<dependencyManagement>` 中导入 `spring-ai-bom` 统一所有模块版本（不要给每个子模块单独写版本号）。同时推荐在 `<properties>` 里开启编译参数 `<maven.compiler.parameters>true</maven.compiler.parameters>`（`-parameters`），这样 `@Tool` 方法参数生成的 JSON Schema 属性名是真实的 `radiusMeters` 而不是 `arg0`，直接影响模型填参准确率！

```xml
<properties>
    <java.version>17</java.version>
    <!-- 关键：保留方法参数名到字节码，供 @Tool Schema 与 Jackson 使用 -->
    <maven.compiler.parameters>true</maven.compiler.parameters>
    <!-- 按项目选择：Boot 3.x 项目填 1.1.8；Boot 4.x 项目填 2.1.1 -->
    <spring-ai.version>1.1.8</spring-ai.version>
</properties>

<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-bom</artifactId>
            <version>${spring-ai.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <!-- 模型接入 Starter：OpenAI 兼容协议（可配 base-url 接 DeepSeek、通义千问 DashScope 兼容模式、vLLM 等） -->
    <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-starter-model-openai</artifactId>
    </dependency>
    <!-- 对话记忆持久化到关系库（JDBC） -->
    <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-starter-model-chat-memory-repository-jdbc</artifactId>
    </dependency>
    <!-- pgvector 向量库 -->
    <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-starter-vector-store-pgvector</artifactId>
    </dependency>
</dependencies>
```

**配置（`application.yml`）**：`spring-ai-starter-model-openai` 底层用的是 OpenAI 协议客户端，国产模型只要兼容 OpenAI Chat Completions 接口，改 `base-url` 和模型名即可复用：

```yaml
spring:
  ai:
    openai:
      api-key: ${AI_API_KEY:sk-xxx}          # 永远从环境变量注入，禁止硬编码进 Git
      base-url: https://api.deepseek.com     # 接 DeepSeek；若接通义千问兼容模式则改为 https://dashscope.aliyuncs.com/compatible-mode
      chat:
        options:
          model: deepseek-chat
          temperature: 0.2
    vectorstore:
      pgvector:
        index-type: HNSW                     # 向量索引类型：HNSW 或 IVFFlat
        distance-type: COSINE_DISTANCE       # 距离度量：COSINE_DISTANCE / EUCLIDEAN_DISTANCE
        dimensions: 1024                     # 必须与 EmbeddingModel 输出维度一致（如 BGE-M3 为 1024，换维度需重建表）
        initialize-schema: true              # 首次自动建表建扩展；注意正式版默认 false，需显式开启！生产建好后建议改回 false 由 Flyway 管理
```

## ChatClient 与流式 Flux 调用 {#spring-ai-chatclient}

### ChatClient vs ChatModel

- **`ChatModel`**（如 `OpenAiChatModel`）：最底层的模型抽象，接收 `Prompt` 对象返回 `ChatResponse`，封装单次网络请求与内部工具循环。
- **`ChatClient`**：面向业务开发者的**流式链式（Fluent）API**，提供 `defaultSystem` / `defaultAdvisors` / `defaultOptions` / `defaultTools` 默认配置以及运行时覆盖。日常写业务代码优先注入 `ChatClient.Builder` 构建 `ChatClient` Bean，不要在每次请求时 `ChatClient.create(chatModel)` 丢光默认 Advisor 配置。

```java
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AiClientConfig {

    @Bean
    public ChatClient chatClient(ChatClient.Builder builder) {
        // 从 Spring 容器注入自动配置好的 Builder（已包含 ChatModel 默认配置），添加默认系统指令与选项
        return builder
                .defaultSystem("你是空间信息平台助手。只回答业务相关问题，不知道时明确说明，不要编造坐标与行政区划代码。")
                .build();
    }
}
```

### 同步调用与流式输出（SSE 对接前端打字效果）

同步返回字符串用 `.call().content()`；如果需要拿到 Token 用量、工具调用详情、元数据用 `.call().chatResponse()`。流式输出用 `.stream()`：返回文本片段流 `.content()` 类型为 Reactor 的 **`Flux<String>`**，返回完整响应流 `.chatResponse()` 为 `Flux<ChatResponse>`。

在 Spring MVC 的 `@RestController` 中直接把返回类型声明为 **`Flux<String>`** 并标注 `produces = MediaType.TEXT_EVENT_STREAM_VALUE`（`text/event-stream`），Spring MVC 内部会自动借助 Reactive Streams 适配器（通过 Servlet 3.1 异步响应输出 SSE，无需把整个项目改成 WebFlux 响应式栈），非常省心：

```java
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/api/ai")
public class AiChatController {

    private final ChatClient chatClient;

    public AiChatController(ChatClient chatClient) {
        this.chatClient = chatClient;
    }

    @GetMapping("/chat")
    public String chat(@RequestParam String message) {
        return chatClient.prompt()
                .user(message)
                .call()
                .content();
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<String> stream(@RequestParam String message) {
        // 每个元素为模型增量输出的文本片段（Delta）；配合 onErrorResume 处理流式过程中异常
        return chatClient.prompt()
                .user(message)
                .stream()
                .content()
                .onErrorResume(e -> Flux.just("\n[服务异常，流式输出中断，请稍后重试]"));
    }
}
```

前端消费上述接口：由于接口需要 POST 请求体或自定义 `Authorization` 请求头，浏览器原生 `EventSource`（只支持 GET 且不能自定义 Header）常常不够用，**前端应使用 `fetch` + `response.body.getReader()` 流式读取并按 SSE 协议切分 `data:` 帧**。如果是普通 GET 无鉴权接口则可以直接用 `EventSource`。

## Advisor 责任链：记忆、RAG、日志与护栏 {#spring-ai-advisor}

### Advisor 是什么？

`Advisor` 机制与 Java Web 开发者熟悉的 **Servlet Filter / Spring Interceptor（拦截器链）** 非常像，本质是一个**环绕通知责任链（Chain of Responsibility）**：
- 请求流向模型之前：依次经过各 Advisor 的 `before` 逻辑（注入历史对话、检索向量库拼上下文、敏感词拦截、记录入参日志）。
- 请求到达链尾发给真正的 `ChatModel`。
- 响应返回途中：逆序经过各 Advisor 的 `after` 逻辑（保存 AI 回答到记忆库、提取引用元数据、脱敏输出）。

**`getOrder()` 数值越小越先处理请求（栈式结构：进栈早、出栈晚，所以响应时最后处理）**。Spring AI 内置常用 Advisor：
- `MessageChatMemoryAdvisor`：基于 `ChatMemory` 的会话窗口记忆，自动把历史消息塞进 Prompt，并在调用后把本轮用户消息和 AI 回复写回存储。它要求每次请求通过 Advisor 参数传入会话 ID（`ChatMemory.CONVERSATION_ID`），**1.1 起内置记忆 Advisor 强制要求 conversationId 非空**，不传会直接抛异常！
- `QuestionAnswerAdvisor`：轻量 RAG Advisor（向 VectorStore 做相似度检索，把结果按模板拼进用户消息）。
- `RetrievalAugmentationAdvisor`：模块化高级 RAG Advisor（支持前置查询改写 `RewriteQueryTransformer`、多查询扩展 `MultiQueryExpander`、后置文档压缩/重排 `DocumentPostProcessor` 和空上下文拒答策略）。
- `SafeGuardAdvisor`：基于关键词拦截敏感话题等安全护栏 Advisor。

### 依赖与 pgvector 配置（注意版本坐标变化）

- 在 **Spring AI 1.1.x** 中，`QuestionAnswerAdvisor` / `VectorStoreChatMemoryAdvisor` 位于额外依赖 `spring-ai-advisors-vector-store`，包名为 `org.springframework.ai.chat.client.advisor.vector.QuestionAnswerAdvisor`。
- 在 **Spring AI 2.x** 中，该模块拆分为坐标 **`spring-ai-vector-store-advisor`**，包名变为 `org.springframework.ai.chat.client.advisor.vectorstore.QuestionAnswerAdvisor`；高级模块化 RAG 在 `spring-ai-rag` 包中，类为 `org.springframework.ai.rag.advisor.RetrievalAugmentationAdvisor`。

为了让你复制代码不易因版本包名报红，下面用自定义 `BaseAdvisor` + 直接调用 `VectorStore` 的方式演示一个**同时兼容 1.1.x 与 2.x 的检索增强与审计日志 Advisor**，并通过 JDBC `ChatMemory` 配置记忆：

```java
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.api.AdvisorChain;
import org.springframework.ai.chat.client.advisor.api.BaseAdvisor;
import org.springframework.ai.chat.client.ChatClientRequest;
import org.springframework.ai.chat.client.ChatClientResponse;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.memory.ChatMemoryRepository;
import org.springframework.ai.chat.memory.MessageWindowChatMemory;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

@Configuration
public class AdvisorChainConfig {

    private static final Logger log = LoggerFactory.getLogger(AdvisorChainConfig.class);

    /** 配置基于关系数据库（默认 SPRING_AI_CHAT_MEMORY 表）的对话窗口记忆 */
    @Bean
    public ChatMemory chatMemory(ChatMemoryRepository chatMemoryRepository) {
        return MessageWindowChatMemory.builder()
                .chatMemoryRepository(chatMemoryRepository)
                .maxMessages(20) // 最多保留最近 20 条消息（含用户、AI 及工具消息）
                .build();
    }

    /** 自定义 RAG 检索增强 Advisor：兼容 1.1.x 和 2.x 的 BaseAdvisor 接口 */
    public static class PgVectorRagAdvisor implements BaseAdvisor {
        private final VectorStore vectorStore;
        private final double minScore;
        private final int topK;

        public PgVectorRagAdvisor(VectorStore vectorStore, double minScore, int topK) {
            this.vectorStore = vectorStore;
            this.minScore = minScore;
            this.topK = topK;
        }

        @Override
        public String getName() {
            return "pgVectorRagAdvisor";
        }

        @Override
        public int getOrder() {
            // 放在记忆 Advisor（默认记忆顺序约 1000）之前执行（数值更小），或者根据模板需求设置
            return 0;
        }

        @Override
        public ChatClientRequest before(ChatClientRequest request, AdvisorChain advisorChain) {
            String userText = request.prompt().getUserMessage() != null
                    ? request.prompt().getUserMessage().getText() : "";
            if (!StringUtils.hasText(userText)) {
                return request;
            }
            var results = vectorStore.similaritySearch(
                    SearchRequest.builder()
                            .query(userText)
                            .topK(topK)
                            .similarityThreshold(minScore)
                            .build()
            );
            if (results == null || results.isEmpty()) {
                // 无检索结果时不拼垃圾上下文，并在 context 中打标供下游判断
                return request.mutate().context("rag_hit_count", 0).build();
            }
            String contextBlock = results.stream()
                    .map(d -> "[" + d.getId() + "] " + d.getText())
                    .reduce("", (a, b) -> a + "\n" + b);

            // augmentUserMessage 返回新的 Prompt 消息，不修改原不可变 request
            var newPrompt = request.prompt().augmentUserMessage(u ->
                    u.mutate().text(u.getText()
                            + "\n\n请严格根据以下参考资料回答，未提及的内容明确说不知道：\n<context>\n"
                            + contextBlock + "\n</context>").build()
            );
            // 记录检索到的文档 ID 到上下文，便于审计日志 Advisor 在 after 中打印
            var ids = results.stream().map(org.springframework.ai.document.Document::getId).toList();
            return request.mutate()
                    .prompt(newPrompt)
                    .context("rag_hit_count", results.size())
                    .context("rag_doc_ids", ids)
                    .build();
        }

        @Override
        public ChatClientResponse after(ChatClientResponse response, AdvisorChain advisorChain) {
            return response;
        }
    }

    @Bean
    public ChatClient ragChatClient(ChatClient.Builder builder, ChatMemory chatMemory, VectorStore vectorStore) {
        return builder
                .defaultAdvisors(
                        MessageChatMemoryAdvisor.builder(chatMemory).build(),
                        new PgVectorRagAdvisor(vectorStore, 0.65, 5)
                )
                .build();
    }
}
```

业务 Controller 调用时传入会话 ID 与动态元数据过滤条件：

```java
String reply = chatClient.prompt()
        .user("武汉光谷周边控规容积率上限是多少？")
        .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, "user-1001-session-01"))
        .call()
        .content();
```

**踩坑提示**：`ChatMemory` 的 JDBC 自动建表配置 `spring.ai.chat.memory.repository.jdbc.initialize-schema` 默认是 `embedded`（只对 H2 等内存库自动建表）。连接真实 PostgreSQL 时本地测试可临时设为 `always` 自动创建 `SPRING_AI_CHAT_MEMORY` 表，**生产环境强烈建议设为 `never`，从官方脚本提取 DDL 交给 Flyway/Liquibase 管理版本化迁移**，避免应用启动账号需要 DDL 权限或误删表。

另外，如果希望记忆与工具调用循环在每轮都可见，注意 Advisor 与工具执行循环的顺序（例如使用 `ToolCallingAdvisor` 时关注 `conversationHistoryEnabled` 配置，避免记忆 Advisor 和工具 Advisor 各自维护一份历史导致重复拼接消息）。

## 结构化输出与 Tool Calling 实战 {#spring-ai-tools}

### 结构化输出：`.entity()` 与 `BeanOutputConverter`

Java 程序最怕模型返回一段带 Markdown 围栏和闲聊的文本。Spring AI 的结构化输出封装了两步：
1. 通过 `BeanOutputConverter`（底层基于 Jackson 把 Java Record/Class 转成 JSON Schema）生成格式指令，附加到 Prompt 中提醒模型按格式输出。
2. 拿到响应后自动提取 JSON 并用 Jackson 反序列化成目标 Java 对象（可配合 `ResponseEntity` 获取原始响应）。

Spring AI 在底层优先调用模型厂商原生 Structured Outputs / JSON Schema 模式（若模型支持），不支持时回退 Prompt 指令约束 + 解析重试。直接使用 `ChatClient` 的 `.entity(YourClass.class)` 一行搞定，无需手动实例化 `BeanOutputConverter`：

```java
import java.util.List;

// Java Record 天然不可变且带字段结构，是 Spring AI 结构化输出的首选类型
public record SpatialQueryPlan(
        String cityName,
        String cityAdcode,          // 6 位行政区划代码
        double radiusMeters,        // 半径（米）
        String category,            // 枚举类别字符串
        List<String> explanationSteps
) {}
```

```java
SpatialQueryPlan plan = chatClient.prompt()
        .system("你是空间查询参数提取器。把用户自然语言转换成查询参数，未提及的数值用合理保守默认值并说明理由，不要编造行政区划代码。")
        .user("帮我查一下武汉光谷广场周边两公里内的地铁口")
        .call()
        .entity(SpatialQueryPlan.class); // 底层内部就是 BeanOutputConverter + 校验转换
```

如果需要在不发起模型请求的情况下生成 Schema 字符串，可以显式使用：

```java
import org.springframework.ai.converter.BeanOutputConverter;

BeanOutputConverter<SpatialQueryPlan> converter = new BeanOutputConverter<>(SpatialQueryPlan.class);
String formatInstruction = converter.getFormat();  // 包含 JSON Schema 的输出格式说明文本，拼到 Prompt 模板末尾
```

**工程实践**：`.entity()` 解析失败（如字段类型对不上、输出被 `maxTokens` 截断）会抛出 `RuntimeException`，生产外层应捕获并结合重试机制（重新把错误原因喂给模型修一次）或降级到人工兜底，不要裸抛给前端 500。

### Tool Calling：`@Tool`、`@ToolParam` 与 `ToolContext`

在 Spring AI 中声明工具的标准方式是在任意 Bean 的方法上加 `@Tool`，方法参数加 `@ToolParam`：

- `@Tool(description = "...")`：`name` 默认取方法名，同一工具类中不能重名；`description` 必须认真写清**做什么、什么时候调用、什么时候不要调用**。参数 `returnDirect = true` 表示工具结果直接返回给调用方，**不再送回给模型做二次总结**（适合直接返回地图 GeoJSON 链接给前端渲染图层，省掉模型复述几千行 GeoJSON 的 Token 浪费！）。
- `@ToolParam(description = "...", required = true)`：默认所有参数都是必填项（`required` 默认为 `true`）；标了 `required = false` 或 `@Nullable` 的才在 JSON Schema 的 `required` 列表里省略。参数描述里务必写明单位与格式（例如 `经纬度度数`、`ISO-8601 日期`）。
- **`ToolContext`（关键安全特性）**：通过 `.toolContext(Map.of("userId", currentUserId))` 传给工具方法的额外参数（方法签名声明 `ToolContext toolContext` 参数），**不会发给大模型**，模型看不到也改不了！
  - 场景：用户提问「查一下我名下地块的权属信息」，模型生成的工具参数 `parcelId` 可以被提示注入诱导填成别人的地块 ID，但工具内部通过 `ToolContext` 取出当前登录态 `userId` 与地块归属一起查数据库校验权限，**越权数据永远查不出来**。权限上下文绝不能依赖模型自己传。

下面是一个完整的 Spring Bean 工具类与调用示例：

```java
import java.util.List;
import java.util.Map;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.tool.ToolCallback;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.ai.tool.method.MethodToolCallbackProvider;
import org.springframework.ai.chat.model.ToolContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class SpatialQueryTools {

    private final JdbcTemplate jdbcTemplate;

    public SpatialQueryTools(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record PoiItem(Long id, String name, String type) {}

    @Tool(description = "查询指定半径内的兴趣点 POI 列表（如地铁站、公园）。仅用于查询数据库已有 POI，不返回实时路况。最多返回 20 条。")
    public List<PoiItem> findNearbyPois(
            @ToolParam(description = "6 位行政区划代码，例如武汉为 420100") String cityCode,
            @ToolParam(description = "POI 类别，只能是 subway（地铁）或 park（公园）", required = true) String category,
            @ToolParam(description = "查询半径，单位米，范围 100~10000，默认 2000", required = false) Double radiusMeters,
            ToolContext toolContext // 工具上下文参数会被 Spring AI 识别并从方法 Schema 中排除，不暴露给模型
    ) {
        // 从 ToolContext 获取服务端注入的租户 ID（而非让模型传 tenantId 防越权）
        String tenantId = (String) toolContext.getContext().getOrDefault("tenantId", "default");

        // 1. 代码层参数兜底校验（模型可能传非法半径或越界值）
        double radius = (radiusMeters == null) ? 2000.0 : radiusMeters;
        if (radius <= 0 || radius > 10000) {
            throw new IllegalArgumentException("radiusMeters 必须在 (0, 10000] 范围内");
        }
        if (!List.of("subway", "park").equals(category)) {
            throw new IllegalArgumentException("不支持的 POI 类别：" + category);
        }
        if (cityCode == null || !cityCode.matches("\\d{6}")) {
            throw new IllegalArgumentException("cityCode 必须是 6 位数字行政区划代码");
        }

        // 2. 参数化 SQL 查询（? 占位符防 SQL 注入），并强制拼接 tenant_id 隔离条件
        String sql = """
                SELECT id, name, type FROM poi_layer
                WHERE city_code = ? AND category = ? AND tenant_id = ?
                LIMIT 20
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> new PoiItem(
                rs.getLong("id"), rs.getString("name"), rs.getString("type")
        ), cityCode, category, tenantId);
    }
}
```

在 `ChatClient` 上挂载工具并调用：

```java
// 方式 A：直接把 @Tool Bean 实例传给 tools(...)（底层自动转换为 ToolCallback[]）
String answer = chatClient.prompt()
        .user("查一下 420100 附近 2 公里有哪些公园")
        .tools(spatialQueryTools) // 注意传实例，不要传 Class
        .toolContext(Map.of("tenantId", currentTenantIdFromSecurityContext)) // 后端注入租户身份，模型不可见
        .call()
        .content();

// 方式 B：需要全局共享或跨请求复用时，在配置类构建 ToolCallback Bean
// ToolCallback[] callbacks = ToolCallbacks.from(spatialQueryTools);
// 或用 MethodToolCallbackProvider.builder().toolObjects(spatialQueryTools).build().getToolCallbacks()
// 然后在 ChatClient.Builder 上 .defaultToolCallbacks(callbacks)
```

**工具异常与自纠机制**：Spring AI 默认的 `DefaultToolExecutionExceptionProcessor` 会把工具执行抛出的 `RuntimeException` 的 message **作为工具结果消息发回给模型**，模型读到「radiusMeters 必须在 (0, 10000] 范围内」后会自己修正参数重试——这正是我们在方法里抛清晰中文校验错误的原因！但要注意：默认行为对受检异常和 `Error` 仍会向外抛出（除非配置 `spring.ai.tools.throw-exception-on-error`）。生产中要小心**把数据库堆栈、表结构、内部 IP 等敏感异常 message 原样发给外部模型 API**，自定义 `ToolExecutionExceptionProcessor` 将内部系统异常统一脱敏成「内部查询暂时不可用，请稍后重试」。

**用户可控的工具执行（自研状态机接管）**：如果希望把工具调用循环完全交给自己写的状态机（比如实现危险工具 HITL 人工审批拦截），可在 ChatOptions 中设置 `internalToolExecutionEnabled(false)`，自己拿到 `ChatResponse.hasToolCalls()` 后调用 `ToolCallingManager.executeToolCalls(prompt, chatResponse)` 循环，或使用 `ToolCallingAdvisor`（1.1 文档名 `ToolCallAdvisor`）托管循环并在 Advisor 链中观测每次工具调用。

## 向量库 VectorStore 与 MCP Starter 集成 {#spring-ai-vectorstore}

### pgvector VectorStore 使用与注意事项

通过 `spring-ai-starter-vector-store-pgvector` 引入后，Spring Boot 自动配置好 `VectorStore` 类型的 Bean（`PgVectorStore`），注入使用即可。注意**不要手写 `new PgVectorStore(...)` 构造器**——GA 之后构造器已演进为 Builder 模式（`PgVectorStore.builder(jdbcTemplate, embeddingModel)` 等），自动配置省心且默认参数经过测试。

写入与检索示例：

```java
import java.util.List;
import java.util.Map;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.Filter;

// 1. 写入文档（content + metadata 元数据，id 可不传由框架生成 UUID，也可通过构造器指定稳定业务 ID）
List<Document> docs = List.of(
        new Document("doc_chunk_001", "武汉市建设项目容积率计算规则...",
                Map.of("city", "武汉", "year", 2024, "source", "wuhan_plan_2024.pdf")),
        new Document("doc_chunk_002", "成都市建筑间距与日照管理规定...",
                Map.of("city", "成都", "year", 2023, "source", "chengdu_code.pdf"))
);
vectorStore.add(docs); // 内部自动批量调用 EmbeddingModel 计算向量后批量入库

// 2. 相似度检索 + 元数据过滤（字符串表达式为跨 VectorStore 可移植过滤语法）
List<Document> found = vectorStore.similaritySearch(
        SearchRequest.builder()
                .query("容积率计算规则")
                .topK(10)
                .similarityThreshold(0.6) // 注意这是相似度阈值（余弦相似度），越大越严格；0 代表不过滤（具体见实现）
                .filterExpression("city == '武汉' && year >= 2023") // 支持 ==, !=, >=, <, &&, || 等
                .build()
);

// 更稳妥的方式是用类型安全的 Filter.Expression 构造器，避免字符串拼接格式错误：
Filter.Expression filter = new Filter.Expression(Filter.ExpressionType.EQ, new Filter.Key("city"), new Filter.Value("武汉"));
```

**检索阈值与分数坑**：`PgVectorStore` 默认距离度量 `COSINE_DISTANCE`（向量余弦距离 = `1 - cosine_similarity`），Spring AI 会把查询结果转换为 `similarity` 分数放入 Document metadata 的 `score`（`1.0 - distance`）并做阈值过滤。所以 `similarityThreshold(0.65)` 含义是余弦相似度大于等于 0.65。换用不同 Embedding 模型时分值分布不同，必须在测试集上实测确定阈值，不能盲抄默认 0.7/0.8。

### Spring AI 对接 MCP（Client 与 Server）

Java 应用既能作为 **MCP Server** 把自己的业务能力暴露给 Claude Desktop / Cursor，也能作为 **MCP Client** 接入外部（比如我们自己用 Python FastMCP 写的 GIS 空间分析 Server）。

- **作为 MCP Server**（以 WebMVC Streamable HTTP 版为例）：
  - 依赖：`org.springframework.ai:spring-ai-starter-mcp-server-webmvc`（若仅本地 stdio 则 `spring-ai-starter-mcp-server`）。
  - 配置 `spring.ai.mcp.server.name`、`spring.ai.mcp.server.version`、`spring.ai.mcp.server.stdio: false`（HTTP 模式默认端点 `/mcp`）。把带 `@Tool` 的方法包装成 `ToolCallbackProvider` Bean（`MethodToolCallbackProvider.builder().toolObjects(myTools).build()`）注册进容器，框架自动完成 MCP 协议工具发现与调用。
- **作为 MCP Client**：
  - 依赖：`org.springframework.ai:spring-ai-starter-mcp-client`（同步）或 `spring-ai-starter-mcp-client-webflux`（响应式/异步流式）。
  - 配置远程 Streamable HTTP Server：
    ```yaml
    spring:
      ai:
        mcp:
          client:
            enabled: true
            streamable-http:
              connections:
                gis-mcp:
                  url: http://127.0.0.1:8000
                  endpoint: /mcp
            toolcallback:
              enabled: true   # 关键：把发现到的远程 MCP 工具自动注册为 ToolCallback 供 ChatClient 调用
    ```
  - 之后只需在 `ChatClient` 请求时把 `ToolCallbackProvider`（容器中的 MCP ToolCallbackProvider）通过 `.toolCallbacks(mcpToolCallbackProvider)` 挂上，模型就能像调用本地 Java 方法一样调用远程 Python MCP Server 的工具。**跨语言集成的优雅之处就在这里：Python 写的工具算法通过 MCP 暴露，Java Spring AI 一行配置直接纳管为模型工具**（详细协议与安全规范见 [MCP 深入篇](/ai/mcp-advanced)）。

## Spring AI Alibaba 与 LangChain4j 1.x 选型 {#spring-ai-alibaba-langchain4j}

### Spring AI Alibaba 是什么？

**Spring AI Alibaba**（`com.alibaba.cloud.ai` 组下的 `spring-ai-alibaba-starter-dashscope`）是阿里云团队围绕 Spring AI 生态做的扩展项目（注意它**不是 Spring 官方子项目**，版本发布节奏独立，版本号如 `1.1.2.0`、`2.1.0.1` 对应不同 Spring AI 与 Spring Boot 基座，引入前必须查它的官方版本说明确认与 `spring-ai-bom` 兼容）。主要价值：

1. **原生深度对接阿里云百炼 DashScope**：`DashScopeChatModel`、多模态模型、通义语音、百炼应用编排调用、阿里云 RAG/知识库接口。配置前缀是 `spring.ai.dashscope.*`（如 `spring.ai.dashscope.api-key`），模型 Bean 注入 `DashScopeChatModel`（同样实现 Spring AI `ChatModel` 接口，因此上面所有 `ChatClient`、Advisor、`@Tool` 代码完全通用）。如果只想用通义千问文本对话且不需要百炼特有功能，用普通 OpenAI 兼容模式（`spring-ai-starter-model-openai` 配 DashScope `compatible-mode` 的 base-url）更轻量。
2. **Graph / Agent 编排生态**：提供基于图状态机的 Agent 编排（Graph 模块）以及多智能体工作流方案（如深度研究 DeepResearch、JManus 等参考实现）。对比下，Spring AI 官方自身核心是 `ChatClient` + `Advisor` + 工具调用抽象，复杂的图状态机与 Checkpointer 长期任务恢复在 Spring AI Alibaba Graph、LangGraph4j 或自研状态机中实现。

### LangChain4j 1.x：与 Spring AI 的本质区别

**LangChain4j** 不是 Python LangChain 的机械翻译版，而是按 Java 习惯（接口、注解、POJO、动态代理）重新设计的独立 JVM AI 库，支持纯 Java、Quarkus、Micronaut 和 Spring Boot。

**版本 0.x → 1.x 重大迁移坑（网上老教程大量过时代码不能编译的原因）**：
- `ChatLanguageModel` 改名为 **`ChatModel`**，`StreamingChatLanguageModel` 改名为 **`StreamingChatModel`**；调用方法从 `.generate(...)` 改为 **`.chat(...)`**。
- `AiServices` 挂载模型的方法从 `.chatLanguageModel(...)` 改为 **`.chatModel(...)`** 和 `.streamingChatModel(...)`。
- 包名规范：模型和高层 API 在 `dev.langchain4j` 下，工具注解在 **`dev.langchain4j.agent.tool.Tool`**（注意与 Spring AI 的 `org.springframework.ai.tool.annotation.Tool` 不同！），参数注解为 `dev.langchain4j.agent.tool.P`。
- 版本策略：核心模块（如 `langchain4j-core`、`langchain4j`）是稳定版（如 `1.25.1`），部分扩展模块带 `-beta` 后缀（如 `1.25.1-beta35`），**务必用 `langchain4j-bom` 统一管理版本**。

LangChain4j 的标志性开发范式是 **AI Services（声明式接口）**：你只写一个 Java interface，框架动态生成代理实现，把工具循环、记忆、结构化返回、RAG 检索全部封装在接口方法调用背后：

```java
import dev.langchain4j.agent.tool.Tool;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.V;
import java.util.List;

public class LangChain4jDemo {

    // 1. 定义工具类（LangChain4j 的 @Tool 与参数注解 P）
    static class MapTools {
        @Tool("根据地名查询坐标，返回经纬度字符串")
        String geocode(String placeName) {
            return "{\"name\":\"" + placeName + "\",\"lon\":114.40,\"lat\":30.50}"; // 示意返回，生产接地理编码 API
        }
    }

    // 2. 声明 AI Service 接口（类似 FeignClient 或 MyBatis Mapper 的体验）
    interface GisAssistant {
        @SystemMessage("你是专业 GIS 助手，涉及地理位置坐标时必须调用工具获取，严禁凭空编造经纬度。")
        String chat(@MemoryId String conversationId, @UserMessage String question);
    }

    // 直接返回 POJO 时声明返回类型为自定义类即可，框架自动转 JSON Schema 并反序列化
    record GeoInfo(String city, String province, double lon, double lat) {}

    public static void main(String[] args) {
        // 低层模型创建示例（OpenAiChatModel 支持 .baseUrl 接国产兼容模型）
        ChatModel model = dev.langchain4j.model.openai.OpenAiChatModel.builder()
                .baseUrl("https://api.deepseek.com/v1")
                .apiKey(System.getenv("AI_API_KEY"))
                .modelName("deepseek-chat")
                .temperature(0.1)
                .build();

        GisAssistant assistant = AiServices.builder(GisAssistant.class)
                .chatModel(model) // 1.x 写法，老代码这里是 chatLanguageModel
                .tools(new MapTools())
                .chatMemoryProvider(memoryId -> MessageWindowChatMemory.withMaxMessages(20))
                // 关键：多用户场景用 @MemoryId + chatMemoryProvider，而不是共享单个 chatMemory（否则 A 用户看到 B 用户历史！）
                .build();

        System.out.println(assistant.chat("user-42", "武汉大概位于东经多少度？用工具核实一下"));
    }
}
```

### Spring AI vs LangChain4j vs Python LangGraph 怎么选？

| 对比项 | Spring AI（1.1 / 2.x） | LangChain4j（1.x） | Python FastAPI + LangGraph |
| --- | --- | --- | --- |
| 集成体验 | 与 Spring Boot 自动装配、`application.yml`、Actuator/Micrometer 监控、Spring Security 结合最丝滑 | 纯 Java 友好，也支持 Spring Boot / Quarkus，AI Services 接口声明代码量最少 | 独立 Python 服务，自带 Python AI 生态最强支持 |
| 核心抽象 | `ChatClient` 流式 API + `Advisor` 责任链 + `@Tool` | 声明式 `AI Services` 接口 + 动态代理 + `ChatModel` 低层 API | `StateGraph` 图状态机 + `Checkpointer` 持久化 |
| RAG / 工具 | 内置 `VectorStore`（pgvector/Milvus/Redis 等）、`QuestionAnswerAdvisor` / `RetrievalAugmentationAdvisor`、`@Tool` | `EmbeddingStore`（40+ 实现）、`ContentRetriever` / Advanced RAG、`@Tool`、MCP 支持 | 所有最新开源 RAG 库、Rerank、GraphRAG 第一方支持 |
| 状态机与复杂长任务 | 核心偏组件抽象与链式调用，复杂有状态图需自研或用社区图编排（LangGraph4j / Spring AI Alibaba Graph） | 有工作流/Agent 模块（`langchain4j-agentic`），成熟复杂状态恢复相对 Python 生态较新 | LangGraph 最成熟：Checkpointer（Postgres）、`interrupt`/`Command(resume=...)` HITL、时间旅行调试 |
| 适合团队 | 标准 Spring Boot 后端团队，把 AI 当业务模块内嵌到现有系统 | 喜欢接口声明式、Quarkus/非 Spring 或纯 Java 项目团队 | 有专职算法/AI 工程师，做重度 Agent 与模型微调评测 |

## Java 业务后端 + Python AI 微服务协作架构 {#java-python-architecture}

在真实企业项目（尤其是涉及空间大数据、复杂 PDF 解析、多模态模型推理或重度 Agent 图的系统）中，最务实的架构是 **Java 做业务编排与权限网关 + Python 做重 AI 推理与 Agent 执行微服务**：

```text
前端 / 地图客户端
   │  HTTPS / SSE（携带 JWT）
   ▼
Java Spring Boot 业务后端（业务入口与权限边界）
   ├── Spring Security / JWT 鉴权、租户隔离、数据脱敏（手机号身份证脱敏后才转发）
   ├── 限流熔断（Resilience4j）、配额计费统计、审计日志入库
   ├── PostGIS / 业务数据库查询工具（Python Agent 回调 Java 只读 API 获取空间数据，严禁 Python 直连核心交易库）
   └── WebClient 流式调用 Python AI 服务 ──────► Python FastAPI + LangGraph AI 微服务
                                                  ├── 意图识别、RAG 检索（pgvector / Qdrant）
                                                  ├── LangGraph 状态机 + Checkpointer（Postgres）断点恢复
                                                  ├── 调用工具：回调 Java 空间查询 API / 本地 GIS Python 库( GDAL / shapely )
                                                  └── LLM API / 本地 vLLM 私有化推理（OpenAI 兼容接口）
```

**为什么工具回调 Java 而非 Python 直连核心库**：Java 业务层沉淀了成熟的权限校验、数据范围过滤（数据权限 Row-Level Security）、缓存和业务规则；Python 工具通过内网 HTTP（带服务间 mTLS 或内部 JWT 服务令牌）调用 Java 的只读 API，既复用了业务逻辑又保证安全边界清晰。Python 需要写空间数据时，也走 Java 的受控写入接口并携带幂等键。

### Python FastAPI 流式 SSE 接口示例

```python
# pip install fastapi uvicorn "openai>=1.0" pydantic
# 运行：uvicorn ai_service:app --host 0.0.0.0 --port 9000
import json
import os
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from openai import AsyncOpenAI

app = FastAPI(title="GIS AI Microservice")

# 生产环境用网关鉴权或服务间 Token 校验，不直接暴露给公网
client = AsyncOpenAI(
    api_key=os.getenv("AI_API_KEY", "sk-xxx"),
    base_url="https://api.deepseek.com",
)

class ChatRequest(BaseModel):
    user_id: str          # 由 Java 后端鉴权后透传，Python 服务绝不信前端自报的 user_id
    session_id: str
    question: str

@app.post("/internal/ai/chat-stream")
async def chat_stream(req: ChatRequest):
    async def event_generator():
        try:
            stream = await client.chat.completions.create(
                model="deepseek-chat",
                stream=True,
                temperature=0.2,
                messages=[
                    {"role": "system", "content": "你是空间分析助手，输出简洁专业的中文回答。"},
                    {"role": "user", "content": req.question},
                ],
            )
            async for chunk in stream:
                if chunk.choices and chunk.choices[0].delta.content:
                    # SSE 协议格式：data: {...}\n\n；JSON 编码保证换行等特殊字符不破坏 SSE 帧
                    payload = json.dumps({"delta": chunk.choices[0].delta.content}, ensure_ascii=False)
                    yield f"data: {payload}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            # 异常也要以 SSE 事件形式通知下游，避免前端挂起干等超时
            err = json.dumps({"error": f"上游模型异常：{type(e).__name__}"}, ensure_ascii=False)
            yield f"data: {err}\n\nevent: error\ndata: 模型服务异常\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # 关键：禁用 Nginx 代理缓冲，否则流式 token 被攒到最后一次性吐出！
        },
    )
```

### Java Spring Boot WebClient 流式转发 SSE 完整代码

常见踩坑：
1. 在 Spring MVC（非 WebFlux）项目中 `WebClient` 默认不自带，需要显式引入 `org.springframework.boot:spring-boot-starter-webflux`（注意：引入它**不会**把你的 Tomcat 变成 Netty 服务器，只要保留 `spring-boot-starter-web`，Spring Boot 依然以 Servlet MVC 启动，但你可以安全使用 WebClient 发起非阻塞 HTTP 调用并返回 `Flux` 流）。
2. **必须设置合理的超时**：连接超时（TCP 握手几秒）与响应读取超时（LLM 思考期间可能 20～60 秒无字节流出，不能用普通的 10 秒响应超时误杀！）。生产一般用 `HttpClient` 的 `responseTimeout`（如 120 秒）配合链路的 `timeout` 包覆（超时需触发取消上游订阅以释放连接）。
3. 跨网络传输保证下游断开时向上游传播取消信号（Reactor `Flux` 天然支持取消传播：当前端关闭 SSE 连接时，`Flux` cancel 信号顺着链路传到 WebClient，中断对 Python 服务的 HTTP 流读取）。

```java
import java.time.Duration;
import org.springframework.http.MediaType;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.netty.http.client.HttpClient;
import reactor.netty.resources.ConnectionProvider;

@RestController
@RequestMapping("/api/business-ai")
public class BusinessAiGatewayController {

    private final WebClient pythonAiClient;

    public BusinessAiGatewayController(WebClient.Builder builder) {
        // Reactor Netty 连接池与超时配置：连接超时 5 秒，响应间隔超时 120 秒
        var httpClient = HttpClient.create(ConnectionProvider.builder("ai-pool").maxConnections(200).build())
                .option(io.netty.channel.ChannelOption.CONNECT_TIMEOUT_MILLIS, 5000)
                .responseTimeout(Duration.ofSeconds(120));

        this.pythonAiClient = builder
                .baseUrl("http://python-ai-svc.internal:9000")
                .clientConnector(new ReactorClientHttpConnector(httpClient))
                .build();
    }

    // 内部 DTO 与外部接口请求体
    public record ClientChatRequest(String sessionId, String question) {}
    public record PythonChatRequest(String userId, String sessionId, String question) {}

    @PostMapping(value = "/chat", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<String> chatProxy(@RequestBody ClientChatRequest body,
                                  @RequestHeader(value = "X-Request-Id", required = false) String traceId) {
        // 1. 模拟从 Spring Security 上下文拿到已认证的真实用户 ID（绝不能从前端 JSON 里取 userId 信之！）
        String authenticatedUserId = getCurrentAuthenticatedUserId();
        String trace = (traceId == null || traceId.isBlank()) ? java.util.UUID.randomUUID().toString() : traceId;

        // 2. 权限配额/敏感词校验（此处可接入 Resilience4j 限流器，非业务时间限流直接拒绝）

        // 3. 非阻塞调用 Python 服务并透传 SSE 帧
        return pythonAiClient.post()
                .uri("/internal/ai/chat-stream")
                .header("X-Trace-Id", trace)
                .header("X-Internal-Service-Token", System.getenv("INTERNAL_AI_TOKEN"))
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(new PythonChatRequest(authenticatedUserId, body.sessionId(), body.question()))
                .retrieve()
                // 非 2xx 响应转换：将 Python 4xx/5xx 转为一条友好的 SSE error 事件流而不是裸抛 JSON
                .onStatus(status -> status.is4xxClientError() || status.is5xxServerError(), resp ->
                        resp.bodyToMono(String.class).flatMap(errBody ->
                                reactor.core.publisher.Mono.error(new RuntimeException("上游 AI 服务错误: " + resp.statusCode())))
                )
                .bodyToFlux(String.class) // WebClient 按 SSE 帧切分解码，返回 data: 后面的内容部分
                .map(chunk -> chunk)      // 交由 Spring MVC 再封装为标准 SSE data: ...\n\n 输出
                .onErrorResume(err -> Flux.just("AI 服务暂时不可用，请稍后重试（追踪号 " + trace + "）"))
                .timeout(Duration.ofSeconds(130), Flux.just("响应超时，已终止本次生成，请缩小问题范围重试。"));
    }

    private String getCurrentAuthenticatedUserId() {
        // 示例占位：生产使用 SecurityContextHolder.getContext().getAuthentication() 获取真实用户
        return "user-authenticated-from-jwt";
    }
}
```

部署 Nginx 转发 SSE 流时，记得给 Nginx location 加：

```nginx
location /api/business-ai/ {
    proxy_pass http://java-backend:8080;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_buffering off;           # 关闭响应缓冲，保证 Token 实时下发
    proxy_cache off;
    proxy_read_timeout 180s;       # 读取超时大于模型最长生成时间
}
```

## 编码 Agent 工作流实战：OpenCode / Claude Code 规范大项目开发 {#coding-agent-workflow}

Cursor、OpenCode、Claude Code、Codex 等工具在 2026 年已成为主力生产力。用它们做大项目（如几万个类、几十个微服务的 Java + GIS 系统）最容易翻车的点是：**上下文越聊越乱、模型自由发挥重构不相关代码、改完一堆 Bug 不跑测试就宣称完成、生成一堆重复造轮子的工具类**。

要让编码 Agent 输出稳定可用，核心是把人类带新人的工程纪律沉淀为**「工程规则文件（AGENTS.md）+ 任务颗粒度拆解 + 可执行验证闭环 + 上下文工程」**。Agent 的底层循环原理（glob/grep 定位 → 读片段 → 局部 patch → 测试反馈）见 [编码 Agent 与 Computer Use 原理](/ai/context-memory-skills#browser-agent)。

### 1. 写好项目根目录 `AGENTS.md`：给 Agent 立规矩

`AGENTS.md` 是 2026 年跨编码工具（OpenCode、Codex 等支持，部分工具也可通过软链接或配置读取 `CLAUDE.md`）通用的事实标准入口文件，会在每次会话开始时自动注入模型上下文。它应该**短而硬**（建议 100～200 行以内，不要把整本架构手册贴进去），只写 AI 自己猜不到、但每次必用的信息：

```markdown
# AGENTS.md

## 技术栈与运行命令（必须准确，AI 不允许自己猜命令）
- JDK 17 + Spring Boot 3.5 + Maven（统一用 `./mvnw` 不用系统 mvn），数据库 PostgreSQL 15 + PostGIS + pgvector。
- 构建：`./mvnw -q compile`（仅编译）
- 单模块测试：`./mvnw -pl spatial-service -Dtest=SpatialQueryToolsTest test`（改完代码必须跑相关测试，全量 `./mvnw test` 太慢禁止每次都跑）
- 格式化/静态检查：`./mvnw spotless:check`

## 目录结构速查（让 Agent 不用每次都 glob 几千个目录）
- `spatial-common/`：公共 DTO 与常量（严禁依赖 Spring Web）
- `spatial-service/`：核心业务与 PostGIS SQL 查询层（Mapper XML 在 `src/main/resources/mapper`）
- `spatial-ai/`：Spring AI `ChatClient` 配置、`@Tool` 工具定义与 Advisor 链

## 硬性编码约束（违反即返工）
1. 最小修改原则：只修改当前任务直接相关的文件，严禁顺手格式化无关文件、升级 pom 版本或改动公共 API 签名。
2. SQL 安全：所有 SQL 必须参数化（`#{}` 或 `?`），严禁字符串拼接用户输入；空间字段查询注意 SRID 是否一致，必要时显式 `ST_Transform`。
3. 模型与前端交互规范：JSON 字段命名保持 camelCase；`ChatClient` 涉及会话记忆必须传 `conversationId`。
4. 注释使用中文，日志英文简洁描述，严禁把 API Key 写进代码或日志。
5. 改接口 DTO 前必须先用 `grep` 搜索所有调用方并同步修改测试；不得为了通过测试而删除断言或把 `@Test` 注释掉。

## 工作流约定
- 开始复杂任务前先输出 5 步以内的实施计划（Plan），只读相关文件再动手改。
- 完成后汇报：修改了哪些文件、执行了什么验证命令及真实结果、哪些部分未验证。
```

**关键技巧**：如果不同子目录有不同规则，可在子目录（如 `spatial-ai/AGENTS.md`）放局部规则，编码 Agent 进入对应目录时会按需加载——这也是上下文工程的「按需加载」思想。

### 2. 大任务拆解与「人做架构，AI 做 bounded 实现」

不要让 AI 「一口气写完整个知识图谱模块」。正确做法是把需求切成**1～3 个文件内、有明确验收条件的小任务**：

| 阶段 | 人类做什么 | 编码 Agent 做什么 |
| --- | --- | --- |
| ① 方案与契约设计 | 定义核心接口签名、数据库表结构变更、State 字段与边界条件 | 阅读现有 3～5 个相关文件，给出现状与影响面分析（只读模式 / Plan 模式） |
| ② 先写失败测试（TDD 式） | 确认测试用例覆盖正常、边界与异常路径 | 先写 `*Test.java` 并运行确认失败（Red），这一步验证测试本身不是「假绿」 |
| ③ 小步实现与验证 | 审查 diff 是否越界改了不该改的文件 | 实现功能使测试通过（Green），自跑编译与目标测试，失败自修最多 2~3 轮 |
| ④ 集成与提交 | 跑全量相关模块测试、确认数据库迁移脚本 | 整理变更说明、更新接口文档 |

**为什么要先写测试或明确验收命令**：没有自动化测试反馈时，编码 Agent 只能靠「我觉得逻辑对了」结束任务，一旦进入多文件联调就疯狂产生编译错误幻觉。给它一个**确定性的失败信号（编译报错、单测失败堆栈、curl 返回非 200）**，它的 Self-Correction 能力能发挥出 80% 以上。

### 3. 上下文与协作避坑清单

- **勤开新会话（Fresh Context）**：一个会话只干一件聚焦的子任务。如果会话跑了 40 轮已经混入大量废弃方案和报错堆栈，模型会越来越固执地走老路——果断让当前会话输出一份「交接摘要（当前改了哪些文件、还差哪一步、已知坑点）」，开启新会话带着这份摘要和最新代码继续干。这本质就是人工执行的 Context Compaction。
- **善用只读探索与并行子任务（Sub-agent / Explore）**：让子 Agent 去仓库里查「项目里现在有哪些地方调用了 `ST_Distance` 且没做坐标转换」，子 Agent 翻几十个文件后只带回精确的文件路径与行号列表，主会话上下文不被搜索垃圾塞满。
- **Git 频繁提交 / Worktree 隔离**：开始让 Agent 干活前先确保工作区干净（`git status` 干净或先 commit），这样每一步都可以用 `git diff` 精准审查 AI 到底动了哪几行，出问题 `git checkout -- <file>` 秒级回滚单文件。多个独立任务可用 `git worktree` 开独立工作目录并行跑多个编码 Agent，互不踩文件。
- **命令权限白名单**：编码 Agent 执行 shell 命令具有和你本机账号一样的权限。配置权限策略时：**自动放行**只读命令（`git status`、`git diff`、`ls`、`rg`、`./mvnw test`），**必须人工审批**写操作或危险命令（`rm -rf`、`git reset --hard`、`git push --force`、删表 SQL、`curl` 外传文件）。切勿在宿主机裸跑时给 `--dangerously-skip-permissions`（YOLO 模式）处理生产凭证——需要全自动跑无人值守流水线时，放进**隔离 Docker 容器或 CI Runner 沙箱**并挂载最小权限仓库副本。
- **防模型「糊弄」测试**：在 `AGENTS.md` 和提示词里明确禁止「删除断言、放宽校验逻辑、修改测试预期来迎合错误代码」。人类 Review PR 时重点看 diff 里**测试文件的改动方向**——如果实现代码没改几行却删了三个断言，立刻打回。

把这套方法用于你自己的 GIS + AI 项目（见 [AI+GIS 创新项目实战](/projects/ai-gis-agent)），相比纯手写能大幅提速，同时代码质量可控、架构不跑偏。

相关自测题见 [进阶 RAG、Spring AI 与生产级 Agent 专题](/interview/frontend-ai/ai-rag-java-prod-plus) 与 [AI 应用与 Agent 高频面试题](/interview/frontend-ai/ai-agent)。
