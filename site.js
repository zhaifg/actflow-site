const productTabs = document.querySelector('#product-tabs');
const productPanels = [...document.querySelectorAll('.feature-panel')];
const tabButtons = productPanels.map((panel, index) => {
  const button = document.createElement('button');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(icon.namespaceURI, 'use');
  button.type = 'button';
  button.id = `${panel.id}-tab`;
  button.className = 'tab';
  button.setAttribute('role', 'tab');
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-selected', String(index === 0));
  button.tabIndex = index === 0 ? 0 : -1;
  icon.setAttribute('class', 'icon');
  icon.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#${panel.dataset.icon}`);
  icon.append(use);
  button.append(icon, panel.dataset.title);
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', button.id);
  panel.tabIndex = 0;
  panel.hidden = index !== 0;
  button.addEventListener('click', () => selectProduct(index));
  productTabs.append(button);
  return button;
});

function selectProduct(selectedIndex) {
  if (tabButtons[selectedIndex].getAttribute('aria-selected') === 'true') return;
  tabButtons.forEach((button, index) => {
    const selected = index === selectedIndex;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    productPanels[index].toggleAttribute('data-animate', selected);
    productPanels[index].hidden = !selected;
  });
}

productTabs.hidden = false;
productTabs.setAttribute('role', 'tablist');
productTabs.addEventListener('keydown', event => {
  const index = tabButtons.indexOf(event.target);
  if (index === -1) return;
  const count = tabButtons.length;
  const destinations = {
    ArrowLeft: (index + count - 1) % count,
    ArrowRight: (index + 1) % count,
    Home: 0,
    End: count - 1
  };
  if (!(event.key in destinations)) return;
  event.preventDefault();
  const next = destinations[event.key];
  selectProduct(next);
  tabButtons[next].focus();
});

const lightbox = document.querySelector('#lightbox');
const fullImage = lightbox.querySelector('img');
const previewTitle = lightbox.querySelector('#lightbox-title');
for (const button of document.querySelectorAll('[data-preview]')) {
  button.addEventListener('click', () => {
    const thumbnail = button.querySelector('img');
    fullImage.src = thumbnail.currentSrc || thumbnail.src;
    fullImage.alt = thumbnail.alt;
    previewTitle.textContent = button.closest('figure').querySelector('figcaption').firstChild.textContent.trim();
    lightbox.showModal();
  });
}

const scenarios = {
  operations: {
    title: '运营周报',
    steps: [
      ['收集示例报表', '汇总本周和上周的渠道数据'],
      ['整理指标趋势', '计算对照变化，归纳关键趋势'],
      ['查找异常指标', '列出需要说明的波动和待核对项'],
      ['生成周报草稿', '汇总图表、说明与下周行动'],
      ['负责人确认', '核对指标口径与周报结论'],
      ['交付周报', '输出已确认的周报与行动清单']
    ],
    groups: [[0], [1, 2], [3], [4], [5]], review: 4, approvers: 1,
    output: '运营周报已通过模拟审核，已整理趋势摘要、异常说明和下周行动清单。'
  },
  review: {
    title: 'PR 审查',
    steps: [
      ['接收 PR', '读取变更摘要与审查范围'],
      ['规范审查', '检查代码风格和团队约定'],
      ['结构审查', '检查改动边界和依赖'],
      ['验证检查', '汇总测试与质量检查'],
      ['人工审核', '汇总三路审查结果后确认'],
      ['交付审查结论', '输出本次审查摘要']
    ],
    groups: [[0], [1, 2, 3], [4], [5]], review: 4, approvers: 1,
    output: '审查摘要已生成。流程演示中的审查记录可回看。'
  },
  delivery: {
    title: '功能交付',
    steps: [
      ['接收需求', '记录目标与验收条件'],
      ['制定方案', '确定实现范围和交付步骤'],
      ['实现功能', '准备变更及交付材料'],
      ['命令校验', '检查交付材料，可以模拟失败'],
      ['双人会签', '两次批准后推进，可退回实现步骤'],
      ['交付结果', '汇总变更与校验记录']
    ],
    groups: [[0], [1], [2], [3], [4], [5]], check: 3, review: 4, approvers: 2, rework: 2,
    output: '两次模拟审批均已通过，交付摘要已生成。'
  },
  hotfix: {
    title: '热修复',
    steps: [
      ['定位缺陷', '整理故障现象和影响范围'],
      ['准备修复', '生成修复方案及校验输入'],
      ['回归门禁', '校验不通过会阻断后续步骤'],
      ['高风险审批', '确认修复范围和风险'],
      ['投递预演', '核对投递参数和结果摘要']
    ],
    groups: [[0], [1], [2], [3], [4]], check: 2, review: 3, approvers: 1, stopOnFailure: true,
    output: 'Dry-Run 已完成。浏览器演示不会执行发布或外部投递。'
  }
};

const run = document.querySelector('#run-demo');
const approve = document.querySelector('#approve');
const sendBack = document.querySelector('#return');
const reject = document.querySelector('#reject');
const retry = document.querySelector('#retry');
const reset = document.querySelector('#reset');
const failureOption = document.querySelector('#failure-option');
const failure = document.querySelector('#simulate-failure');
const timeline = document.querySelector('#timeline');
const scenarioName = document.querySelector('#scenario-name');
const status = document.querySelector('#demo-status');
const simulatorState = document.querySelector('#sim-state');
const log = document.querySelector('#sim-logs');
const result = document.querySelector('#sim-result');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const stepLabels = { idle: '待执行', active: '执行中', waiting: '待审批', done: '完成', error: '未通过' };

