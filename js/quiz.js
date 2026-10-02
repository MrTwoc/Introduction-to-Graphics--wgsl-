/**
 * quiz.js —— 全站「本章自测」组件
 *
 * 原来每章 HTML 里都复制了一份形如
 *     function checkQuiz_ch18() { var correct = 0, total = 2; ... }
 * 的判分代码，24 章 24 份。现在统一到这里：题目答案写在容器的 data-answers 上，
 * 判分逻辑只有一份。
 *
 * HTML 约定：
 *   <div id="quiz-ch18" data-quiz="ch18" data-answers="b,b">
 *     <label><input type="radio" name="q1_ch18" value="a"> …</label>
 *     …
 *     <button onclick="CourseQuiz.check(this)">提交答案</button>
 *     <div id="quiz-result-ch18" class="quiz-result"></div>
 *   </div>
 *
 * data-answers 按题目在页面中出现的顺序排列；题目分组按 input 的 name 归并，
 * 所以 name 写 "q1" 还是 "q1_ch18" 都可以。
 */
(function () {
  'use strict';

  /** 把容器里的 radio 按 name 在文档中的出现顺序分组 */
  function groupQuestions(root) {
    var inputs = root.querySelectorAll('input[type="radio"]');
    var order = [];
    var byName = {};
    Array.prototype.forEach.call(inputs, function (inp) {
      var n = inp.name;
      if (!byName[n]) { byName[n] = []; order.push(n); }
      byName[n].push(inp);
    });
    return order.map(function (n) { return { name: n, inputs: byName[n] }; });
  }

  function pickChecked(group) {
    for (var i = 0; i < group.inputs.length; i++) {
      if (group.inputs[i].checked) return group.inputs[i];
    }
    return null;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /** 提交按钮的统一入口：CourseQuiz.check(this) */
  function check(btn) {
    var root = (btn.closest && btn.closest('[data-quiz]'))
      || (btn.closest && btn.closest('.exercise-box'))
      || document;
    if (!root) return;

    var answers = (root.getAttribute('data-answers') || '')
      .split(',').map(function (s) { return s.trim(); });
    var questions = groupQuestions(root);
    var resultEl = root.querySelector('.quiz-result')
      || root.querySelector('[id^="quiz-result"]');

    var correct = 0, unanswered = 0, wrong = [];

    questions.forEach(function (q, i) {
      var checked = pickChecked(q);
      var expect = String(answers[i] || '').toLowerCase();
      if (!checked) { unanswered++; return; }
      if (String(checked.value).toLowerCase() === expect) {
        correct++;
      } else {
        wrong.push(i + 1);
      }
    });

    var total = questions.length;
    var all = correct === total;
    var parts = [];

    if (all) {
      parts.push('<span style="color:#3fb950;font-weight:bold;">答对 ' + correct + '/' + total
        + ' 题 🎉 全部正确！</span>');
    } else {
      parts.push('<span style="color:#ffa657;font-weight:bold;">答对 ' + correct + '/' + total + ' 题</span>');
      if (wrong.length) {
        parts.push('<span style="color:#8b949e;">· 第 ' + wrong.join('、') + ' 题再看看</span>');
      }
      if (unanswered) {
        parts.push('<span style="color:#8b949e;">· 还有 ' + unanswered + ' 题没作答</span>');
      }
    }

    if (resultEl) {
      resultEl.innerHTML = parts.join(' ');
    } else {
      var d = document.createElement('div');
      d.className = 'quiz-result';
      d.innerHTML = parts.join(' ');
      root.appendChild(d);
    }
    void escapeHtml;
  }

  window.CourseQuiz = { check: check };

  // 顺手做一次自检：容器上没写 data-answers 的给出提示（不影响读者）
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', audit);
  } else {
    audit();
  }
  function audit() {
    var boxes = document.querySelectorAll('[data-quiz]');
    Array.prototype.forEach.call(boxes, function (box) {
      if (!box.getAttribute('data-answers')) {
        console.warn('[quiz.js] 自测容器缺少 data-answers：', box.id || box);
      }
    });
  }
})();
