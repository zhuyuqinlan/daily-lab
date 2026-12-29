// Java 方向面试题库数据（ESM）
// 导出命名常量 sets：题库对象数组，每个元素包含 slug、title、category、description、questions。
// questions 元素结构：{ id, question, tags, difficulty, answer(Markdown 模板字符串), relatedPointIds, relatedDocs }

export const sets = [
  {
    slug: 'java-basic-collection',
    title: 'Java 基础、集合与并发八股',
    category: 'java',
    description: '覆盖 Java 基础语法、字符串与泛型、List/HashMap/ConcurrentHashMap 源码、JMM、锁升级、CAS、AQS 与线程池的高频面试题。',
    questions: [
      {
        id: 'java-equals-hashcode-01',
        question: '==、equals 与 hashCode 的区别和契约是什么？为什么重写 equals 必须重写 hashCode？',
        tags: ['equals', 'hashCode', 'Java 基础'],
        difficulty: '基础',
        answer: `### 参考答案
- \`==\` 对基本类型比较值，对引用类型比较内存地址；\`equals\` 默认实现（Object）也是比较地址，子类通常重写为按内容比较。
- \`hashCode\` 返回对象哈希值，用于哈希表快速定位桶，约定：equals 相等则 hashCode 必须相等；hashCode 相等不代表 equals 相等。
- 只重写 equals 不重写 hashCode 会破坏哈希契约：两个逻辑相等的对象可能落入不同桶，导致 HashMap、HashSet 中查不到或重复存入。
- equals 还需满足自反性、对称性、传递性、一致性和对 null 返回 false。

### 原理剖析
HashMap 等哈希容器先用 hashCode 计算桶下标，再在桶内用 equals（或引用相等）判断键是否相同。如果自定义对象只按 id 重写 equals，而 hashCode 沿用 Object 的地址哈希，同一个业务键 new 出两个实例后哈希值不同，会被放进不同桶：get 时找不到第一次 put 的 value，Set 里也会混入“相等”的两个元素。相反，不同对象允许哈希碰撞，所以 equals 仍是最终判等依据。另外，作为哈希键的对象放入容器后，参与 equals/hashCode 的字段不可再修改，否则哈希定位会失效。

### 代码示例
\`\`\`java
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class EqualsHashDemo {
    static class User {
        private final long id;
        User(long id) { this.id = id; }
        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof User)) return false;
            return id == ((User) o).id;
        }
        @Override public int hashCode() { return Objects.hash(id); }
    }

    public static void main(String[] args) {
        System.out.println("abc" == "abc");        // true，同一常量池引用
        System.out.println(new String("a") == new String("a")); // false，比较地址
        Set<User> set = new HashSet<>();
        set.add(new User(1L));
        // 若不重写 hashCode，这里 size 会变成 2；重写后正确去重为 1
        System.out.println("contains=" + set.contains(new User(1L)) + ", size=" + set.size()); // true, 1
    }
}
\`\`\`

### 面试加分项
可补充 IDE/record 自动生成 equals 与 hashCode 的规则，以及 Lombok \`@Data\` 在继承场景下对称性被破坏的问题。`,
        relatedPointIds: ['java-syntax-oop', 'java-hashmap'],
        relatedDocs: [
          { text: '阅读：Java 核心笔记-面向对象', link: '/java/core#语法与面向对象' },
          { text: '阅读：HashMap 详解', link: '/java/core#hashmap' }
        ]
      },
      {
        id: 'java-string-immutable-01',
        question: 'String 为什么设计为不可变？String 常量池、StringBuilder 与 StringBuffer 有何区别？',
        tags: ['String', '字符串常量池', '不可变'],
        difficulty: '基础',
        answer: `### 参考答案
- String 不可变指内容一旦创建不能修改，其底层 byte[]（JDK 9+，此前为 char[]）被 final 修饰，类本身也是 final，外部只能拿到新字符串副本或新对象。
- 好处：安全（文件路径、URL、类加载名不被篡改）、哈希缓存（String 缓存 hash 值，适合 Map key）、线程安全、支持字符串常量池复用。
- 常量池在堆中（JDK 7+），\`new String("abc")\` 会先在常量池找/建 "abc" 引用，再在堆中新建一个 String 对象；字面量直接指向常量池。
- StringBuilder 可变、非线程安全、速度快；StringBuffer 方法加 synchronized，线程安全但性能较差，日常拼接首选 StringBuilder。

### 原理剖析
不可变本质是通过私有化内部数组、不暴露修改方法、构造函数防御性拷贝以及禁止继承来实现的。\`substring\`、\`concat\`、\`+\` 都会生成新 String（JDK 7u6 之后 substring 不再共享原数组，避免内存泄漏）。编译期常量拼接如 \`"a" + "b"\` 会被 javac 折叠为常量池中的 "ab"；但运行期变量拼接在 JDK 9+ 使用 invokedynamic（StringConcatFactory）生成高效拼接字节码，循环里仍应显式使用 StringBuilder 避免反复分配。String.intern() 会把堆中对象对应引用放入常量池，JDK 7 起常量池存放的是引用而非完整对象拷贝。

### 代码示例
\`\`\`java
public class StringDemo {
    public static void main(String[] args) {
        String a = "hello";
        String b = "hello";
        String c = new String("hello");
        System.out.println(a == b);              // true，共享常量池引用
        System.out.println(a == c);              // false，堆中新对象
        System.out.println(a == c.intern());     // true，intern 返回常量池引用

        String s = "start";
        for (int i = 0; i < 3; i++) {
            s = s + i; // 循环产生多个临时 String
        }
        StringBuilder sb = new StringBuilder(32); // 可预估容量减少扩容
        sb.append("start").append(1).append(2);
        System.out.println(sb.toString());
    }
}
\`\`\`

### 面试加分项
可补充 JDK 9 引入紧凑字符串（Compact Strings）：当字符均为 Latin-1 时用 byte[] 单字节存储，节省约一半内存。`,
        relatedPointIds: ['java-syntax-oop', 'jvm-memory-gc'],
        relatedDocs: [
          { text: '阅读：Java 核心笔记-语法与面向对象', link: '/java/core#语法与面向对象' }
        ]
      },
      {
        id: 'java-generics-pecs-01',
        question: 'Java 泛型擦除机制是什么？什么是 PECS 原则，List<? extends T> 与 List<? super T> 区别？',
        tags: ['泛型擦除', 'PECS', '通配符'],
        difficulty: '高频',
        answer: `### 参考答案
- Java 泛型主要是编译期语法糖，编译后类型参数大多被擦除为 Object 或上界类型，并在必要时插入强制类型转换；因此运行期不能 \`new T()\`、不能 \`instanceof List<String>\`。
- PECS：Producer Extends，生产者（数据来源，只往外读）用 \`? extends T\`；Consumer Super，消费者（写入目标，只往里装）用 \`? super T\`。
- \`List<? extends Number>\`：元素肯定是 Number（或其子类），可以安全读为 Number；但不能 add（除 null），因为编译器不知道具体是 Integer 还是 Double 列表。
- \`List<? super Integer>\`：元素是 Integer 的某个父类型列表（如 List<Number>、List<Object>），可以安全 add Integer 及其子类；读取时只能按 Object 接收。
- 泛型具有不变性：\`List<Integer>\` 不是 \`List<Number>\` 的子类型，通配符就是为了表达这种协变/逆变关系。

### 原理剖析
编译器擦除泛型后，为保证类型安全会在字节码中生成 bridge 方法并插入 checkcast。PECS 的底层逻辑是“类型承诺”：extends 上限把承诺限定为“最多是什么”，读出来一定兼容 T，但写进去的元素类型不确定；super 下限承诺“至少是什么的父类”，任何 T 或其子类都能安全放入，但取出来只能是公共父类 Object。数组协变（String[] 是 Object[] 子类）在运行期可能抛 ArrayStoreException，而 List 通过泛型不变性和通配符写限制在编译期就堵住了这个问题。此外 bridge 方法、反射 getGenericSuperclass 可部分获取泛型元数据。

### 代码示例
\`\`\`java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class PecsDemo {
    static double sum(List<? extends Number> src) { // Producer
        double s = 0;
        for (Number n : src) s += n.doubleValue();
        // src.add(1); // 编译错误！不知道列表具体元素类型
        return s;
    }

    static void fill(List<? super Integer> dest) { // Consumer
        dest.add(1);
        dest.add(2);
        Object first = dest.get(0); // 读取只能当 Object
    }

    public static void main(String[] args) {
        List<Integer> ints = new ArrayList<>(Arrays.asList(1, 2));
        List<Number> nums = new ArrayList<>();
        System.out.println(sum(ints));
        fill(nums); // List<Number> 是 Integer 的父类型列表，合法
        // List<Integer> list = new ArrayList<Number>(); // 编译错误：泛型不变
    }
}
\`\`\``,
        relatedPointIds: ['java-exception-generics'],
        relatedDocs: [
          { text: '阅读：异常、泛型与反射', link: '/java/core#异常泛型与反射' }
        ]
      },
      {
        id: 'java-arraylist-grow-01',
        question: 'ArrayList 的扩容机制（默认容量、1.5 倍扩容、懒初始化）与 fail-fast 机制原理是什么？',
        tags: ['ArrayList', '扩容机制', 'fail-fast'],
        difficulty: '高频',
        answer: `### 参考答案
- JDK 8+ 无参构造默认先给空数组 \`DEFAULTCAPACITY_EMPTY_ELEMENTDATA\`，首次 add 时才分配默认容量 10（懒初始化，避免只 new 不用造成浪费）。
- 容量不足时 \`grow\` 扩容为旧容量的 1.5 倍：\`newCapacity = oldCapacity + (oldCapacity >> 1)\`，再通过 \`Arrays.copyOf\` 迁移数据；若指定容量构造，首次即按指定容量分配。
- 1.5 倍而非 2 倍：频繁扩容时旧数组内存更容易被后续复用回收，且时间均摊后单次插入复杂度仍为 O(1)。
- fail-fast：遍历过程中若结构性修改次数 \`modCount\` 与迭代器期望的 \`expectedModCount\` 不一致，立即抛出 ConcurrentModificationException。
- fail-fast 是错误尽早暴露机制，不是线程安全保证；并发修改检查同样基于 modCount，多线程环境下仍可能漏检。

### 原理剖析
ArrayList 基于连续数组实现，支持 O(1) 随机访问和尾部摊还 O(1) 插入，中间插入删除需 System.arraycopy 移动元素，代价 O(n)。扩容时 1.5 倍是空间浪费与时间开销的平衡点：若增长因子大于 2（含 2），新分配块大小会超过此前所有旧块之和，旧块无法通过复用合并，内存碎片压力增大。modCount 在 add、remove、clear、addAll 等改变元素数量或结构的方法中自增；ArrayList.Itr 在 next/hasNext/remove 前检查 expectedModCount。注意 for-each 底层就是 Iterator，因此在增强 for 中 list.remove 会触发 CME，而迭代器自身的 remove() 会同步修正 expectedModCount。多线程并发写时建议用 CopyOnWriteArrayList（写时复制、快照迭代不抛 CME）或外部加锁。

### 代码示例
\`\`\`java
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

public class ArrayListGrowDemo {
    // 简化模拟 JDK ArrayList 扩容与 modCount 核心逻辑
    static class SimpleList {
        private Object[] elementData = new Object[0];
        private int size;
        private int modCount;
        void add(Object e) {
            if (size == elementData.length) grow(size + 1);
            elementData[size++] = e;
            modCount++;
        }
        private void grow(int minCapacity) {
            int oldCap = elementData.length;
            int newCap = (oldCap == 0) ? 10 : oldCap + (oldCap >> 1);
            if (newCap < minCapacity) newCap = minCapacity;
            Object[] next = new Object[newCap];
            System.arraycopy(elementData, 0, next, 0, size);
            elementData = next;
        }
    }

    public static void main(String[] args) {
        List<String> list = new ArrayList<>();
        list.add("A");
        Iterator<String> it = list.iterator();
        list.add("B"); // modCount 改变
        try {
            it.next(); // 触发 checkForComodification
        } catch (Exception ex) {
            System.out.println(ex.getClass().getSimpleName());
        }
    }
}
\`\`\``,
        relatedPointIds: ['java-collection-list', 'ds-array-list-hash'],
        relatedDocs: [
          { text: '阅读：集合框架', link: '/java/core#集合框架' }
        ]
      },
      {
        id: 'java-hashmap-put-01',
        question: 'HashMap 底层结构、put 流程、为什么容量是 2 的幂、负载因子 0.75 的原因？',
        tags: ['HashMap', '哈希扰动', '负载因子'],
        difficulty: '高频',
        answer: `### 参考答案
- JDK 8 HashMap 底层为 \`Node<K,V>[] table\` 数组 + 链表 + 红黑树；put 先算扰动 hash，再定位桶下标 \`(n - 1) & hash\`。
- 桶为空直接放入；桶不为空则遍历链表/树：key 引用相同或 equals 相等则覆盖 value，否则尾插到链表末尾（JDK 8 为尾插，JDK 7 为头插）。插入后若节点数超过 \`容量 * 负载因子\` 触发 resize 扩容为 2 倍。
- 容量取 2 的幂：此时 \`n - 1\` 二进制低位全为 1，\`(n-1) & hash\` 等价于 \`hash % n\`，避免取模开销，同时保证扩容后元素要么留在原下标、要么移动“原下标 + 旧容量”，哈希分布更均匀。
- 负载因子 0.75 是空间利用率与哈希碰撞（查询耗时）的折中：太高碰撞多链表变长，太低数组稀疏浪费内存且频繁扩容。

### 原理剖析
哈希扰动函数为 \`(h = key.hashCode()) ^ (h >>> 16)\`，目的是把 hashCode 高 16 位的特征混入低 16 位：因为桶下标只取低位，若 hashCode 高位差异大而低位相同，高位置不参与计算就会导致大量碰撞。putVal 源码还会检查是否需要树化（binCount >= TREEIFY_THRESHOLD - 1 时调用 treeifyBin，树化还要求容量 >= 64）。resize 采用 2 倍扩容，桶内链表拆分为低位链（e.hash & oldCap == 0，留在原 j 下标）和高位链（e.hash & oldCap != 0，放到 j + oldCap），无需重新对每个元素算 hash，且 JDK 8 保持桶内相对顺序，规避了 JDK 7 头插并发扩容成环问题（注意：JDK 8 并发 put 本身仍不安全，可能丢数据）。0.75 对应泊松分布下桶内出现 8 个节点概率仅约 0.00000006。

### 代码示例
\`\`\`java
public class HashMapCalcDemo {
    static int hash(Object key) {
        int h;
        return (key == null) ? 0 : (h = key.hashCode()) ^ (h >>> 16);
    }
    static int indexFor(Object key, int capacity) {
        return (capacity - 1) & hash(key);
    }
    public static void main(String[] args) {
        String key = "interview";
        int h = hash(key);
        System.out.println("扰动后 hash = " + h);
        System.out.println("容量16下标 = " + indexFor(key, 16));
        // 模拟扩容拆分：oldCap=16 时看第 5 位是否为 1
        int oldCap = 16, newIdx = indexFor(key, oldCap * 2);
        System.out.println("32下标 = " + newIdx + ", 是否高位移动 = " + ((h & oldCap) != 0));
    }
}
\`\`\``,
        relatedPointIds: ['java-hashmap', 'java-collection-map', 'ds-array-list-hash'],
        relatedDocs: [
          { text: '阅读：HashMap 源码笔记', link: '/java/core#hashmap' }
        ]
      },
      {
        id: 'java-hashmap-treeify-01',
        question: 'HashMap 链表转红黑树的条件（8 与 64）和退化条件（6）是什么？为什么容量小于 64 时不直接树化？',
        tags: ['HashMap', '红黑树', '树化阈值'],
        difficulty: '高频',
        answer: `### 参考答案
- 链表长度达到 8（插入新节点后桶内节点数 >= 8）时尝试树化，但还必须满足数组容量 >= 64（MIN_TREEIFY_CAPACITY）；若容量 < 64，优先 resize 扩容而不是树化。
- 树转回链表的阈值是 6（UNTREEIFY_THRESHOLD），在 resize 拆分或删除后桶内节点数 <= 6 时退化为普通链表。
- 8 与 6 之间留出缓冲区（7 时既不树化也不退化），避免节点数在阈值附近反复增删时链表和红黑树频繁互相转换，产生抖动开销。
- 红黑树查找复杂度 O(log n)，优于链表 O(n)，但节点对象（TreeNode）占用内存更大、旋转维护成本高，因此只在哈希严重碰撞且扩容无效时才树化。

### 原理剖析
理想哈希均匀分布下，负载因子 0.75 时单个桶节点数服从参数约 0.5 的泊松分布，出现 8 个节点的概率约 0.00000006，极其罕见。一旦桶内达到 8 个节点，通常说明 key 的 hashCode 实现较差（如恒定值或低位规律），或者遭遇恶意哈希碰撞攻击（Hash DoS）。此时直接扩容可能依然把大量冲突 key 聚到同一个桶（例如 hashCode 只差高位），而扩容容量翻倍能同时降低负载并有机会重新散列其他节点，成本比维护多棵红黑树更低，所以容量 < 64 时优先扩容。另外红黑树节点在链表/树转换时涉及双向链表指针结构调整（TreeNode 继承 LinkedHashMap.Entry 保留 prev/next），在桶极小时性能收益不足以抵消常数开销。

### 代码示例
\`\`\`java
// 模拟 put 后判断树化与退化的简化逻辑
public class TreeifyRuleDemo {
    static final int TREEIFY_THRESHOLD = 8;
    static final int MIN_TREEIFY_CAPACITY = 64;
    static final int UNTREEIFY_THRESHOLD = 6;

    static String decideAfterInsert(int binSize, int capacity) {
        if (binSize >= TREEIFY_THRESHOLD) {
            if (capacity < MIN_TREEIFY_CAPACITY) return "优先 resize 扩容到 " + (capacity * 2);
            return "树化为红黑树 (TreeNode)";
        }
        return "保持链表";
    }

    static String afterRemoveOrSplit(int binSize, boolean alreadyTree) {
        if (alreadyTree && binSize <= UNTREEIFY_THRESHOLD) return "退化为链表";
        return "维持当前结构";
    }

    public static void main(String[] args) {
        System.out.println(decideAfterInsert(8, 16)); // 优先 resize 扩容到 32
        System.out.println(decideAfterInsert(8, 64)); // 树化为红黑树
        System.out.println(afterRemoveOrSplit(6, true)); // 退化为链表
    }
}
\`\`\``,
        relatedPointIds: ['java-hashmap', 'ds-tree-stack-queue'],
        relatedDocs: [
          { text: '阅读：HashMap 与红黑树', link: '/java/core#hashmap' }
        ]
      },
      {
        id: 'java-concurrenthashmap-01',
        question: 'JDK 7 与 JDK 8 ConcurrentHashMap 实现原理有何区别（Segment 分段锁 vs CAS+synchronized 桶级锁）？size 如何计算？',
        tags: ['ConcurrentHashMap', '分段锁', 'CAS'],
        difficulty: '高频',
        answer: `### 参考答案
- JDK 7：继承 ReentrantLock 思路的 Segment 数组（默认并发度 16），每个 Segment 内部维护一张 HashEntry 小表，写操作锁单个 Segment，最多支持 16 个写线程并发；定位元素需两次哈希（先 Segment 再桶）。
- JDK 8：放弃 Segment，结构与 HashMap 一致为 Node 数组 + 链表 + 红黑树；桶为空时用 CAS 无锁插入首节点，桶非空时对首节点加 synchronized 同步块，锁粒度细化到单个桶。
- JDK 8 支持并发扩容：多线程通过协助转移（ForwardingNode）一起搬运桶数据，配合 sizeCtl 控制扩容状态，吞吐量远高于 JDK 7。
- size() 不直接加锁遍历统计，而是维护 volatile 的 baseCount 与 CounterCell[] 计数桶（思想同 LongAdder）：线程先 CAS 改 baseCount，冲突则落到各自 CounterCell 分散热点；size() 返回累加结果（并发写期间是近似值，精确统计用 mappingCount）。

### 原理剖析
JDK 7 Segment 锁粒度受限于 Segment 数（默认 16），且 Segment 继承 ReentrantLock 带来额外内存开销和两次哈希定位成本。JDK 8 把 synchronized 锁在桶首节点上，由于 HotSpot 对 synchronized 有偏向锁/轻量级锁优化，低竞争下成本极低，而高竞争时锁对象只覆盖单个桶，不同桶完全并行。读操作 get 全程不加锁，通过 volatile 的 Node.val 和 Node.next 保证可见性。并发扩容时，遇到桶首节点 hash 为 MOVED（-1）表示该桶已迁移为 ForwardingNode，其他读线程可直接到 nextTable 查找，写线程会协助迁移（helpTransfer），避免单线程扩容阻塞所有写者。计数方面，高并发下频繁 CAS 同一个 baseCount 失败率高，因此在多次重试失败后初始化 CounterCell 数组分散竞争。

### 代码示例
\`\`\`java
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;

public class ChmDemo {
    public static void main(String[] args) throws Exception {
        ConcurrentHashMap<String, Integer> map = new ConcurrentHashMap<>();
        int threads = 8, perThread = 10000;
        CountDownLatch latch = new CountDownLatch(threads);
        for (int t = 0; t < threads; t++) {
            new Thread(() -> {
                try {
                    for (int i = 0; i < perThread; i++) {
                        // putIfAbsent 原子语义；merge 内部用 CAS/synchronized 保证原子累加
                        map.merge("k", 1, Integer::sum);
                    }
                } finally { latch.countDown(); }
            }).start();
        }
        latch.await();
        System.out.println(map.get("k")); // 80000
        System.out.println(map.size());
    }
}
\`\`\``,
        relatedPointIds: ['java-hashmap', 'java-collection-map', 'concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：ConcurrentHashMap 笔记', link: '/java/core#concurrentmap' }
        ]
      },
      {
        id: 'java-jmm-volatile-01',
        question: 'JMM 内存模型与 volatile 原理是什么？为什么 volatile 保证可见性和禁止重排却不能保证原子性？',
        tags: ['JMM', 'volatile', 'DCL 单例'],
        difficulty: '高频',
        answer: `### 参考答案
- JMM（Java 内存模型）抽象了主内存与线程工作内存（本地内存/缓存）：线程操作变量先读写工作内存，线程间可见性需通过主内存同步保证。
- volatile 提供两个核心语义：可见性（写立即刷新到主内存并使其他线程缓存失效，读直接从主内存读）和有序性（禁止特定指令重排序）。
- volatile 不保证原子性：像 i++（读-改-写三步）这种复合操作，多个线程可能同时读到旧值各自加一后写回，产生丢失更新，需用 synchronized 或 AtomicInteger（CAS）。
- 典型用途：状态标志位、一次性安全发布（DCL 单例中防止实例未初始化完成就被其他线程看到）。

### 原理剖析
在硬件层面，volatile 写会插入 StoreStore + StoreLoad 屏障，volatile 读会插入 LoadLoad + LoadStore 屏障（HotSpot 通常在 volatile 写后通过 lock 前缀指令或内存屏障实现 StoreLoad），迫使 CPU 将写缓冲刷入缓存/内存并使其他核缓存行失效（MESI 协议）。DCL 单例如果不加 volatile，问题出在 \`instance = new Singleton()\` 并非单条指令，而是：1) 分配内存空间；2) 调用构造方法初始化对象；3) 把引用指向内存地址。若 2 和 3 重排为 1->3->2，线程 B 在外层 if (instance != null) 判断为非空，直接返回了一个尚未执行构造器的“半初始化对象”。加 volatile 后禁止步骤 3 重排到步骤 2 之前（写屏障约束），并保证引用写入对其他线程立即可见。

### 代码示例
\`\`\`java
public class VolatileDemo {
    // DCL 双重检查单例：volatile 禁止 new 指令重排并保证可见性
    private static volatile VolatileDemo instance;
    private VolatileDemo() {}

    public static VolatileDemo getInstance() {
        if (instance == null) {                 // 第一次检查（无锁快速路径）
            synchronized (VolatileDemo.class) {
                if (instance == null) {         // 第二次检查防止重复创建
                    instance = new VolatileDemo();
                }
            }
        }
        return instance;
    }

    // 反例：volatile 不能保证 i++ 原子性，多线程累加结果会小于预期
    volatile int count = 0;
    void increment() { count++; }
}
\`\`\``,
        relatedPointIds: ['concurrent-jmm-volatile'],
        relatedDocs: [
          { text: '阅读：JMM 与并发基础', link: '/java/jvm-concurrency#jmm' }
        ]
      },
      {
        id: 'java-synchronized-lock-01',
        question: 'synchronized 锁升级过程（无锁→偏向→轻量级→重量级）与 Mark Word 的关系？和 ReentrantLock 有何对比？',
        tags: ['synchronized', '锁升级', 'ReentrantLock'],
        difficulty: '进阶',
        answer: `### 参考答案
- 对象头中的 Mark Word 存储锁状态、哈希码、GC 分代年龄及偏向线程 ID；synchronized 锁信息就记录在对象头与线程栈帧的锁记录（Lock Record）中。
- 升级流程：无锁 → 偏向锁（Mark Word 记录偏向线程 ID，同一线程重入只需检查标记，几乎零成本）→ 轻量级锁（出现竞争撤销偏向，线程在栈帧建 Lock Record 并 CAS 把对象头指针指向锁记录，自旋等待）→ 重量级锁（自旋失败或竞争激烈，膨胀为 ObjectMonitor，未抢到锁的线程进入阻塞队列 _EntryList 挂起，涉及用户态/内核态切换）。
- 注意：JDK 15+ 默认禁用偏向锁（JEP 374），JDK 18+ 默认彻底废弃偏向锁，轻量级锁路径更重要；锁只能升级不能降级（HotSpot 通常不会在运行期主动降级，除 GC 等安全点特定清理）。
- 与 ReentrantLock 对比：synchronized 是 JVM 内置关键字、自动释放锁、非公平、可中断性弱；ReentrantLock 是 API 层 Lock，基于 AQS，支持公平锁、可中断 lockInterruptibly、超时 tryLock、多条件 Condition 及手动 lock/unlock（必须放 finally）。

### 原理剖析
偏向锁假设无竞争，只在第一次进入同步块时通过 CAS 将线程 ID 写入 Mark Word，退出时不释放标记；一旦其他线程尝试进入，触发撤销偏向（需要安全点暂停）并膨胀。轻量级锁适合“锁持有时间短、线程交替执行”的场景，通过 CAS 交换 Mark Word 与 Displaced Mark Word 实现，若 CAS 失败说明已有其他线程持锁或正在膨胀，会自旋若干次后升级为重量级锁。重量级锁依赖 ObjectMonitor 的 cxq（候选队列）、EntryList、OnDeck 与 WaitSet 结构实现线程挂起与唤醒。ReentrantLock 默认非公平可减少唤醒切换开销，它的 lock() 只是将未抢到锁的线程放入 AQS 队列挂起，支持读写分离的 ReentrantReadWriteLock。

### 代码示例
\`\`\`java
import java.util.concurrent.locks.ReentrantLock;

public class LockCompareDemo {
    private final Object monitor = new Object();
    private final ReentrantLock lock = new ReentrantLock(true); // true = 公平锁
    private final ConditionHolder holder = new ConditionHolder();

    public void syncMethod() {
        synchronized (monitor) { // JVM 自动 monitorenter / monitorexit
            // 临界区代码，异常时 JVM 也会自动释放 monitor
        }
    }

    public void lockMethod() {
        lock.lock();
        try {
            // 可配合 lock.tryLock(100, TimeUnit.MILLISECONDS) 避免永久等待
        } finally {
            lock.unlock(); // 必须释放，否则死锁
        }
    }

    static class ConditionHolder {
        final ReentrantLock l = new ReentrantLock();
        final java.util.concurrent.locks.Condition notEmpty = l.newCondition();
        void awaitNotEmpty() throws InterruptedException {
            l.lock();
            try { notEmpty.await(); } finally { l.unlock(); }
        }
    }
}
\`\`\``,
        relatedPointIds: ['concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：锁与并发工具', link: '/java/jvm-concurrency#lock' }
        ]
      },
      {
        id: 'java-cas-aba-01',
        question: 'CAS 原理是什么？什么是 ABA 问题，如何用 AtomicStampedReference 解决？',
        tags: ['CAS', 'ABA', 'AtomicStampedReference'],
        difficulty: '高频',
        answer: `### 参考答案
- CAS（Compare-And-Swap）是一条 CPU 原子指令（x86 上为 lock cmpxchg），包含三个参数：内存地址 V、期望值 E、新值 N；仅当内存当前值等于 E 时才原子更新为 N，否则失败。
- Java 的 AtomicInteger 等类通过 Unsafe（JDK 9+ 内部使用 VarHandle）调用 CAS 并自旋重试，相比 synchronized 避免线程挂起与唤醒开销，适合低中度竞争场景。
- ABA 问题：值从 A 变为 B 又变回 A，CAS 只比较值相等，无法感知中间发生过修改。在并发链表栈中可能引发栈顶指针错误复用、节点丢失等问题。
- 解决方案：给共享变量附加单调递增的版本号/时间戳，每次修改版本号 +1。JDK 提供 AtomicStampedReference（封装 int stamp）和 AtomicMarkableReference（只关心是否改过，用 boolean mark）。

### 原理剖析
CAS 自旋在高并发、临界区耗时长时会导致大量 CPU 空转（活锁倾向），因此只适用于计算短、冲突少的场景；热点计数器更适合 LongAdder（分段 Cell 累加分散竞争，最终 sum 汇总）。ABA 的本质是“状态相等不代表状态未变”，尤其在无锁数据结构（如 Treiber Stack）中，被弹出的旧节点内存若被新节点复用且值相同，CAS 成功后链表后半段可能已失效。AtomicStampedReference 把 reference 和 stamp 打包在一个不可变的 Pair 对象中，CAS 比较的是这个 Pair 引用（即同时比较引用和 stamp 两字段），从而实现多变量一致性校验。

### 代码示例
\`\`\`java
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicStampedReference;

public class CasAbaDemo {
    public static void main(String[] args) {
        AtomicInteger atomic = new AtomicInteger(0);
        boolean ok = atomic.compareAndSet(0, 1); // 期望 0，更新为 1
        System.out.println("CAS 结果: " + ok + ", 当前值: " + atomic.get());

        AtomicStampedReference<String> ref = new AtomicStampedReference<>("A", 1);
        int[] stampHolder = new int[1];
        String v = ref.get(stampHolder); // stampHolder[0] = 1
        int stamp = stampHolder[0];

        // 模拟其他线程把值改掉后又改回 "A"，但版本号递增
        ref.compareAndSet("A", "B", stamp, stamp + 1);
        ref.compareAndSet("B", "A", stamp + 1, stamp + 2);

        // 只用引用比较会误判成功，带上旧 stamp 则失败
        boolean success = ref.compareAndSet("A", "C", stamp, stamp + 3);
        System.out.println("带版本号 CAS 是否成功: " + success); // false，识别出 ABA
    }
}
\`\`\``,
        relatedPointIds: ['concurrent-jmm-volatile', 'concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：JMM 与 CAS', link: '/java/jvm-concurrency#jmm' }
        ]
      },
      {
        id: 'java-aqs-latch-01',
        question: 'AQS 核心原理（state + CLH 队列 + CAS）是什么？CountDownLatch、CyclicBarrier、Semaphore 有何区别？',
        tags: ['AQS', 'CountDownLatch', 'CyclicBarrier'],
        difficulty: '进阶',
        answer: `### 参考答案
- AQS（AbstractQueuedSynchronizer）是 JUC 锁与同步器的基石：用 volatile int state 表示同步状态（含义由子类定义，如 ReentrantLock 重入次数、CountDownLatch 剩余计数），用 FIFO 双向 CLH 变体队列管理等待线程节点（Node），入队/出队竞争通过 CAS 完成。
- 获取锁流程：tryAcquire 尝试 CAS 修改 state → 失败则将当前线程包装成 Node 入队（tail CAS 追加）→ 通过 park（LockSupport.park）挂起线程 → 前驱节点释放锁时 unpark 唤醒后继节点重试。
- CountDownLatch：倒计时门闩，初始计数 N，每次 countDown() 使 state-1，await() 阻塞直到 state 为 0；一次性不可复用，常用于“主线程等多个子任务完成”。
- CyclicBarrier：可循环使用的屏障，所有参与线程都到齐后统一放行，支持 barrierAction 回调，可 reset 复用；常用于多线程分阶段并行计算。
- Semaphore：信号量，控制同时访问某资源的许可数量（state 为许可数），acquire 拿许可、release 还许可，常用于限流和资源池保护。

### 原理剖析
AQS 模板方法模式定义了 acquire/release（独占）与 acquireShared/releaseShared（共享）流程，子类只需实现 tryAcquire、tryRelease、tryAcquireShared、tryReleaseShared 等方法。排队节点在入队时通过 CAS 竞争 tail 指针，插入失败使用自旋而不是立即阻塞，减少内核态切换；唤醒时头节点 head 代表当前正在执行的线程，前驱释放锁时把后继节点 unpark。CountDownLatch 内部 Sync 把 count 映射为 state，countDown 调用 releaseShared：当 tryReleaseShared 返回 state==0 时调用 unparkSuccessor 唤醒所有排队共享节点（doReleaseShared 循环传播唤醒）。CyclicBarrier 内部则基于 ReentrantLock + Condition（trip 栅栏），用 parties 记录需到达的线程数、count 记录剩余数，归零时 signalAll 并 generation 代际切换实现复用。

### 代码示例
\`\`\`java
import java.util.concurrent.CountDownLatch;

public class AqsLatchDemo {
    public static void main(String[] args) throws InterruptedException {
        int n = 3;
        CountDownLatch doneLatch = new CountDownLatch(n); // AQS state = 3
        for (int i = 1; i <= n; i++) {
            final int id = i;
            new Thread(() -> {
                try {
                    Thread.sleep(100L * id); // 模拟执行任务
                    System.out.println("任务 " + id + " 完成");
                } catch (InterruptedException ignored) {
                } finally {
                    doneLatch.countDown(); // state 原子减 1
                }
            }).start();
        }
        doneLatch.await(); // 阻塞直至 state == 0
        System.out.println("所有子任务已完成，主线程继续");
    }
}
\`\`\``,
        relatedPointIds: ['concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：AQS 与并发锁', link: '/java/jvm-concurrency#lock' }
        ]
      },
      {
        id: 'java-threadpool-01',
        question: '线程池七大参数、任务提交流程、四种拒绝策略是什么？Executors 默认工厂方法为什么有 OOM 风险？',
        tags: ['线程池', '拒绝策略', 'ThreadPoolExecutor'],
        difficulty: '高频',
        answer: `### 参考答案
- 七大参数：corePoolSize（核心线程数）、maximumPoolSize（最大线程数）、keepAliveTime + unit（非核心空闲线程存活时间）、workQueue（阻塞队列）、threadFactory（线程工厂）、handler（拒绝策略）。
- 提交流程：运行线程数 < corePoolSize 直接创建核心线程执行；达到核心数则将任务放入 workQueue 排队；队列满了且线程数 < maximumPoolSize 创建非核心线程执行；达到 maximumPoolSize 且队列仍满则执行拒绝策略。注意：先建非核心线程的前提是“队列已满”，所以用无界队列时 maximumPoolSize 形同虚设。
- 四种拒绝策略：AbortPolicy（默认，抛 RejectedExecutionException）、CallerRunsPolicy（由调用者线程执行，降低提交速度）、DiscardPolicy（静默丢弃新任务）、DiscardOldestPolicy（丢弃队列最老任务再重试提交）。也可自定义实现 RejectedExecutionHandler 做持久化或告警。
- Executors 风险：newFixedThreadPool / newSingleThreadExecutor 使用 LinkedBlockingQueue 无界队列（Integer.MAX_VALUE），任务积压过多导致 OOM；newCachedThreadPool / newScheduledThreadPool 最大线程数为 Integer.MAX_VALUE，瞬时高并发创建海量线程导致 OOM/栈溢出。生产应手动 new ThreadPoolExecutor 明确参数。

### 原理剖析
线程池内部用 ctl（AtomicInteger）高 3 位存运行状态（RUNNING、SHUTDOWN、STOP 等），低 29 位存 workerCount，通过 CAS 维护，减少状态与计数分开同步的开销。Worker 继承 AQS 并持有 Thread，工作循环 getTask() 从阻塞队列 take/poll 任务：当线程数大于核心数时调用带超时的 poll(keepAliveTime)，超时未取到任务即退出销毁非核心线程。使用无界队列时，maximumPoolSize 失效的原因在于 execute() 判断顺序是“先判断入队 offer()，成功就返回，只有 offer 失败才进入加非核心 Worker 分支”，而无界队列 offer 永远成功。IO 密集型可设更大核心线程（如 CPU 核数/(1-阻塞系数)），CPU 密集型通常设为核数或核数+1。

### 代码示例
\`\`\`java
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

public class ThreadPoolDemo {
    public static void main(String[] args) {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
            4,                                  // 核心线程 4
            8,                                  // 最大线程 8
            60L, TimeUnit.SECONDS,              // 非核心空闲 60s 回收
            new ArrayBlockingQueue<>(100),      // 有界队列，容量 100，防积压 OOM
            r -> { Thread t = new Thread(r, "biz-pool-"); t.setDaemon(false); return t; },
            new ThreadPoolExecutor.CallerRunsPolicy() // 队列满时由提交线程跑，形成背压
        );
        try {
            for (int i = 0; i < 20; i++) {
                final int taskId = i;
                pool.execute(() -> System.out.println("处理任务 " + taskId));
            }
        } finally {
            pool.shutdown(); // 拒绝新任务，等待已提交任务执行完
        }
    }
}
\`\`\``,
        relatedPointIds: ['concurrent-threadpool'],
        relatedDocs: [
          { text: '阅读：线程池详解', link: '/java/jvm-concurrency#pool' }
        ]
      }
    ]
  },
  {
    slug: 'spring-mysql-redis',
    title: 'JVM、Spring、MySQL 与 Redis 八股',
    category: 'java',
    description: '覆盖 JVM 内存与 GC、类加载、Spring IoC/AOP/循环依赖/事务/自动配置、MySQL 索引/MVCC/锁以及 Redis 持久化与缓存一致性。',
    questions: [
      {
        id: 'java-jvm-runtime-01',
        question: 'JVM 运行时数据区如何划分？程序计数器为何不会 OOM？JDK 8 元空间与永久代区别及 OOM 场景？',
        tags: ['JVM 内存', '元空间', 'OOM'],
        difficulty: '高频',
        answer: `### 参考答案
- 线程私有：程序计数器 PC（当前线程执行字节码的行号指示器）、虚拟机栈（栈帧含局部变量表、操作数栈、动态链接、返回地址）、本地方法栈（Native 方法使用）。
- 线程共享：堆（对象实例与数组分配地，GC 主战场）、方法区（类元数据、常量、静态变量等规范概念）。
- 程序计数器是 JVM 规范中唯一不会发生 OutOfMemoryError 的区域：它不分配对象内存，只是固定大小的寄存器/指针槽位，线程切换时恢复执行位置。
- 永久代（PermGen）在 JDK 8 被移除，类元数据改放到本地内存（非 JVM 堆）的元空间（Metaspace）。永久代默认上限小且与堆连续，容易因加载大量类/反射代理/字符串常量而 OOM；元空间默认只受物理内存限制（可设 MaxMetaspaceSize），但动态生成类无节制同样会触发 Metaspace OOM。
- 其他 OOM：堆内存溢出 Java heap space（大集合、缓存无限增长）、栈溢出 StackOverflowError（深递归）或虚拟机栈 OOM（线程过多）、直接内存 Direct buffer memory（Netty/NIO 未释放）。

### 原理剖析
JDK 7 及之前运行时常量池在永久代，JDK 7 已把字符串常量池和静态变量移到堆中，JDK 8 彻底把类元数据（klass 结构）从 JVM 堆剥离到本地内存 Metaspace，每个类加载器对应一块 Metaspace 空间（ClassLoaderData），类卸载条件苛刻（加载它的类加载器需不可达），因此反复动态创建类加载器（如 Groovy 动态脚本、热部署、CGLIB 代理）容易耗尽 Metaspace。栈帧大小在编译期确定，方法调用创建栈帧、返回弹栈；若 -Xss 设置过大，在内存有限的服务器上会限制可创建线程总数。

### 代码示例
\`\`\`bash
# 通过 JVM 参数观察或模拟各区域 OOM（测试环境执行）
# 1. 堆 OOM：持续向静态 List 塞对象
java -Xms32m -Xmx64m -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=./oom.hprof HeapOomDemo

# 2. 元空间 OOM：限制 MaxMetaspaceSize=16m，循环用不同 ClassLoader 加载动态生成类
java -XX:MetaspaceSize=8m -XX:MaxMetaspaceSize=16m MetaspaceOomDemo

# 3. 栈深度溢出：无终止递归 main 调用
java -Xss256k StackOverflowDemo
\`\`\`

\`\`\`java
// 模拟堆 OOM 核心代码：java -Xmx32m 运行
import java.util.ArrayList;
import java.util.List;
public class HeapOomDemo {
    static List<byte[]> holder = new ArrayList<>();
    public static void main(String[] args) {
        while (true) holder.add(new byte[1024 * 1024]); // 每次 1MB
    }
}
\`\`\``,
        relatedPointIds: ['jvm-memory-gc', 'jvm-classload'],
        relatedDocs: [
          { text: '阅读：JVM 运行时数据区', link: '/java/jvm-concurrency#jvm' }
        ]
      },
      {
        id: 'java-jvm-gc-01',
        question: '垃圾回收可达性分析、GC Roots、四种引用类型是什么？CMS 与 G1 收集器有何特点对比？',
        tags: ['GC Roots', '引用类型', 'G1 与 CMS'],
        difficulty: '高频',
        answer: `### 参考答案
- 可达性分析：从 GC Roots 出发遍历引用链，走不到的对象判定可回收；相比引用计数法，能解决对象循环引用问题。
- GC Roots 包括：栈帧局部变量表引用的对象、静态变量引用的对象、常量引用对象、JNI 本地方法引用对象、活跃线程对象、JVM 内部引用（如系统类加载器）。
- 四种引用强度递减：强引用（Strong，普通 new，只要强引用在就不回收，宁可 OOM）、软引用（Soft，内存不足即将 OOM 前回收，适合缓存）、弱引用（Weak，下一次 GC 无论内存是否够都回收，WeakHashMap 原理）、虚引用（Phantom，无法通过 get 拿对象，配合 ReferenceQueue 跟踪对象回收，如 NIO DirectByteBuffer 堆外内存清理）。
- CMS：以最短停顿为目标，基于标记-清除，分初始标记(STW)→并发标记→重新标记(STW)→并发清除；缺点是内存碎片、浮动垃圾，内存不足触发 Concurrent Mode Failure 退化为 Serial Old。
- G1：面向服务端，把堆划分为多个等大 Region（逻辑分代，Eden/Survivor/Old/Humongous），通过维护 Remembered Set 避免全堆扫描引用，优先回收价值最大（垃圾最多）的 Region 集合（Collection Set），停顿时间可预测（-XX:MaxGCPauseMillis）。JDK 9+ 默认 G1，ZGC/Shenandoah 进一步做到亚毫秒级停顿。

### 原理剖析
可达性分析要求枚举 GC Roots 时线程处于安全点（Safepoint），否则对象引用关系正在变化会导致结果不准。并发标记阶段用户线程仍在修改引用，可能产生“漏标”（黑色对象新增了对白色对象的引用或灰色对象断开引用）：CMS 用增量更新（记录新插入引用并在重新标记阶段处理），G1 用原始快照 SATB（记录删除的旧引用值）。CMS 只回收老年代，年轻代配 ParNew；G1 的 Region 大小默认按堆大小 1/2000 计算在 1MB~32MB 之间，超过 Region 一半大小的对象作为大对象直接进 Humongous 区。标记-整理用于 G1 回收老年代 region 时压缩整理消除碎片，CMS 默认不整理导致长期运行后大对象分配困难。

### 代码示例
\`\`\`java
import java.lang.ref.WeakReference;
import java.lang.ref.SoftReference;

public class GcReferenceDemo {
    public static void main(String[] args) {
        Object strong = new byte[10 * 1024 * 1024]; // 强引用，不轻易回收
        SoftReference<byte[]> soft = new SoftReference<>(new byte[20 * 1024 * 1024]);
        WeakReference<Object> weak = new WeakReference<>(new Object());
        System.gc();
        System.out.println("soft=" + (soft.get() != null) + ", weak=" + (weak.get() != null));
    }
}
\`\`\`

\`\`\`bash
# CMS 经典参数组合（JDK 8，JDK 14 起已移除 CMS）
java -XX:+UseConcMarkSweepGC -XX:+CMSParallelRemarkEnabled -Xms4g -Xmx4g App
# G1 推荐配置
java -XX:+UseG1GC -XX:MaxGCPauseMillis=200 -XX:G1HeapRegionSize=4m -Xms4g -Xmx4g App
\`\`\``,
        relatedPointIds: ['jvm-memory-gc'],
        relatedDocs: [
          { text: '阅读：JVM 垃圾回收', link: '/java/jvm-concurrency#jvm' }
        ]
      },
      {
        id: 'java-classloader-01',
        question: '类加载过程与双亲委派模型工作原理是什么？为什么以及何时打破双亲委派？',
        tags: ['类加载', '双亲委派', '自定义类加载器'],
        difficulty: '进阶',
        answer: `### 参考答案
- 类加载生命周期：加载（读取字节流并生成 Class 对象）→ 连接（验证字节码安全、准备为静态变量分配内存并赋零值、解析符号引用为直接引用）→ 初始化（执行 clinit 方法，给静态变量赋初值和执行静态块）→ 使用 → 卸载。
- 双亲委派：类加载器收到加载请求时，先委托父加载器加载，父加载不了自己再加载。层级：BootstrapClassLoader（C++，rt.jar）→ Platform/Ext 类加载器（JDK 9 后平台类加载器）→ AppClassLoader（应用 classpath）→ 自定义加载器。
- 好处：保证核心类不被篡改（用户自定义 java.lang.String 不会被加载，始终由启动类加载器加载 JDK 原版）、避免类重复加载（同一个 Class 由同一加载器加载才相等）。
- 打破场景：SPI 机制（JDBC DriverManager 在 rt.jar 由 Bootstrap 加载，却要加载 classpath 下的 com.mysql.jdbc.Driver，通过线程上下文类加载器 Thread.currentThread().getContextClassLoader() 反向加载）；Tomcat 隔离不同 Web 应用（WebAppClassLoader 优先加载自己 WEB-INF/classes 而非先交给父加载器，同名类隔离）；热部署（OSGi/JRebel 通过自定义 ClassLoader 卸载旧类加载新版本类）。

### 原理剖析
注意“类的相等”必须建立在同一个 ClassLoader 实例加载的前提下，即使字节码完全一样，由两个不同的类加载器加载后 class1 != class2，强转也会抛 ClassCastException。初始化阶段严格保证线程安全（JVM 加锁执行 clinit），这也是“静态内部类单例”延迟初始化且线程安全的原理。双亲委派核心代码在 ClassLoader.loadClass() 中：先 findLoadedClass 查缓存，未命中则 parent.loadClass（parent 为空走 bootstrap），最后 catch ClassNotFoundException 才调 findClass()。自定义加载器若重写 loadClass 不再先调 super 的委派逻辑，即为打破双亲委派；若只重写 findClass 定义字节来源（如从网络/数据库/加密文件读取），仍然遵守双亲委派。

### 代码示例
\`\`\`java
import java.nio.file.Files;
import java.nio.file.Paths;

public class CustomClassLoader extends ClassLoader {
    private final String dir;
    public CustomClassLoader(String dir) { this.dir = dir; }

    // 只重写 findClass：定义类字节获取方式，保留双亲委派
    @Override
    protected Class<?> findClass(String name) throws ClassNotFoundException {
        try {
            byte[] bytes = Files.readAllBytes(Paths.get(dir, name.replace('.', '/') + ".class"));
            return defineClass(name, bytes, 0, bytes.length);
        } catch (Exception e) {
            throw new ClassNotFoundException(name, e);
        }
    }

    // SPI 加载示例：Bootstrap 加载不了业务接口实现类时借用线程上下文加载器
    public static Object loadSpiImpl(String className) throws Exception {
        ClassLoader cl = Thread.currentThread().getContextClassLoader();
        return Class.forName(className, true, cl).getDeclaredConstructor().newInstance();
    }
}
\`\`\``,
        relatedPointIds: ['jvm-classload'],
        relatedDocs: [
          { text: '阅读：类加载与双亲委派', link: '/java/jvm-concurrency#classload' }
        ]
      },
      {
        id: 'java-spring-ioc-aop-01',
        question: 'Spring IoC 与 AOP 原理是什么？JDK 动态代理与 CGLIB 动态代理有何区别？',
        tags: ['Spring IoC', 'AOP', '动态代理'],
        difficulty: '高频',
        answer: `### 参考答案
- IoC（控制反转）把对象创建与依赖组装交给 Spring 容器（BeanFactory / ApplicationContext），通过依赖注入 DI（构造器、Setter、字段）解耦组件；AOP（面向切面编程）在不修改业务代码的前提下统一处理横切逻辑，如事务、日志、权限、监控。
- AOP 底层通过动态代理在运行期织入增强（Advice）：Spring AOP 默认若目标类实现了接口则优先用 JDK 动态代理，否则用 CGLIB；配置 proxyTargetClass=true 可强制 CGLIB。
- JDK 动态代理：基于反射 Proxy.newProxyInstance + InvocationHandler，只能代理实现了接口的类（生成实现相同接口的代理类），调用通过反射 method.invoke 分发。
- CGLIB 代理：底层用 ASM 字节码框架在运行期生成目标类的子类，重写方法并在其中插入拦截器链，通过 FastClass 机制用索引直接调用方法（避免普通反射开销）；不能代理 final 类和 final 方法（子类无法重写）。

### 原理剖析
Spring AOP 是在运行期创建代理对象（对调用者隐藏目标对象引用），因此“自调用”问题突出：目标类内部方法 a() 调用本类方法 b()，this 指向原始目标对象而非代理对象，b() 上的事务/切面注解不会生效。这与 AspectJ 编译期/加载期字节码织入不同，AspectJ 直接修改目标类字节码所以没有自调用失效问题。代理调用链中，Spring 会把多个 Advisor 适配为 MethodInterceptor 形成拦截器责任链，逐个 proceed() 传递；CGLIB 生成的代理类重写了目标类非 final 方法，代理对象调用被重写方法时进入 MethodInterceptor 链，最后通过 FastClass 调用 target 对象的原方法。JDK 17+ 强封装下对 JDK 内部类做深度反射可能受限，Spring Boot 3 / Spring Framework 6 也推荐尽量基于接口与清晰代理边界。

### 代码示例
\`\`\`java
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;

public class JdkProxyDemo {
    interface UserService { void save(); }
    static class UserServiceImpl implements UserService {
        public void save() { System.out.println("执行 save 业务"); }
    }

    public static void main(String[] args) {
        UserService target = new UserServiceImpl();
        // JDK 动态代理：第二个参数指定目标实现的接口
        UserService proxy = (UserService) Proxy.newProxyInstance(
            target.getClass().getClassLoader(),
            target.getClass().getInterfaces(),
            (p, method, mArgs) -> {
                System.out.println("[AOP 前置] 开始事务");
                try { return method.invoke(target, mArgs); } // 调用目标对象
                finally { System.out.println("[AOP 后置] 提交事务"); }
            });
        proxy.save(); // 走代理，触发事务增强
    }
}
\`\`\``,
        relatedPointIds: ['spring-ioc-aop', 'design-patterns-common'],
        relatedDocs: [
          { text: '阅读：Spring IoC 与 AOP', link: '/java/spring-data#spring' }
        ]
      },
      {
        id: 'java-spring-bean-cycle-01',
        question: 'Spring Bean 生命周期与三级缓存如何解决循环依赖？为什么不能只用一个缓存，构造器循环依赖为何失败？',
        tags: ['Bean 生命周期', '三级缓存', '循环依赖'],
        difficulty: '进阶',
        answer: `### 参考答案
- Bean 生命周期核心流程：实例化（createBeanInstance，构造器/工厂方法创建原始对象）→ 属性填充（populateBean，@Autowired 注入依赖）→ 初始化前 Aware/BeanPostProcessor#postProcessBeforeInitialization（如 @PostConstruct）→ 初始化（InitializingBean#afterPropertiesSet、init-method、afterInitialization 如 AOP 代理生成）→ 使用 → 销毁（DisposableBean/destroy-method）。
- 三级缓存：一级 singletonObjects（成品单例池）；二级 earlySingletonObjects（提前暴露的早期对象，已实例化但未完成属性填充）；三级 singletonFactories（ObjectFactory 工厂，存放实例化后生成的 lambda/工厂，调用 getObject() 可生成原始对象或早期 AOP 代理对象）。
- 三级缓存解决单例 setter/字段循环依赖：A 实例化后把自己工厂放入三级缓存；A 填充 B 时发现 B 不存在，去创建 B；B 填充 A 时从三级缓存拿到 A 的工厂生成早期引用放入二级缓存并删除三级缓存，B 完成创建进入一级缓存，A 再拿到 B 完成创建。
- 不能只用两个或一个缓存：如果只有“成品池 + 早期半成品池”，那么在 A 实例化后马上放入半成品，后续若 A 需要被 AOP 代理，早期暴露给 B 的是原始对象而一级缓存最终存的是代理对象，导致两个对象不一致！三级缓存存 ObjectFactory，在“需要提前暴露”的那一刻统一调用 getEarlyBeanReference 决定返回原始对象还是代理对象，保证对象身份唯一。
- 构造器循环依赖失败：实例化阶段就必须传对方对象，而此时自己还没实例化出来、连 ObjectFactory 都没放进三级缓存，陷入无限递归后抛 BeanCurrentlyInCreationException。prototype 多例作用域也不缓存，同样无法解决。

### 原理剖析
Spring 默认只对 singleton 的循环依赖兜底，且对象创建顺序形成 A->B->A 闭环时，只有字段/setter 注入把“实例化”和“依赖注入”拆成两个阶段，使得对象引用可以先被暴露。getSingleton(beanName, singletonFactory) 通过 synchronized (singletonObjects) 加锁串行化单例创建过程，同时配合 singletonsCurrentlyInCreation 集合检测正在创建状态；一旦确定当前处于循环引用，二级缓存 earlySingletonObjects 同时承担了并发重复请求时避免重复调用工厂 getObject 生成多个代理实例的缓存职责（所以在 AbstractBeanFactory 三级缓存查找中放入二级后会移除三级工厂）。SmartInstantiationAwareBeanPostProcessor#getEarlyBeanReference 正是 AbstractAutoProxyCreator 提前创建 AOP 代理的钩子。

### 代码示例
\`\`\`java
// 模拟三级缓存解析循环依赖的核心思想（非完整 Spring 源码）
import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;

public class ThreeLevelCacheSim {
    Map<String, Object> singletonObjects = new HashMap<>();          // 一级：成品
    Map<String, Object> earlySingletonObjects = new HashMap<>();     // 二级：早期半成品
    Map<String, Supplier<Object>> singletonFactories = new HashMap<>(); // 三级：对象工厂

    Object getBean(String name) {
        Object bean = singletonObjects.get(name);
        if (bean != null) return bean;
        bean = earlySingletonObjects.get(name);
        if (bean != null) return bean;
        Supplier<Object> factory = singletonFactories.get(name);
        if (factory != null) {
            Object earlyBean = factory.get(); // 如需 AOP 可在这里返回代理
            earlySingletonObjects.put(name, earlyBean);
            singletonFactories.remove(name);
            return earlyBean;
        }
        return null;
    }
}
\`\`\``,
        relatedPointIds: ['spring-bean-lifecycle', 'spring-ioc-aop'],
        relatedDocs: [
          { text: '阅读：Bean 生命周期与循环依赖', link: '/java/spring-data#bean-cycle' }
        ]
      },
      {
        id: 'java-spring-tx-01',
        question: 'Spring 声明式事务传播机制（REQUIRED / REQUIRES_NEW / NESTED）与事务失效常见场景有哪些？如何修复自调用失效？',
        tags: ['Spring 事务', '事务传播', '事务失效'],
        difficulty: '高频',
        answer: `### 参考答案
- REQUIRED（默认）：当前有事务就加入，没有则新建事务；内外方法共用同一物理事务，任一抛异常标记 rollback-only 都会一起回滚。
- REQUIRES_NEW：挂起当前事务，开启全新独立物理事务；内层事务独立提交/回滚，不受外层后续回滚影响（典型：记录操作日志）。
- NESTED：嵌套事务，外层无事务则新建；有事务则设置 savepoint 保存点，内层异常只回滚到保存点，但外层整体回滚仍会带走内层；依赖底层 JDBC 驱动支持 Savepoint（如 MySQL InnoDB 支持）。
- 常见失效场景：1) 同类内部自调用（this.b() 绕过代理）；2) 非 public 方法（默认代理不拦截非 public，private 不能加事务）；3) 异常被 try-catch 吞掉未抛出；4) 抛出 checked 异常（默认只对 RuntimeException 和 Error 回滚，需配 rollbackFor = Exception.class）；5) 数据库引擎不支持事务（如 MyISAM）；6) 未被 Spring 容器管理（没加 @Service / @Component，直接 new 对象）；7) 多线程内部调用（连接绑定在 ThreadLocal 上，子线程拿不到同一事务连接）。
- 自调用修复：注入自身代理（@Autowired 自身或 ObjectProvider<T>）调用、AopContext.currentProxy()（需开启 exposeProxy=true）、通过 ApplicationContext.getBean 获取代理 Bean，或把方法拆到另一个 Service 类中（最推荐、最清晰）。

### 原理剖析
Spring 事务基于 AOP 拦截器 TransactionInterceptor，核心是 PlatformTransactionManager（DataSourceTransactionManager 等）。事务同步信息绑定在 TransactionSynchronizationManager 的 ThreadLocal 资源 Map 中（key 为 DataSource，value 为持有 Connection 的 ConnectionHolder）。REQUIRED 发现已有 ConnectionHolder 时只是增加引用计数而不新开事务，内层抛异常触发 completeTransactionAfterThrowing -> rollback，会把全局 TransactionStatus 标记为 rollbackOnly=true；即使外层 catch 住异常不抛，外层提交时也会抛出 UnexpectedRollbackException 并整体回滚。REQUIRES_NEW 则会创建新的 Connection（挂起当前 ConnectionHolder 到挂起资源中，方法结束后恢复）。JDK 动态代理只拦截接口 public 方法，CGLIB 代理子类方法也要求非 private/final。

### 代码示例
\`\`\`java
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {
    private final OrderService self;

    // 通过构造器注入自身代理（Spring 4.3+ 支持注入当前 Bean 代理），避免直接 new 或 this 自调用
    public OrderService(OrderService self) { this.self = self; }

    @Transactional
    public void placeOrder() {
        // this.saveLog(); // 错误：绕过代理，saveLog 的 REQUIRES_NEW 不生效
        self.saveLog(); // 正确：走 Spring 代理，独立事务执行
        if (true) throw new RuntimeException("下单失败，外层回滚，但独立日志已提交");
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void saveLog() { /* 插入日志 SQL */ }

    @Transactional(rollbackFor = Exception.class) // 保证受检异常也回滚
    public void doBiz() throws Exception { /* 业务 SQL */ }
}
\`\`\``,
        relatedPointIds: ['spring-transaction'],
        relatedDocs: [
          { text: '阅读：Spring 事务详解', link: '/java/spring-data#transaction' }
        ]
      },
      {
        id: 'java-springboot-autoconfig-01',
        question: 'Spring Boot 自动配置原理与 Starter 工作机制是什么（@EnableAutoConfiguration、条件注解、.imports）？',
        tags: ['Spring Boot', '自动配置', 'Starter'],
        difficulty: '高频',
        answer: `### 参考答案
- Spring Boot 启动类 @SpringBootApplication 组合了 @Configuration、@EnableAutoConfiguration 和 @ComponentScan。
- @EnableAutoConfiguration 通过 @Import(AutoConfigurationImportSelector.class) 导入候选自动配置类。Spring Boot 2.7 之前从 META-INF/spring.factories 读取 EnableAutoConfiguration 列表，Spring Boot 3（2.7 起推荐）改为读取 META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports 文件（每行一个配置类全限定名）。
- 加载的所有候选类并不全部生效，而是经过大量 @Conditional 条件注解过滤：@ConditionalOnClass（类路径存在某类）、@ConditionalOnMissingBean（容器中没有某类型 Bean，方便用户自定义覆盖默认）、@ConditionalOnProperty（配置项匹配）、@ConditionalOnWebApplication 等。
- Starter 是“依赖聚合 + 自动配置”的打包规范：starter-xxx 本身通常只声明依赖（核心库 + xxx-spring-boot-starter 或 autoconfigure 模块），autoconfigure 模块里写 @AutoConfiguration 配置类 + @ConfigurationProperties 属性类，并在 .imports 注册。

### 原理剖析
AutoConfigurationImportSelector 实现 DeferredImportSelector，在普通用户 @Configuration BeanDefinition 解析之后再执行（保证用户自定义 Bean 优先生效，配合 @ConditionalOnMissingBean 生效）。它还会通过 AutoConfigurationSorter 处理 @AutoConfiguration(before/after) 或 @AutoConfigureOrder 顺序排序，并利用 AutoConfigurationMetadata 做快速条件评估（spring-boot-autoconfigure-processor 在编译期把条件元数据写入 META-INF/spring-autoconfigure-metadata.properties，运行期无需加载 Class 即可先排除不满足条件的类，提升启动速度）。@EnableConfigurationProperties(XxxProperties.class) 把 application.yml 的配置通过 relaxed binding（宽松绑定，如 server-port 对应 serverPort）绑定到 Java Bean。排除某些自动配置可用 @SpringBootApplication(exclude = DataSourceAutoConfiguration.class)。

### 代码示例
\`\`\`java
// 1. 配置属性类：prefix = "my.notify"
@ConfigurationProperties(prefix = "my.notify")
public class NotifyProperties {
    private String url = "https://default.example.com";
    private boolean enabled = true;
    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
}

// 2. 自动配置类（框架自动加载）
@AutoConfiguration
@ConditionalOnClass(String.class)
@EnableConfigurationProperties(NotifyProperties.class)
public class NotifyAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean // 用户自己声明了 NotifyClient 时，这里不覆盖
    @ConditionalOnProperty(prefix = "my.notify", name = "enabled", havingValue = "true", matchIfMissing = true)
    public String notifyClient(NotifyProperties props) {
        return "NotifyClient(" + props.getUrl() + ")";
    }
}
\`\`\`

\`\`\`text
# 资源文件 META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports
com.example.boot.NotifyAutoConfiguration
\`\`\``,
        relatedPointIds: ['springboot-autoconfig'],
        relatedDocs: [
          { text: '阅读：Spring Boot 自动配置', link: '/java/spring-data#springboot' }
        ]
      },
      {
        id: 'java-mysql-btree-01',
        question: 'MySQL InnoDB 为什么用 B+ 树索引？聚簇索引与二级索引、回表、覆盖索引与最左前缀原则是什么？',
        tags: ['B+树', '聚簇索引', '最左前缀'],
        difficulty: '高频',
        answer: `### 参考答案
- InnoDB 选 B+ 树原因：1) 非叶子节点只存索引键不存数据，单页 16KB 能容纳更多键，树更矮胖（3 层可存数千万行），磁盘 I/O 次数少；2) 数据全在叶子节点且双向链表相连，范围查询/排序只需定位起点后顺序遍历叶子链表，而 B 树需中序回溯；3) 查询稳定性好，每次查询路径长度固定。相比哈希索引，B+ 树支持范围查找、排序和模糊前缀匹配（LIKE 'abc%'）。
- 聚簇索引（Clustered Index）：InnoDB 表数据本身就是按主键组织的 B+ 树，叶子节点存完整行记录。没指定主键时 InnoDB 选第一个非空唯一索引，否则生成隐藏的 6 字节 row_id 做主键。
- 二级索引（普通索引）：叶子节点存的是索引列值 + 主键值。用二级索引查到主键后再去聚簇索引查整行记录的过程叫“回表”。
- 覆盖索引：SELECT 需要的列都能在二级索引里直接拿到（含主键），无需回表，如联合索引 (a, b) 执行 SELECT a, b FROM t WHERE a = 1。
- 最左前缀原则：联合索引 (a, b, c) 按 a→b→c 字典序排列，查询条件必须有效利用最左连续前缀才能走索引，如 (a)、(a, b)、(a, b, c) 可用；(b) 或跳过 a 的 (a, c) 中 b 列只能部分索引下推/过滤（MySQL 8 ICP）。

### 原理剖析
B+ 树一个页默认 16KB，假设主键 bigint 8 字节 + 指针 6 字节 = 14 字节，非叶节点一页可存约 1170 个指针；叶子节点每页假设存 16 行，则 3 层 B+ 树可存 1170 * 1170 * 16 ≈ 2190 万行。索引页在非连续磁盘块上，范围查询若数据在 B 树非叶节点中，会频繁随机 I/O 且需要中序遍历回溯父节点。最左前缀的本质是 B+ 树排序键是先按第一列排序，第一列相等再按第二列排序：若直接查 b=2，树里 b 的值是全局乱序的（只在 a 相同时局部有序），只能全索引扫描。跳列优化（Skip Scan）在 MySQL 8.0.13+ 对低基数前导列有条件支持，但不能当成常规依赖。

### 代码示例
\`\`\`sql
CREATE TABLE user_order (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,  -- 聚簇索引键
  user_id BIGINT NOT NULL,
  status TINYINT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  create_time DATETIME NOT NULL,
  KEY idx_user_status_time (user_id, status, create_time)
) ENGINE=InnoDB;

-- 1. 走联合索引 + 覆盖索引（不回表，Extra 出现 Using index）
EXPLAIN SELECT user_id, status, create_time
FROM user_order WHERE user_id = 100 AND status = 1;

-- 2. 回表查询，且 select 包含索引外字段 amount
EXPLAIN SELECT id, user_id, status, amount
FROM user_order WHERE user_id = 100 AND status = 1;

-- 3. 违反最左前缀（未带 user_id），无法走常规 B+ 树范围定位
EXPLAIN SELECT * FROM user_order WHERE status = 1;
\`\`\``,
        relatedPointIds: ['mysql-index-btree', 'sql-explain-optimize'],
        relatedDocs: [
          { text: '阅读：MySQL 索引原理', link: '/java/spring-data#mysql-index' },
          { text: '阅读：SQL 优化', link: '/java/spring-data#sql-optimize' }
        ]
      },
      {
        id: 'java-mysql-mvcc-01',
        question: 'MySQL 事务隔离级别与 MVCC 实现原理（隐藏列、undo log 版本链、ReadView）是什么？RC 与 RR 区别？',
        tags: ['MVCC', '隔离级别', 'ReadView'],
        difficulty: '高频',
        answer: `### 参考答案
- 四种隔离级别：读未提交 READ UNCOMMITTED（脏读）、读已提交 READ COMMITTED（RC，解决脏读但有不可重复读）、可重复读 REPEATABLE READ（RR，InnoDB 默认，解决脏读与不可重复读，普通快照读下通过 MVCC 也避免幻读，当前读通过 Next-Key Lock 解决幻读）、串行化 SERIALIZABLE（最高，读写加锁串行）。
- MVCC 三要素：隐藏列（DB_TRX_ID 最近修改该事务 ID、DB_ROLL_PTR 指向旧版本 undo log 的回滚指针、DB_ROW_ID）、undo log 版本链（同一行每次更新产生一个旧版本，通过 roll_pointer 串联）、ReadView（快照读时生成的读视图，记录创建时活跃事务列表 m_ids、最小活跃 ID min_trx_id、下一个待分配事务 ID max_trx_id 以及创建者 creator_trx_id）。
- ReadView 可见性规则（对当前行版本的 trx_id）：trx_id == creator_trx_id 可见；trx_id < min_trx_id（快照前已提交）可见；trx_id >= max_trx_id（快照后开启）不可见；min <= trx_id < max 若不在 m_ids 中（已提交）可见，否则沿版本链向下找旧版本。
- RC 与 RR 核心区别：RC 每次快照读（SELECT）都生成新的 ReadView，所以同一事务内两次普通 SELECT 能看到别的事务新提交的数据（不可重复读）；RR 只在事务第一次快照读时生成 ReadView 并复用到事务结束（除非显式提交或执行当前读），保证前后读到同一快照。注意 start transaction with consistent snapshot 才会立即创建 ReadView。

### 原理剖析
普通 SELECT（快照读）不加行锁，走 MVCC；UPDATE/DELETE/SELECT ... FOR UPDATE/LOCK IN SHARE MODE 是当前读，读取最新已提交版本并加锁。不可重复读指同一事务两次读取同一行值不同（重点在 UPDATE/DELETE），而幻读指同一查询范围内多出或少了行（重点在 INSERT 新行，其他事务插入符合范围的新行被读到）。RR 下 InnoDB 通过普通查询的快照读 + 当前读的 Next-Key Lock 共同避免幻读，但“先快照读后当前读”或当前读后自己插入场景仍可能看到幻读表现。undo log 除了提供历史版本供 MVCC 回滚，也是事务回滚（原子性）的基础；purge 线程会清理不再有任何活跃 ReadView 引用的旧版本。

### 代码示例
\`\`\`sql
-- 会话 A (RR 级别下演示不可重复读与可重复读)
SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
BEGIN;

-- 会话 B 此时更新 id=1 的 balance 并 COMMIT：
-- BEGIN; UPDATE account SET balance = 500 WHERE id = 1; COMMIT;

-- A 的普通快照读：若此前已建立 ReadView 则仍读到旧值；若换 READ COMMITTED 每次新 ReadView 则会读到 500
SELECT balance FROM account WHERE id = 1;
SELECT balance FROM account WHERE id = 1;
COMMIT;

-- 当前读：读最新版本并加排他锁（演示用 id=1 需存在）
BEGIN;
SELECT balance FROM account WHERE id = 1 FOR UPDATE;
ROLLBACK;
\`\`\``,
        relatedPointIds: ['mysql-transaction-lock', 'mysql-index-btree'],
        relatedDocs: [
          { text: '阅读：MVCC 与事务隔离', link: '/java/spring-data#mysql-mvcc' }
        ]
      },
      {
        id: 'java-mysql-lock-01',
        question: 'InnoDB 行锁、间隙锁与 Next-Key Lock 是什么？为什么更新语句没走索引会锁全表？',
        tags: ['行锁', '间隙锁', 'Next-Key Lock'],
        difficulty: '进阶',
        answer: `### 参考答案
- InnoDB 行锁（Record Lock）锁的是索引记录而非物理数据行：排他锁 X 用于写（FOR UPDATE / UPDATE / DELETE），共享锁 S 用于读加共享锁（FOR SHARE）。若表有主键/二级索引，锁加在对应索引项上。
- 间隙锁（Gap Lock）锁两个索引值之间的开区间，防止其他事务往间隙插入导致幻读（仅 RR 级别存在，RC 级别无间隙锁，只锁行）。
- Next-Key Lock 是“行锁 + 前面间隙锁”的左开右闭区间 (a, b]，是 InnoDB 在 RR 下防止幻读的基本加锁单位，规则还包含非唯一索引等值查询加锁单位及退化规则（如唯一索引精确命中行锁会退化为 Record Lock，范围未命中会退化为 Gap Lock 等）。
- 更新没走索引锁全表原因：InnoDB 的行锁加在扫描到的索引记录上！如果 UPDATE 的 WHERE 条件没有走任何索引，MySQL 只能全表扫描（扫描聚簇索引所有页/记录）， InnoDB 会在扫描过程中给访问到的每一条记录（或相邻间隙）加 X 锁，效果等同锁全表，并发写/读加锁直接全部阻塞。即使 MySQL Server 层对不满足条件的行做了过滤释放（ Semi-consistent read 在 RC 下部分缓解），RR 下扫描记录基本都会加锁直至提交才释放。

### 原理剖析
加锁的单位是索引而非表数据行，意味着如果没有索引可用，存储引擎无法精确定位目标行，执行器只能顺序扫描聚簇索引树。在 RR 隔离级别下，为了防止扫描期间有并发插入修改，扫描路径上的记录和间隙被加 Next-Key Lock。生产环境一旦大表执行 WHERE 不带索引的 UPDATE/DELETE，会瞬间产生数万甚至数百万锁对象（存入事务的 lock 结构中），不仅拖垮吞吐量，还极易触发其他事务锁等待超时（innodb_lock_wait_timeout 默认 50 秒）或死锁。查询 information_schema.innodb_trx 与 performance_schema.data_locks（MySQL 8，替代 5.7 的 information_schema.innodb_locks）可以定位锁与阻塞源头。

### 代码示例
\`\`\`sql
CREATE TABLE t_lock (
  id INT PRIMARY KEY,
  code INT NOT NULL,
  name VARCHAR(20),
  KEY idx_code (code) -- code 有普通索引，name 无索引
) ENGINE=InnoDB;

-- RR 隔离级别下，id 为 1, 5, 10 时：UPDATE t_lock SET name='a' WHERE code = 5
-- 加锁区间大致为 (-inf/前一个间隙, 5] 与 (5, 后一个间隙)，并发插入 code=6 也可能被阻塞演示：

-- 反例：name 没有索引，执行下面语句会扫描并锁住大量记录（等同锁表）
BEGIN;
UPDATE t_lock SET name = 'test' WHERE name = 'non_index_col';
COMMIT;

-- 排查锁等待 SQL (MySQL 8)
-- SELECT * FROM performance_schema.data_lock_waits;
-- SELECT * FROM information_schema.innodb_trx;
-- 查看执行计划确认 type=index/ALL 是否全扫描
EXPLAIN SELECT * FROM t_lock WHERE name = 'test';
\`\`\``,
        relatedPointIds: ['mysql-transaction-lock', 'mysql-index-btree'],
        relatedDocs: [
          { text: '阅读：InnoDB 锁机制', link: '/java/spring-data#mysql-mvcc' }
        ]
      },
      {
        id: 'java-redis-types-rdb-aof-01',
        question: 'Redis 数据类型底层编码与使用场景有哪些？持久化 RDB 与 AOF 的区别是什么？',
        tags: ['Redis 数据结构', 'RDB 与 AOF', '持久化'],
        difficulty: '高频',
        answer: `### 参考答案
- Redis 数据类型底层采用对象编码（redisObject 的 encoding）根据数据量和元素大小自动转换以平衡时间与空间：
  - String：底层 SDS（简单动态字符串），int / embstr（<=44 字节连续分配）/ raw；场景：缓存对象 JSON、计数器 INCR、分布式锁 SET NX PX、Token。
  - Hash：listpack（元素少且短，7.0 前 ziplist）/ hashtable；场景：存储对象字段（购物车、用户信息，字段可独立更新）。
  - List：quicklist（由多个 listpack 组成的双向链表节点）；场景：简单消息队列、最新 N 条列表（LPUSH + LTRIM）。
  - Set：intset（全整数且小）/ hashtable（或 dict 编码，listpack 在部分新版本）；场景：去重、共同好友 SINTER、抽奖 SPOP。
  - ZSet（有序集合）：listpack（元素少）/ skiplist + dict（多）；跳表保证范围查询 O(log n) 且并发插入冲突小，dict 保证按成员查分数 O(1)；场景：排行榜 ZREVRANGE、延时队列 ZRANGEBYSCORE。
- RDB：定时生成某时刻数据快照二进制文件，紧凑体积小、恢复速度快、对运行性能影响小（bgsave 子进程）；缺点是容易丢失最近一次快照后的数据，且大数据集 fork 子进程时写时复制可能带来内存翻倍压力。
- AOF：记录每次写命令日志（appendonly.aof），安全性更高，三种刷盘策略 appendfsync always（每次写刷盘，最慢最安全）、everysec（每秒刷盘，默认，最多丢 1 秒）、no（交给 OS）；文件较大需 rewrite 重写压缩，恢复速度比 RDB 慢。

### 原理剖析
RDB bgsave 通过 fork 子进程共享父进程内存页，依靠操作系统的写时复制（Copy-On-Write）机制：父进程修改数据时复制被修改的内存页给子进程写，子进程看到的仍是 fork 时刻的一致性快照；若此时大量写入，内存页大量复制会导致 Redis 内存暴涨甚至触发 Swap。AOF 重写不需要读取旧 AOF，而是直接遍历当前内存数据库状态生成能重建当前状态的最小命令集（如多条 INCR 合并为一条 SET），fork 子进程写临时文件，重写期间的新写命令先写 AOF 缓冲区和 AOF 重写缓冲区，结束后追加进新文件并原子替换。Redis 4.0+ 支持混合持久化（aof-use-rdb-preamble yes），AOF 文件前半部分是 RDB 二进制快照（恢复极快），后半部分是增量 AOF 命令（减少数据丢失窗口）。生产通常开启 both 混合持久化 + RDB 定时全量备份。

### 代码示例
\`\`\`bash
# String / Hash / ZSet 常用命令
SET user:1:name "tom" EX 3600
HSET cart:1001 sku_101 2 sku_102 1
ZADD rank 98 "u1" 95 "u2" 99 "u3"
ZREVRANGE rank 0 9 WITHSCORES

# 缓存键不存在才设置（NX）+ 过期时间（PX 毫秒），用于加分布式锁
SET lock:order:123 uuid-xxx NX PX 30000

# 持久化手动触发与配置
CONFIG SET appendonly yes
CONFIG SET appendfsync everysec
BGSAVE
BGREWRITEAOF
\`\`\``,
        relatedPointIds: ['redis-data-structures', 'redis-persistence-ha'],
        relatedDocs: [
          { text: '阅读：Redis 数据结构', link: '/java/spring-data#redis' },
          { text: '阅读：Redis 高可用与持久化', link: '/java/spring-data#redis-ha' }
        ]
      },
      {
        id: 'java-redis-cache-01',
        question: '缓存穿透、击穿、雪崩的区别与解决方案？如何保证缓存与数据库双写一致性（延迟双删、先更新库再删缓存）？',
        tags: ['缓存一致性', '缓存三兄弟', '延迟双删'],
        difficulty: '高频',
        answer: `### 参考答案
- 穿透：查询一个数据库中根本不存在的数据，缓存和 DB 都没命中，每次请求都打到 DB。解决：布隆过滤器前置拦截（存在误判，不存在一定拦截）、缓存空值/短 TTL 占位（注意攻击者伪造随机参数时占位过多需限制 TTL）、参数校验。
- 击穿：某个热点 Key 刚好过期瞬间，大量并发请求同时涌向 DB 重建缓存。解决：互斥锁重建（setnx 只允许一个线程查库回写缓存，其他线程短暂等待或短暂返回旧值）或逻辑过期（Key 不设物理 TTL，value 内嵌 expireTime，发现逻辑过期后异步线程更新、主线程直接返回旧值，用户无感知但短时间数据不新）。
- 雪崩：大量 Key 在同一时间段集中过期（或 Redis 集群宕机），导致 DB 压力暴增。解决：过期时间加随机抖动（如 30min ± 5min）、热点数据预热且拉长 TTL、Redis 高可用哨兵/集群、服务层限流熔断降级。
- 双写一致性经典方案：先更新数据库，再删除缓存（Cache Aside 旁路缓存模式，删除比更新缓存更省事且避免写冲突）。极端并发下仍可能“读旧值 → 写库并删缓存 → 写回旧值”，可配合延迟双删（更新库 → 删缓存 → 延迟 300~500ms → 再删一次缓存，第二次可用 MQ 异步重试）或订阅 binlog（Canal）异步删缓存。

### 原理剖析
为什么不用“先删缓存再更新库”？线程 1 删掉缓存还没来得及更新库，线程 2 读缓存为空、从库中读出旧值并写入缓存，随后线程 1 更新库，结果缓存里长时间存着旧值。而“先更新库再删缓存”出问题需要“线程 2 在库更新前读了旧值，却一直阻塞到线程 1 更新库+删缓存之后才写回缓存”，由于缓存写入通常远快于数据库写操作，这种概率极低。延迟双删的第二次删除就是为了兜底这个极小窗口的脏数据写回，延迟时间应大于一次主从同步耗时 + 业务读库写缓存耗时。删除缓存失败（网络超时）必须补偿：把待删 Key 投递到本地消息表或 MQ 重试，配合缓存 TTL 兜底保证最终一致性（BASE 而非强一致，强一致需求直接查 DB 或加分布式锁，但会牺牲缓存价值）。

### 代码示例
\`\`\`java
public String getProduct(Long id) {
    String key = "product:" + id;
    String val = redis.get(key);
    if (val != null) {
        if (val.equals("")) return null; // 空值缓存防穿透
        return val;
    }
    // 互斥锁防击穿：只让一个请求去重建缓存
    if (redis.setNx("lock:" + key, "1", 10)) {
        try {
            // double check，防止拿锁前其他线程已回填缓存
            String cache = redis.get(key);
            if (cache != null) return cache;
            String data = db.queryProduct(id);
            redis.set(key, data == null ? "" : data, data == null ? 60 : 1800 + random.nextInt(300));
            return data;
        } finally {
            redis.del("lock:" + key);
        }
    }
    sleep(50); // 未拿到锁短暂休眠后重读缓存（也可直接返回兜底旧数据）
    return redis.get(key);
}

// 更新数据 + 延迟双删（第二次可投递 MQ 延时消息执行）
public void updateProduct(Product p) {
    db.update(p);
    redis.del("product:" + p.getId());
    // delayQueue.schedule(500, () -> redis.del("product:" + p.getId()));
}
\`\`\``,
        relatedPointIds: ['redis-cache-problems', 'redis-distributed-lock'],
        relatedDocs: [
          { text: '阅读：缓存三大问题与一致性', link: '/java/spring-data#redis-cache' },
          { text: '阅读：Redis 分布式锁', link: '/java/spring-data#redis-lock' }
        ]
      }
    ]
  }
];
