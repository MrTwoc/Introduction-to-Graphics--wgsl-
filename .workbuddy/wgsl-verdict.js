/**
 * wgsl-verdict.js —— 判定一个编译失败的代码块是「豁免」还是「真错误」
 *
 * 豁免 = 这个块本来就不该被单独编译（教学片段 / 多写法对照 / WESL / JS）
 * 真错误 = 课程里的实际缺陷
 */
'use strict';

const EXEMPT_RULES = [
  {
    why: 'WESL 源码（含 import / @if，不是 WGSL）',
    test: t => /^\s*\/\/\s*文件：.*\.wesl/m.test(t) || /\bimport\s+package::/.test(t) || /@if\s*\(/.test(t)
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
