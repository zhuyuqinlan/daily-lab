# Swagger

## 学习目标
- 集成 springdoc-openapi 并访问 /v3/api-docs 与 /swagger-ui.html
- 用 @Tag/@Operation/@Parameter/@ApiResponse 描述 Controller
- 用 @Schema 描述 DTO 字段（示例值、约束、必填），让文档即契约
- 配置文档分组（GroupedOpenApi）与全局信息（标题、版本、联系人）
- 为文档添加 Bearer 认证定义（SecurityScheme）并在 UI 中调试
- 通过配置项控制文档开关与排序，理解生产关闭策略
