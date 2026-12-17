import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  HelpCircle,
  ListChecks,
  MessageSquareText,
  ScanFace,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import type { UgcProductInput } from '../utils/remakeLogic.ts';
import {
  QA_QUESTION_PRESETS,
  buildQaUgcPlan,
  type QaClipDurationSec,
} from '../utils/qaUgcTemplate.ts';

// 问答式 UGC 模板：评论区钩子问题 + 卖点回答，两段生成、同一张脸、同一个声音。
// 复用锚点包纪律（母版唯一来源 + 首帧四项质检）与 480p→1080p 成本门；
// 文案与提示词全部 OneFlow 原创，只借提问/回答两段结构。

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

type QaUgcPanelProps = {
  form: UgcProductInput;
  onNotice: (message: string) => void;
};

export default function QaUgcPanel({ form, onNotice }: QaUgcPanelProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [durationSec, setDurationSec] = useState<QaClipDurationSec>(8);
  const [copiedKind, setCopiedKind] = useState('');
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const plan = useMemo(
    () => buildQaUgcPlan(form, { question, answer, durationSec }),
    [form, question, answer, durationSec],
  );

  const promptBlocks = [
    { kind: 'start-question', label: '起始图 · 提问帧', zh: plan.prompts.startFrameQuestionZh, en: plan.prompts.startFrameQuestionEn },
    { kind: 'start-answer', label: '起始图 · 回答帧', zh: plan.prompts.startFrameAnswerZh, en: plan.prompts.startFrameAnswerEn },
    { kind: 'clip-question', label: `提问段（${plan.durationSec} 秒）`, zh: plan.prompts.clipQuestionZh, en: plan.prompts.clipQuestionEn },
    { kind: 'clip-answer', label: `回答段（${plan.durationSec} 秒）`, zh: plan.prompts.clipAnswerZh, en: plan.prompts.clipAnswerEn },
  ];

  const handleCopy = async (kind: string, label: string, text: string) => {
    const ok = await copyText(text);
    setCopiedKind(ok ? kind : '');
    onNotice(
      ok
        ? `「${label}」已复制（中英对照），可以粘贴到生图或 Flow 里。`
        : '复制失败：浏览器不允许访问剪贴板，请用「导出问答制作包」代替。',
    );
  };

  const handleExport = () => {
    downloadText(`问答式UGC制作包-${plan.product.name}.md`, plan.markdown);
    onNotice('问答式 UGC 制作包已导出（.md）：含五步流程、4 组中英提示词、成本门和检查清单。');
  };

  return (
    <StudioPanel className="mt-4 overflow-hidden p-4 sm:p-5">
      <div
        className="rounded-2xl p-4 text-white sm:p-5"
        style={{ backgroundImage: 'linear-gradient(125deg, #130E2B 0%, #402E8A 46%, #523F9D 72%, #7B5AE9 100%)' }}
      >
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#9284E1]">
          Q&amp;A UGC Template
        </p>
        <h2 className="mt-1 flex items-center gap-2 text-lg font-extrabold leading-tight" style={{ color: '#FFFFFF' }}>
          <MessageSquareText size={20} /> 问答式 UGC 模板
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-white/90">
          一句评论区最想问的问题 + 一句卖点回答。两张同脸起始图、两段同声音生成，
          产品靠后期插图，不让 AI 画手。提问负责留人，回答负责卖货。
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-bold">
          <span className="rounded-full bg-white/15 px-3 py-1.5">提问：「{plan.question}」</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">回答只讲一个卖点</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">
            成本门：480p 草稿 ${plan.cost.draftUsd.toFixed(2)} → 1080p ${plan.cost.finalUsd.toFixed(2)}
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">Flow 约 {plan.cost.flowCredits} 积分 / 两段</span>
        </div>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {plan.steps.map((item) => (
          <li
            key={item.step}
            className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#523F9D] to-[#7B5AE9] text-sm font-extrabold text-white">
              {item.step}
            </span>
            <span className="mt-2 block text-sm font-bold text-[var(--studio-text)]">{item.title}</span>
            <span className="mt-1 block text-[13px] leading-5 text-[var(--studio-muted)]">{item.body}</span>
          </li>
        ))}
      </ol>

      <p className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-3 text-[13px] leading-5 text-[var(--studio-muted)]">
        <ScanFace size={16} className="mt-0.5 shrink-0 text-[#7B5AE9]" />
        <span>
          锚点纪律：{plan.anchorRule} 首帧四项质检（{plan.qcLabels.join(' / ')}）任一不过就重抽首帧，不硬救、不进视频。
        </span>
      </p>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div>
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[var(--studio-text)]">
              <HelpCircle size={15} className="text-[#7B5AE9]" /> 提问（评论区钩子）
            </span>
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={QA_QUESTION_PRESETS[0]}
              className="studio-input h-11 w-full"
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {QA_QUESTION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={plan.question === preset}
                onClick={() => setQuestion(preset)}
                className={cx(
                  'min-h-10 rounded-full px-3.5 text-[13px] font-bold transition active:scale-95',
                  plan.question === preset
                    ? 'bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] text-white'
                    : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
                )}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[var(--studio-text)]">
              <MessageSquareText size={15} className="text-[#7B5AE9]" /> 回答（只讲一个卖点，留空自动生成）
            </span>
            <input
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder={plan.answer}
              className="studio-input h-11 w-full"
            />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-bold text-[var(--studio-text)]">每段时长</span>
            {([8, 10] as QaClipDurationSec[]).map((sec) => (
              <button
                key={sec}
                type="button"
                aria-pressed={durationSec === sec}
                onClick={() => setDurationSec(sec)}
                className={cx(
                  'min-h-10 rounded-full px-4 text-sm font-bold transition active:scale-95',
                  durationSec === sec
                    ? 'bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] text-white'
                    : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
                )}
              >
                {sec} 秒
              </button>
            ))}
            <span className="text-[12px] leading-5 text-[var(--studio-muted)]">
              一段一个动作；Flow 约 {plan.cost.flowCredits} 积分（参考），草稿 ${plan.cost.draftUsd.toFixed(2)} / 高清 $
              {plan.cost.finalUsd.toFixed(2)}（参考价）
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {promptBlocks.map((block) => (
          <div
            key={block.kind}
            className="flex flex-col rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3.5"
          >
            <p className="text-[13px] font-extrabold text-[var(--studio-text)]">{block.label}</p>
            <p className="mt-1.5 flex-1 text-[13px] leading-5 text-[var(--studio-muted)]">{block.zh}</p>
            <p className="mt-1.5 text-xs leading-5 text-[var(--studio-muted)]">EN: {block.en}</p>
            <button
              type="button"
              onClick={() => handleCopy(block.kind, block.label, `${block.zh}\nEN: ${block.en}`)}
              className={cx(
                'studio-button mt-3 min-h-11 w-full',
                copiedKind === block.kind ? 'studio-button-primary' : 'studio-button-secondary',
              )}
            >
              {copiedKind === block.kind ? <Check size={16} /> : <Copy size={16} />}
              {copiedKind === block.kind ? '已复制' : '复制这一组提示词'}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--studio-text)]">
            <ListChecks size={17} className="text-[#7B5AE9]" /> 检查清单（逐项打勾再发布）
          </h3>
          <ul className="mt-2 grid gap-1.5 text-[13px] leading-5 text-[var(--studio-muted)] sm:grid-cols-2">
            {plan.checklist.map((item, index) => (
              <li key={item}>
                <label className="flex min-h-10 cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--studio-surface)]">
                  <input
                    type="checkbox"
                    checked={checked[index] === true}
                    onChange={(event) =>
                      setChecked((prev) => ({ ...prev, [index]: event.target.checked }))
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-[#7B5AE9]"
                  />
                  <span className={checked[index] ? 'line-through opacity-70' : undefined}>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap gap-3 lg:flex-col">
          <button
            type="button"
            onClick={() => handleCopy('all', '问答式 UGC 全文', plan.copyText)}
            className={cx(
              'studio-button min-h-12 px-5',
              copiedKind === 'all' ? 'studio-button-primary' : 'studio-button-secondary',
            )}
          >
            {copiedKind === 'all' ? <Check size={17} /> : <Copy size={17} />}
            {copiedKind === 'all' ? '已复制全文' : '一键复制全文（中英）'}
          </button>
          <button type="button" onClick={handleExport} className="studio-button studio-button-secondary min-h-12 px-5">
            <Download size={17} /> 导出问答制作包 (.md)
          </button>
        </div>
      </div>
    </StudioPanel>
  );
}
