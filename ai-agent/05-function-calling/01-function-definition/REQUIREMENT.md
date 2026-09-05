# 函数定义

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

04 阶段的工具定义面向"能力注册"，本任务从 Function Calling 的执行契约出发：定义即接口——Python 类型注解、运行时校验、文档生成三位一体。目标是用 dataclass/TypedDict 建立强类型的函数定义体系，让"定义错误"在启动期而非调用期暴露。

## 目标

完成本任务后，你将能够：
- 用 dataclass 定义函数的参数与返回类型
- 启动期完成定义自检（类型/必填/默认值一致性）
- 生成面向模型的函数规格与面向人的文档
- 验证定义错误的前移检测效果

## 功能需求

1. **类型化定义（funcdef.py）**
   - `@function_def` 装饰器：从 dataclass 参数模型与返回模型生成定义
   - 定义对象：FuncDef{name, description, input_model, output_model, timeout, tags}
   - `to_model_spec()`（模型侧）/`to_doc()`（人侧 markdown）双视图
2. **启动期自检（defcheck.py）**
   - input/output 模型合法（pydantic 校验）、description 非空、timeout 合理范围、名称规范（snake_case）
   - `validate_all(registry)` 启动跑一遍，任何定义错误直接拒绝启动（fail-fast）
3. **规范一致性实验（funcdef-lab.md）**
   - 同一函数三种定义方式：手写 dict schema / 装饰器自动 / dataclass 模型——描述完整性与错误暴露时机对比
   - 故意注入四类定义错误（缺描述/类型错/超时越界/命名违规）：手写法运行期才炸 vs 装饰器启动期拦截
4. **文档生成**
   - 从注册表生成函数目录 markdown（含参数表/示例），与 04-08 目录规范衔接

## 输入

- 6 个业务函数（订单/物流/知识库等，复用 04 场景）
- 定义错误注入配置

## 输出

- funcdef 体系、自检器、双视图生成、实验报告

## 约束

1. Python 3.10+，pydantic v2
2. to_model_spec 输出兼容 OpenAI tools 格式（与 04-01 交叉验证）
3. 自检在 import/注册阶段执行，不允许延迟到首调

## 性能要求

- 注册+自检 20 个函数 ≤50ms

## 异常情况

- dataclass 含未注解字段：定义错误拦截
- output_model 与函数实际返回类型不匹配：调用期断言 + 启动期提示
- 重名/命名违规的拦截清单

## 验收标准

1. 装饰器从 dataclass 生成定义正确
2. 四类定义错误全部在启动期被拦截（实验证据）
3. 双视图输出正确且模型侧与 04 格式互通
4. 文档目录自动生成可用
5. 三方式对比结论清晰

## 测试要求

1. 各类型注解的生成用例
2. 自检器对四类错误的捕获
3. 运行期返回类型断言

## 交付要求

1. `funcdef.py`、`defcheck.py`
2. `funcdef-lab.md`、自动生成文档
3. `test_funcdef.py`

## 提示

- 定义前移检测的收益巨大：启动炸一次，好过线上炸一百次
- dataclass 即契约：参数变更时模型提示、校验、文档自动同步——单一事实源
- output_model 的运行期断言是"说好的返回类型"的兑现检查
- 与 04-01 的关系：那节学"怎么写好描述"，这节学"怎么让定义工程化"
