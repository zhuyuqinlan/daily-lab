# 类型系统

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

JS 的类型系统以"动态+弱类型+七原语"著称，== 的隐式转换与 NaN 的怪癖是无数 bug 的源头。理解类型判断（typeof/instanceof/Object.prototype.toString）与显式转换，是写出可预期代码的第一步。

## 目标
完成本任务后，你将能够：
- 准确判断任意值的类型（七原语+对象细分）
- 解释 == 与 === 的差异并养成 === 习惯
- 掌握显式转换（Number/String/Boolean/parseInt）与常见陷阱
- 记录 JS 类型的经典怪癖

## 功能需求
1. **类型判断实验（labs/types.html，console 输出）**
   - typeof 的 8 种返回（含 typeof null === "object" 与 typeof function）；instanceof 与 Array.isArray 的分工
   - Object.prototype.toString.call 的精确判断实现 `getType(value)`
2. **== 陷阱实验**
   - 经典对照表复现：null==undefined、0==''、'1'==1、NaN!==NaN、[]==false——逐条解释转换规则
3. **显式转换实践**
   - 实现 `parsePort(input)`：字符串→合法端口数字（NaN/越界处理）；`formatGrams(n)`：数字→"500 克"（toFixed 的精度问题记录）
   - 隐式转换事故复现：`'5' + 3` 与 `'5' - 3`
4. **怪癖清单（type-quirks.md）**
   - NaN/±0/0.1+0.2/undefined vs null 的区别与检测方法，每条附代码证据

## 输入
- 无外部依赖，纯浏览器 console 或页面按钮触发

## 输出
- 实验页面、函数实现、怪癖清单

## 约束
1. 全部结论以 console 实际输出为证据（粘贴）
2. 业务代码强制 ===（本任务实现中体现）
3. parsePort 不得使用隐式转换捷径（显式处理每个失败分支）

## 性能要求
- 无特殊性能要求

## 异常情况
- typeof null 的历史包袱解释
- parseInt 不带进基参数的案例（"08" 在旧环境）
- Number('') === 0 的空串陷阱

## 验收标准
1. getType 对 12 种值的判断全部正确
2. == 对照表逐条有输出证据与解释
3. 两个函数实现健壮（边界全处理）
4. 怪癖清单五条齐备
5. === 纪律执行（代码审查自查）

## 测试要求
1. getType 断言矩阵
2. parsePort 边界（空/负/超大/非数字）
3. 浮点精度案例

## 交付要求
1. `labs/types.html` + js 文件
2. `type-quirks.md`
3. 输出证据粘贴

## 提示
- 记住口诀："typeof 六个半"——七原语里 null 被历史错判成 object，数组也是 object
- NaN 是唯一不等于自己的值：`x !== x` 就是isNaN 的土办法
- == 的转换规则可以背，但更好的选择是永远 ===——把选择题变成不需要做的题
- 浮点陷阱（0.1+0.2!==0.3）根源是 IEEE754：钱用分（整数）、展示用 toFixed，两招保平安
