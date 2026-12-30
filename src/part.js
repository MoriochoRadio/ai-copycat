// 각 파일을 페이지에서 실행하고, 같은 글자를 모아 웹 워커에도 넘깁니다.
(function (root) {
  root.CC = root.CC || {};
  root.CC_PARTS = [];
  root.CC_PART = def => { root.CC_PARTS.push('(' + def + ')(self);'); def(root); };
  root.CC.workerSource = () => 'self.CC={};self.CC_IS_WORKER=true;self.CC_BASE=' + JSON.stringify(root.CC_BASE || null) + ';self.CC_ARENA=' + JSON.stringify(root.CC_ARENA || null) + ';' + root.CC_PARTS.join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : self);
