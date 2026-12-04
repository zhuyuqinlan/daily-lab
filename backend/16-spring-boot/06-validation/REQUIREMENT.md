# 参数校验

## 学习目标
- 引入 spring-boot-starter-validation 并在 @RequestBody/@RequestParam/@PathVariable 上启用校验
- 熟练使用 @NotNull/@NotBlank/@Size/@Min/@Max/@Past/@Pattern/@Positive 等内置注解
- 实现分组校验（Create 与 Update 两组约束不同）
- 实现自定义校验注解（类级与方法级）与跨字段校验
- 自定义 400 错误响应结构（本任务内允许一个局部 @ExceptionHandler，全局方案在 07 任务展开）
- 校验 List<DTO> 批量请求体（@Valid 容器元素校验）
