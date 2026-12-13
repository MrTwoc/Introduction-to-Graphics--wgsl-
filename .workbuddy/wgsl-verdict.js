/**
 * wgsl-verdict.js —— 判定一个编译失败的代码块是「豁免」还是「真错误」
 *
 * 豁免 = 这个块本来就不该被单独编译（教学片段 / 多写法对照 / WESL / JS）
 * 真错误 = 课程里的实际缺陷
 */
'use strict';

const EXEMPT_RULES = [
  {
    why: 'WESL 源码（含 import / @if / @elif / @else / 可见性关键字 / constants::，不是 WGSL）',
    // ⚠️ 每一条模式都必须是**合法 WGSL 里不可能出现**的写法，否则会把真错误误判成豁免。
    //    WGSL 没有 import 关键字、没有 @elif/@else 属性、没有 public/private 可见性关键字、
    //    没有 constants:: 模块路径 —— 所以这些模式是安全的。
    //    特别注意 `private`：WGSL 里有地址空间 `var<private>`，所以必须要求它后面跟声明关键字，
    //    且出现在行首，才不会误匹配。
    test: t => /^\s*\/\/\s*文件：.*\.wesl/m.test(t)
      || /^\s*import\s+[\w:]+\s*(::\s*\{|::\s*\*|;)/m.test(t)
      || /@(if|elif)\s*\(/.test(t)
      || /(^\s*|[^\w@])@else\b/m.test(t)
      // 可见性关键字可能前面挂着属性（@group(3) @binding(0) public var<storage>），
      // 所以要允许「若干个属性 + 可见性关键字」的组合。
      // 仍然不会误伤 WGSL：`var<private> x` 里的 private 后面跟的是 `>` 而不是声明关键字。
      || /^\s*(?:@[A-Za-z_]\w*(?:\([^)]*\))?\s+)*(public|private)\s+(fn|const|var|struct|alias|override|import)\b/m.test(t)
      || /\bconstants::/.test(t)
  },
  {
    why: '着色器工具生态语法（wgsl-test 的 @test 属性 / wgsl-play 的 env::u 内置 uniform），不是 WGSL',
    // 这两样都来自**工具**，不是 WESL 语言特性、更不是 WGSL 语法：
    //   · @test 是 wgsl-test 的测试标注，WGSL 属性列表里没有它；
    //   · env::u 是 wgsl-play 提供的内置 uniform 虚拟模块，`::` 不是 WGSL 运算符。
    // 所以它们必然编译不过，必须豁免 —— 否则会被算成课程里的真错误。
    test: t => /@test\b/.test(t) || /\benv::u\b/.test(t)
  },
  {
    why: '同块内并列多份对照写法（函数故意重名）',
    test: (t, msgs) => /redeclaration of/.test(msgs)
  },
  {
    why: '教学片段：引用其他代码块里定义的结构体/变量',
    test: (t, msgs) => /unresolved type '|unresolved value '/.test(msgs)
  },
  {
    why: 'JS 对象字面量（WebGPU 描述符配置）',
    test: t => /^\s*(var|const|let)\s+[\w$]+\s*=\s*\{/m.test(t) && !/\bfn\s+\w+\s*\(/.test(t)
  },
  {
    why: 'JS / 伪代码（含 API 调用或省略号占位）',
    test: t => /console\.log|createComputePipeline|createRenderPipeline|buffers:\s*\[/.test(t)
      || /fn\s+\w+\(\.\.\.\)/.test(t)
  },
  {
    why: '教学片段：多段代码拼在一起，缺函数外壳',
    test: (t, msgs) => /module-scope 'let' is invalid/.test(msgs) || /statement found outside/.test(msgs)
  },
  {
    why: '只有属性行，没有函数体（任务是让读者自己改）',
    test: t => {
      const code = t.split('\n').filter(l => l.trim() && !l.trim().startsWith('//'));
      return code.length > 0 && code.every(l => /^\s*@\w+/.test(l));
    }
  }
];

/**
 * @param {string} text  代码块原文
 * @param {string} msgs  编译错误信息拼接
 * @param {object} [block] 取自 code-inventory.json 的块对象（带 expectFail 标记）
 * @returns {{exempt:boolean, why:string}}
 */
function verdict(text, msgs, block) {
  // 错误手册里「❌ 错误写法」那一半**必须**编译失败，失败了才证明手册记录的是真事。
  // 这不是缺陷，是断言；所以先于其它规则判定。
  if (block && block.expectFail) {
    return { exempt: true, why: '预期失败：错误手册中的 ❌ 反例（失败即正确）' };
  }
  for (const r of EXEMPT_RULES) {
    if (r.test(text, msgs)) return { exempt: true, why: r.why };
  }
  return { exempt: false, why: msgs.split(' | ')[0] };
}

module.exports = { verdict };