let scenario = scenarios.operations;
let stepElements = [];
let currentGroup = 0;
let approvedCount = 0;
let shouldFail = false;
let timer;

function setStatus(state, message) {
  simulatorState.textContent = state;
  status.textContent = message;
}

function setControls(state) {
  run.hidden = state !== 'ready';
  approve.hidden = state !== 'review';
  reject.hidden = state !== 'review';
  sendBack.hidden = state !== 'review' || scenario.rework === undefined;
  retry.hidden = state !== 'retry';
  reset.hidden = state === 'ready';
  failureOption.hidden = state !== 'ready' || scenario.check === undefined;
}

function setStep(index, state) {
  const element = stepElements[index];
  element.dataset.state = state;
  element.lastElementChild.textContent = stepLabels[state];
}

function addLog(message) {
  const item = document.createElement('li');
  item.textContent = message;
  log.prepend(item);
  if (log.children.length > 6) log.lastElementChild.remove();
}

function showInitialState() {
  clearTimeout(timer);
  currentGroup = 0;
  approvedCount = 0;
  failure.checked = scenario.stopOnFailure === true;
  scenarioName.textContent = scenario.title;
  log.replaceChildren();
  result.hidden = true;
  stepElements = scenario.steps.map(([title, detail]) => {
    const item = document.createElement('li');
    const copy = document.createElement('span');
    const label = document.createElement('strong');
    const description = document.createElement('small');
    const state = document.createElement('span');
    label.textContent = title;
    description.textContent = detail;
    state.className = 'step-state';
    copy.append(label, description);
    item.append(copy, state);
    return item;
  });
  timeline.replaceChildren(...stepElements);
  stepElements.forEach((_, index) => setStep(index, 'idle'));
  addLog('运行后，步骤进度、校验和审批会显示在这里。');
  setControls('ready');
  setStatus('等待运行', '点击「运行流程」开始。');
}

function moveFocus(button, initiatedHere) {
  if (initiatedHere || document.activeElement === document.body) button.focus({ preventScroll: true });
}

function execute(groupIndex) {
  currentGroup = groupIndex;
  const group = scenario.groups[groupIndex];
  if (!group) {
    setControls('finished');
    setStatus('已完成', scenario.output);
    result.hidden = false;
    result.textContent = scenario.output;
    addLog('流程演示完成。');
    return;
  }

  if (group.includes(scenario.review)) {
    setStep(scenario.review, 'waiting');
    approve.textContent = scenario.approvers === 1 ? '通过审核' : `第 ${approvedCount + 1} 人批准`;
    setControls('review');
    setStatus('等待审批', scenario.approvers === 1 ? '请通过或拒绝本次审核。' : '待两位审批人分别通过，或退回实现步骤。');
    addLog('到达人工审核，等待审批决定。');
    moveFocus(approve, false);
    return;
  }

  const names = group.map(index => scenario.steps[index][0]).join('、');
  setControls('running');
  group.forEach(index => setStep(index, 'active'));
  setStatus('运行中', group.length > 1 ? `并行执行 ${names}。` : `正在执行 ${names}。`);
  addLog(group.length > 1 ? `并行启动：${names}。` : `${names}开始。`);
  timer = setTimeout(() => {
    if (shouldFail && group.includes(scenario.check)) {
      shouldFail = false;
      setStep(scenario.check, 'error');
      setControls(scenario.stopOnFailure ? 'finished' : 'retry');
      const message = scenario.stopOnFailure ? '回归门禁未通过，审批和投递预演均未开始。' : '首次命令校验未通过，后续审批已暂停，可重试。';
      setStatus('门禁阻断', message);
      addLog(message);
      moveFocus(scenario.stopOnFailure ? reset : retry, false);
      return;
    }
    group.forEach(index => setStep(index, 'done'));
    addLog(group.length > 1 ? `${group.length} 项并行结果已汇总。` : `${names}完成。`);
    execute(groupIndex + 1);
  }, reducedMotion.matches ? 0 : group.length > 1 ? 860 : 405);
}

run.addEventListener('click', () => {
  shouldFail = failure.checked;
  log.replaceChildren();
  execute(0);
});
retry.addEventListener('click', () => execute(currentGroup));
approve.addEventListener('click', () => {
  approvedCount += 1;
  if (approvedCount < scenario.approvers) {
    approve.textContent = '第 2 人批准';
    setStatus('等待会签', '第一位审批人已通过，等待第二位审批人。');
    addLog('第一位审批人已批准。');
    return;
  }
  setStep(scenario.review, 'done');
  addLog('人工审核已通过。');
  execute(currentGroup + 1);
});
sendBack.addEventListener('click', () => {
  approvedCount = 0;
  for (let index = scenario.rework; index < stepElements.length; index += 1) setStep(index, 'idle');
  addLog('审批人退回到实现功能节点，重新进行实现和校验。');
  execute(scenario.groups.findIndex(group => group.includes(scenario.rework)));
});
reject.addEventListener('click', () => {
  setStep(scenario.review, 'error');
  setControls('finished');
  setStatus('已拒绝', '人工审核拒绝了本次运行，下游步骤未开始。');
  addLog('审批拒绝，流程已停止。');
  moveFocus(reset, true);
});
reset.addEventListener('click', () => {
  showInitialState();
  moveFocus(run, true);
});
for (const option of document.querySelectorAll('[name="scenario"]')) {
  option.addEventListener('change', () => {
    scenario = scenarios[option.value];
    showInitialState();
  });
}
document.querySelector('[data-operations-demo]').addEventListener('click', () => {
  const option = document.querySelector('[name="scenario"][value="operations"]');
  if (!option.checked) option.click();
});
showInitialState();
