# 异常处理

## 学习目标
- 用 @RestControllerAdvice + @ExceptionHandler 建立全局异常翻译层
- 设计业务异常基类（带错误码）与若干子类，实现异常到 HTTP 状态码/错误码的映射
- 处理框架异常：404（NoResourceFoundException）、405、415、400（校验与消息转换）
- 自定义 ErrorController 替换默认 /error 白板响应
- 区分可预期异常（记 WARN 不打堆栈）与未知异常（记 ERROR 全堆栈）
- 说明 @Order 对多个 @ControllerAdvice 的选择顺序影响
